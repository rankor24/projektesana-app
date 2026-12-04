// What the window shows of agents talking to each other: the mail that started a run (as agent mail, not as the user's words), the handoff
// notes an agent's answer carries ("[lietotne] Ziņa → ar: …"), whom a thread waits on, and the mailbox grouped by topic. Pure, shared by main
// (it stamps the transcript) and the window (it draws the cards); the send rules and the mailbox itself stay in core/messages.ts.
import type { ChatMail } from "./api.js";
import type { Message, Topic } from "./message-types.js";

/** The transcript's record of the messages that started a run, in their order. `of` = the iteration limit a UZDEVUMS shows ("1 no 3"). */
export function chatMailOf(ids: readonly string[], messages: readonly Message[], topics: readonly Topic[], of: number): ChatMail[] {
	const out: ChatMail[] = [];
	for (const m of messages) {
		if (!ids.includes(m.id)) continue;
		out.push({
			id: m.id,
			from: m.from,
			kind: m.kind,
			topic: m.topic,
			topicTitle: topics.find((t) => t.id === m.topic)?.title ?? m.topic,
			fromThread: m.fromThread,
			...(m.task ? { taskId: m.task.id, iteration: m.task.iteration, of, ...(m.task.stage ? { stage: m.task.stage } : {}) } : {}),
			...(m.reply ? { taskId: m.reply.id, status: m.reply.status } : {}),
		});
	}
	return out;
}

/** The tag a handoff note ends with: the id of the message it sent, so the window can follow it (status, the other side's thread). */
export const mailTag = (id: string): string => ` ⟨m:${id}⟩`;

export type HandoffWhat = "Ziņa" | "UZDEVUMS" | "ATBILDE";
export type AnswerPart = { kind: "text"; text: string } | { kind: "handoff"; what: HandoffWhat; text: string; msg: string | null };

/** "[lietotne] Ziņa → ar: Demontāžas ailes ⟨m:m_x⟩", "[lietotne] UZDEVUMS U-1 → ar (S3, 1/3)", "[lietotne] ATBILDE U-1 → bpv (izpildīts)". An answer older
 *  than the tag has the line without it: still a handoff, with no message to follow. */
const HANDOFF_RE = /^\[lietotne\] (Ziņa|UZDEVUMS|ATBILDE) (.+?)(?: ⟨m:([A-Za-z0-9_-]+)⟩)?\s*$/;

/** An answer cut into its text and its handoff notes, in order; text with no handoff comes back as one part. */
export function splitHandoffs(answer: string): AnswerPart[] {
	if (!answer.includes("[lietotne] ")) return [{ kind: "text", text: answer }];
	const out: AnswerPart[] = [];
	let buf: string[] = [];
	const flush = () => {
		const text = buf.join("\n");
		if (text.trim()) out.push({ kind: "text", text });
		buf = [];
	};
	for (const line of answer.split("\n")) {
		const m = HANDOFF_RE.exec(line.trim());
		if (!m) {
			buf.push(line);
			continue;
		}
		flush();
		out.push({ kind: "handoff", what: m[1] as HandoffWhat, text: m[2]!, msg: m[3] ?? null });
	}
	flush();
	return out;
}

/** Has this task or ask got an answer: a later message on its topic came back to the thread that sent it (core/messages.ts `answered`). */
function answeredAt(i: number, ms: readonly Message[]): boolean {
	const m = ms[i]!;
	for (let j = i + 1; j < ms.length; j++) if (ms[j]!.topic === m.topic && ms[j]!.toThread === m.fromThread) return true;
	return false;
}

/** Whom a thread waits on: the agents its unanswered tasks and asks went to (core/messages.ts `pendingOf`), each once, in order. */
export function waitingOn(threadId: string, ms: readonly Message[]): string[] {
	const out: string[] = [];
	ms.forEach((m, i) => {
		if (m.fromThread !== threadId || (m.kind !== "task" && m.kind !== "ask") || m.state === "failed" || m.state === "stopped") return;
		if (!answeredAt(i, ms) && !out.includes(m.to)) out.push(m.to);
	});
	return out;
}

export type HopState = "queued" | "working" | "answered" | "agreed" | "passed-up" | "failed" | "sent";

/** One message as a handoff chip shows it: where it went, how far its topic got, and its state now. `limit` = exchanges per topic. */
export interface HopView {
	msg: Message;
	topic: Topic | null;
	/** messages the sender has put on this topic so far, of `limit` (the exchange rule) */
	sent: number;
	limit: number;
	state: HopState;
}

/** The chip of a message: null when the mailbox does not have it (another project, a mailbox that was cleared). `working` = the recipient's thread runs or is queued now. */
export function hopOf(id: string, ms: readonly Message[], topics: readonly Topic[], limit: number, working: (threadId: string) => boolean): HopView | null {
	const i = ms.findIndex((m) => m.id === id);
	if (i < 0) return null;
	const msg = ms[i]!;
	const topic = topics.find((t) => t.id === msg.topic) ?? null;
	const sent = ms.filter((x) => x.topic === msg.topic && x.from === msg.from).length;
	const state: HopState =
		topic && topic.state !== "open"
			? topic.state
			: msg.state === "failed" || msg.state === "stopped"
				? "failed"
				: msg.kind !== "reply" && answeredAt(i, ms)
					? "answered"
					: msg.state === "queued"
						? "queued"
						: working(msg.toThread)
							? "working"
							: "sent";
	return { msg, topic, sent, limit, state };
}

/** One topic of the mailbox for the overview: its messages in order, how many each party sent, and when it last moved. */
export interface TopicRow {
	topic: Topic;
	messages: Message[];
	byParty: Record<string, number>;
	last: string;
}

/** The mailbox by topic, the topic that moved last first. A message whose topic is missing gets a stand-in topic of its own (a damaged topics file). */
export function topicRows(topics: readonly Topic[], ms: readonly Message[]): TopicRow[] {
	const rows = new Map<string, TopicRow>();
	for (const m of ms) {
		let r = rows.get(m.topic);
		if (!r) {
			const topic = topics.find((t) => t.id === m.topic) ?? { id: m.topic, title: m.topic, parties: [m.from, m.to] as [string, string], parent: null, state: "open" as const, openedAt: m.at };
			r = { topic, messages: [], byParty: {}, last: m.at };
			rows.set(m.topic, r);
		}
		r.messages.push(m);
		r.byParty[m.from] = (r.byParty[m.from] ?? 0) + 1;
		if (m.at > r.last) r.last = m.at;
	}
	return [...rows.values()].sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0));
}

/** An answer without its handoff tags, for text that leaves the app (an Asana comment): the line stays, the message id goes. */
export const stripMailTags = (text: string): string => text.replace(/ ⟨m:[A-Za-z0-9_-]+⟩/g, "");

/** The words a stopped or failed run that wrote nothing gets as its answer (agent/thread-runner.ts answerWords): a line that holds no answer. */
export const isAnswerPlaceholder = (text: string): boolean => /^\((Apturēts|Gājiens beidzās ar kļūdu) pirms atbildes\.\)$/.test(text.trim());
