// Waits: an agent comes back to its own conversation, at a time it chose or once something happens (a file appears or changes, a program
// starts or closes, another agent finishes). The records are one file for the whole app, <appDir>/waits.json, written by the agent's
// check_back tool and read by the main process's timer (main/waits-scheduler.ts), the same split as the routines.
//
// Ported in idea from OpenMausBot (Apache-2.0): server/host/check-backs.ts (a record starts at most once; time missed while the app was
// closed runs once, late), server/waits.ts and server/wait-probes.ts (the conditions, the limits, "already met sets nothing up").
// Not taken: waits on a web page (url_contains): the app does not fetch addresses on its own; the agent can check back at a time instead.
import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { randomUUID } from "node:crypto";
import { DEFAULT_TZ, wallText } from "./cron.js";
import { readTiming } from "./routines.js";
import { readJson, writeAtomic } from "./safe-file.js";
import type { WaitRow } from "../shared/routine-types.js";

export const WAIT_LIMITS = { perAgent: 10, total: 50, wakesPerThreadDay: 20, hoursDefault: 24, hoursMax: 168, aheadDays: 90 };

export const WAIT_CONDITIONS = ["file_exists", "file_missing", "file_changed", "process_running", "process_gone", "agent_idle"] as const;
export type WaitCondition = (typeof WAIT_CONDITIONS)[number];

export interface Stamp {
	size: number;
	mtimeMs: number;
}

export interface Wait {
	id: string;
	projectId: string | null;
	/** the conversation that is woken */
	threadId: string;
	agent: string;
	/** what to check when it wakes, in the agent's own words */
	note: string;
	kind: "time" | WaitCondition;
	/** the file's full path, the program's name or the agent's id */
	target?: string;
	/** file_changed: the file as it was when the wait was made (null = it was not there) */
	before?: Stamp | null;
	createdAt: number;
	/** time: when it fires; a condition: when it is given up */
	at: number;
	/** the tool ceiling the run that made it worked under: the woken run stays under it */
	level?: "run" | "confirm";
	/** decided and saved first; the run may start later (the conversation is busy, the agent is paused) */
	ending?: "met" | "expired";
	endedAt?: number;
	retryAt?: number;
}

export interface WaitFile {
	waits: Wait[];
	/** runs this file has started, kept a day: the limit on an agent that keeps waking itself */
	wakes: { threadId: string; at: number }[];
}

export interface WaitProbes {
	stamp(path: string): Promise<Stamp | null>;
	/** lower-case image names of the running programs ("revit.exe") */
	processes(): Promise<string[]>;
	agentBusy(projectId: string | null, agent: string): boolean;
}

export const waitsFile = (appDir: string): string => join(appDir, "waits.json");

export function readWaits(file: string): WaitFile {
	const v = readJson<WaitFile>(file, (x) => !!x && Array.isArray((x as WaitFile).waits));
	return {
		waits: (v?.waits ?? []).filter((w) => w && typeof w.id === "string" && typeof w.threadId === "string" && typeof w.at === "number"),
		wakes: Array.isArray(v?.wakes) ? v.wakes : [],
	};
}

export function updateWaits<T>(file: string, fn: (f: WaitFile) => T): T {
	const f = readWaits(file);
	const out = fn(f);
	writeAtomic(file, JSON.stringify(f, null, 1));
	return out;
}

