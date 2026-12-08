// Everything the agent or the app outputs, with every version (design docs/superpowers/specs/2026-12-02-output-versioning-design.md).
//
// Why in code and not in the agents' prompt: an agent asked to "keep versions" made up its own names (chk_1st_v1 … v4) in one flat
// exports folder, and nothing in the app knew those four files were the same thing. Here the folder and the name come from the app,
// and every version is one row of outputs.json:
//   a real set (deliverable)  → exports\<STAGE>\<YYMMDD>_<HHMM>\<set>\   one PDF per sheet or view
//   an agent's own check      → work\checks\<topic>\<name>_v<N>.<ext>   versions of one item, out of exports\
//   an agent's own file       → work\agent\
// A version is recorded only when its bytes differ from the series' latest, and its bytes are COPIED to output-blobs\<sha>.<ext>, so the
// file can be overwritten, moved or removed later and the version stays. A copy, not a hard link: write_file overwrites in place, and
// a hard-linked "frozen" copy would change with it. output-blobs\ is not in the backup zip (core/safe-file.ts): it lives in the project's data folder only.
// outputs.json is a meta file: each change of it is also kept under versions\ like the rest of the app's data.
import { createHash } from "node:crypto";
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readdirSync, readSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { seriesKey } from "../shared/drawing-sets.js";
import { checkWrite, isInside } from "./guard.js";
import { newId } from "./model.js";
import { currentScope } from "./scope.js";
import type { ProjectStore } from "./store.js";

export type OutputPurpose = "set" | "check" | "work";

export interface OutputVersion {
	v: number;
	at: string;
	sha256: string;
	size: number;
	/** where the file was written, relative to the project's data folder (or absolute when it is outside it) */
	path: string;
	/** the kept copy, relative to the data folder; null when the file was too big to copy */
	blob: string | null;
	run: string | null;
	tool: string | null;
	agent: string | null;
	thread: string | null;
	/** who: "agent", "user" or "app" */
	by: string;
	note?: string;
	/** false = the catch-all found it (a shell command, Claude Code's Write…): the agent did not say what it is */
	filed: boolean;
	/** the files of one export share a batch (the sheets of one set) */
	batch?: string;
}

export interface OutputSeries {
	id: string;
	key: string;
	title: string;
	purpose: OutputPurpose;
	ext: string;
	stage?: string;
	set?: string;
	topic?: string;
	versions: OutputVersion[];
}

export interface RecordInfo {
	purpose: OutputPurpose;
	/** the series key; omitted = from the file name (outputSeriesKey) under its folder */
	key?: string;
	title?: string;
	stage?: string;
	set?: string;
	topic?: string;
	note?: string;
	filed: boolean;
	batch?: string;
	by?: string;
}

export interface Recorded {
	series: OutputSeries;
	version: OutputVersion;
	previous: OutputVersion | null;
	/** false = the same bytes were already the series' latest (nothing new was kept) */
	added: boolean;
}

const META = "outputs";
export const BLOBS = "output-blobs";
/** A file bigger than this is recorded (sha, size, path) but not copied: an IFC of several GB would double the disk use on every export. */
export const MAX_COPY_BYTES = 300 * 1024 * 1024;

export const listOutputs = (store: ProjectStore): OutputSeries[] => store.readMeta<OutputSeries[]>(META, []);

const extOf = (name: string) => extname(name).slice(1).toLowerCase();
const stemOf = (name: string) => basename(name).replace(/\.[^.]+$/, "");

/** A name safe for a folder or file: no diacritics, no characters Windows refuses, no trailing dots or spaces. */
export function safePart(s: string, fallback = "x"): string {
	const t = s
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_")
		.replace(/\s+/g, " ")
		.trim()
		.replace(/[. ]+$/, "")
		.slice(0, 80);
	return t || fallback;
}

/**
 * The series a file belongs to by its name: the stem without a timestamp or date suffix and without the office revision suffix,
 * lower-cased, plus the extension. "chk_1st_v3_202612011105.pdf" → "chk_1st.pdf"; "BD436_AR-2_Plani_202612011130.pdf" → "bd436_ar-2_plani.pdf".
 */
export function outputSeriesKey(fileName: string): string {
	let s = stemOf(fileName);
	// timestamps the app and agents append: _202612011105, _20261201, _261201, _2026-12-01, _2026-12-01T11-05, " 2026-12-01 11.05"
	for (let i = 0; i < 3; i++) s = s.replace(/[ _-](?:\d{12,14}|\d{8}|\d{6}|\d{4}-\d{2}-\d{2}(?:[T _]\d{2}[-.:]?\d{2}(?:[-.:]?\d{2})?)?)$/i, "");
	return `${seriesKey(s)}.${extOf(fileName)}`;
}

