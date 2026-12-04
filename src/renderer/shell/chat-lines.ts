// The chat lines of a run, built from its events, and the one rule that puts a conversation on screen: `composeChat` lays the saved transcript (the base),
// the runs that are still going or whose answer is not saved yet, the messages sent from this window that the transcript does not hold yet, and the
// window's own small lines into one list. Pure, so a thread switch, a reload and a restart all draw the same thing from the same inputs.
// The window-wide store that keeps those inputs (every run's streamed lines, per conversation) is chat-store.ts; `startChatStreams` is re-exported from it.
import type { ChatAttachmentRef, ChatEntry, ChatMail, RunRecord, StepRecord } from "../../shared/api";
import { STEP_DETAIL_KEEP, STEP_RECORD_KEEP } from "../../shared/api";
import { toolLine } from "../../shared/activity";
import type { LogEntry } from "../../shared/agent-log";
import { fmtTokens } from "../../shared/tokens";
import type { RunEvent } from "../../shared/types";
import { tr } from "../i18n";

export type Line =
	/** `mail`: not the user's words but other agents' mail that started the run (drawn as a mail card) */
	| { kind: "user"; text: string; attachments?: ChatAttachmentRef[]; mail?: ChatMail[]; /** when it was written (ISO): the hover shows it */ at?: string }
	/** a finished run as the transcript kept it (after a restart the activity lines are gone): its steps and helpers, folded */
	| { kind: "pastRun"; run: RunRecord }
	/** `notes`: what the agent wrote between its tool calls, in order, shown in front of the answer in the same bubble (display only: `text` is the answer, the one that is copied and branched) */
	| { kind: "assistant"; text: string; thinking?: string; at?: string; notes?: string[] }
	/** the run card of one run: its steps come from the activity feed */
	| { kind: "run"; runId: string; queued?: boolean }
	| { kind: "compact"; phase: "start" | "done" | "failed" | "past"; text: string; summary?: string; /** the stored original of the conversation this line replaced (threads.archive) */ archive?: number }
	/** `runId`: the run that asked (set when the chat is composed; the feed has the verdict under it); `at`: when the card first showed (ISO) */
	| { kind: "confirm"; id: string; tool: string; batch: string; answered?: boolean; allow?: boolean; at?: string; runId?: string }
	| { kind: "error"; text: string }
	| { kind: "retry"; text: string }
	/** a small line of the app's own, not the agent's: what it reported after an answer, a retry or compaction note, a message the app wrote to the agent (`app`). `bad`: it says something failed. */
	| { kind: "notice"; text: string; app?: boolean; bad?: boolean; at?: string };

export function apply(ls: Line[], e: RunEvent): Line[] {
	const last = ls[ls.length - 1];
	switch (e.type) {
		case "text":
			if (last?.kind === "assistant") return [...ls.slice(0, -1), { ...last, text: last.text + e.text }];
			return [...ls, { kind: "assistant", text: e.text }];
		case "thinking":
		case "tool":
		case "tool_result":
			// shown in the run card, from the activity feed
			return ls;
		case "compact": {
			// one line per compaction: "start" opens it, "done" / "failed" replace it
			const line: Line =
				e.phase === "start"
					? { kind: "compact", phase: "start", text: tr("Saruna ir {tokens} tokenu — saspiež vecāko daļu…", { tokens: fmtTokens(e.before) }) }
					: e.phase === "done"
						? { kind: "compact", phase: "done", text: `Saruna saspiesta: ${fmtTokens(e.before)} → ≈${fmtTokens(e.after ?? 0)} tokeni` }
						: { kind: "compact", phase: "failed", text: tr("Saspiešana neizdevās, darbs turpinās bez tās: {message}", { message: e.message ?? "" }) };
			return last?.kind === "compact" && last.phase === "start" ? [...ls.slice(0, -1), line] : [...ls, line];
		}
		case "steered":
			// a message the user wrote while the agent answered has reached it: it is a line of the chat now (a run started for it puts it above its card, see `placeSteered`)
			return [...ls, steeredLine(e)];
		case "mail":
			// the run was started by other agents' mail: a mail card (above the run's card, see `placeSteered`)
			return [...ls, mailLine(e)];
		case "confirm":
			return [...ls, { kind: "confirm", id: e.id, tool: e.tool, batch: e.batch }];
		case "retry": {
			// one line per run of restarts: the next attempt replaces the previous one
			const line: Line = { kind: "retry", text: tr("Savienojums pārtrūka ({message}). Atkārto {attempt}/{of} pēc {s} s…", { message: e.message, attempt: e.attempt, of: e.of, s: Math.round(e.delayMs / 1000) }) };
			return last?.kind === "retry" ? [...ls.slice(0, -1), line] : [...ls, line];
		}
		case "error":
			return [...ls, { kind: "error", text: e.message }];
		case "done": {
			// the streamed text is already shown; a provider that does not stream sends the whole answer here
			if (!e.text) return ls;
			if (last?.kind === "assistant") {
				// a window that joined the run late (a reload, a pop-out) streamed only the tail of the last message: here is all of it
				const have = last.text.trim();
				const full = e.text.trim();
				return full.length > have.length && full.includes(have) ? [...ls.slice(0, -1), { ...last, text: e.text }] : ls;
			}
			return [...ls, { kind: "assistant", text: e.text }];
		}
		default:
			return ls;
	}
}

