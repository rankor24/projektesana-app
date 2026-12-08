// One project's conversations in one SQLite file (threads.db), with a full-text index over the message text.
// Why: a folder per thread with a transcript file each cannot be searched across threads, and a list of hundreds of threads
// meant reading hundreds of small files. One file is one thing to back up, and its write-ahead log keeps it sound when the
// app dies mid-write. Project state (registers, logs, facts, deliveries) stays in files; only conversations live here.
//
// Ported from OpenMausBot (Apache-2.0), adapted logically:
//   server/message-db.ts            open(): WAL + synchronous NORMAL, one `messages` table, `messages_fts` kept in step by
//                                   triggers, snippet()/bm25() search, every query token quoted so FTS5 never parses operators
//   server/doctor/checks/messages-db.ts  quickCheck(): SQLite's own verdict, read-only; only CORRUPT / NOTADB mean "damaged",
//                                   a file that cannot be opened is "not checked"; a damaged file is reported, never rewritten;
//                                   no check above START_CHECK_MAX_BYTES at start
// Left out: server/cjk-search.ts (Chinese/Japanese word splitting, not needed for Latvian), the write-ahead-log checkpoint fix,
// thread_state / followups / notification tables. Changed: the tokenizer is `unicode61 remove_diacritics 2`, so ā, š, ž, ķ ...
// match the plain letters; and a plain word is searched by its beginning, because Latvian endings change
// (būvniecība, būvniecības, būvniecību): see ftsMatch.
//
// Embeddings (D10) live next to this schema, not in it: the `chunks` table below is where a piece of text that gets a vector is
// kept (a message, a source page), and src/search/schema.ts adds the vectors table, the chunk full-text index and the chunk
// columns as a migration of its own (ensureSearchSchema, called by open()). `user_version` is raised there and never set back.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { ChatEntry } from "../shared/api.js";
import type { Activity } from "../shared/activity.js";
import type { Thread } from "../shared/thread-types.js";
import { ensureSearchSchema } from "../search/schema.js";

/** Above this size the check at open is skipped: it reads the whole file, and the app waits on it. */
export const START_CHECK_MAX_BYTES = 256 * 1024 * 1024;
const BUSY_TIMEOUT_MS = 5000;
/** SQLITE_CORRUPT and SQLITE_NOTADB: the only result codes that say the file itself is damaged. */
const DAMAGED_CODES = new Set([11, 26]);

/** The folder a thread's old files live in is `<project>\threads`; the database sits beside it. The project-less store keeps its old folder `threads\_` and the database inside it. */
export function threadsDbFile(dir: string): string {
	return basename(dir) === "threads" ? join(dirname(dir), "threads.db") : join(dir, "threads.db");
}

/** A database the app cannot use. `damaged`: SQLite itself says the file is broken. `unavailable`: it could not be opened (locked, no permission, no FTS5). Never rewritten either way. */
export class ThreadsDbError extends Error {
	constructor(
		readonly kind: "damaged" | "unavailable",
		readonly file: string,
		detail: string,
	) {
		super(
			kind === "damaged"
				? `Sarunu datubāze ${file} ir bojāta (${detail}). Programma to nepārraksta. Atjaunojiet failu no rezerves kopijas, vai pārvietojiet to malā: tad sarunas tiks pārņemtas no vecajiem failiem.`
				: `Sarunu datubāzi ${file} nevar atvērt (${detail}). Pārbaudiet, vai neviena cita programma to neaiztiek un vai failam ir piekļuve.`,
		);
		this.name = "ThreadsDbError";
	}
}

/** SQLite's own answer from a first look: sound, damaged, or not looked at because the file could not be opened (which says nothing about the file). */
export type Verdict = { kind: "ok" } | { kind: "damaged"; text: string } | { kind: "unchecked"; reason: string };