/** The stage folder: the one the caller names, else the kind of the open delivery draft, else of the latest delivery, else WIP. */
export function stageFolder(store: ProjectStore, explicit?: string | null): string {
	if (explicit?.trim()) return safePart(explicit.trim().toUpperCase(), "WIP");
	const ds = store.read("deliveries");
	const kind = (k: string) => (k === "custom" || k === "STARP" ? null : k);
	const open = ds.filter((d) => d.draft && !d.draft.copiedTo && !d.sent).sort((a, b) => b.draft!.startedAt.localeCompare(a.draft!.startedAt))[0];
	if (open && kind(open.kind)) return open.kind;
	const last = ds
		.filter((d) => kind(d.kind) && (d.submittedDate || d.draft?.date || d.plannedDate))
		.sort((a, b) => (b.submittedDate ?? b.draft?.date ?? b.plannedDate ?? "").localeCompare(a.submittedDate ?? a.draft?.date ?? a.plannedDate ?? ""))[0];
	return last ? last.kind : "WIP";
}

const two = (n: number) => String(n).padStart(2, "0");
/** Local time: the folder names are what Boris reads in Explorer. */
export const stampFolder = (at = new Date()) => `${String(at.getFullYear()).slice(2)}${two(at.getMonth() + 1)}${two(at.getDate())}_${two(at.getHours())}${two(at.getMinutes())}`;

/** The folder an output goes to (created, inside the data folder only). */
export function outputDir(store: ProjectStore, o: { purpose: OutputPurpose; stage?: string | null; set?: string | null; topic?: string | null; at?: Date }): string {
	const dir =
		o.purpose === "set"
			? join(store.dir, "exports", stageFolder(store, o.stage), stampFolder(o.at), safePart(o.set ?? "", "eksports"))
			: o.purpose === "check"
				? join(store.dir, "work", "checks", safePart(o.topic ?? "", "parbaude"))
				: join(store.dir, "work", "agent");
	const g = checkWrite(store.guard, dir);
	if (!g.ok) throw new Error(g.reason);
	mkdirSync(g.path, { recursive: true });
	return g.path;
}

