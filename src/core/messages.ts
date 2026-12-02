// Messages between agents: the shapes, the send rules (pure) and a small on-disk mailbox.
// Nothing here runs an agent; delivery and waking are the coordinator's job (task 12.2).
import { appendFileSync, closeSync, copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AgentSpec } from "../shared/agent-types.js";
import { mayReach, type Department } from "../shared/departments.js";
import type { Message, MessageKind, ReplyEnvelope, TaskEnvelope, Topic } from "../shared/message-types.js";
import { DEFAULT_LIMITS, LEAD_ID, type Limits } from "../shared/thread-types.js";
import { leadAssigns } from "./chief.js";
import { newId } from "./model.js";
import { EKS, LEADER } from "./process-def.js";
import type { ProcessState } from "./process.js";

// the shapes live in shared/message-types.ts (the room feed of the window reads them); everything that imported them from here still can
export type { Message, MessageKind, ReplyEnvelope, TaskEnvelope, Topic };

// the shapes live in shared/thread-types.ts (Settings carries them); everything that imported them from here still can
export { DEFAULT_LIMITS, type Limits };

/** The range of each whole-number limit; the Settings registry (main/app-settings) validates an agent's value against the same table. */
export const LIMIT_RANGES: Record<Exclude<keyof Limits, "waveCost">, [number, number]> = { exchangesPerTopic: [1, 10], chainDepth: [1, 20], runsPerWave: [1, 200], taskIterations: [1, 10] };

/** A number from a form or a hand-edited file; "", null and booleans are not numbers (`Number(null)` would be 0). */
const num = (v: unknown): number => (v === null || v === "" || typeof v === "boolean" ? NaN : Number(v));

/** `patch` laid over `base`, every value forced into its range (whole numbers; one that is no number keeps `base`'s). `waveCost` is null (no limit) or above 0. */
export function clampLimits(patch: Partial<Limits> | undefined, base: Limits): Limits {
	const out: Limits = { ...base };
	const p = patch ?? {};
	for (const k of Object.keys(LIMIT_RANGES) as (keyof typeof LIMIT_RANGES)[]) {
		const n = Math.round(num(p[k]));
		if (Number.isFinite(n)) out[k] = Math.max(LIMIT_RANGES[k][0], Math.min(LIMIT_RANGES[k][1], n));
	}
	if ("waveCost" in p) {
		const c = num(p.waveCost);
		out.waveCost = c > 0 && Number.isFinite(c) ? c : null;
	}
	return out;
}

/** The limits in force: the settings' own, or the defaults where they are absent (a settings file older than this field, a test's partial settings). */
export function limitsOf(s: { limits?: Partial<Limits> }): Limits {
	return clampLimits(s.limits, DEFAULT_LIMITS);
}

export type SendCheck =
	| { ok: true }
	| { ok: false; code: "self" | "unknown-agent" | "acl" | "closed" | "exchanges" | "depth" | "iterations" | "process"; reason: string; passUp: boolean };

const refuse = (code: Exclude<SendCheck, { ok: true }>["code"], reason: string, passUp = false): SendCheck => ({ ok: false, code, reason, passUp });

const STATE_WORD: Record<Topic["state"], string> = { open: "atvērts", agreed: "vienošanās panākta", "passed-up": "nodots tālāk" };

/** The refusal for a topic that is no longer open (a send onto it, or a second close). */
export const closedReason = (t: Topic): string => `Temats «${t.title}» jau ir slēgts (${STATE_WORD[t.state]}).`;

/** The process rules of process mode (process 7.3); the caller has already seen that `process.mode` is "process". Tasks are the leader's alone, for the
 *  stage that is on, and not while a gate waits or the stage waits for the user; asks and replies between agents of the profile are free.
 *  The lead is a party only when the profile lists it. `answersOwnTopic` (R38): a reply on an open topic between its two parties passes the profile rule, so an agent
 *  that was asked something (before the profile was narrowed, say) can still answer; a new ask or task to or from an agent outside the profile stays refused. */