export function quickCheck(file: string, busyTimeoutMs = BUSY_TIMEOUT_MS): Verdict {
	let db: DatabaseSync | null = null;
	try {
		db = new DatabaseSync(file, { readOnly: true, timeout: busyTimeoutMs } as ConstructorParameters<typeof DatabaseSync>[1]);
		// the integrity check without the slow comparison of every index with its table
		const rows = db.prepare("PRAGMA quick_check(20)").all() as Record<string, unknown>[];
		const lines = rows.map((r) => String(Object.values(r)[0]));
		return lines.length === 1 && lines[0] === "ok" ? { kind: "ok" } : { kind: "damaged", text: `${lines.length} problem${lines.length === 1 ? "" : "s"} (first: ${lines[0]?.slice(0, 160) ?? "unknown"})` };
	} catch (e) {
		const text = e instanceof Error ? e.message.slice(0, 160) : String(e);
		return isDamagedCode(e) ? { kind: "damaged", text } : { kind: "unchecked", reason: text };
	} finally {
		try {
			db?.close();
		} catch {
			// nothing to close
		}
	}
}

function isDamagedCode(e: unknown): boolean {
	const code = (e as { errcode?: unknown }).errcode;
	return typeof code === "number" && DAMAGED_CODES.has(code & 0xff);
}

const size = (file: string) => {
	try {
		return statSync(file).size;
	} catch {
		return 0;
	}
};

/** The lines of a chat.jsonl as entries; a torn or unparseable line is skipped. */
export function parseTranscript(text: string): ChatEntry[] {
	const out: ChatEntry[] = [];
	for (const line of text.split("\n")) {
		if (!line.trim()) continue;
		try {
			const e = JSON.parse(line);
			if (e && typeof e === "object") out.push(e as ChatEntry);
		} catch {
			// a torn line is skipped
		}
	}
	return out;
}

/** Where the old conversations are read from, once, when the database is first opened. */
export interface LegacySource {
	threads(): Thread[];
	transcript(id: string): ChatEntry[];
}

export interface SearchQuery {
	query: string;
	agent?: string;
	threadId?: string;
	/** YYYY-MM-DD, inclusive (UTC, as the stored times are) */
	from?: string;
	to?: string;
	limit?: number;
}
export interface ConversationHit {
	threadId: string;
	title: string;
	agent: string;
	at: string;
	role: string;
	/** a short piece of the message with the matching words in [brackets] */
	snippet: string;
}

