// The Projekti cards with several projects at once (2.33.0, Boris 2026-12-03): what in each project waits for the user, the
// card order (those that wait for the user first, then by BD number), and the bottom strip's one line per run, as plain data.
// Node-free and pure: the window draws it, the tests check it.
import type { WaitingItem } from "./thread-types.js";

/** What of one project waits for the user, by kind. Only what the user alone can unblock: confirmations, questions, gates, stages escalated, the expert to start, failed runs, a wave stopped at a limit. */
export interface NeedsYou {
	confirm: number;
	question: number;
	gate: number;
	escalated: number;
	startEks: number;
	incident: number;
	wave: number;
}

const NONE: NeedsYou = { confirm: 0, question: 0, gate: 0, escalated: 0, startEks: 0, incident: 0, wave: 0 };

export const needsTotal = (n: NeedsYou): number => n.confirm + n.question + n.gate + n.escalated + n.startEks + n.incident + n.wave;

/** The waiting list (waiting.list, every project) counted per project. Items with no project (the restart question) belong to no card. */
export function needsByProject(waiting: readonly WaitingItem[]): Map<string, NeedsYou> {
	const out = new Map<string, NeedsYou>();
	const add = (projectId: string | null | undefined, key: keyof NeedsYou) => {
		if (!projectId) return;
		const n = out.get(projectId) ?? { ...NONE };
		n[key]++;
		out.set(projectId, n);
	};
	for (const w of waiting) {
		if (w.kind === "confirm") add(w.projectId, "confirm");
		// an agent's ask_user card is a question the run waits on
		else if (w.kind === "question" || w.kind === "ask") add(w.projectId, "question");
		else if (w.kind === "gate") add(w.projectId, "gate");
		else if (w.kind === "escalated") add(w.projectId, "escalated");
		else if (w.kind === "start-eks") add(w.projectId, "startEks");
		else if (w.kind === "incident") add(w.projectId, "incident");
		else if (w.kind === "wave-paused") add(w.projectId, "wave");
	}
	return out;
}

/** The number of a BD code (BD436 → 436); null when the id has none. */
export function bdNumber(id: string): number | null {
	const m = /^BD(\d+)/i.exec(id.trim());
	return m ? Number(m[1]) : null;
}

/** By BD number, low first; ids without one after them, by name. */
export function byBdNumber(a: string, b: string): number {
	const na = bdNumber(a);
	const nb = bdNumber(b);
	if (na !== null && nb !== null && na !== nb) return na - nb;
	if (na === null && nb !== null) return 1;
	if (na !== null && nb === null) return -1;
	return a.localeCompare(b);
}

/** The card order: projects that wait for the user first, then the rest; inside each group by BD number (Boris: "needs me first, but keep BDxxx numerical"). */
export function sortCards<T extends { id: string }>(rows: readonly T[], needs: ReadonlyMap<string, NeedsYou>): T[] {
	const waits = (id: string) => (needsTotal(needs.get(id) ?? NONE) > 0 ? 0 : 1);
	return [...rows].sort((a, b) => waits(a.id) - waits(b.id) || byBdNumber(a.id, b.id));
}

/** The newest of several ISO times; null when there is none. */
export function latest(times: readonly (string | null | undefined)[]): string | null {
	let best: string | null = null;
	for (const t of times) if (t && (best === null || t > best)) best = t;
	return best;
}

/** One run in the bottom strip, in the order the line reads it: project · department · agent · conversation · task (what it does now follows them). Empty parts are left out. */
export interface StripParts {
	project: string | null;
	department: string | null;
	agent: string;
	conversation: string | null;
	task: string | null;
}
export type StripPart = keyof StripParts;
export interface StripSegment {
	part: StripPart;
	text: string;
}

const ORDER: StripPart[] = ["project", "department", "agent", "conversation", "task"];

/** The parts as the line shows them, one space for any run of white space, and no text twice in a row (a conversation titled like its task, an agent named like its department): the first of the two stays. */
export function stripSegments(p: StripParts): StripSegment[] {
	const out: StripSegment[] = [];
	for (const part of ORDER) {
		const text = (p[part] ?? "").replace(/\s+/g, " ").trim();
		if (text && text !== out[out.length - 1]?.text) out.push({ part, text });
	}
	return out;
}

/** Whether the strip must roll: what it shows is wider than the room it has. A pixel or two of rounding never starts it, and a
 *  line that rolls stops only when it is clearly narrower again (40 px), so a width that hovers at the edge does not toggle it. */
export const mustRoll = (contentWidth: number, room: number, rolling = false): boolean => (rolling ? contentWidth > room - 40 : contentWidth > room + 2);

/** Seconds one full roll takes: about 60 px a second, never under 12 s, in steps of 4 s so a line that changes width a little keeps its pace. */
export function rollSeconds(contentWidth: number): number {
	return Math.max(12, Math.ceil(contentWidth / 60 / 4) * 4);
}

/** How long ago, in the unit a card reads: under a minute "now", then minutes, hours, days. A time in the future reads "now". */
export type Ago = { unit: "now" } | { unit: "min" | "h" | "d"; n: number };
export function agoOf(iso: string, now: number): Ago {
	const ms = now - Date.parse(iso);
	if (!Number.isFinite(ms) || ms < 60_000) return { unit: "now" };
	const min = Math.floor(ms / 60_000);
	if (min < 60) return { unit: "min", n: min };
	const h = Math.floor(min / 60);
	if (h < 48) return { unit: "h", n: h };
	return { unit: "d", n: Math.floor(h / 24) };
}