export const systemProbes = (agentBusy: WaitProbes["agentBusy"]): WaitProbes => ({
	stamp: async (path) => {
		try {
			const s = await stat(path);
			return { size: s.size, mtimeMs: s.mtimeMs };
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
			throw e;
		}
	},
	processes: () =>
		new Promise((resolve, reject) => {
			execFile("tasklist", ["/FO", "CSV", "/NH"], { windowsHide: true, maxBuffer: 4_000_000 }, (err, out) => {
				if (err) return reject(err);
				resolve([...String(out).matchAll(/^"([^"]+)"/gm)].map((m) => m[1].toLowerCase()));
			});
		}),
	agentBusy,
});

const programName = (s: string): string => {
	const n = s.trim().toLowerCase();
	return n.endsWith(".exe") ? n : `${n}.exe`;
};

/** Is the condition met now? A probe that fails (a network drive that is away) counts as not yet. */
async function met(w: Pick<Wait, "kind" | "target" | "before" | "projectId">, p: WaitProbes): Promise<boolean> {
	const target = w.target ?? "";
	try {
		if (w.kind === "agent_idle") return !p.agentBusy(w.projectId, target);
		if (w.kind === "process_running" || w.kind === "process_gone") return (await p.processes()).includes(programName(target)) === (w.kind === "process_running");
		const now = await p.stamp(target);
		if (w.kind === "file_exists") return !!now;
		if (w.kind === "file_missing") return !now;
		// file_changed: a file that appeared counts, one that went away does not (an export that is being replaced)
		return !!now && (!w.before || now.size !== w.before.size || now.mtimeMs !== w.before.mtimeMs);
	} catch {
		return false;
	}
}

export async function checkWait(w: Wait, p: WaitProbes, now: number): Promise<Wait["ending"] | null> {
	if (w.kind === "time") return now >= w.at ? "met" : null;
	if (await met(w, p)) return "met";
	return now >= w.at ? "expired" : null;
}

const CONDITION_TEXT: Record<WaitCondition, (target: string) => string> = {
	file_exists: (t) => `kad parādās fails ${t}`,
	file_missing: (t) => `kad pazūd fails ${t}`,
	file_changed: (t) => `kad mainās fails ${t}`,
	process_running: (t) => `kad darbojas programma ${t}`,
	process_gone: (t) => `kad aizveras programma ${t}`,
	agent_idle: (t) => `kad aģents ${t.toUpperCase()} pabeidz darbu`,
};

export const describeWait = (w: Pick<Wait, "kind" | "target" | "at">): string => (w.kind === "time" ? wallText(w.at, DEFAULT_TZ) : CONDITION_TEXT[w.kind](w.target ?? ""));

export const waitRow = (w: Wait): WaitRow => ({
	id: w.id,
	projectId: w.projectId,
	threadId: w.threadId,
	agent: w.agent,
	note: w.note,
	what: describeWait(w),
	...(w.kind === "time" ? {} : { until: wallText(w.at, DEFAULT_TZ) }),
});

export interface NewWait {
	projectId: string | null;
	threadId: string;
	agent: string;
	note: string;
	when?: string;
	until?: string;
	target?: string;
	hours?: number;
	level?: "run" | "confirm";
}

/** Checks and stores a wait. A condition that holds already stores nothing and says so. Throws the reason in Latvian. */
export async function createWait(file: string, input: NewWait, p: WaitProbes, now = Date.now()): Promise<{ wait: Wait } | { already: string }> {
	const note = input.note.trim().slice(0, 1000);
	if (!note) throw new Error("Trūkst note: ko pārbaudīt, kad atgriezies.");
	if (!!input.when?.trim() === !!input.until?.trim()) throw new Error("Norādi tieši vienu: when (laiks) vai until (notikums).");
	const base = { id: `g-${randomUUID().slice(0, 8)}`, projectId: input.projectId, threadId: input.threadId, agent: input.agent, note, createdAt: now, ...(input.level ? { level: input.level } : {}) };
	let wait: Wait;
	if (input.when?.trim()) {
		const t = readTiming(input.when, DEFAULT_TZ, now);
		if (!t.cron.startsWith("@once")) throw new Error("Atgriešanās ir vienreizēja («pēc 2 stundām», «rīt 9:00»). Regulāram darbam ir rutīna (routine_create).");
		const at = t.next[0];
		if (at === undefined || at <= now) throw new Error("Šis laiks jau ir pagājis.");
		if (at - now > WAIT_LIMITS.aheadDays * 86_400_000) throw new Error(`Tālāk par ${WAIT_LIMITS.aheadDays} dienām atgriešanos neliek.`);
		wait = { ...base, kind: "time", at };
	} else {
		const kind = input.until!.trim() as WaitCondition;
		if (!WAIT_CONDITIONS.includes(kind)) throw new Error(`until ir viens no: ${WAIT_CONDITIONS.join(", ")}.`);
		const target = (input.target ?? "").trim();
		if (!target) throw new Error("Trūkst target: faila pilnais ceļš, programmas nosaukums vai aģenta id.");
		if (kind.startsWith("file_") && !isAbsolute(target)) throw new Error("Faila ceļam jābūt pilnam (piemēram E:\\...\\modelis.ifc).");
		if (kind === "agent_idle" && target === input.agent) throw new Error("Sevi sagaidīt nevar.");
		const hours = Math.min(Math.max(input.hours ?? WAIT_LIMITS.hoursDefault, 1), WAIT_LIMITS.hoursMax);
		wait = { ...base, kind, target, at: now + hours * 3_600_000 };
		if (kind === "file_changed") wait.before = await p.stamp(target);
		else if (await met(wait, p)) return { already: `Jau tagad izpildīts (${describeWait(wait)}): nekas netika ielikts, turpini.` };
	}
	updateWaits(file, (f) => {
		if (f.wakes.filter((x) => x.threadId === input.threadId && now - x.at < 86_400_000).length >= WAIT_LIMITS.wakesPerThreadDay) throw new Error(`Šī saruna diennaktī jau pamodināta ${WAIT_LIMITS.wakesPerThreadDay} reizes: pasaki lietotājam, kur esi, un neliec vēlreiz.`);
		if (f.waits.filter((w) => w.agent === input.agent).length >= WAIT_LIMITS.perAgent) throw new Error(`Tev jau ir ${WAIT_LIMITS.perAgent} gaidīšanas: atcel kādu.`);
		if (f.waits.length >= WAIT_LIMITS.total) throw new Error(`Lietotnē jau ir ${WAIT_LIMITS.total} gaidīšanas: lietotājs atceļ kādu Grafiks → Rutīnas.`);
		f.waits.push(wait);
	});
	return { wait };
}

export function cancelWait(file: string, id: string): Wait | null {
	return updateWaits(file, (f) => {
		const at = f.waits.findIndex((w) => w.id === id);
		return at < 0 ? null : f.waits.splice(at, 1)[0];
	});
}

/** What the agent is told when it wakes. */
export function wakePrompt(w: Wait, now: number): string {
	const late = w.kind === "time" && now - w.at > 5 * 60_000 ? " Laiks bija agrāk (lietotne nebija atvērta vai saruna bija aizņemta): tas notiek tagad, vienreiz." : "";
	const head =
		w.kind === "time"
			? `Atgriešanās: tu to ieliki uz ${wallText(w.at, DEFAULT_TZ)}.${late}`
			: w.ending === "expired"
				? `Gaidīšana beidzās bez rezultāta: nesagaidīja, ${describeWait(w)}.`
				: `Notika, ko gaidīji: ${describeWait(w)}.`;
	return `${head}\n\nKo pārbaudīt: ${w.note}\n\nPārbaudi tagad un turpini darbu; lietotājam īsi pasaki, ko atradi. check_back liec vēlreiz tikai tad, ja tiešām jāskatās vēlāk.`;
}