const SCHEMA = `
	CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS threads (
		id TEXT PRIMARY KEY,
		project_id TEXT,
		agent TEXT NOT NULL,
		title TEXT NOT NULL,
		topic TEXT,
		state TEXT NOT NULL,
		started_by TEXT NOT NULL,
		wave TEXT,
		created_at TEXT NOT NULL,
		last_at TEXT NOT NULL,
		runs INTEGER NOT NULL DEFAULT 0
	);
	CREATE INDEX IF NOT EXISTS threads_last ON threads(last_at);
	CREATE INDEX IF NOT EXISTS threads_agent ON threads(agent, last_at);
	-- No foreign key on thread_id: an entry appended to a thread that is not (yet) there stays invisible, as a chat file without a thread.json did.
	-- json is the whole entry as written, so a field this version does not know survives a round trip.
	CREATE TABLE IF NOT EXISTS messages (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		thread_id TEXT NOT NULL,
		at TEXT NOT NULL,
		role TEXT NOT NULL,
		kind TEXT NOT NULL DEFAULT 'text',
		text TEXT NOT NULL,
		json TEXT NOT NULL
	);
	CREATE INDEX IF NOT EXISTS messages_thread ON messages(thread_id, id);
	CREATE INDEX IF NOT EXISTS messages_at ON messages(at);
	-- The lines of the runs as the chat's run card drew them (main's activity lines, shared/activity.ts), saved as they came: a line with the same item
	-- (its step) replaces the saved one in place, after OpenMausBot's per-step chat rows. Display only, beside the transcript: no model, export or search reads it.
	CREATE TABLE IF NOT EXISTS run_lines (
		thread_id TEXT NOT NULL,
		run_id TEXT NOT NULL,
		item TEXT NOT NULL,
		at TEXT NOT NULL,
		json TEXT NOT NULL,
		PRIMARY KEY (thread_id, run_id, item)
	);
	-- The full-text index: an external-content table over messages.text (the text is stored once), kept in step by triggers.
	CREATE VIRTUAL TABLE IF NOT EXISTS messages_fts USING fts5(text, content='messages', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
	CREATE TRIGGER IF NOT EXISTS messages_fts_ai AFTER INSERT ON messages BEGIN
		INSERT INTO messages_fts(rowid, text) VALUES (new.id, new.text);
	END;
	CREATE TRIGGER IF NOT EXISTS messages_fts_ad AFTER DELETE ON messages BEGIN
		INSERT INTO messages_fts(messages_fts, rowid, text) VALUES ('delete', old.id, old.text);
	END;
	CREATE TRIGGER IF NOT EXISTS messages_fts_au AFTER UPDATE ON messages BEGIN
		INSERT INTO messages_fts(messages_fts, rowid, text) VALUES ('delete', old.id, old.text);
		INSERT INTO messages_fts(rowid, text) VALUES (new.id, new.text);
	END;
	-- Room for embeddings (D10), empty until they are built: a piece of text that gets a vector, where it came from
	-- (kind: message, memory, source-page ...; source: its id or path) and, for a message, which one.
	CREATE TABLE IF NOT EXISTS chunks (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		message_id INTEGER,
		thread_id TEXT,
		kind TEXT NOT NULL,
		source TEXT,
		text TEXT NOT NULL,
		created_at TEXT NOT NULL
	);
	CREATE INDEX IF NOT EXISTS chunks_message ON chunks(message_id);
	-- The original of a conversation before a compaction replaced it by its summary, kept whole: body is JSON (a pi conversation's messages with their tool
	-- calls and results, or the chat lines of a conversation an engine keeps in its own session), engine and session_id say where the context lived.
	-- Never changed or removed by the app; the compaction line in messages names its row (json.archive).
	CREATE TABLE IF NOT EXISTS archives (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		thread_id TEXT NOT NULL,
		at TEXT NOT NULL,
		engine TEXT NOT NULL,
		session_id TEXT,
		tokens_before INTEGER NOT NULL DEFAULT 0,
		tokens_after INTEGER NOT NULL DEFAULT 0,
		summary TEXT NOT NULL,
		body TEXT NOT NULL
	);
	CREATE INDEX IF NOT EXISTS archives_thread ON archives(thread_id, id);
`;

/** What a compaction hands over to be kept: see the `archives` table. */
export interface ArchiveInput {
	engine: string;
	sessionId?: string | null;
	tokens: { before: number; after: number };
	summary: string;
	body: string;
}
/** A stored original as read back (`body` is the JSON as it was written). */
export interface ArchiveRecord extends ArchiveInput {
	id: number;
	threadId: string;
	at: string;
	sessionId: string | null;
}

/** The schema version this build writes (`PRAGMA user_version`). 1 = the first schema; 2 = threads.pinned (the user's pin); 3 = threads.seen_msg (the last message the user had in front of them). A step runs once, in order, and only when the file is below it. */
export const SCHEMA_VERSION = 3;

/** Brings a file made by an older build up to `SCHEMA_VERSION`. The SCHEMA text above makes the tables of version 1; each later change is a step here. Idempotent: a column that is there is not added again. */
export function migrate(db: DatabaseSync): void {
	const version = Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version);
	// the search index (search/schema.ts) raises user_version too, so the column is looked for, not inferred from the number
	const has = (db.prepare("PRAGMA table_info(threads)").all() as { name: string }[]).some((c) => c.name === "pinned");
	if (!has) db.exec("ALTER TABLE threads ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0");
	// the seen mark is the id of the newest message the user has had open; what a file already holds when the column appears counts as seen, or every old conversation would light up at once
	const hasSeen = (db.prepare("PRAGMA table_info(threads)").all() as { name: string }[]).some((c) => c.name === "seen_msg");
	if (!hasSeen) {
		db.exec("ALTER TABLE threads ADD COLUMN seen_msg INTEGER NOT NULL DEFAULT 0");
		db.exec("UPDATE threads SET seen_msg = COALESCE((SELECT MAX(m.id) FROM messages m WHERE m.thread_id = threads.id), 0)");
	}
	// looked for, not inferred from the number, like `pinned` above: closed by the app because its task was done
	const hasDone = (db.prepare("PRAGMA table_info(threads)").all() as { name: string }[]).some((c) => c.name === "done");
	if (!hasDone) db.exec("ALTER TABLE threads ADD COLUMN done INTEGER NOT NULL DEFAULT 0");
	// a group room's members, as a JSON list; NULL for an ordinary conversation
	const hasMembers = (db.prepare("PRAGMA table_info(threads)").all() as { name: string }[]).some((c) => c.name === "members");
	if (!hasMembers) db.exec("ALTER TABLE threads ADD COLUMN members TEXT");
	if (version < SCHEMA_VERSION) db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

