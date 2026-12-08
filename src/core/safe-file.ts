// Durable small files for the app data folder (settings.json, projects.json): a write replaces the file whole through a
// temp file and keeps the previous version as <file>.bak; a read falls back to that .bak when the file is missing its
// content or damaged. Without this, one half-written file read as "empty" and the next save wrote the empty state over
// everything. snapshotAppData() also backs up into backups/: the small files that cannot be rebuilt as a dated copy per start (last 15),
// and the records of the work (projects, library, threads, chat: findings, tasks, notes, chat history) as one compressed zip
// per day (last 5). Models, drawings and other files are not backed up: the originals are in the office folders and the
// project's own folder holds the working copies (until 2.42.0: the old mirror of everything reached 7 GB on C:, 5 GB of it Revit's
// numbered backups it never dropped).
import { zipSync, type Zippable } from "fflate";
import { execFile } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";

export function writeAtomic(file: string, text: string): void {
	mkdirSync(dirname(file), { recursive: true });
	const tmp = `${file}.tmp`;
	writeFileSync(tmp, text, "utf8");
	if (existsSync(file)) {
		try {
			copyFileSync(file, `${file}.bak`);
		} catch {
			// a missing backup must not stop the save
		}
	}
	renameSync(tmp, file);
}

/** Parsed JSON from the file, else from its .bak, else null. `ok` rejects a value of the wrong shape. */
export function readJson<T>(file: string, ok: (v: unknown) => boolean = () => true): T | null {
	for (const f of [file, `${file}.bak`]) {
		if (!existsSync(f)) continue;
		try {
			const v = JSON.parse(readFileSync(f, "utf8")) as unknown;
			if (ok(v)) return v as T;
		} catch {
			// try the next one
		}
	}
	return null;
}

/** Small files that cannot be rebuilt: a dated copy per start. Relative to the app data folder. */
const KEEP = ["settings.json", "projects.json", "layout.json", "agents.json", "pi-credentials.bin", "keys", join("chromium", "Local State")];
const KEEP_COUNT = 15;
/** The work whose records go into the daily zip. */
const STATE = ["projects", "library", "threads", "chat"];
/** What a record is: everything else (models, IFC, PDF, pictures) stays out. */
const RECORD = new Set([".json", ".jsonl", ".db", ".db-wal", ".md", ".txt", ".csv"]);
/** Inside projects/<BD>/: working copies, exports and what a scan or a run makes again. */
const HEAVY = new Set(["work", "revisions", "output-blobs", "blobs", "text", "versions", "exports"]);
const KEEP_DAYS = 5;

function collect(dir: string, parts: string[], into: Zippable): void {
	for (const e of readdirSync(join(dir, ...parts), { withFileTypes: true })) {
		const at = [...parts, e.name];
		if (e.isDirectory()) {
			if (!(at[0] === "projects" && at.length === 3 && HEAVY.has(e.name))) collect(dir, at, into);
		} else if (RECORD.has(extname(e.name).toLowerCase())) {
			into[at.join("/")] = readFileSync(join(dir, ...at));
		}
	}
}

/** backups/state-<day>.zip from the first start of the day; older than the last 5 days are removed (files only). */
function zipState(dir: string, root: string, now: Date): string | null {
	const file = join(root, `state-${now.toISOString().slice(0, 10)}.zip`);
	if (existsSync(file)) return file;
	const into: Zippable = {};
	for (const k of STATE) if (existsSync(join(dir, k))) collect(dir, [k], into);
	if (!Object.keys(into).length) return null;
	mkdirSync(root, { recursive: true });
	writeFileSync(`${file}.tmp`, zipSync(into, { level: 6 }));
	renameSync(`${file}.tmp`, file);
	const zips = readdirSync(root).filter((x) => /^state-\d{4}-\d{2}-\d{2}\.zip$/.test(x)).sort();
	for (const old of zips.slice(0, Math.max(0, zips.length - KEEP_DAYS))) rmSync(join(root, old), { force: true });
	return file;
}

/** Backs up the app data folder into backups/ (see the top of this file). Never throws. */
export function snapshotAppData(dir: string, now = new Date()): string | null {
	const root = join(dir, "backups");
	let zipped = false;
	try {
		zipped = zipState(dir, root, now) !== null;
	} catch {
		// the key files below are still copied
	}
	try {
		const have = KEEP.filter((k) => existsSync(join(dir, k)));
		if (!have.length) return zipped ? root : null;
		const to = join(root, now.toISOString().replace(/[:.]/g, "-"));
		for (const k of have) {
			mkdirSync(dirname(join(to, k)), { recursive: true });
			cpSync(join(dir, k), join(to, k), { recursive: true });
		}
		const all = readdirSync(root).filter((x) => /^\d{4}-\d{2}-\d{2}T/.test(x)).sort();
		for (const old of all.slice(0, Math.max(0, all.length - KEEP_COUNT))) rmSync(join(root, old), { recursive: true, force: true });
		return to;
	} catch {
		return null;
	}
}

/** Revit's numbered backup, "Model.0007.rvt" (a leading 0: "Model.2025.rvt" is a name of its own). */
const NUMBERED = /^(.+)\.0\d{3}\.(rvt|rfa|rte)$/i;

/** In every projects/<BD>/work and work/families: of each model's numbered backups only the newest stays (180 MB each; one
 *  model had six). A set whose model is gone is left whole. Revit's own *_backup folders are not entered. Returns the count removed. */
export function trimRevitBackups(projectsDir: string): number {
	let removed = 0;
	const trim = (dir: string) => {
		if (!existsSync(dir)) return;
		const names = readdirSync(dir);
		const have = new Set(names.map((n) => n.toLowerCase()));
		const sets = new Map<string, { file: string; at: number }[]>();
		for (const name of names) {
			const m = NUMBERED.exec(name);
			if (!m) continue;
			const model = `${m[1]}.${m[2]}`.toLowerCase();
			if (!have.has(model)) continue;
			const file = join(dir, name);
			sets.set(model, [...(sets.get(model) ?? []), { file, at: statSync(file).mtimeMs }]);
		}
		for (const set of sets.values()) {
			for (const old of set.sort((a, b) => b.at - a.at).slice(1)) {
				try {
					rmSync(old.file);
					removed++;
				} catch {
					// open somewhere: the next start takes it
				}
			}
		}
	};
	try {
		for (const id of readdirSync(projectsDir)) {
			trim(join(projectsDir, id, "work"));
			trim(join(projectsDir, id, "work", "families"));
		}
	} catch {
		// housekeeping must never stop the app
	}
	return removed;
}

/** Compresses the IFC files under projects/ in place (NTFS LZX: a 74 MB revision takes 16 MB). They open as before; an
 *  already compressed one is skipped by Windows. Runs on its own, does not delay the start. */
export function compressIfc(projectsDir: string): void {
	if (process.platform !== "win32" || !existsSync(projectsDir)) return;
	execFile("compact.exe", ["/c", "/exe:lzx", "/i", "/q", `/s:${projectsDir}`, "*.ifc"], { windowsHide: true }, () => {});
}