const steeredLine = (e: Extract<RunEvent, { type: "steered" }>): Line => ({ kind: "user", text: e.text, ...(e.attachments?.length ? { attachments: e.attachments } : {}) });
const mailLine = (e: Extract<RunEvent, { type: "mail" }>): Line => ({ kind: "user", text: e.text, mail: e.mail });

/** The run's first event names what it was started for (a held message, other agents' mail): that line goes above the card. */
export const startsRun = (e: RunEvent): e is Extract<RunEvent, { type: "steered" | "mail" }> => (e.type === "steered" && !!e.starts) || e.type === "mail";

/** The lines of a run that is picked up after it began: a message it was started to deliver goes above the run's card, the rest below it. */
export function runLines(runId: string, streamed: Line[]): Line[] {
	const first = streamed.findIndex((l) => l.kind !== "user");
	const before = first < 0 ? streamed : streamed.slice(0, first);
	return [...before, { kind: "run", runId }, ...(first < 0 ? [] : streamed.slice(first))];
}

/** A run that was started to deliver a held message says so with its first event; its card is already in the chat, so the message goes above the card. */
export function placeSteered(ls: Line[], runId: string, e: Extract<RunEvent, { type: "steered" | "mail" }>): Line[] {
	const line = e.type === "mail" ? mailLine(e) : steeredLine(e);
	const at = ls.findIndex((l) => l.kind === "run" && l.runId === runId);
	return at < 0 ? [...ls, line] : [...ls.slice(0, at), line, ...ls.slice(at)];
}

/** The app's own notes in text that came after a run's end ("[lietotne] …", each written with its marker in front): one string per note, the marker cut off. */
export function splitNotices(text: string): string[] {
	return text
		.split(/(?=\[lietotne\])/i)
		.map((s) => s.replace(/^\s*\[lietotne\]\s*/i, "").trim())
		.filter(Boolean);
}

const endWord = (end: "stopped" | "failed") => (end === "stopped" ? tr("Gājiens apturēts.") : tr("Gājiens beidzās ar kļūdu."));

/** The words the answer line gets when a stopped or failed run wrote nothing (agent/thread-runner.ts answerWords). */
const ANSWER_PLACEHOLDER = /^\((Apturēts|Gājiens beidzās ar kļūdu) pirms atbildes\.\)$/;

/** Does a saved run get its card? An empty one (no step, no helper, no error, ended well) is every plain answer: a card of nothing would sit above each of them. */
export const hasCard = (r: RunRecord): boolean => r.steps > 0 || r.lanes.length > 0 || !!r.stepList?.length || !r.ok || !!r.end || !!r.error || !!r.confirms?.length;

/**
 * The chat lines of a stored transcript entry: a compaction, a request (the user's words, agent mail, or a note the app wrote), an answer with what
 * its run kept in the order the live chat showed it: the card, the approvals, the retry / compaction notes, the text written between tool calls and the answer,
 * the error, what the app reported after the answer. Records from before those fields lack them: the card and the answer alone, as then.
 */