function processCheck(m: { from: string; to: string; kind: MessageKind; stage?: string }, p: ProcessState, answersOwnTopic: boolean, lead: boolean): SendCheck | null {
	// The ekspertīze wall (14.6, R7): nobody asks or tasks eks, whatever the profile; it asks authors (and, as the leader of S5, tasks them), and it answers only on a topic
	// it is a party of. Replies to its own questions are the one way in. Code keyed on the id, since no spec of eks ships.
	if (m.to === EKS && !answersOwnTopic) return refuse("acl", "Ekspertīzes aģentam raksta tikai atbildes uz tā jautājumiem.");
	if (m.from === EKS && m.kind === "reply" && !answersOwnTopic) return refuse("acl", "Ekspertīzes aģents atbild tikai uz savām tēmām.");
	if (!answersOwnTopic) {
		for (const id of [m.from, m.to]) {
			if (!p.profile.agents.includes(id)) return refuse("process", `Aģents ${id} nav procesa profilā.`);
		}
	}
	if (m.kind !== "task") return null;
	if (p.stage === "done") return refuse("process", "Process ir pabeigts; uzdevumus vairs nedod.");
	// the learning round after H7 has no stage of its own: the project leader runs it
	const leader = p.stage === "mācības" ? "bpv" : LEADER[p.stage];
	// the stage's leader hands out tasks; so does a department's lead, inside its own department (phase C: a department lead, default BPV)
	if (m.from !== leader && !lead) return refuse("process", `Procesa režīmā uzdevumus dod tikai stadijas vadītājs (${leader}) un nodaļas vadītājs savā nodaļā.`);
	if (m.stage !== undefined && m.stage !== p.stage) return refuse("process", `Uzdevums ir stadijai ${m.stage}, bet pašlaik ir ${p.stage}.`);
	if (p.escalated) return refuse("process", `Stadija ${p.escalated} eskalēta; gaida cilvēka lēmumu.`);
	const gate = p.gates.find((g) => g.state === "waiting");
	if (gate) return refuse("process", `Kamēr gaida gate ${gate.id}, jaunus uzdevumus nedod.`);
	return null;
}

/** The send rules, in this order: self, unknown-agent, acl, process (only in process mode), closed, exchanges, depth, iterations. The first that fails decides.
 *  `m.stage` is the stage a task is for; without it a task counts as meant for the stage that is on. */
export function canSend(
	m: { from: string; to: string; kind: MessageKind; topic: Topic | null; depth: number; iteration?: number; stage?: string },
	c: { agents: readonly AgentSpec[]; limits: Limits; messages: readonly Message[]; process?: ProcessState | null; departments?: readonly Department[] },
): SendCheck {
	if (m.from === m.to) return refuse("self", `Aģents «${m.from}» nevar sūtīt ziņu pats sev.`);

	// The lead is not a spec but always exists; "user" is never a message party (the user talks in threads, not in the mailbox).
	const spec = (id: string) => c.agents.find((a) => a.id === id);
	const known = (id: string) => id === LEAD_ID || !!spec(id);
	for (const id of [m.from, m.to]) {
		if (!known(id)) return refuse("unknown-agent", `Nezināms aģents «${id}»: ziņas var sūtīt tikai uzstādītiem aģentiem un vadošajam aģentam.`);
	}

	// A reply inside its own open topic always gets through, so an agent that takes messages from nobody still hears the answers to its own questions.
	const t = m.topic;
	const answersOwnTopic = m.kind === "reply" && !!t && t.state === "open" && t.parties.includes(m.from) && t.parties.includes(m.to);
	if (!answersOwnTopic) {
		// the lists the user set, then the department default (shared/departments.ts); a refusal says which of the two it was
		const reach = mayReach(m.from, m.to, c.agents);
		if (!reach.ok) return refuse("acl", reach.reason);
	}

	if (c.process?.mode === "process") {
		const r = processCheck(m, c.process, answersOwnTopic, !!c.departments && leadAssigns(m.from, m.to, c.agents, c.departments));
		if (r) return r;
	}

	if (t && t.state !== "open") return refuse("closed", closedReason(t));

	if (t) {
		const sent = c.messages.filter((x) => x.topic === t.id && x.from === m.from).length;
		if (sent >= c.limits.exchangesPerTopic) return refuse("exchanges", `Par tematu «${t.title}» jau ir ${sent} ziņas no ${m.from}; temats nodots tālāk.`, true);
	}

	if (m.depth > c.limits.chainDepth) {
		return refuse("depth", `Ziņu ķēdes dziļums ${m.depth} pārsniedz atļauto ${c.limits.chainDepth}; temats nodots tālāk.`, true);
	}

	if (m.kind === "task" && (m.iteration ?? 0) > c.limits.taskIterations) {
		return refuse("iterations", `Uzdevuma iterācija ${m.iteration} pārsniedz atļauto ${c.limits.taskIterations}; temats nodots tālāk.`, true);
	}

	return { ok: true };
}

