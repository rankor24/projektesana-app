// Agents talking to each other, as the chat shows it. Mail that started a run is a mail card (who sent it, what kind, the UZDEVUMS round, a way to the sender's thread),
// not a bubble that looks typed by the user. A handoff the agent made ("[lietotne] Ziņa → ar: …" in its answer) is a chip that follows the message: queued, working,
// answered, agreed or passed up, the topic's exchanges against the limit, and a way to the other side's thread. The data is the mailbox (useMailbox) and the queue.
import { useState } from "react";
import type { ChatMail } from "../../shared/api";
import type { AgentSpec } from "../../shared/agent-types";
import type { Department } from "../../shared/departments";
import { hopOf, splitHandoffs, type AnswerPart, type HopState } from "../../shared/a2a";
import type { QueueView } from "../../shared/thread-types";
import { tr } from "../i18n";
import { Markdown } from "./Markdown";
import { MentionText } from "./MentionText";
import { mentionRanges } from "../../shared/mention";
import { useMailbox } from "./useMailbox";
import { agentName } from "./useThreads";

/** What the chat needs to name agents, follow messages and open threads. */
export interface A2ACtx {
	projectId: string | null;
	specs: readonly AgentSpec[];
	departments?: readonly Department[];
	queue: QueueView;
	/** the agent whose thread is on screen (the receiver of mail shown in it) */
	here: string | null;
	open: (threadId: string) => void;
}

const KIND_WORD = (m: ChatMail): string =>
	m.kind === "task" ? `${tr("UZDEVUMS")}${m.taskId ? ` ${m.taskId}` : ""}` : m.kind === "reply" ? `${tr("ATBILDE")}${m.taskId ? ` ${m.taskId}` : ""}` : tr("Jautājums");

/** The words of the delivery the agent reads that are for it alone: the "[no …]" heads (the card's header says it) and the "answer with report_answer" line. */
const bodyOf = (text: string): string =>
	text
		.split("\n")
		.filter((l) => !HEAD_RE.test(l.trim()) && l.trim() !== "[Atbildi ar report_answer.]")
		.join("\n")
		.trim();

const HEAD_RE = /^\[no .+ · .+ · (task|reply|ask)\]$/;

/** The delivered text cut at its "[no …]" heads: one block per message, in the order the messages came (core/messages.ts deliveryText). */
export function mailBlocks(text: string): string[] {
	const out: string[] = [];
	for (const line of text.split("\n")) {
		if (HEAD_RE.test(line.trim())) out.push("");
		else if (out.length) out[out.length - 1] += `${out[out.length - 1] ? "\n" : ""}${line}`;
	}
	return out.map(bodyOf);
}

/** Mail of other agents that started this run: each message with its header and its own text; the texts fold when long. */
export function MailCard({ text, mail, ctx }: { text: string; mail: ChatMail[]; ctx: A2ACtx }) {
	const blocks = mailBlocks(text);
	// one text per message when the heads line up with the mail; else the whole text under all the headers
	const per = blocks.length === mail.length;
	const body = per ? "" : bodyOf(text);
	// agents write each other as "@id" (MAIL_RULES): drawn as the agent's coloured code, like in answers (2.45.0)
	const tags = (s: string) => <MentionText text={s} ranges={mentionRanges(s, ctx.specs, []).filter((r) => r.kind === "agent")} team={{ specs: ctx.specs, departments: ctx.departments ?? [] }} />;
	const all = per ? blocks.join("\n") : body;
	const long = all.length > 420 || all.split("\n").length > 8;
	const [open, setOpen] = useState(!long);
	return (
		<div className="msg mail-card" role="article" aria-label={tr("Aģenta ziņa")}>
			{mail.map((m, i) => (
				<div key={m.id} className="mail-one">
				<div className="mail-head">
					<b className="mail-dir">
						{agentName(m.from, ctx.specs)} → {ctx.here ? agentName(ctx.here, ctx.specs) : "…"}
					</b>
					<span className={`badge ${m.kind === "task" ? "info" : m.kind === "reply" ? "ok" : "dim"}`}>{KIND_WORD(m)}</span>
					{m.stage && <span className="badge dim">{m.stage}</span>}
					{m.iteration !== undefined && m.of !== undefined && (
						<span className="badge dim" title={tr("Uzdevuma iterācija no atļautajām")}>
							{m.iteration}/{m.of}
						</span>
					)}
					{m.status && <span className="badge dim">{m.status}</span>}
					<span className="mail-topic grow" title={m.topicTitle}>
						{m.topicTitle}
					</span>
					<button className="ghost small" title={tr("Atvērt sūtītāja sarunu")} onClick={() => ctx.open(m.fromThread)}>
						{tr("Sūtītāja saruna")} ↗
					</button>
				</div>
				{per && blocks[i] && <div className={`mail-body ${open ? "" : "folded"}`}>{tags(blocks[i]!)}</div>}
				</div>
			))}
			{body && (
				<div className={`mail-body ${open ? "" : "folded"}`}>
					{tags(body)}
				</div>
			)}
			{long && (
				<button className="link small mail-more" onClick={() => setOpen((o) => !o)}>
					{open ? tr("Sakļaut") : tr("Rādīt visu")}
				</button>
			)}
		</div>
	);
}