export function historyLines(m: ChatEntry): Line[] {
	if (m.kind === "compaction") return [{ kind: "compact", phase: "past", text: `Saruna saspiesta: ${fmtTokens(m.tokens?.before ?? 0)} → ${fmtTokens(m.tokens?.after ?? 0)} tokeni`, summary: m.text, archive: m.archive }];
	if (m.role === "user") {
		// the app's own brief to a checked agent is not the user's message: a small notice, never a bubble with Labot
		if (m.from === "app") return [{ kind: "notice", text: m.text, app: true, ...(m.at ? { at: m.at } : {}) }];
		return [{ kind: "user", text: m.text, ...(m.attachments?.length ? { attachments: m.attachments } : {}), ...(m.mail?.length ? { mail: m.mail } : {}), ...(m.at ? { at: m.at } : {}) }];
	}
	const r = m.run;
	const out: Line[] = [];
	if (r) {
		if (hasCard(r)) out.push({ kind: "pastRun", run: r });
		for (const c of r.confirms ?? []) out.push({ kind: "confirm", id: c.id, tool: c.tool, batch: c.batch, answered: true, ...(c.allow !== undefined ? { allow: c.allow } : {}) });
		for (const n of r.notices ?? []) out.push({ kind: "notice", text: n });
	}
	const notes = (r?.notes ?? []).map((n) => n.trim()).filter(Boolean);
	if (m.text.trim() || notes.length) out.push({ kind: "assistant", text: m.text, ...(notes.length ? { notes } : {}), ...(m.at ? { at: m.at } : {}) });
	// the answer line of a run that said nothing already says how it ended (thread-runner answerWords): the end word under it would say it twice
	const saysEnd = !r?.error && ANSWER_PLACEHOLDER.test(m.text.trim());
	if (r && (r.error || r.end) && !saysEnd) out.push({ kind: "error", text: r.error?.trim() || endWord(r.end ?? "failed") });
	for (const a of r?.after ?? []) out.push({ kind: "notice", text: a });
	return out;
}

/**
 * What belongs to each run card in a list of lines, for the Darbs view (WorkStream draws a run's approvals, notices and error itself, from its log or its record):
 * `answerAt` maps the index of a run / pastRun line to the index of its answer bubble, found past the approval and notice lines the history puts in between
 * (the answer sits right after the card only when the run had none of them); `hidden` holds the approval, notice and error lines of a run, which WorkStream already shows.
 * A run ends at the next user line, card, compaction, or a second answer (a plain run that has no card of its own).
 */
export function runSpans(lines: readonly Line[]): { answerAt: Map<number, number>; hidden: Set<number> } {
	const answerAt = new Map<number, number>();
	const hidden = new Set<number>();
	lines.forEach((l, i) => {
		if (l.kind !== "run" && l.kind !== "pastRun") return;
		let answer = -1;
		for (let j = i + 1; j < lines.length; j++) {
			const n = lines[j]!;
			if (n.kind === "user" || n.kind === "run" || n.kind === "pastRun" || n.kind === "compact") break;
			if (n.kind === "assistant") {
				if (answer >= 0) break;
				answer = j;
				answerAt.set(i, j);
			} else if (n.kind === "confirm" || n.kind === "error" || (n.kind === "notice" && !n.app)) hidden.add(j);
		}
	});
	return { answerAt, hidden };
}

/** Messages that streamed in live have no time yet: they get the moment they first showed (the same list comes back when nothing was new). */
export function stamp(ls: Line[], at: string = new Date().toISOString()): Line[] {
	const open = (l: Line) => (l.kind === "user" || l.kind === "assistant" || l.kind === "confirm") && !l.at;
	if (!ls.some(open)) return ls;
	return ls.map((l) => (open(l) ? { ...l, at } : l));
}

// --- what the window knows of a run, and of a message it sent ----------------------------------------------------------------------------

/** One run as the window follows it, from its first event. Kept after its end until the transcript holds its answer. */
export interface LiveRun {
	id: string;
	threadId: string;
	projectId: string | null;
	/** the lines its events made (`apply`): streamed text, approvals, retry and compaction notes, the messages that started or steered it */
	lines: Line[];
	/** text and errors that came after the run's end (the app's revision note, "Revīzija netika fiksēta") */
	lateText: string;
	lateErrors: string[];
	/** when the window first saw it (ISO and ms) */
	startedAt: string;
	startedMs: number;
	/** done / error came, or main said the thread is free */
	ended: boolean;
	/** the store's counter when main said the thread is free (null: not yet) */
	settledSeq: number | null;
}

/** A message sent from this window that the transcript does not hold yet (a queued one is written only when its run starts). `runId`: the run it will have. */
export interface PendingSend {
	runId: string;
	text: string;
	attachments?: ChatAttachmentRef[];
	at: string;
	queued: boolean;
}

/** A line only this window has: the compaction it asked for, until the transcript's own line is read. */
export interface LocalLine {
	line: Line;
	at: string;
}