/** Messages waiting for this thread, in the order they were added. */
export function inboxOf(threadId: string, ms: readonly Message[]): Message[] {
	return ms.filter((m) => m.state === "queued" && m.toThread === threadId);
}

/** This thread's tasks and asks still waiting for an answer: no later message on the same topic came back to this thread.
 *  Failed and stopped ones are not waited for. Any later message back counts as an answer, whatever its own state, so a thread never waits for ever. */
export function pendingOf(threadId: string, ms: readonly Message[]): Message[] {
	return ms.filter(
		(m, i) =>
			m.fromThread === threadId &&
			(m.kind === "task" || m.kind === "ask") &&
			m.state !== "failed" &&
			m.state !== "stopped" &&
			!ms.some((r, j) => j > i && r.topic === m.topic && r.toThread === threadId),
	);
}

/** The thread should run now: a task or an ask in its inbox wakes it at once (another agent is waiting for it, and it may be waiting for that agent
 *  on another topic: holding the ask back would deadlock the two); replies alone are batched until nothing the thread asked is still unanswered. */
export function shouldWake(threadId: string, ms: readonly Message[]): boolean {
	const inbox = inboxOf(threadId, ms);
	if (!inbox.length) return false;
	if (inbox.some((m) => m.kind !== "reply")) return true;
	return pendingOf(threadId, ms).length === 0;
}

/** Has this task or ask got an answer: a later message on its topic that came back to the thread that sent it (the test `pendingOf` uses). */
export function answered(m: Message, ms: readonly Message[]): boolean {
	const i = ms.findIndex((x) => x.id === m.id);
	return ms.some((r, j) => j > i && r.topic === m.topic && r.toThread === m.fromThread);
}

/** The tasks nobody has answered yet and that are not dead (failed, stopped): the status page's open tasks. */
export function openTasks(ms: readonly Message[]): Message[] {
	return ms.filter((m) => m.kind === "task" && m.state !== "failed" && m.state !== "stopped" && !answered(m, ms));
}

const list = (xs: readonly string[]) => (xs.length ? xs.join("; ") : "nav");

/** The office's UZDEVUMS block (process 7.1). `of` is the iteration limit the "n no 3" line shows. */
export function renderTask(t: TaskEnvelope, agent: string, of: number = DEFAULT_LIMITS.taskIterations): string {
	return [
		`UZDEVUMS: ${t.id} | Stadija: ${t.stage || "nav"} | Aģents: ${agent}`,
		`Mērķis: ${t.goal}`,
		`Konteksta pakete: ${list(t.context)}`,
		`Gaidāmā izeja: ${t.expects}`,
		`Termiņš / iterācija: ${t.iteration} no ${of}`,
		`Ierobežojumi: ${t.limits || "nav"}`,
	].join("\n");
}

/** The office's ATBILDE block (process 7.2). */
export function renderReply(r: ReplyEnvelope): string {
	return [
		`ATBILDE: ${r.id} | Statuss: ${r.status}`,
		`Rezultāts: ${list(r.results)}`,
		`Jautājumi: ${list(r.questions)}`,
		`Vienošanās: ${list(r.decisions)}`,
		`Riski: ${r.risks || "nav"}`,
	].join("\n");
}

