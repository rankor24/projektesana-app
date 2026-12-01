// Pure view-model helpers for the compact Log panel and live heartbeat indicators.
// Node-free so both renderer components and tests can import directly.
import type { LogEntry, LogLane } from "./agent-log.js";

export const MAIL_TOOLS: ReadonlySet<string> = new Set(["send_message", "assign_task", "report_answer", "close_topic", "escalate"]);
export const DELEGATE_TOOLS: ReadonlySet<string> = new Set(["delegate", "run_subagent"]);

export const HEARTBEAT_WARN_MS = 30_000;
export const HEARTBEAT_BAD_MS = 120_000;
export const HEARTBEAT_STALL_MS = 5 * 60_000;

export interface HeartbeatStatus {
	quietMs: number;
	level: "ok" | "warn" | "bad";
	untilRetryMs: number;
}

/** Silence state for a running agent turn against the 5-minute watchdog window. */
export function heartbeatState(lastEventAt: number, now: number, stallMs = HEARTBEAT_STALL_MS): HeartbeatStatus {
	const quietMs = Math.max(0, now - lastEventAt);
	const level = quietMs >= HEARTBEAT_BAD_MS ? "bad" : quietMs >= HEARTBEAT_WARN_MS ? "warn" : "ok";
	return { quietMs, level, untilRetryMs: Math.max(0, stallMs - quietMs) };
}

/** Extracts the target agent/specialist id from mail or delegation tool JSON arguments. */
export function extractTargetAgent(name: string | undefined, text?: string): string | null {
	if (!name || (!MAIL_TOOLS.has(name) && !DELEGATE_TOOLS.has(name)) || !text) return null;
	try {
		const obj = JSON.parse(text) as Record<string, unknown>;
		if (!obj || typeof obj !== "object") return null;
		for (const key of ["to", "agent", "specialist", "id"]) {
			const val = obj[key];
			if (typeof val === "string" && val.trim()) return val.trim().slice(0, 32);
		}
	} catch {
		// fall back to null when arguments are partial or plain text
	}
	return null;
}

const trimAt = (s: string, max: number): string => (s.length > max ? `${s.slice(0, Math.max(1, max - 1))}…` : s);

/** Compact one-line summary of JSON arguments or text for collapsed tool rows. */
export function summarizeArgs(text?: string, maxLen = 72): string {
	if (!text) return "";
	const trimmed = text.trim();
	if (!trimmed) return "";
	try {
		const parsed = JSON.parse(trimmed) as unknown;
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			const parts: string[] = [];
			for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
				if (v === undefined || v === null || v === "") continue;
				const raw = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : JSON.stringify(v);
				parts.push(`${k}=${trimAt(raw, 28)}`);
				if (parts.length >= 3) break;
			}
			if (parts.length > 0) return trimAt(parts.join(", "), maxLen);
		}
	} catch {
		// plain text fallback below
	}
	const line = trimmed.split(/\r?\n/).find((l) => l.trim().length > 0) ?? trimmed;
	return trimAt(line.trim(), maxLen);
}

/** First non-empty line preview for collapsed answers, thinking blocks, or notes. */
export function firstLine(text?: string, maxLen = 96): string {
	if (!text) return "";
	const line = text.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() ?? "";
	return trimAt(line, maxLen);
}

/** Default open state for standalone log entries: only errors, retries, confirmations, and failed results open automatically. */
export function defaultEntryOpen(e: LogEntry): boolean {
	if (!e.text) return false;
	if (e.kind === "error" || e.kind === "retry" || e.kind === "confirm") return true;
	if (e.kind === "result" && e.ok === false) return true;
	return false;
}

export type LogViewItem =
	| {
			kind: "paired-tool";
			key: string;
			call: LogEntry;
			result?: LogEntry;
			summary: string;
			target: string | null;
			isMail: boolean;
			isDelegate: boolean;
			running: boolean;
			failed: boolean;
	  }
	| {
			kind: "lane-group";
			key: string;
			lane: LogLane;
			items: LogViewItem[];
			startedAt: number;
			endedAt: number;
			tools: number;
			errors: number;
			running: boolean;
			lastTitle: string;
	  }
	| {
			kind: "entry";
			key: string;
			entry: LogEntry;
	  };

/** Pairs `tool` calls with their matching `result` (by call `id`) within a flat entry slice. */
function pairEntries(list: readonly LogEntry[]): LogViewItem[] {
	const consumed = new Set<number>();
	const out: LogViewItem[] = [];
	for (let i = 0; i < list.length; i++) {
		const e = list[i];
		if (consumed.has(e.n)) continue;
		if (e.kind === "tool") {
			let result: LogEntry | undefined;
			if (e.id) {
				for (let j = i + 1; j < list.length; j++) {
					const cand = list[j];
					if (cand.kind === "result" && cand.id === e.id) {
						result = cand;
						consumed.add(cand.n);
						break;
					}
				}
			}
			const toolName = e.name ?? e.title;
			out.push({
				kind: "paired-tool",
				key: `pair:${e.n}`,
				call: e,
				result,
				summary: summarizeArgs(e.text),
				target: extractTargetAgent(toolName, e.text),
				isMail: MAIL_TOOLS.has(toolName),
				isDelegate: DELEGATE_TOOLS.has(toolName),
				running: !result,
				failed: result?.ok === false,
			});
			continue;
		}
		out.push({ kind: "entry", key: `e:${e.n}`, entry: e });
	}
	return out;
}

/** Transforms flat log entries into paired tool rows and collapsible subagent lane groups. */
export function buildLogItems(entries: readonly LogEntry[]): LogViewItem[] {
	const out: LogViewItem[] = [];
	let i = 0;
	while (i < entries.length) {
		const cur = entries[i];
		if (!cur.lane) {
			const chunk: LogEntry[] = [];
			while (i < entries.length && !entries[i].lane) {
				chunk.push(entries[i]);
				i++;
			}
			out.push(...pairEntries(chunk));
			continue;
		}
		const lane = cur.lane;
		const chunk: LogEntry[] = [];
		while (i < entries.length && entries[i].lane?.id === lane.id) {
			chunk.push(entries[i]);
			i++;
		}
		const items = pairEntries(chunk);
		const tools = items.filter((x) => x.kind === "paired-tool").length;
		const errors = items.filter((x) => (x.kind === "paired-tool" && x.failed) || (x.kind === "entry" && (x.entry.kind === "error" || x.entry.ok === false))).length;
		const running = items.some((x) => (x.kind === "paired-tool" && x.running) || (x.kind === "entry" && !!x.entry.open));
		const last = chunk[chunk.length - 1];
		out.push({
			kind: "lane-group",
			key: `lane:${lane.id}:${chunk[0].n}`,
			lane,
			items,
			startedAt: chunk[0].at,
			endedAt: last.at,
			tools,
			errors,
			running,
			lastTitle: last.title,
		});
	}
	return out;
}
