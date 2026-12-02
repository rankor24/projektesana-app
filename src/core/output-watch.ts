// The catch-all of the output register (outputs.ts): files an agent made by a route that does not go through an app tool that records
// them — Claude Code's own Write and Bash (the gate sees them as write_file / run_command), run_command, a script it ran, a conversion.
// The run (thread-runner) and its helpers (subagents) list the agent's output folders before such a call and again after it; every new or
// changed file is recorded as an output version, "not filed" (the agent did not say what it is), grouped into a series by its name.
//
// Only the tools that can write any file are watched, and only the folders an agent's own files go to: a Revit edit, a note or a mail
// lists nothing (the 2026-12-02 review: listing on every write call froze the main process), and delivery staging and work\families are
// recorded by the tools that write them. A tool that recorded its file itself is not recorded twice (outputs.ts: same path and bytes).
// Never throws into the tool call: a file it cannot read is skipped.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { isInside } from "./guard.js";
import { isOutputNoise, recordOutputs, type OutputPurpose, type Recorded } from "./outputs.js";
import { inToolScope, type ToolScope } from "./scope.js";
import { ProjectStore } from "./store.js";

/** The folders of the data folder an agent's own files land in. */
export const OUTPUT_ROOTS = ["exports", join("work", "agent"), join("work", "checks")] as const;
/** The tools (as the gate names them: Claude Code's Bash is run_command, its Write and Edit are write_file and edit_file) that can write any file. */
export const WATCHED_TOOLS: ReadonlySet<string> = new Set(["run_command", "write_file", "edit_file", "copy_file", "move_file", "convert_file", "archive_extract"]);
/** A listing stops after this many files and then counts as unknown: a folder that big is not an agent's output, and the call must not wait on it. */
const MAX_FILES = 20_000;

export interface Listing {
	files: Map<string, string>;
	/** the listing stopped at MAX_FILES: no diff is made from it (a cut-off that moves would make old files look new) */
	truncated: boolean;
}

/** Every file below the output folders (and the extra folders given, e.g. the old agent-work folder): absolute path → "size:mtime". */
export function snapshotOutputs(store: ProjectStore, extra: string[] = []): Listing {
	const files = new Map<string, string>();
	let truncated = false;
	const walk = (dir: string, depth: number) => {
		if (truncated || depth > 8 || !existsSync(dir)) return;
		let entries;
		try {
			entries = readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const d of entries) {
			const full = join(dir, d.name);
			if (d.isDirectory()) {
				if (!isOutputNoise(join(d.name, "x"))) walk(full, depth + 1);
			} else if (d.isFile()) {
				if (files.size >= MAX_FILES) {
					truncated = true;
					return;
				}
				try {
					const s = statSync(full);
					files.set(full, `${s.size}:${Math.round(s.mtimeMs)}`);
				} catch {
					// gone between the listing and the stat
				}
			}
		}
	};
	for (const r of OUTPUT_ROOTS) walk(join(store.dir, r), 0);
	for (const e of extra) walk(e, 0);
	return { files, truncated };
}

/** New and changed files between two listings, noise left out; nothing when either listing was cut off. */
export function diffOutputs(before: Listing, after: Listing, base: string): string[] {
	if (before.truncated || after.truncated) return [];
	const out: string[] = [];
	for (const [p, sig] of after.files) {
		if (before.files.get(p) === sig) continue;
		const rel = isInside(p, base) ? relative(base, p) : p;
		if (!isOutputNoise(rel)) out.push(p);
	}
	return out;
}

/** What a file is by where it sits: a check (work\checks\<topic>), a set (exports), else the agent's own work. */
export function purposeOf(store: ProjectStore, abs: string): { purpose: OutputPurpose; topic?: string } {
	const rel = isInside(abs, store.dir) ? relative(store.dir, abs).split(/[\\/]/) : [];
	if (rel[0] === "work" && rel[1] === "checks" && rel.length > 3) return { purpose: "check", topic: rel[2] };
	if (rel[0] === "exports") return { purpose: "set" };
	return { purpose: "work" };
}

/** Records the files a call made or changed, in one write. Never throws: the catch-all never fails the call it watched. */
export function recordFound(store: ProjectStore, files: string[]): Recorded[] {
	try {
		return recordOutputs(store, files.map((f) => ({ abs: f, info: { ...purposeOf(store, f), filed: false } }))).recorded;
	} catch {
		return [];
	}
}

/**
 * The watch of one run (or one helper lane): `before` lists the output folders for a call of a watched tool, `after` records what the
 * call made under the run's scope. Calls of other tools cost nothing.
 */
export function outputWatch(o: { projectsDir: string; projectId: string | null; legacyDirs?: string[]; scope: Omit<ToolScope, "tool"> }) {
	const pending = new Map<string, { tool: string; store: ProjectStore; before: Listing }>();
	return {
		before(callId: string, tool: string): void {
			if (!o.projectId || !WATCHED_TOOLS.has(tool)) return;
			try {
				const store = ProjectStore.load(o.projectsDir, o.projectId);
				pending.set(callId, { tool, store, before: snapshotOutputs(store, o.legacyDirs) });
			} catch {
				// no data folder yet: nothing to record into
			}
		},
		after(callId: string): Recorded[] {
			const w = pending.get(callId);
			if (!w) return [];
			pending.delete(callId);
			try {
				const found = diffOutputs(w.before, snapshotOutputs(w.store, o.legacyDirs), w.store.dir);
				return found.length ? inToolScope({ ...o.scope, tool: w.tool }, () => recordFound(w.store, found)) : [];
			} catch {
				return [];
			}
		},
	};
}