/** Where a project's mail lives: inside the project's data folder; with no project, under the app's data folder. */
export function mailDir(appDir: string, projectsDir: string, projectId: string | null): string {
	return projectId ? join(projectsDir, projectId, "mail") : join(appDir, "mail", "_");
}

/** The depth of a run a message starts: the deepest of the messages it reads (a message already counts its hop). A run the user starts has depth 0. */
export function runDepth(ids: readonly string[], ms: readonly Message[]): number {
	return Math.max(0, ...ms.filter((m) => ids.includes(m.id)).map((m) => m.depth));
}

/** The thread of `agent` that is on this topic, read from the mail itself: the newest message of the topic that `agent` sent or got names it.
 *  A thread the user began has no `topic` of its own, so the thread's own field is not enough to find it again. */
export function threadOnTopic(topicId: string, agent: string, ms: readonly Message[]): string | null {
	for (let i = ms.length - 1; i >= 0; i--) {
		const m = ms[i];
		if (m.topic !== topicId) continue;
		if (m.from === agent) return m.fromThread;
		if (m.to === agent) return m.toThread;
	}
	return null;
}

/** The open topics a thread takes part in, for the line every run's prompt carries (a compacted thread must still know them). */
export function openTopicsOf(thread: { id: string; topic: string | null }, topics: readonly Topic[], ms: readonly Message[]): Topic[] {
	return topics.filter((t) => t.state === "open" && (t.id === thread.topic || ms.some((m) => m.topic === t.id && (m.fromThread === thread.id || m.toThread === thread.id))));
}

export function topicsLine(open: readonly Topic[]): string {
	return open.length ? `Atvērti temati šajā sarunā: ${open.map((t) => `${t.id} «${t.title}»`).join("; ")}.` : "";
}

/** The text of a run a message starts: every message in order, headed with who wrote it, on what topic, of what kind. */
export function deliveryText(inbox: readonly Message[], topics: readonly Topic[], iterations: number = DEFAULT_LIMITS.taskIterations): string {
	return inbox
		.map((m) => {
			const head = `[no ${m.from} · ${topics.find((t) => t.id === m.topic)?.title ?? m.topic} · ${m.kind}]`;
			// the envelope when there is one; the free text beside it only if the envelope does not already say it
			const env = [m.task ? renderTask(m.task, m.to, iterations) : "", m.reply ? renderReply(m.reply) : ""].filter(Boolean).join("\n");
			const text = m.text.trim();
			const body = env ? (text && !env.includes(text) ? `${env}\n${text}` : env) : text;
			// a task is answered in the office's ATBILDE format, by the tool that posts it back to the one who handed it out
			return `${head}\n${body}${m.task ? "\n[Atbildi ar report_answer.]" : ""}`;
		})
		.join("\n\n");
}

function atomicWrite(file: string, body: string) {
	const tmp = `${file}.${process.pid}.tmp`;
	writeFileSync(tmp, body);
	renameSync(tmp, file);
}

function endsWithoutNewline(file: string): boolean {
	if (!existsSync(file)) return false;
	const size = statSync(file).size;
	if (size === 0) return false;
	const fd = openSync(file, "r");
	try {
		const b = Buffer.alloc(1);
		readSync(fd, b, 0, 1, size - 1);
		return b[0] !== 0x0a;
	} finally {
		closeSync(fd);
	}
}

/** One project's mail: `messages.jsonl` (append-only; a state change is a new line with the same id, the last line of an id wins; a torn line is skipped)
 *  and `topics.json` (rewritten atomically). Everything is read from disk on each call, so two handles on one folder agree. */
export class Mailbox {
	/** `on` hears each message added and each topic closed (the room feed, task 12.5); it never breaks a write */
	constructor(
		private readonly dir: string,
		private readonly on: { added?: (m: Message) => void; closed?: (t: Topic) => void } = {},
	) {}