const HOP_WORD: Record<HopState, () => string> = {
	queued: () => tr("rindā"),
	working: () => tr("strādā"),
	answered: () => tr("atbildēts"),
	agreed: () => tr("vienošanās"),
	"passed-up": () => tr("nodots tālāk"),
	failed: () => tr("neizdevās"),
	sent: () => tr("nosūtīts"),
};
const HOP_CLASS: Record<HopState, string> = { queued: "dim", working: "info", answered: "ok", agreed: "ok", "passed-up": "warn", failed: "bad", sent: "dim" };

/** One handoff the agent made, as a chip. An older answer has no message id in the line: the chip shows the line, with nothing to follow. */
export function HandoffChip({ part, ctx }: { part: Extract<AnswerPart, { kind: "handoff" }>; ctx: A2ACtx }) {
	const mb = useMailbox(ctx.projectId);
	const working = (threadId: string) => ctx.queue.running.some((r) => r.threadId === threadId) || ctx.queue.queued.some((q) => q.threadId === threadId && q.state === "queued");
	const hop = part.msg ? hopOf(part.msg, mb.messages, mb.topics, mb.exchanges, working) : null;
	const word = part.what === "Ziņa" ? tr("Ziņa") : part.what === "UZDEVUMS" ? tr("UZDEVUMS") : tr("ATBILDE");
	return (
		<div className={`handoff-chip ${hop ? hop.state : "plain"}`}>
			<span className="handoff-ic" aria-hidden>
				↗
			</span>
			<span className="handoff-what">{word}</span>
			<span className="handoff-text grow" title={part.text}>
				{hop ? `${part.what === "Ziņa" ? "" : `${hop.msg.task?.id ?? hop.msg.reply?.id ?? ""} `}→ ${agentName(hop.msg.to, ctx.specs)} · ${hop.topic?.title ?? part.text}` : part.text}
			</span>
			{hop && (
				<span className="badge dim" title={tr("Ziņas par šo tematu no sūtītāja pret atļauto skaitu; pāri robežai temats tiek nodots tālāk")}>
					{hop.sent}/{hop.limit}
				</span>
			)}
			{hop && <span className={`badge ${HOP_CLASS[hop.state]}`}>{HOP_WORD[hop.state]()}</span>}
			{hop && (
				<button className="ghost small" title={tr("Atvērt saņēmēja sarunu")} onClick={() => ctx.open(hop.msg.toThread)}>
					{tr("Atvērt")} ↗
				</button>
			)}
		</div>
	);
}

/** An answer of the agent: its words as Markdown, its handoff notes as chips in place. */
export function AnswerText({ text, ctx }: { text: string; ctx: A2ACtx }) {
	const parts = splitHandoffs(text);
	if (parts.length === 1 && parts[0]!.kind === "text") return <Markdown text={text} tags={ctx} />;
	return (
		<>
			{parts.map((p, i) => (p.kind === "text" ? <Markdown key={i} text={p.text} tags={ctx} /> : <HandoffChip key={i} part={p} ctx={ctx} />))}
		</>
	);
}
