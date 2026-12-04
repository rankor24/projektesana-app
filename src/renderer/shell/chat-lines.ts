// The chat lines of a run, built from its events. Pure `apply`, plus a window-wide buffer: every run's streamed lines are kept here
// from its first event, whether or not its conversation is on screen. The dock reads the buffer when it comes back to a run that went
// on while another conversation (or another page) was shown, so the start of the answer is not lost. A run's buffer goes when it ends:
// the saved history has the answer from then on.
import type { ChatAttachmentRef, ChatEntry, ChatMail, RunRecord } from "../../shared/api";
import { fmtTokens } from "../../shared/tokens";
import type { RunEvent } from "../../shared/types";
import { on } from "../bridge";
import { tr } from "../i18n";

export type Line =
	/** `mail`: not the user's words but other agents' mail that started the run (drawn as a mail card) */
	| { kind: "user"; text: string; attachments?: ChatAttachmentRef[]; mail?: ChatMail[]; /** when it was written (ISO): the hover shows it */ at?: string }
	/** a finished run as the transcript kept it (after a restart the activity lines are gone): its steps and helpers, folded */
	| { kind: "pastRun"; run: RunRecord }
	| { kind: "assistant"; text: string; thinking?: string; at?: string }
	/** the run card of one run: its steps come from the activity feed */
	| { kind: "run"; runId: string; queued?: boolean }
	| { kind: "compact"; phase: "start" | "done" | "failed" | "past"; text: string; summary?: string; /** the stored original of the conversation this line replaced (threads.archive) */ archive?: number }
	| { kind: "confirm"; id: string; tool: string; batch: string; answered?: boolean; allow?: boolean }
	| { kind: "error"; text: string }
	| { kind: "retry"; text: string };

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
		case "done":
			// the streamed text is already shown; a provider that does not stream sends the whole answer here
			if (last?.kind === "assistant" || !e.text) return ls;
			return [...ls, { kind: "assistant", text: e.text }];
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

/** The chat lines of a stored transcript entry: a compaction, a request (the user's words or agent mail), an answer with the card of the run before it. */
export function historyLines(m: ChatEntry): Line[] {
	if (m.kind === "compaction") return [{ kind: "compact", phase: "past", text: `Saruna saspiesta: ${fmtTokens(m.tokens?.before ?? 0)} → ${fmtTokens(m.tokens?.after ?? 0)} tokeni`, summary: m.text, archive: m.archive }];
	if (m.role === "user") return [{ kind: "user", text: m.text, ...(m.attachments?.length ? { attachments: m.attachments } : {}), ...(m.mail?.length ? { mail: m.mail } : {}), ...(m.at ? { at: m.at } : {}) }];
	return [...(m.run ? [{ kind: "pastRun" as const, run: m.run }] : []), { kind: "assistant", text: m.text, ...(m.at ? { at: m.at } : {}) }];
}

/** Messages that streamed in live have no time yet: they get the moment they first showed (the same list comes back when nothing was new). */
export function stamp(ls: Line[], at: string = new Date().toISOString()): Line[] {
	if (!ls.some((l) => (l.kind === "user" || l.kind === "assistant") && !l.at)) return ls;
	return ls.map((l) => ((l.kind === "user" || l.kind === "assistant") && !l.at ? { ...l, at } : l));
}

const buffers = new Map<string, Line[]>();
let started = false;

/** One subscription for the whole window; safe to call from anywhere, any number of times. */
export function startChatStreams(): void {
	if (started) return;
	started = true;
	on("agent.event", ({ runId, event }) => {
		if (event.type === "done" || event.type === "error") buffers.delete(runId);
		else buffers.set(runId, apply(buffers.get(runId) ?? [], event));
	});
}

/** The chat lines a run has produced so far (its streamed text, compaction and approval lines), empty when none. */
export function streamedLines(runId: string): Line[] {
	return buffers.get(runId) ?? [];
}