	private get messagesFile() {
		return join(this.dir, "messages.jsonl");
	}
	private get topicsFile() {
		return join(this.dir, "topics.json");
	}

	/** A file that is missing is no topics; one that cannot be read as a list is `damaged` (and no topics) until `writeTopics` has kept a copy of it. */
	private readTopics(): { topics: Topic[]; damaged: boolean } {
		if (!existsSync(this.topicsFile)) return { topics: [], damaged: false };
		try {
			const raw: unknown = JSON.parse(readFileSync(this.topicsFile, "utf8"));
			if (!Array.isArray(raw)) return { topics: [], damaged: true };
			return { topics: (raw as Topic[]).filter((t) => typeof t?.id === "string"), damaged: false };
		} catch {
			return { topics: [], damaged: true };
		}
	}

	topics(): Topic[] {
		return this.readTopics().topics;
	}

	/** In the order each id first appeared, each as its last line left it. */
	messages(): Message[] {
		if (!existsSync(this.messagesFile)) return [];
		const byId = new Map<string, Message>();
		for (const line of readFileSync(this.messagesFile, "utf8").split("\n")) {
			if (!line.trim()) continue;
			try {
				const m = JSON.parse(line) as Message;
				if (typeof m?.id === "string") byId.set(m.id, m);
			} catch {
				// a torn line is skipped
			}
		}
		return [...byId.values()];
	}

	private writeTopics(ts: Topic[]) {
		mkdirSync(this.dir, { recursive: true });
		// the rewrite would replace a file nobody could read: keep it first (never over an earlier copy), nothing is deleted
		if (this.readTopics().damaged) {
			let bad = `${this.topicsFile}.bad`;
			for (let n = 2; existsSync(bad); n++) bad = `${this.topicsFile}.bad${n}`;
			copyFileSync(this.topicsFile, bad);
		}
		atomicWrite(this.topicsFile, JSON.stringify(ts, null, 1));
	}

	openTopic(t: Omit<Topic, "id" | "state" | "openedAt">): Topic {
		const topic: Topic = { ...t, id: newId("tp"), state: "open", openedAt: new Date().toISOString() };
		this.writeTopics([...this.topics(), topic]);
		return topic;
	}

	closeTopic(id: string, state: "agreed" | "passed-up", noteId: string): Topic {
		const all = this.topics();
		const t = all.find((x) => x.id === id);
		if (!t) throw new Error(`Temats ${id} nav atrasts.`);
		if (t.state !== "open") throw new Error(`Temats ${id} jau ir slēgts.`);
		const next: Topic = { ...t, state, noteId, closedAt: new Date().toISOString() };
		this.writeTopics(all.map((x) => (x.id === id ? next : x)));
		this.tell(() => this.on.closed?.(next));
		return next;
	}

	/** The write is done; whoever listens (a window already gone, say) must not undo it by throwing. */
	private tell(f: () => void) {
		try {
			f();
		} catch {
			// the line is also in the mailbox: the next read has it
		}
	}

	private append(m: Message) {
		mkdirSync(this.dir, { recursive: true });
		// a torn last line has no newline; without one the new line would be glued to it and lost with it
		appendFileSync(this.messagesFile, (endsWithoutNewline(this.messagesFile) ? "\n" : "") + JSON.stringify(m) + "\n", "utf8");
	}

	add(m: Omit<Message, "id" | "at" | "state">): Message {
		const msg: Message = { ...m, id: newId("m"), at: new Date().toISOString(), state: "queued" };
		this.append(msg);
		this.tell(() => this.on.added?.(msg));
		return msg;
	}

	/** `run`: the run that read it (a delivery), kept on the message */
	setState(id: string, s: Message["state"], run?: string): void {
		const m = this.messages().find((x) => x.id === id);
		if (!m) throw new Error(`Ziņa ${id} nav atrasta.`);
		this.append({ ...m, state: s, ...(run ? { run } : {}) });
	}
}