export interface Composed {
	lines: Line[];
	/** the run the window follows: not ended (Apturēt belongs to it) */
	following: string | null;
	/** a message of this window waits in the queue and its run has not shown a first event */
	queued: boolean;
	/** runs that ended but whose answer the transcript does not hold yet */
	uncovered: string[];
}

/** The lines of a stored entry, drawn once per entry object: a streamed answer composes the chat on every piece of text, and a read of the transcript brings new objects only for what changed. */
const entryLines = new WeakMap<ChatEntry, Line[]>();
const linesOf = (e: ChatEntry): Line[] => {
	let l = entryLines.get(e);
	if (!l) entryLines.set(e, (l = historyLines(e)));
	return l;
};

const normNote = (s: string) => s.replace(/\[lietotne\]/gi, "").replace(/\s+/g, " ").trim();

/** The late lines of a run: the app's notes after its end as notices, its late errors as failed ones. */
export function lateLines(r: Pick<LiveRun, "lateText" | "lateErrors">): Line[] {
	return [...splitNotices(r.lateText).map((text): Line => ({ kind: "notice", text })), ...r.lateErrors.map((text): Line => ({ kind: "notice", text, bad: true }))];
}

/** Does the transcript already hold this run's answer? By the run's id on its record; for a transcript without records (older runs), when it was read after the run was settled and has an answer written since the run began. */
export function isCovered(r: Pick<LiveRun, "id" | "settledSeq" | "startedMs">, entries: readonly ChatEntry[], historySeq: number): boolean {
	if (entries.some((e) => e.run?.runId === r.id)) return true;
	if (r.settledSeq === null || r.settledSeq >= historySeq) return false;
	return entries.some((e) => e.role === "assistant" && e.kind !== "compaction" && Date.parse(e.at) >= r.startedMs - 2000);
}

const entryClass = (e: ChatEntry): "user" | "mail" | "app" => (e.from === "app" ? "app" : e.mail?.length ? "mail" : "user");

/**
 * An entry the transcript wrote in the middle of a run that is still going, before the run has its record: a checked agent's first answer (it has no run) and the
 * app's brief for the fix turn. They belong to the run being drawn (its streamed text holds the first answer), so they are not drawn from the transcript meanwhile.
 */
const writtenMidRun = (e: ChatEntry, sinceMs: number): boolean => !e.run && e.kind !== "compaction" && Date.parse(e.at) >= sinceMs && (e.from === "app" || e.role === "assistant");

/**
 * The user entries at the very end of the transcript (after its last answer) written at or after `sinceMs`, counted by kind. The messages of runs whose answer is not saved
 * yet are exactly these. What a checked agent's run wrote in the middle of itself (its first answer, the app's fix brief) is walked past: the user's message lies before it.
 */
export function trailingUsers(entries: readonly ChatEntry[], sinceMs: number): { user: number; mail: number; app: number } {
	const c = { user: 0, mail: 0, app: 0 };
	for (let i = entries.length - 1; i >= 0; i--) {
		const e = entries[i]!;
		if (Date.parse(e.at) < sinceMs) break;
		if (e.role === "user") c[entryClass(e)]++;
		else if (!writtenMidRun(e, sinceMs)) break;
	}
	return c;
}

const sendLine = (s: PendingSend): Line => ({ kind: "user", text: s.text, ...(s.attachments?.length ? { attachments: s.attachments } : {}), at: s.at });

/**
 * The conversation on screen. The transcript is the base; on top of it, in the order they happened:
 *  - each run whose answer the transcript does not hold yet: the message it was sent for, its card, what it streamed, what the app said after its end;
 *  - each message of this window that has no run yet (waiting in the queue): the message and a card that says so;
 *  - the window's own lines.
 * A message is never drawn twice: the transcript writes a request before the run says anything, so the user entries at its end already hold the first lines of
 * the runs above. They are matched by kind and by order (not by words: sending the same words twice is two messages), and only the lines that are not there yet are added.
 * A run the transcript has answered contributes nothing of its own but the late notes the record does not hold yet.
 */