/** The next free "<name>_v<N>.<ext>" of a check folder: N is one more than the highest there. */
export function nextCheckName(dir: string, name: string, ext: string): { file: string; v: number } {
	const base = safePart(name, "parbaude").replace(/[ _-]v\d{1,3}$/i, "");
	const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}_v(\\d+)\\.${ext}$`, "i");
	let top = 0;
	if (existsSync(dir)) for (const n of readdirSync(dir)) top = Math.max(top, Number(re.exec(n)?.[1] ?? 0));
	return { file: join(dir, `${base}_v${top + 1}.${ext}`), v: top + 1 };
}

/** A free name in a folder: "name.ext", else "name (2).ext", … Never over a file. */
export function freeName(dir: string, name: string): string {
	const ext = extname(name);
	const stem = name.slice(0, name.length - ext.length);
	let p = join(dir, name);
	for (let n = 2; existsSync(p); n++) p = join(dir, `${stem} (${n})${ext}`);
	return p;
}

/** Files the catch-all never records: temp and lock files, Revit models and their backups, the app's own bookkeeping. */
export function isOutputNoise(rel: string): boolean {
	const parts = rel.split(/[\\/]/);
	const name = parts[parts.length - 1] ?? "";
	if (parts.some((p) => /^(checkpoints|versions|output-blobs|blobs|text|backups|tmp-word|\.git|node_modules|__pycache__)$/i.test(p) || p.endsWith("_backup"))) return true;
	if (/^(~\$|~edit_|\.)/.test(name)) return true;
	if (/\.(tmp|temp|part|crdownload|lock|lck|log|bak|pyc|rvt|rws|slog|dat)$/i.test(name)) return true;
	if (/\.\d{4}\.(rvt|rfa|rte)$/i.test(name)) return true; // Revit's own numbered backups
	if (/\.\d+\.tmp$/i.test(name)) return true; // the store's atomic writes
	return false;
}

/** sha256 of a file read in 4 MB chunks: an IFC of several GB never sits in memory (readFileSync throws over 2 GB). */
export function sha256Of(file: string): string {
	const h = createHash("sha256");
	const fd = openSync(file, "r");
	try {
		const buf = Buffer.allocUnsafe(4 << 20);
		for (let n = readSync(fd, buf, 0, buf.length, null); n > 0; n = readSync(fd, buf, 0, buf.length, null)) h.update(buf.subarray(0, n));
	} finally {
		closeSync(fd);
	}
	return h.digest("hex");
}

const relOf = (store: ProjectStore, abs: string) => (isInside(abs, store.dir) ? relative(store.dir, abs) : abs);

/** The folder part a catch-all key groups by: exports\<stage>\<stamp>\<set> → exports\<set>, else the folder itself. */
function folderKey(rel: string): string {
	const parts = rel.split(/[\\/]/).slice(0, -1);
	if (parts[0] === "exports" && parts.length >= 4 && /^\d{6}_\d{4}$/.test(parts[2])) return ["exports", ...parts.slice(3)].join("/");
	return parts.join("/");
}

/**
 * The key of a file by where it is and its name without timestamp or revision. A file of work\checks\<topic> has the same key the
 * check exports and file_output give it ("check:<topic>/<name>"), so a check made by a script and one made by a tool are one series.
 */
export const autoKey = (store: ProjectStore, abs: string) => {
	const rel = relOf(store, abs);
	const parts = rel.split(/[\\/]/);
	if (parts[0] === "work" && parts[1] === "checks" && parts.length > 3) return `check:${parts[2].toLowerCase()}/${outputSeriesKey(basename(abs))}`;
	const f = folderKey(rel);
	return `auto:${f ? `${f.toLowerCase().replace(/\\/g, "/")}/` : ""}${outputSeriesKey(basename(abs))}`;
};

// ---- the register's lock: the main process (the catch-all, the user's clicks) and the tools server (an agent's exports) both write it ----

const LOCK = "outputs.lock";
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Runs a read-modify-write of outputs.json alone: a lock file made with "wx", waited for up to 10 s, taken over when older than 30 s. */
function withLock<T>(store: ProjectStore, fn: () => T): T {
	const p = join(store.dir, LOCK);
	const until = Date.now() + 10_000;
	for (;;) {
		try {
			closeSync(openSync(p, "wx"));
			break;
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
			try {
				if (Date.now() - statSync(p).mtimeMs > 30_000) {
					unlinkSync(p); // left by a process that died mid-write
					continue;
				}
			} catch {
				continue; // released between the open and the stat
			}
			if (Date.now() > until) throw new Error("Izvažu reģistrs ir aizņemts (outputs.lock).");
			pause(25);
		}
	}
	try {
		return fn();
	} finally {
		try {
			unlinkSync(p);
		} catch {
			// already gone
		}
	}
}

interface Prepared {
	file: string;
	rel: string;
	size: number;
	sha256: string;
	ext: string;
	blob: string | null;
	info: RecordInfo;
}

/**
 * Outside the lock: the content's hash and the kept copy. The file is hashed first (streamed); content already kept is not copied again (a
 * repeat of the same bytes costs one read, not a copy of up to 300 MB). A new content is copied and the COPY is hashed again, so a file that
 * changed meanwhile is kept under its copy's own name. A copy that fails leaves no .part behind.
 */
function prepare(store: ProjectStore, abs: string, info: RecordInfo, maxCopyBytes: number): Prepared {
	const file = resolve(abs);
	if (!existsSync(file) || !statSync(file).isFile()) throw new Error(`Faila nav: ${file}`);
	const ext = extOf(file);
	const rel = relOf(store, file);
	const size = statSync(file).size;
	const first = sha256Of(file);
	if (size > maxCopyBytes) return { file, rel, size, sha256: first, ext, blob: null, info };
	const dir = join(store.dir, BLOBS);
	const nameOf = (sha: string) => `${sha}${ext ? `.${ext}` : ""}`;
	if (existsSync(join(dir, nameOf(first)))) return { file, rel, size, sha256: first, ext, blob: join(BLOBS, nameOf(first)), info };
	const g = checkWrite(store.guard, dir);
	if (!g.ok) throw new Error(g.reason);
	mkdirSync(dir, { recursive: true });
	const tmp = join(dir, `${newId("tmp")}.part`);
	try {
		copyFileSync(file, tmp);
		const sha256 = sha256Of(tmp);
		const name = nameOf(sha256);
		if (!existsSync(join(dir, name))) renameSync(tmp, join(dir, name));
		return { file, rel, size: statSync(join(dir, name)).size, sha256, ext, blob: join(BLOBS, name), info };
	} finally {
		if (existsSync(tmp)) unlinkSync(tmp);
	}
}

/** Inside the lock: the prepared file as the next version of its series, or the version it already is. */
function apply(store: ProjectStore, all: OutputSeries[], p: Prepared, sc: ReturnType<typeof currentScope>): Recorded {
	const { info } = p;
	// already recorded: the same path with the same bytes as a series' latest (a tool's own record seen again by the catch-all, two parallel calls).
	// Only the latest counts: a file put back to an older content is a new version.
	for (const s of all) {
		const hit = s.versions[s.versions.length - 1];
		if (hit && hit.path === p.rel && hit.sha256 === p.sha256) return { series: s, version: hit, previous: s.versions[s.versions.length - 2] ?? null, added: false };
	}
	// the catch-all's find with the content of an output already recorded is a copy of it (a "name (2).pdf"), not a new output
	// (not for an empty file: every empty file has the same hash, and two of them are not copies of each other)
	if (!info.filed && p.size > 0) {
		const known = all.find((s) => s.versions[s.versions.length - 1]?.sha256 === p.sha256);
		if (known) return { series: known, version: known.versions[known.versions.length - 1], previous: known.versions[known.versions.length - 2] ?? null, added: false };
	}
	const key = info.key ?? autoKey(store, p.file);
	let series = all.find((s) => s.key === key);
	const latest = series?.versions[series.versions.length - 1] ?? null;
	if (series && latest && latest.sha256 === p.sha256) return { series, version: latest, previous: series.versions[series.versions.length - 2] ?? null, added: false };
	const version: OutputVersion = {
		v: (latest?.v ?? 0) + 1,
		at: new Date().toISOString(),
		sha256: p.sha256,
		size: p.size,
		path: p.rel,
		blob: p.blob,
		run: sc?.run ?? null,
		tool: sc?.tool ?? null,
		agent: sc?.agent ?? null,
		thread: sc?.thread ?? null,
		by: info.by ?? (sc ? "agent" : "app"),
		...(info.note ? { note: info.note.slice(0, 500) } : {}),
		filed: info.filed,
		...(info.batch ? { batch: info.batch } : {}),
	};
	if (!series) {
		series = {
			id: newId("out"),
			key,
			title: info.title ?? stemOf(p.file),
			purpose: info.purpose,
			ext: p.ext,
			...(info.stage ? { stage: info.stage } : {}),
			...(info.set ? { set: info.set } : {}),
			...(info.topic ? { topic: info.topic } : {}),
			versions: [],
		};
		all.push(series);
	} else if (info.filed) {
		// a filed record says what the series is; the catch-all's guess gives way to it
		series.purpose = info.purpose;
		if (info.title) series.title = info.title;
		if (info.stage) series.stage = info.stage;
		if (info.set) series.set = info.set;
		if (info.topic) series.topic = info.topic;
	}
	series.versions.push(version);
	return { series, version, previous: latest, added: true };
}

/**
 * Records files as versions of their series, with ONE write of the register for all of them (a 200-sheet set is one write, not 200).
 * A file that cannot be read or copied is left out (`failed` says which and why); the others are recorded.
 */
export function recordOutputs(store: ProjectStore, items: { abs: string; info: RecordInfo }[], opts: { maxCopyBytes?: number } = {}): { recorded: Recorded[]; failed: { abs: string; reason: string }[] } {
	const failed: { abs: string; reason: string }[] = [];
	const ready: Prepared[] = [];
	for (const it of items) {
		try {
			ready.push(prepare(store, it.abs, it.info, opts.maxCopyBytes ?? MAX_COPY_BYTES));
		} catch (e) {
			failed.push({ abs: it.abs, reason: (e as Error).message });
		}
	}
	if (!ready.length) return { recorded: [], failed };
	const sc = currentScope();
	const recorded = withLock(store, () => {
		// read inside the lock: the other process may have written since this one's last look
		const all = listOutputs(store);
		const out = ready.map((p) => apply(store, all, p, sc));
		const added = out.filter((r) => r.added);
		if (added.length) store.writeMeta(META, all, { kind: "output.recorded", by: added[0].version.by, data: { count: added.length, series: [...new Set(added.map((r) => r.series.id))].slice(0, 20), filed: added.some((r) => r.version.filed) } });
		return out;
	});
	return { recorded, failed };
}

/**
 * Records a file as the next version of its series. Same bytes as the series' latest → nothing new (added: false). The same file and
 * bytes recorded by two parallel tool calls (or by the tool and the catch-all) → recorded once. Throws when the file cannot be recorded.
 */
export function recordOutput(store: ProjectStore, abs: string, info: RecordInfo, opts: { maxCopyBytes?: number } = {}): Recorded {
	const r = recordOutputs(store, [{ abs, info }], opts);
	if (!r.recorded.length) throw new Error(r.failed[0]?.reason ?? `Neizdevās ierakstīt ${abs}`);
	return r.recorded[0];
}

/** Records the files of one export (the sheets of a set) under one batch and one write. Files that are not there are skipped; never throws. */
export function recordBatch(store: ProjectStore, files: { abs: string; info: Omit<RecordInfo, "batch"> }[]): Recorded[] {
	const batch = newId("b");
	try {
		return recordOutputs(store, files.filter((f) => existsSync(f.abs)).map((f) => ({ abs: f.abs, info: { ...f.info, batch } }))).recorded;
	} catch {
		return []; // the lock was not free in time: the export stands, the catch-all may still find the files
	}
}

/** Where a file of a set goes and its series key: exports\<STAGE>\<YYMMDD>_<HHMM>\<set>\<name>.<ext> (a free name), key "set:<set>/<name>.<ext>". */
export function setFile(store: ProjectStore, o: { set: string; name: string; ext: string; stage?: string | null; at?: Date }): { path: string; key: string } {
	const dir = outputDir(store, { purpose: "set", stage: o.stage, set: o.set, at: o.at });
	const file = `${safePart(o.name, "fails")}.${o.ext}`;
	return { path: freeName(dir, file), key: `set:${safePart(o.set, "eksports").toLowerCase()}/${outputSeriesKey(file)}` };
}

/** Writes a file of a set (a BCF, a room table, a report) into its folder and records it as the next version. Only the write can throw: a register
 *  that cannot record leaves `recorded` null and the file stands. */
export function saveSetFile(store: ProjectStore, o: { set: string; name: string; ext: string; bytes: string | Uint8Array; stage?: string | null; note?: string; by?: string; title?: string; key?: string }): { path: string; recorded: Recorded | null } {
	const { path, key: own } = setFile(store, o);
	const g = checkWrite(store.guard, path);
	if (!g.ok) throw new Error(g.reason);
	writeFileSync(g.path, o.bytes);
	try {
		return { path: g.path, recorded: recordOutput(store, g.path, { purpose: "set", key: o.key ?? own, set: o.set, stage: stageFolder(store, o.stage), title: o.title ?? o.name, note: o.note, filed: true, by: o.by }) };
	} catch {
		return { path: g.path, recorded: null };
	}
}

/** A short, model-readable line for a tool's result: "v3 of chk_1st (previous v2: work\checks\…)". */
export function versionLine(r: Recorded): string {
	const prev = r.previous ? ` (iepriekšējā v${r.previous.v}: ${r.previous.path})` : " (pirmā versija)";
	return `${r.series.title}: v${r.version.v}${r.added ? "" : " — tie paši baiti kā iepriekšējā, jauna versija nav"}${r.added ? prev : ""}`;
}

/** Records a file a tool made and gives the line for its result; never throws (a tool's own result matters more than the register). */
export function tryRecord(store: ProjectStore | null, abs: string, info: RecordInfo): string {
	if (!store) return "";
	try {
		return ` [${versionLine(recordOutput(store, abs, info))}]`;
	} catch {
		return "";
	}
}

/** The compare ref of a kept version: "out:<sha>.<ext>" (compare.ts reads it from output-blobs). */
export const outRef = (v: OutputVersion): string | null => (v.blob ? `out:${basename(v.blob)}` : null);

/** The file behind an "out:" ref, checked: only a name of output-blobs, never a path. */
export function outRefPath(store: ProjectStore, ref: string): string {
	const name = ref.slice(4);
	if (!/^[0-9a-f]{64}(\.[a-z0-9]{1,10})?$/.test(name)) throw new Error("Nederīga atsauce.");
	const p = join(store.dir, BLOBS, name);
	if (!existsSync(p)) throw new Error(`Versijas kopija nav atrasta: ${name}`);
	return p;
}

/** Path separators as Windows writes them, for messages. */
export const shown = (p: string) => p.split(/[\\/]/).join(sep);