const MIGRATED = "migrated_from_files";

/** Every query token quoted, so FTS5 reads `AND`, `NOT`, `*`, `:` as words and not as syntax. A plain word of four letters or more is searched by its beginning without its last one or two letters (six or more: two), so an ending does not hide it: skersgriezums finds skersgriezumu, būvniecība finds būvniecības. A token with a digit or a sign in it (BK-3, 2026, 201-15) is searched exactly, so codes and numbers do not turn into prefixes. Null when nothing searchable is left. */
export function ftsMatch(query: string): string | null {
	const terms: string[] = [];
	for (const raw of query.split(/\s+/)) {
		const token = raw.replace(/"/g, "").trim();
		if (!/[\p{L}\p{N}]/u.test(token)) continue;
		if (/^\p{L}{4,}$/u.test(token)) {
			const letters = [...token];
			terms.push(`"${letters.slice(0, letters.length - (letters.length >= 6 ? 2 : 1)).join("")}"*`);
		} else terms.push(`"${token}"`);
	}
	return terms.length ? terms.join(" ") : null;
}

// A day the user names is a Riga calendar day (the office's), not a UTC one: a message written at 23:30 in Riga belongs to that day.
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const rigaMidnight = (d: string): number => {
	const name = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Riga", timeZoneName: "shortOffset" }).formatToParts(new Date(`${d}T12:00:00Z`)).find((p) => p.type === "timeZoneName")?.value ?? "GMT+2";
	const h = Number(/GMT([+-]\d+)/.exec(name)?.[1] ?? 2);
	return Date.parse(`${d}T00:00:00Z`) - h * 3_600_000;
};
const dayStart = (d: string) => (ISO_DAY.test(d) ? new Date(rigaMidnight(d)).toISOString() : d);
const dayEnd = (d: string) => (ISO_DAY.test(d) ? new Date(rigaMidnight(d) + 86_400_000 - 1).toISOString() : d);

/** The search itself, on any open connection (the app's, or the read-only one the agent's tools server opens). */
export function searchIn(db: DatabaseSync, q: SearchQuery): ConversationHit[] {
	const match = ftsMatch(q.query);
	if (!match) return [];
	const where = ["messages_fts MATCH ?", "m.kind = 'text'"];
	const args: (string | number)[] = [match];
	if (q.agent) (where.push("t.agent = ?"), args.push(q.agent));
	if (q.threadId) (where.push("m.thread_id = ?"), args.push(q.threadId));
	if (q.from) (where.push("m.at >= ?"), args.push(dayStart(q.from)));
	if (q.to) (where.push("m.at <= ?"), args.push(dayEnd(q.to)));
	args.push(Math.max(1, Math.min(q.limit ?? 8, 50)));
	const rows = db
		.prepare(
			"SELECT m.thread_id AS threadId, t.title AS title, t.agent AS agent, m.at AS at, m.role AS role, snippet(messages_fts, 0, '[', ']', '…', 14) AS snippet " +
				"FROM messages_fts JOIN messages m ON m.id = messages_fts.rowid JOIN threads t ON t.id = m.thread_id " +
				`WHERE ${where.join(" AND ")} ORDER BY bm25(messages_fts), m.at DESC LIMIT ?`,
		)
		.all(...args) as unknown as ConversationHit[];
	return rows.map((r) => ({ ...r, snippet: r.snippet.replace(/\s+/g, " ").trim() }));
}

/** Search a database file without opening it for writing: the tools server runs in another process than the app. Null: there is no database, or its conversations were not moved into it yet. */
export function searchFile(file: string, q: SearchQuery): ConversationHit[] | null {
	if (!existsSync(file)) return null;
	const db = new DatabaseSync(file, { readOnly: true, timeout: 2000 } as ConstructorParameters<typeof DatabaseSync>[1]);
	try {
		const marker = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'meta'").get() ? db.prepare("SELECT value FROM meta WHERE key = ?").get(MIGRATED) : undefined;
		return marker ? searchIn(db, q) : null;
	} finally {
		db.close();
	}
}

interface ThreadRow {
	id: string;
	project_id: string | null;
	agent: string;
	title: string;
	topic: string | null;
	state: string;
	started_by: string;
	wave: string | null;
	created_at: string;
	last_at: string;
	runs: number;
	pinned?: number;
	done?: number;
	members?: string | null;
	/** the assistant's messages after the seen mark (counted by the query, not stored) */
	unread?: number;
}
const toThread = (r: ThreadRow): Thread => ({ id: r.id, projectId: r.project_id, agent: r.agent, title: r.title, topic: r.topic, state: r.state as Thread["state"], startedBy: r.started_by, wave: r.wave, createdAt: r.created_at, lastAt: r.last_at, runs: Number(r.runs), ...(Number(r.pinned) === 1 ? { pinned: true } : {}), ...(Number(r.done) === 1 ? { done: true } : {}), ...(r.members ? { members: JSON.parse(r.members) as string[] } : {}), ...(Number(r.unread) > 0 ? { unread: Number(r.unread) } : {}) });

/** The thread columns and the count of unread messages: what the assistant wrote after the message the user last had open (compaction notes and the user's own lines do not count). */
const THREAD_SELECT = "SELECT t.*, (SELECT COUNT(*) FROM messages m WHERE m.thread_id = t.id AND m.id > t.seen_msg AND m.role = 'assistant' AND m.kind = 'text') AS unread FROM threads t";

export class ThreadsDb {
	private cache = new Map<string, StatementSync>();

	private constructor(
		readonly file: string,
		private readonly db: DatabaseSync,
	) {}

	/** Opens (making it if there is none) and checks the file first; a damaged one is never opened for writing. Throws ThreadsDbError. */
	static open(file: string): ThreadsDb {
		mkdirSync(dirname(file), { recursive: true });
		if (existsSync(file) && size(file) + size(`${file}-wal`) <= START_CHECK_MAX_BYTES) {
			const v = quickCheck(file);
			if (v.kind === "damaged") throw new ThreadsDbError("damaged", file, v.text);
			// "unchecked" says nothing about the file: the real open below says why it cannot be used
		}
		let db: DatabaseSync | null = null;
		try {
			db = new DatabaseSync(file, { timeout: BUSY_TIMEOUT_MS } as ConstructorParameters<typeof DatabaseSync>[1]);
			db.exec("PRAGMA journal_mode = WAL");
			db.exec("PRAGMA synchronous = NORMAL");
			db.exec(SCHEMA);
			migrate(db);
			ensureSearchSchema(db);
			return new ThreadsDb(file, db);
		} catch (e) {
			try {
				db?.close();
			} catch {
				// already closed
			}
			const text = e instanceof Error ? e.message.slice(0, 200) : String(e);
			if (isDamagedCode(e)) throw new ThreadsDbError("damaged", file, text);
			// FTS5 is built into Node 24 and Electron 43; a build without it cannot keep this file
			throw new ThreadsDbError("unavailable", file, /no such module:\s*fts5/i.test(text) ? `šis SQLite nav ar FTS5 (${text})` : text);
		}
	}

	close(): void {
		this.cache.clear();
		try {
			this.db.close();
		} catch {
			// already closed
		}
	}

	private stmt(sql: string): StatementSync {
		let s = this.cache.get(sql);
		if (!s) this.cache.set(sql, (s = this.db.prepare(sql)));
		return s;
	}

	/** All or nothing: BEGIN IMMEDIATE takes the write lock first, so two stores migrating the same project take turns. */
	private transaction<T>(fn: () => T): T {
		this.db.exec("BEGIN IMMEDIATE");
		try {
			const r = fn();
			this.db.exec("COMMIT");
			return r;
		} catch (e) {
			try {
				this.db.exec("ROLLBACK");
			} catch {
				// the failure already ended the transaction
			}
			throw e;
		}
	}

	// ---- the one-time move of the old thread folders ----

	migrated(): boolean {
		return this.stmt("SELECT 1 FROM meta WHERE key = ?").get(MIGRATED) !== undefined;
	}

	/** Reads every old thread and transcript into the database in one transaction and sets the marker. The old files are only read. A thread already in the database is left as it is, so running it twice changes nothing. Throws, with nothing written, when anything fails. */
	migrateFrom(src: LegacySource): { threads: number; messages: number } {
		return this.transaction(() => {
			if (this.migrated()) return { threads: 0, messages: 0 };
			let threads = 0;
			let messages = 0;
			for (const t of src.threads()) {
				if (!this.insertThreadRow(t)) continue;
				threads++;
				for (const e of src.transcript(t.id)) (this.insertEntry(t.id, e), messages++);
				// what the old files held was read long ago
				this.markSeen(t.id);
			}
			this.stmt("INSERT INTO meta(key, value) VALUES (?, ?)").run(MIGRATED, JSON.stringify({ at: new Date().toISOString(), threads, messages }));
			return { threads, messages };
		});
	}

	// ---- the thread store's operations ----

	private insertThreadRow(t: Thread): boolean {
		const r = this.stmt("INSERT OR IGNORE INTO threads (id, project_id, agent, title, topic, state, started_by, wave, created_at, last_at, runs, pinned, done, members) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(t.id, t.projectId, t.agent, t.title, t.topic, t.state, t.startedBy, t.wave, t.createdAt, t.lastAt, t.runs, t.pinned ? 1 : 0, t.done ? 1 : 0, t.members ? JSON.stringify(t.members) : null);
		return Number(r.changes) > 0;
	}

	/** The user has had the whole conversation in front of them: the seen mark moves to its newest message. */
	private markSeen(id: string): void {
		this.stmt("UPDATE threads SET seen_msg = COALESCE((SELECT MAX(id) FROM messages WHERE thread_id = ?), 0) WHERE id = ?").run(id, id);
	}

	private insertEntry(threadId: string, e: ChatEntry): void {
		const x = e as unknown as Record<string, unknown>;
		this.stmt("INSERT INTO messages (thread_id, at, role, kind, text, json) VALUES (?, ?, ?, ?, ?, ?)").run(threadId, typeof x.at === "string" ? x.at : "", typeof x.role === "string" ? x.role : "", typeof x.kind === "string" ? x.kind : "text", typeof x.text === "string" ? x.text : "", JSON.stringify(e));
	}

	/** A new thread, with the lines `seed` writes to the path it is given (the legacy chat copy). The thread and its lines go in together, or not at all. */
	insert(t: Thread, seed?: (chatFile: string) => void): void {
		let seeded: ChatEntry[] = [];
		if (seed) {
			const tmp = `${this.file}.seed-${t.id}.tmp`;
			try {
				seed(tmp);
				if (existsSync(tmp)) seeded = parseTranscript(readFileSync(tmp, "utf8"));
			} finally {
				rmSync(tmp, { force: true });
			}
		}
		this.transaction(() => {
			this.insertThreadRow(t);
			for (const e of seeded) this.insertEntry(t.id, e);
			// the lines a new thread starts with are the old chat the user has read
			if (seeded.length) this.markSeen(t.id);
		});
	}

	get(id: string): Thread | null {
		const r = this.stmt(`${THREAD_SELECT} WHERE t.id = ?`).get(id) as ThreadRow | undefined;
		return r ? toThread(r) : null;
	}

	/** Newest `lastAt` first. */
	list(f: { agent?: string; open?: boolean }): Thread[] {
		const where: string[] = [];
		const args: string[] = [];
		if (f.agent !== undefined) (where.push("t.agent = ?"), args.push(f.agent));
		if (f.open) where.push("t.state <> 'closed'");
		const sql = `${THREAD_SELECT}${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY t.last_at DESC, t.id`;
		return (this.db.prepare(sql).all(...args) as unknown as ThreadRow[]).map(toThread);
	}

	/** `seen: true` moves the seen mark to the newest message (the user has the conversation open). */
	patch(id: string, p: Partial<Pick<Thread, "state" | "title" | "wave" | "lastAt" | "runs" | "pinned" | "done">> & { seen?: true }): Thread | null {
		const set: string[] = [];
		const args: (string | number | null)[] = [];
		const col = { state: "state", title: "title", wave: "wave", lastAt: "last_at", runs: "runs", pinned: "pinned", done: "done" } as const;
		for (const k of Object.keys(col) as (keyof typeof col)[]) {
			if (p[k] === undefined) continue;
			set.push(`${col[k]} = ?`);
			args.push(k === "pinned" || k === "done" ? (p[k] ? 1 : 0) : (p[k] as string | number | null));
		}
		if (set.length) this.db.prepare(`UPDATE threads SET ${set.join(", ")} WHERE id = ?`).run(...args, id);
		if (p.seen) this.markSeen(id);
		return this.get(id);
	}

	append(id: string, e: ChatEntry): void {
		this.insertEntry(id, e);
	}

	/** Saves a run line, or replaces the one saved under the same run and item (it keeps its place: the first save's time orders it). */
	putRunLine(threadId: string, item: string, a: Activity): void {
		this.stmt("INSERT INTO run_lines (thread_id, run_id, item, at, json) VALUES (?, ?, ?, ?, ?) ON CONFLICT(thread_id, run_id, item) DO UPDATE SET json = excluded.json").run(threadId, a.run, item, a.at, JSON.stringify(a));
	}

	/** The thread's saved run lines, oldest first. */
	runLines(threadId: string): Activity[] {
		const out: Activity[] = [];
		for (const r of this.stmt("SELECT json FROM run_lines WHERE thread_id = ? ORDER BY at, rowid").all(threadId) as { json: string }[]) {
			try {
				out.push(JSON.parse(r.json));
			} catch {
				// a row that is not JSON is skipped
			}
		}
		return out;
	}

	transcript(id: string): ChatEntry[] {
		const out: ChatEntry[] = [];
		for (const r of this.stmt("SELECT json FROM messages WHERE thread_id = ? ORDER BY id").all(id) as { json: string }[]) {
			try {
				out.push(JSON.parse(r.json));
			} catch {
				// a row that is not JSON is skipped, as a torn line was
			}
		}
		return out;
	}

	search(q: SearchQuery): ConversationHit[] {
		return searchIn(this.db, q);
	}

	/** Keeps a conversation's original; returns its id (the compaction line carries it). */
	archive(threadId: string, a: ArchiveInput): number {
		const r = this.stmt("INSERT INTO archives (thread_id, at, engine, session_id, tokens_before, tokens_after, summary, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(threadId, new Date().toISOString(), a.engine, a.sessionId ?? null, Math.round(a.tokens.before), Math.round(a.tokens.after), a.summary, a.body);
		return Number(r.lastInsertRowid);
	}

	readArchive(threadId: string, id: number): ArchiveRecord | null {
		const r = this.stmt("SELECT * FROM archives WHERE id = ? AND thread_id = ?").get(id, threadId) as { id: number; thread_id: string; at: string; engine: string; session_id: string | null; tokens_before: number; tokens_after: number; summary: string; body: string } | undefined;
		return r ? { id: Number(r.id), threadId: r.thread_id, at: r.at, engine: r.engine, sessionId: r.session_id, tokens: { before: Number(r.tokens_before), after: Number(r.tokens_after) }, summary: r.summary, body: r.body } : null;
	}
}