export function composeChat(inp: { entries: readonly ChatEntry[] | null; historySeq: number; runs: readonly LiveRun[]; sends: readonly PendingSend[]; locals?: readonly LocalLine[] }): Composed {
	const entries = inp.entries ?? [];
	const recordAt = new Map<string, number>();
	entries.forEach((e, i) => e.run && recordAt.set(e.run.runId, i));
	const lateAfter = new Map<number, Line[]>();
	const tail: LiveRun[] = [];
	const covered = new Set<string>();
	for (const r of inp.runs) {
		if (!isCovered(r, entries, inp.historySeq)) {
			tail.push(r);
			continue;
		}
		covered.add(r.id);
		const at = recordAt.get(r.id);
		const rec = at === undefined ? undefined : entries[at]!.run;
		if (at === undefined || !rec) continue;
		const have = (rec.after ?? []).map(normNote);
		const extra = lateLines(r).filter((l) => l.kind === "notice" && !have.some((h) => h.includes(normNote(l.text)) || normNote(l.text).includes(h)));
		if (extra.length) lateAfter.set(at, [...(lateAfter.get(at) ?? []), ...extra]);
	}
	const lines: Line[] = [];
	// while a run is drawn from its own events, what the transcript wrote in the middle of it (a checked agent's first answer, the fix brief) is part of that drawing
	const tailFrom = tail.length ? Math.min(...tail.map((r) => r.startedMs - 2000)) : Infinity;
	entries.forEach((e, i) => {
		if (writtenMidRun(e, tailFrom)) return;
		lines.push(...linesOf(e));
		const extra = lateAfter.get(i);
		if (extra) lines.push(...extra);
	});

	const liveIds = new Set(inp.runs.map((r) => r.id));
	const sends = inp.sends.filter((s) => !recordAt.has(s.runId) && !covered.has(s.runId));
	const sendOf = new Map(sends.map((s) => [s.runId, s]));
	// how many user lines of each kind the transcript already holds for what is drawn below, counting from the oldest such line
	const candidates = [...sends.map((s) => Date.parse(s.at) - 1000), ...tail.filter((r) => r.lines.some((l) => l.kind === "user")).map((r) => r.startedMs - 2000)].filter((n) => !Number.isNaN(n));
	const skip = candidates.length ? trailingUsers(entries, Math.min(...candidates)) : { user: 0, mail: 0, app: 0 };
	const take = (c: "user" | "mail") => (skip[c] > 0 ? (skip[c]--, true) : false);

	const shown = new Set<string>();
	for (const r of tail) {
		const own = sendOf.get(r.id);
		shown.add(r.id);
		const body: Line[] = [];
		if (own && !take("user")) body.push(sendLine(own));
		for (const l of r.lines) {
			if (l.kind === "user" && take(l.mail?.length ? "mail" : "user")) continue;
			body.push(l.kind === "confirm" ? { ...l, runId: r.id } : l);
		}
		body.push(...lateLines(r));
		lines.push(...runLines(r.id, body));
	}
	for (const s of sends) {
		if (shown.has(s.runId) || liveIds.has(s.runId)) continue;
		if (!take("user")) lines.push(sendLine(s));
		lines.push({ kind: "run", runId: s.runId, queued: s.queued });
	}
	for (const l of inp.locals ?? []) {
		// the transcript's own compaction line replaces the local one
		const t = Date.parse(l.at);
		if (l.line.kind === "compact" && entries.some((e) => e.kind === "compaction" && Date.parse(e.at) >= t - 2000)) continue;
		lines.push(l.line);
	}

	const following = inp.runs.find((r) => !r.ended)?.id ?? null;
	const queued = sends.some((s) => s.queued && !liveIds.has(s.runId));
	return { lines, following, queued, uncovered: tail.filter((r) => r.ended).map((r) => r.id) };
}

/** The steps of a run in words, read from its agent log: the run's own tool calls in order, each with its result (a call with no result is one that was cut off). Same words as the live card's lines. */
export function stepsFromLog(log: readonly LogEntry[]): StepRecord[] {
	const results = new Map<string, LogEntry>();
	for (const e of log) if (e.kind === "result" && !e.lane && e.id) results.set(e.id, e);
	const out: StepRecord[] = [];
	for (const e of log) {
		if (e.lane || e.kind !== "tool" || !e.name) continue;
		const r = e.id ? results.get(e.id) : undefined;
		const status: StepRecord["status"] = !r ? "stopped" : r.ok === false ? "failed" : "ok";
		const failure = r?.ok === false && r.text ? r.text.slice(0, STEP_DETAIL_KEEP) : undefined;
		out.push({ label: toolLine(e.name, e.text, () => null).text, tool: e.name, status, ...(r?.ms !== undefined ? { ms: r.ms } : {}), ...(failure ? { detail: failure } : {}) });
		if (out.length >= STEP_RECORD_KEEP) break;
	}
	return out;
}

export { startChatStreams } from "./chat-store";
