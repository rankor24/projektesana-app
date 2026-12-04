// One run of one thread: the body of what AgentSession.run was, keyed by the thread instead of the project.
// The conversation in memory, the compaction counter and the transcript belong to the thread; the plan stays per project.
// No Electron imports: everything is injected through SessionDeps (+ the thread stores and the lock registry).
// Phase C: the tool ceiling a message brings (`RunInput.levelCap`, the Chief's level flowing down) lowers the agent's own; BPV and department leads get the task tools; an agent
// with `check` set has its final answer read by a checker and fixed, up to 3 checks and 2 fixes (core/check-work.ts, from OpenMausBot server/host/check-work.ts).
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { isContextOverflow, normalizeContext, uuidv7, type Api, type AssistantMessage, type Model } from "@earendil-works/pi-ai";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { STEP_DETAIL_KEEP, STEP_RECORD_KEEP, type ChatAttachmentRef, type ChatEntry, type ChatMail, type ConfirmRecord, type ContextInfo, type FocusItem, type LaneRecord, type RunRecord, type StepRecord } from "../shared/api.js";
import { toolLine } from "../shared/activity.js";
import { redact } from "../shared/agent-log.js";
import { fmtTokens } from "../shared/tokens.js";
import { autoPowers } from "../shared/auto-mode.js";
import { findSpec, type AgentSpec } from "../shared/agent-types.js";
import { LEAD_ID, type IncidentView, type RunMeta, type Thread } from "../shared/thread-types.js";
import type { RunRevitInfo } from "../shared/agent-log.js";
import type { CheckUsage, RunEvent, Settings } from "../shared/types.js";
import type { PreparedAttachments } from "./attachments.js";
import { compactMessages, summarize, type Complete } from "./compact.js";
import { archiveBody, entriesAsMessages, planSessionCompaction, seedFromTranscript, withSummary } from "./session-compact.js";
import { appendUsage } from "./usage.js";
import { breakdown, compactLine, countImages, estimateContext, estimateTextTokens, IMAGE_TOKENS, pruneImages, trimToolResults } from "./context.js";
import { focusText } from "./focus.js";
import { runPi, streamFn, type McpLaunchSpec, type PiEffort, type PiRunOptions, type PiRuntime, type SteerHandle } from "./pi/index.js";
import { isClaudeSub, NOT_CONNECTED } from "./claude/provider.js";
import { lookupAgentModel } from "./agent-model.js";
import { ANTIGRAVITY_NOT_CONNECTED, isAntigravity } from "./antigravity/provider.js";
import { backupFor, classifyFailure, targetFor, type Failover, type Target } from "./failover/index.js";
import { buildPrompt, withEarlier } from "./prompt.js";
import { fixedTokens, knowledgeFor, standingFor } from "./agents.js";
import { OfficeMemory } from "../core/office-memory.js";
import { declarationTokens } from "./declarations.js";
import { listSkills, officeSkillsDir } from "./skills.js";
import { type FixRemark, readProcess, statusText } from "../core/process.js";
import { EXPERT_META } from "../shared/expert-types.js";
import { ProjectStore } from "../core/store.js";
import { outputWatch } from "../core/output-watch.js";
import { workDirOf } from "./media.js";
import { peekPendingPlanText, takePendingPlanText } from "../core/plan.js";
import type { ThreadStore } from "../core/threads.js";
import type { Pin } from "../core/model.js";
import { ctxEnv } from "./tools/context.js";
import { allTools, appLevels } from "./tools/defs.js";
import { PLANNING_TOOL_DATA } from "./tools/planning.js";
import { Gate, OWN_DATA_TOOLS, makeLevelOf, offered, rvtPathsOf, type ConfirmRequest } from "./tools/levels.js";
import { freeWrite, officeBlock, resolveWrite } from "./tools/project-write.js";
import { revitWorkEnvFor } from "../revit/revision.js";
import { elementIdsOf, openModelCardLine, openModelCopyBlock, openModelLaneRefusal, openModelSaveBlock, ownershipRefusal, ownershipUserLine, revitArgsBlock } from "../revit/open-model.js";
import { readLocalRevitInstances, resolveLocalSession } from "../revit/registry.js";
import { choiceFile, pickSession, readChoice, SESSION_TOOLS, type SessionPickInfo } from "../revit/target.js";
import { agentPopupTools, DIALOG_NOTICES_TOOL, dialogNoticesTool, Notices, ownPathOf, popupKit, startRevitDialogWatch, type PopupKit } from "./dialog-watch.js";
import { POPUP_TOOLS } from "./dialog-agent.js";
import { pinsText } from "./tools/pins.js";
import { lockKeyOf, type LockOwnerMeta, type LockRegistry } from "./locks.js";
import { DEFAULT_AGENTS, LEVEL_RANK, MAIN_TOOLS, MAIN_TOOL_LEVELS, RULES, capOf, fullOwnTools, laneTools, ownTools, runLanes, subagentTools, type Job, type LaneDeps } from "./subagents.js";
import { autoFullText } from "./auto-full.js";
import { agentMcpRun } from "./agent-mcp.js";
import { EKS, LEADER, PROCESS_OWN_TOOLS, stageCard } from "../core/process-def.js";
import { MAIL_TOOL_LEVELS, mailTools, type MailDeps } from "./mail.js";
import { ASK_USER_RULE, NEXT_RULE, askUserTool } from "./ask-user.js";
import { ASK_USER_TOOL, type AskQuestion } from "../shared/ask-question.js";
import { chiefOf, taskTools } from "./task-tools.js";
import { holdsChiefTools, minLevel, type Level as CapLevel } from "../core/chief.js";
import { CHECKER_SYSTEM, CHECK_MAX_MS, addTally, addTurn, afterCheck, noUsage, checkBrief, fixBrief, readVerdict, roundsOf, worthChecking } from "../core/check-work.js";
import { limitsOf, openTasks, openTopicsOf, topicsLine, type Mailbox } from "../core/messages.js";
import type { OpenModelOffer, RevitWorkState, SessionDeps, ToolServer } from "./session.js";
import { CALL_TOOL_NAME, LOAD_TOOLS_NAME, REVIT_APP_EDIT_TOOLS, REVIT_APP_TOOLS, REVIT_MCP_EDIT_TOOLS, hasRevitSpecialist, planDeferredTools } from "./toolsets.js";

/** The process tools that change the process file (not `process_status`); the name may carry the tools server's prefix. */
const PROCESS_TOOL = /process_(request_gate|skip_stage|set_profile|review_done|change_impact)$/;

/** The tools that write what the search index holds beyond sources and conversations: the Markdown memory, and the notes the decision and question logs are made of.
 *  They write in the tools server's process, so this is how the main process learns to bring the index up to date (main.ts asks for a run on "memory" and "notes"). */
const INDEXED_TOOL = /(?:^|__)(memory_write|memory_write_office|write_note|close_topic|report_answer|send_message)$/;

/** What a write tool of an author gets during S5 (14.6): the expert is reading the project, so nobody but eks changes it. */
export const S5_BLOCK = "S5 laikā sadaļas autors nelabo projektu.";

/** Tools that stay open to the authors in S5 though they are above `read`: mail (they answer eks), the process tools, and the expert_* ones (remarks are the expert's record, not the project). */
const S5_OPEN = (name: string) => Object.hasOwn(MAIL_TOOL_LEVELS, name) || name.startsWith("process_") || name.startsWith("expert_");

/** What the agent is told when a Revit change is refused because the open document is not the project's working copy. It says it was the app, not the user, and what to do. */
export const workCopyRefusal = (title: string): string =>
	`Revit izmaiņa NAV izpildīta, un lietotājs partiju NENORAIDĪJA: lietotne Revit modeli maina tikai projekta darba kopijā (<nosaukums>_WORK.rvt lietotnes datu mapē), bet atvērtais dokuments «${title}» tāds nav. Izveido darba kopiju ar revit_save_copy (ja tas tev ir) vai lūdz lietotāju: Versijas → Revit → Darba kopija; tad atkārto izmaiņu. Biroja failā nerakstīs.`;

/** Does an open_document call (its arguments as the tool event carries them, JSON) open only the project's working copy? Unreadable arguments: no. */
export function opensWorkCopy(input: string | undefined, isWork: (path: string) => boolean): boolean {
	try {
		const paths = rvtPathsOf(JSON.parse(input ?? ""));
		return paths.length > 0 && paths.every(isWork);
	} catch {
		return false;
	}
}

/** Does an app_confirm call open the project's working copy with Windows (files.open of "<project>/work/<name>_WORK.rvt", rule 11)? The arguments as the tool event
 *  carries them: { call: "files.open", args: [project, root, rel] }. Unreadable: no. */
export function opensWorkCopyFile(input: string | undefined): boolean {
	try {
		const v = JSON.parse(input ?? "") as { call?: unknown; args?: unknown };
		if (v.call !== "files.open" || !Array.isArray(v.args)) return false;
		const rel = String(v.args[v.args.length - 1] ?? "");
		return /(^|[\\/])work[\\/][^\\/]+_WORK\.rvt$/i.test(rel.trim());
	} catch {
		return false;
	}
}

/** What the agent is told when a message mixes open_document with other Revit changes: it was the app, not the user, and what to do. */
export const OPEN_ALONE = "Revit partija NAV izpildīta, un lietotājs to NENORAIDĪJA: open_document maina aktīvo dokumentu, tāpēc tas jāizsauc atsevišķi, bez citiem Revit rīkiem tajā pašā ziņā. Atver dokumentu atsevišķi, tad izsauc izmaiņas nākamajā ziņā (tās iet tikai uz darba kopiju).";

/** Told to the agent when it switches Revit session after a change in the same message: the working-copy check is made once per message, before its first change, so the later changes
 *  would land in a session nothing checked. */
export const SELECT_AFTER_CHANGE = "Revit sesija NAV nomainīta, un lietotājs neko NENORAIDĪJA: select_revit_instance nedrīkst nākt pēc Revit izmaiņas tajā pašā ziņā. Pārējās šīs ziņas izmaiņas paliek jau pārbaudītajā sesijā. Ja vajag citu sesiju, izsauc select_revit_instance nākamajā ziņā, pirms izmaiņām.";

/** Keep this much of the newest conversation word for word when compacting: 20K, or 15% of a small window. */
const keepRecentFor = (window: number) => Math.min(20_000, Math.floor(window * 0.15));

/** Names a conversation and its usage rows: the provider and the model as chosen. */
const keyOf = (t: Pick<Target, "provider" | "model">) => `${t.provider}/${t.model}`;

/** A way to hand the running agent one more message from the user (steering). The runner gives it to the coordinator while an attempt is going and takes it away when the attempt ends. */
export interface RunSteer {
	/** Queues the message: the agent reads it after its current step. `taken` is called when it has (the message is then in the thread's history and a `steered` event has gone out). */
	push(m: { text: string; focus: FocusItem[]; files: PreparedAttachments }, taken: () => void): void;
	/** Takes the message back while the agent has not read it; false when it has been read or is being read. */
	withdraw(): boolean;
}

export interface RunInput {
	runId: string;
	thread: Thread;
	/** null = the lead; a specialist's thread runs with its own prompt and tools, no helpers */
	spec: AgentSpec | null;
	text: string;
	focus: FocusItem[];
	files: PreparedAttachments;
	wave: string;
	signal: AbortSignal;
	emit: (e: RunEvent) => void;
	/** the coordinator routes a batch confirmation to the user */
	ask: (req: ConfirmRequest) => Promise<boolean>;
	/** the approval cards this run showed, with their answers: the coordinator adds each card when it shows it and sets `allow` when the user (or Auto mode) answers; a card the run's end closes keeps no
	 *  `allow`. The runner copies it onto the run's record (RunRecord.confirms) when the answer line is written. */
	confirms?: ConfirmRecord[];
	/** the agent's question to the user (`ask_user`, agent/ask-user.ts); absent for a run no one is in (agent mail, Asana): then the tool is not offered */
	question?: (questions: AskQuestion[]) => Promise<string[][] | null>;
	/** how many hops of messages brought this run about: 0 for a run the user started */
	depth?: number;
	/** this run answers another agent's mail (a task or an ask): a usage limit or a lost sign-in before any tool ran is resent once on the backup, whatever automatic recovery says */
	peer?: boolean;
	/** the tool ceiling the work came with (the Chief's level flows down, core/chief.ts): this run never goes above it, whatever its agent is allowed */
	levelCap?: CapLevel;
	/** a message was added to the mailbox: the coordinator delivers it */
	wake?: () => void;
	/** a question for the user was written into Atmiņa: "Gaida tevi" changed */
	notesChanged?: () => void;
	/** project data changed in the tools server's process (a process tool's result): the window reloads what shows it */
	dataChanged?: (what: string[]) => void;
	/** steering: called with a handle while the engine can take a message mid-run, and with null when it cannot any more. The Claude subscription engine never offers one. */
	onSteer?: (h: RunSteer | null) => void;
	/** the run was started by other agents' mail: the transcript stamps the request line with it, and the chat shows it as agent mail, not as the user's words */
	mail?: ChatMail[];
	/** called when this run binds to (or switches) a Revit session PID, for queue / Activity UI observability */
	onRevit?: (info: RunRevitInfo) => void;
}

export interface Conversation {
	key: string;
	messages: AgentMessage[];
	/** tokens the last run added to the context (estimated from the provider's counts); null = not known */
	lastAdded: number | null;
	/** Claude subscription engine: the SDK session holding the conversation (`messages` stays empty), and its size at the last turn */
	sessionId?: string;
	tokens?: number;
	/** that session's context window as its server states it (Antigravity's usage_update), when it does */
	window?: number;
}

export class ThreadRunner {
	/** in-memory conversations, by thread id */
	readonly conversations = new Map<string, Conversation>();
	/** compactions per thread since the app started */
	private compactions = new Map<string, number>();
	/** where each thread's last run really went (its backup while its provider was held, the checker's provider for eks): the context meter and the attachment limits describe that model */
	private lastOn = new Map<string, Target>();
	/** deferred toolset group IDs activated in each thread so later turns keep them active */
	private activeToolsets = new Map<string, Set<string>>();

	constructor(private d: SessionDeps & { threads: (projectId: string | null) => ThreadStore; locks: LockRegistry; mail?: (projectId: string | null) => Mailbox; failover?: Failover; /** the words a handoff to a paused agent is refused with (null = it may work) */ held?: (agent: string) => string | null; /** the open incidents of a project, and an agent's Retry of one (coordinator.ts) */ incidents?: (projectId: string | null) => IncidentView[]; retryIncident?: (id: string, by: { agent: string; projectId: string | null }) => { runId: string | null; queued: boolean } }) {}

	private store(thread: Thread): ThreadStore {
		return this.d.threads(thread.projectId);
	}

	/** `more`: the mail that started the run (a request line), the run's record (an answer line). A line with no text and no files is not kept, whatever it carries:
	 *  an empty assistant line would reach the model as an empty message when the conversation is seeded from the transcript. */
	private remember(thread: Thread, role: "user" | "assistant", text: string, attachments?: ChatAttachmentRef[], more: { mail?: ChatMail[]; run?: RunRecord; from?: "app" } = {}): boolean {
		const entry: ChatEntry = { role, text, at: new Date().toISOString(), ...(attachments?.length ? { attachments } : {}), ...(more.mail?.length ? { mail: more.mail } : {}), ...(more.run ? { run: more.run } : {}), ...(more.from ? { from: more.from } : {}) };
		if (!text.trim() && !attachments?.length) return false;
		this.store(thread).append(thread.id, entry);
		return true;
	}

	/** The window is told the thread changed right after a run's answer line was written (its unread count, and `threads.changed` is where a chat that waits for the line looks again). Never breaks a run. */
	private announce(thread: Thread): void {
		try {
			const t = this.store(thread).get(thread.id);
			if (t) this.d.onThread?.(t);
		} catch {
			// a window already gone, or a store that cannot be read: the line is written, the window finds it at its next read
		}
	}

	/** The specialist a thread belongs to; null for the lead (and for one removed from the settings). */
	private specOf(thread: Thread): AgentSpec | null {
		return thread.agent === LEAD_ID ? null : ((this.d.agents?.() ?? DEFAULT_AGENTS).find((a) => a.id === thread.agent) ?? null);
	}

	/** The model a run of this agent uses: the spec's own provider, model and effort when it has them, else the settings'. `key` names the conversation and the usage rows.
	 *  With `thread`: the model its conversation in memory lives on, when that was not the agent's own (a backup, the checker's provider). */
	private modelFor(s: Settings, spec: AgentSpec | null, thread?: Thread): { provider: string; modelId: string; effort: PiEffort | undefined; key: string } {
		const own = targetFor(spec, s);
		const used = thread ? this.lastOn.get(thread.id) : undefined;
		const t = used && this.conversations.get(thread!.id)?.key === keyOf(used) ? used : own;
		return { provider: t.provider, modelId: t.model, effort: (t.effort || undefined) as PiEffort | undefined, key: keyOf(t) };
	}

	/** The engine of a provider: the Claude Agent SDK for the Claude subscription, pi for every other. Undefined = the subscription engine is not built in. */
	private engineOf(provider: string): ((o: PiRunOptions) => Promise<void>) | undefined {
		return isClaudeSub(provider) ? this.d.claudeRun : isAntigravity(provider) ? this.d.antigravityRun : (this.d.runAgent ?? runPi);
	}

	/** Images the thread's live conversation holds, for the attachment limits (0 when it is not in memory or the model changed). */
	imagesInContext(thread: Thread): number {
		const s = this.d.settings();
		const conv = this.conversations.get(thread.id);
		return conv && conv.key === this.modelFor(s, this.specOf(thread), thread).key ? countImages(this.shrink(conv.messages)) : 0;
	}

	/** What every request starts with, built by standingFor (agents.ts): the lead's rules, roster and skills, or a specialist's shared rules, role,
	 *  own roster and own skills. `revitTools` are the Revit tools this run really has. */
	private standing(s: Settings, spec: AgentSpec | null, revitTools?: ReadonlySet<string>, lane = false, projectId: string | null = null, toolsetsText?: string): string {
		// a delegate lane has nobody to write to and no part in the process: no status for it
		return standingFor(spec, { ...this.standingDeps(s, spec, revitTools, lane ? null : projectId, toolsetsText), lane });
	}

	/** Process mode (14.5): an agent of the profile carries the project's status, the stage's leader also the stage card. Read at each run, so a gate or a mode switch shows in
	 *  the next one. Co-work, no process file, an agent outside the profile (the lead unless the profile lists it) and a project without data have neither. */
	private processText(projectId: string | null, agent: string): { processCard?: string; status?: string } {
		if (!projectId) return {};
		try {
			const store = ProjectStore.load(this.d.ctx.projectsDir, projectId);
			const p = readProcess(store);
			if (!p || p.mode !== "process" || !p.profile.agents.includes(agent)) return {};
			const open = openTasks(this.d.mail?.(projectId).messages() ?? []);
			const status = statusText(p, { notes: store.notes(), open, now: new Date().toISOString(), viewer: agent, remarks: store.readMeta<FixRemark[]>(EXPERT_META, []) });
			return { status, ...(p.stage !== "mācības" && p.stage !== "done" && LEADER[p.stage] === agent ? { processCard: stageCard(p.stage) } : {}) };
		} catch {
			return {};
		}
	}

	private standingDeps(s: Settings, spec: AgentSpec | null, revitTools?: ReadonlySet<string>, projectId: string | null = null, toolsetsText?: string): Parameters<typeof standingFor>[1] {
		// a specialist carries what the office wrote down for it (13.4); the lead's text stays as the 0.6 guard measures it: it reads office memory with read_notes
		const knowledge = spec ? knowledgeFor(new OfficeMemory(join(this.d.ctx.appDir, "memory")), spec.id) : "";
		const specs = this.d.agents?.() ?? DEFAULT_AGENTS;
		// BPV and a department's lead hold the Chief's tools, so their text carries the line on incidents
		const chief = !!spec && holdsChiefTools(spec.id, specs, this.d.departments?.() ?? []);
		return { appDir: this.d.ctx.appDir, userName: s.userName, specs, chief, skills: listSkills(this.d.ctx.skillsDir ?? "", officeSkillsDir(this.d.ctx.appDir)), knowledge, revitTools, ...(toolsetsText ? { toolsetsText } : {}), ...this.processText(projectId, spec ? spec.id : LEAD_ID) };
	}

	/** The cheap ways to keep a stored conversation small, always applied: old screenshots out, old tool results cut. Idempotent. */
	private shrink(messages: AgentMessage[]): AgentMessage[] {
		return trimToolResults(pruneImages(messages).messages).messages;
	}

	private completeFn(rt: PiRuntime): Complete {
		if (this.d.complete) return this.d.complete;
		const stream = streamFn(rt.models);
		return async (model, system, user, signal) => {
			const ctx = normalizeContext({ systemPrompt: system, messages: [{ role: "user", content: [{ type: "text", text: user }], timestamp: Date.now() }] });
			// a one-off request: no cache write for it
			return (await stream(model, ctx, { signal, cacheRetention: "none", sessionId: uuidv7() })).result();
		};
	}

	private rememberCompaction(thread: Thread, summary: string, before: number, after: number, extra: { archive?: number; keep?: number } = {}) {
		const entry: ChatEntry = { role: "assistant", kind: "compaction", text: summary, at: new Date().toISOString(), tokens: { before, after }, ...extra };
		this.store(thread).append(thread.id, entry);
		this.compactions.set(thread.id, (this.compactions.get(thread.id) ?? 0) + 1);
	}

	/**
	 * Summarizes the older part of `history`. Returns the new messages, or null when nothing could be done (the reason goes
	 * out as a `compact` failed event): the run then goes on with what it has, never stops on a failed summary.
	 */
	private async compactHistory(o: { thread: Thread; rt: PiRuntime; model: Model<Api>; history: AgentMessage[]; signal: AbortSignal; emit?: (e: RunEvent) => void; keepRecent: number }): Promise<AgentMessage[] | null> {
		const before = estimateContext(o.history).tokens;
		o.emit?.({ type: "compact", phase: "start", before });
		try {
			const c = await compactMessages(o.history, { complete: this.completeFn(o.rt), model: o.model, keepRecentTokens: o.keepRecent, signal: o.signal, maxInputTokens: Math.floor(o.model.contextWindow * 0.7) });
			if (!c) {
				o.emit?.({ type: "compact", phase: "failed", before, message: "Nav ko saspiest: sarunā ir tikai viens posms, vai viss ietilpst nesenajā daļā." });
				return null;
			}
			// the original stays in the threads database, whole; no summary replaces a conversation that could not be kept
			const archive = this.store(o.thread).archive(o.thread.id, { engine: "pi", tokens: { before, after: c.tokensAfter }, summary: c.summary, body: archiveBody(o.history) });
			this.rememberCompaction(o.thread, c.summary, before, c.tokensAfter, { archive });
			this.activeToolsets.delete(o.thread.id);
			o.emit?.({ type: "compact", phase: "done", before, after: c.tokensAfter });
			return c.messages;
		} catch (e) {
			o.emit?.({ type: "compact", phase: "failed", before, message: (e as Error).message });
			return null;
		}
	}

	/** The newest compaction summary in the transcript and the lines before the message being answered, for a conversation that is not in memory (restart, model change, a new session). */
	private transcriptSeed(thread: Thread): { summary: string | null; earlier: { role: string; text: string }[] } {
		return seedFromTranscript(this.store(thread).transcript(thread.id));
	}

	/**
	 * A one-off model call through an engine that keeps its own sessions: the summarizer of a conversation on Antigravity or the Claude subscription (their sign-ins work through
	 * the engine only; there is no API key for pi to call). A fresh session without the app's tools; what it says is the answer.
	 */
	private sessionComplete(engine: (o: PiRunOptions) => Promise<void>, rt: PiRuntime, provider: string, modelId: string): Complete {
		return async (_model, system, user, signal) => {
			let text = "";
			let error: string | null = null;
			await engine({
				runtime: rt,
				provider,
				modelId,
				prompt: user,
				systemPrompt: system,
				mcp: {},
				signal: signal ?? new AbortController().signal,
				onEvent: (e) => {
					if (e.type === "done") text = e.text;
					else if (e.type === "error") error = e.message;
				},
			});
			return { role: "assistant", content: error === null ? [{ type: "text", text }] : [], stopReason: error === null ? "stop" : signal?.aborted ? "aborted" : "error", ...(error !== null ? { errorMessage: error } : {}), timestamp: Date.now() } as unknown as AssistantMessage;
		};
	}

	/**
	 * The user's rule for a conversation that grew too big: keep the old session as it was, and go on in a new, compacted one. For an engine that holds the context in its own
	 * session (Antigravity) the app cannot cut that context, so: the old session stays with the engine (its id is recorded), the original chat lines since the last compaction go
	 * whole into the threads database, a summary of them is written, and the thread's next message opens a NEW session that starts from the summary and the last lines word for word.
	 * Nothing is changed before the original is stored; a failure leaves the thread as it was (the run goes on in the old session). Returns whether a new session will be opened.
	 */
	private async compactSession(o: { thread: Thread; complete: Complete; model: Model<Api>; key: string; engine: string; sessionId: string; before: number; signal: AbortSignal; emit?: (e: RunEvent) => void }): Promise<boolean> {
		o.emit?.({ type: "compact", phase: "start", before: o.before });
		try {
			const store = this.store(o.thread);
			const plan = planSessionCompaction(store.transcript(o.thread.id));
			const summary = plan.old.length ? await summarize({ complete: o.complete, model: o.model, old: entriesAsMessages(plan.old), previous: plan.previous ?? undefined, signal: o.signal, maxInputTokens: Math.floor(o.model.contextWindow * 0.7) }) : (plan.previous ?? "");
			const text = summary || "(Vecākas sarunas nebija: jaunā sesija sākas ar pēdējiem ziņojumiem.)";
			const after = estimateTextTokens(text) + plan.covered.slice(plan.covered.length - plan.kept).reduce((n, e) => n + estimateTextTokens(e.text), 0);
			const archive = store.archive(o.thread.id, { engine: o.engine, sessionId: o.sessionId, tokens: { before: o.before, after }, summary: text, body: JSON.stringify(plan.covered) });
			this.rememberCompaction(o.thread, text, o.before, after, { archive, keep: plan.kept });
			// no session id: the next run opens a new session and seeds it from the summary and the last lines
			this.conversations.set(o.thread.id, { key: o.key, messages: [], lastAdded: null });
			this.activeToolsets.delete(o.thread.id);
			o.emit?.({ type: "compact", phase: "done", before: o.before, after });
			return true;
		} catch (e) {
			o.emit?.({ type: "compact", phase: "failed", before: o.before, message: (e as Error).message });
			return false;
		}
	}

	async run(i: RunInput): Promise<{ ok: boolean; answer: string; confirmedBatches: number }> {
		const { runId, thread, spec, text, focus, files, signal } = i;
		const projectId = thread.projectId;
		// what the run did beside its answer, kept on the answer line (RunRecord): its own steps, and each helper or specialist with its brief, steps and report; and what the chat showed
		// of it (the text between tool calls, retry and compaction lines, what was said on Stop or an error, what the app said after the answer), so the chat rebuilt from the transcript looks the same
		let sources: Map<string, string> | null = null;
		let reloadedSources = false;
		const sourceTitle = (id: string): string | null => {
			if (!projectId) return null;
			const load = () => {
				try {
					return new Map(ProjectStore.load(this.d.ctx.projectsDir, projectId).read("sources").map((s) => [s.id, s.title] as const));
				} catch {
					return new Map<string, string>();
				}
			};
			// the list is read from disk once, and once more at most when an id is not in it (a source added during the run); an agent that keeps passing paths or deleted ids does not read the file per call
			sources ??= load();
			if (!sources.has(id) && !reloadedSources) {
				reloadedSources = true;
				sources = load();
			}
			return sources.get(id) ?? null;
		};
		const record = newTrace(sourceTitle);
		const emit = (e: RunEvent) => {
			try {
				noteRun(record, e);
			} catch {
				// the record is a convenience for the chat after a restart; the run goes on without it
			}
			i.emit(e);
		};
		const owner = `run:${runId}`;
		// two conversations of one agent run side by side: the label names the agent, project and chat when two runs contend on the same Revit session
		const opened = new Date(thread.createdAt);
		const label = spec ? spec.name : "galvenais aģents";
		const holder = `${label}${projectId ? ` · ${projectId}` : ""} (saruna «${thread.title}»${Number.isNaN(opened.getTime()) ? "" : ` ${opened.toLocaleTimeString("lv-LV", { hour: "2-digit", minute: "2-digit" })}`})`;
		// clear any stale locks left behind by a previous stopped/winding-down run of this same thread so a thread never mistakes itself for another chat
		this.d.locks.releaseThread(thread.id);
		let answer = "";
		let confirmedBatches = 0;
		// The Revit session the agent chose with select_revit_instance (its arguments as it gave them), kept per conversation: the agent chooses once and goes on in later messages, but every
		// message starts new Revit server processes that know no choice. Each of them (the agent's own, the tools server's, the app's check and revision) selects its session before a call
		// by the same rules (revit/target.ts): this choice while that session runs, else the one that holds the project's working copy.
		const choicePath = choiceFile(this.d.ctx.appDir, thread.id);
		let revitChoice = readChoice(choicePath);
		let revitPid: number | null = typeof revitChoice?.pid === "number" ? revitChoice.pid : null;
		let revitInfo: RunRevitInfo | null = revitPid != null ? { pid: revitPid } : null;
		const agentIdForLock = spec ? spec.id : LEAD_ID;
		const lockMeta = (): LockOwnerMeta => ({ threadId: thread.id, agentId: agentIdForLock, projectId, revitPid });
		const notifyRevitBound = (info: RunRevitInfo) => {
			if (revitInfo?.pid === info.pid && revitInfo?.document === info.document && revitInfo?.port === info.port) return;
			revitInfo = info;
			i.onRevit?.(info);
			this.d.agentLog?.setRevit(runId, info);
		};
		const readLocal = () => (this.d.isWorkCopyPath || process.env.REVIT_MCP_REGISTRY_DIR ? readLocalRevitInstances() : []);
		const isRunWorkPath = (p: string) => (this.d.isWorkCopyPath?.(projectId, p) ?? false) || this.d.isOpenModelPath?.(projectId, p) === true;
		const resolveRevitPidNow = (): number | null => {
			const local = readLocal();
			if (local.length) {
				const res = resolveLocalSession({ choice: revitChoice, isWork: isRunWorkPath }, local);
				if (res.kind === "picked") {
					revitPid = res.instance.pid;
					notifyRevitBound({ pid: res.instance.pid, document: res.instance.document, port: res.instance.port });
				}
			}
			return revitPid;
		};
		let failed = false;
		let heldDone = false;
		// whether Stop had been pressed when the run's work was over (the revision capture after it may be stopped without the run being "stopped"); null while the work goes on
		let sealedAborted: boolean | null = null;
		// The run's answer line with its record: written ONCE. When the work is over (and the revision capture after it, when there is one: what the app reports then goes on the same
		// line), when Stop is pressed (at once, before the window is told, so a history read after the Stop finds it), or at the very end whatever happened. The thread's state is settled
		// only after this (coordinator.wrapUp runs after run() returns), and `announce` tells the window the line is there.
		let saved = false;
		let asked = false;
		const save = () => {
			// a run that fell over before the user's line was written (its folder could not be made) leaves no answer line without a request above it
			if (saved || !asked) return;
			saved = true;
			const aborted = sealedAborted ?? signal.aborted;
			const end = aborted ? ("stopped" as const) : failed ? ("failed" as const) : undefined;
			try {
				const run = runRecordOf(runId, record, !failed && !aborted, { ...(end ? { end } : {}), confirms: i.confirms, answer });
				if (this.remember(thread, "assistant", answerWords(answer, { did: record.steps > 0 || record.lanes.size > 0, aborted, failed }), undefined, { run })) this.announce(thread);
			} catch (e) {
				// not written (a store that could not be written): the run's very end tries once more
				saved = false;
				throw e;
			}
		};
		// Stop: the line is written inside the abort itself (the coordinator sends its "aborted" event and settles only after that), so a window that rereads the thread then finds it
		const onStop = () => {
			try {
				save();
			} catch {
				// a Stop never fails on the line
			}
		};
		// the lane dependencies of the latest attempt (its model, its tools, its locks): what a check turn runs with
		let lastLaneDeps: LaneDeps | null = null;
		let batchOpen = false;
		let batchPid: number | null | undefined = undefined;
		// Revit calls of this run in flight (and when one last moved): the popup watch acts only while an agent call waits for Revit (agent/dialog-watch.ts)
		const revitFlight = { open: new Set<string>(), last: 0, n: 0 };
		// (the cast keeps TypeScript from reading it as always null: it is assigned inside the attempt's closure)
		let stopDialogWatch = null as (() => void) | null;
		let drainAddin = null as (() => void) | null;
		let kit = undefined as PopupKit | null | undefined;
		// true while an agent tool (open_document / Windows files.open on Rule 11) is opening the project's working copy (<name>_WORK.rvt)
		let openingWork = false;
		// the engine's way to put a message into the running conversation (null when it has none, or between attempts)
		let steerNow: SteerHandle | null = null;
		const notices = new Notices();
		// who this run is, for the agent log
		const logMeta: RunMeta = { threadId: thread.id, agent: thread.agent, projectId, wave: i.wave };
		if (this.d.revit()) resolveRevitPidNow();
		// the run's end frees whatever its tool calls or its Revit batch still hold, whatever way it ends
		try {
			try {
				const s = this.d.settings();
				// Auto mode = full power (agent/auto-full.ts): every agent is offered every tool, lanes too, with no level ceiling; read at the run's start (a switch counts from the next message)
				// an Asana run carries its own Auto setting (SessionDeps.autoFor); every other thread follows the button
				// the ekspertīze agent is not widened by Auto (shared/auto-mode.ts AUTO_EXEMPT_AGENTS): its own list, its helpers' too, and no Claude Code tools
				const full = autoPowers(thread.agent, this.d.autoFor?.(thread.id, i.wave) ?? s.autoApprove === true);
				const runDir = join(this.d.runsDir, runId);
				mkdirSync(runDir, { recursive: true });
				writeFileSync(join(runDir, "focus.json"), JSON.stringify(focus), "utf8");
				this.remember(thread, "user", text, files.refs, { mail: i.mail });
				asked = true;
				signal.addEventListener("abort", onStop, { once: true });
				// agent mail is not the user's words: the chat shows it as a mail card above the run's card (also when the thread is on screen as the run starts)
				if (i.mail?.length) emit({ type: "mail", text, mail: i.mail });

				const envOf = (agent: string) => ctxEnv({ ...this.d.ctx, projectId, runDir, agent, thread: thread.id });
				const env = envOf(spec ? spec.id : LEAD_ID);
				const allAppTools = allTools().map((t) => t.name);
				const app = appLevels();
				// what this run is offered, with the Revit server or without it. A specialist's own tool list is what `delegate` gives its lanes plus,
				// when its spec says maxLevel "confirm", its confirm tools (its gate asks the user); `never` and the main process's tools stay out.
				const planFor = (rv: ToolServer | null) => {
					const revitConnected = !!rv && (this.d.revitLive ? this.d.revitLive() : true);
					// when no Revit MCP server exists at all, drop the 47 app-side Revit tools for every agent
					const appToolsForRun = rv ? allAppTools : allAppTools.filter((n) => !REVIT_APP_TOOLS.has(n));
					const levelOf = makeLevelOf(MAIN_TOOL_LEVELS, app, rv?.levels ?? {});
					const revitTools = new Set(rv?.tools ?? []);
					const listed = [...offered(appToolsForRun, levelOf), ...(rv ? offered(rv.tools, levelOf) : [])];
					const own = spec ? new Set(full ? fullOwnTools(listed, levelOf, revitTools, spec) : ownTools(listed, levelOf, revitTools, spec, minLevel(capOf(spec) as CapLevel, i.levelCap) ?? capOf(spec))) : null;
					const specs = this.d.agents?.() ?? DEFAULT_AGENTS;
					const leadDelegatedRevitEdit = !spec && !full && !!rv && hasRevitSpecialist(specs);
					return { revit: rv, revitConnected, appToolsForRun, levelOf, revitTools, listed, own, leadDelegatedRevitEdit };
				};
				const plan = planFor(this.d.revit());
				// Multi-Revit: every run keeps its Revit tools and binds to its own Revit PID via pickSession; write/batch locks are per-PID (locks.ts), never one global seat.
				const { revit, revitConnected, appToolsForRun, levelOf, revitTools, listed, own, leadDelegatedRevitEdit } = plan;
				const appSet = new Set(appToolsForRun);
				const mcp: Record<string, McpLaunchSpec & { allow: readonly string[] }> = {};
				// The working-copy check of a batch that changes the Revit model: `refusal` = what the agent is told, `offer` = the open model the user may allow (the gate asks with a
				// card), neither = it may run (the project's working copy, or the open model the user allowed: revit/open-model.ts). The run's own gate and its lanes (helpers,
				// delegated specialists in Auto mode) use the same one: the 2026-11-30 review found lanes skipping it.
				const revitWorkCheck = async (batch: readonly { tool: string; args: unknown }[] = []): Promise<{ refusal?: string; offer?: OpenModelOffer }> => {
					if (!this.d.revitWork) return {};
					const w: RevitWorkState = await this.d.revitWork(projectId, revitChoice, elementIdsOf(batch)).catch((e: Error) => ({ ok: false, title: e.message, pid: null as number | null }));
					if (w.pid != null) {
						revitPid = w.pid;
						if (revitInfo?.pid !== w.pid) notifyRevitBound({ pid: w.pid, ...(w.title ? { document: w.title } : {}) });
					}
					const say = (text: string) => emit({ type: "text", text: `\n\n[lietotne] ${text}\n\n` });
					if (w.ok) {
						// the user's open model: never saved (no click lifts it), and nothing Revit would roll back for another user's borrow
						const save = w.open ? openModelSaveBlock(batch) : null;
						if (save) {
							say(`Revit partija nav izpildīta: atvērtajā modelī «${w.title}» lietotne neko nesaglabā un nesinhronizē.`);
							return { refusal: save };
						}
						const owned = w.ownership ? ownershipRefusal(w.ownership) : null;
						if (owned) {
							say(ownershipUserLine(w.ownership!) ?? `Revit partija nav izpildīta modelī «${w.title}».`);
							return { refusal: owned };
						}
						return {};
					}
					if (w.canOpen && projectId && this.d.grantOpenModel) {
						// nothing to ask for a batch that could not run there anyway
						const save = openModelSaveBlock(batch);
						if (save) return { refusal: save };
						return { offer: { title: w.title, path: w.path ?? "", pid: w.pid ?? null, workshared: w.workshared === true } };
					}
					// If the active model belongs to another project's working copy, never tell the agent to revit_save_copy it into this project.
					if (!w.hint && w.path && /[\\/]projects[\\/][^\\/]+[\\/]work[\\/][^\\/]+_WORK\.rvt$/i.test(w.path) && !isRunWorkPath(w.path)) {
						say(`Revit izmaiņa nav izpildīta: aktīvais dokuments (${w.title}) ir cita projekta darba kopija.`);
						return { refusal: `Revit izmaiņa NAV izpildīta, un lietotājs partiju NENORAIDĪJA: aktīvais dokuments «${w.title}» (${w.path}) ir cita projekta darba kopija. Pārslēdzies uz šī projekta Revit sesiju ar select_revit_instance vai lūdz lietotāju atvērt šī projekta modeli; neveido no cita projekta faila darba kopiju ar revit_save_copy.` };
					}
					// Not an `error` event: that ends the run in the window (card, chat, activity) while the run goes on. A text line tells the user; the agent gets the real reason, never "the user refused".
					say(w.hint ? "Revit izmaiņa nav izpildīta: darbojas vairākas Revit sesijas, un lietotne nevar droši pateikt, kurā strādāt. Aģents zina, kuras sesijas ir atvērtas." : `Revit izmaiņa nav izpildīta: aktīvais Revit dokuments (${w.title}) nav šī projekta darba kopija. Izveido to: Versijas → Revit → Darba kopija.`);
					return { refusal: w.hint ?? workCopyRefusal(w.title) };
				};
				// a lane cannot show the card: an open model the user has not allowed yet is refused there, with what to do
				const revitWorkRefusal = async (batch: readonly { tool: string; args: unknown }[] = []): Promise<string | null> => {
					const c = await revitWorkCheck(batch);
					return c.refusal ?? (c.offer ? openModelLaneRefusal(c.offer.title) : null);
				};
				// the agent's own Revit server is put on its session before each of its tools, by the same rules as the app's check, so both mean one session
				const isWork = this.d.isWorkCopyPath;
				const pick = isWork
					? pickSession(
							() => ({ choice: revitChoice, isWork: isRunWorkPath }),
							(pid, info) => {
								revitPid = pid;
								notifyRevitBound(info ? { pid: info.pid, document: info.document, port: info.port } : { pid });
							},
							{ local: readLocal },
						)
					: undefined;
				const afterRevitResult = (toolName: string) => {
					if (SESSION_TOOLS.has(toolName)) return null;
					drainAddin?.();
					const items = notices.takeDetailed();
					if (!items.length) return null;
					return { notices: items.map((x) => x.text), forceError: items.some((x) => x.critical) };
				};
				// the run's Revit MCP server works in the project's own folders (2.27.0): new and edited families in <project>\work\families, local copies in <project>\work
				const revitEnv = revitWorkEnvFor(this.d.ctx.projectsDir, projectId, (dir, id) => ProjectStore.load(dir, id));
				const withWorkEnv = (rv: ToolServer): ToolServer => ({ ...rv, env: { ...(rv.env ?? {}), ...revitEnv } });
				if (own) {
					const mine = [...own].filter((n) => appSet.has(n));
					if (mine.length) mcp["projektesana-tools"] = { ...this.d.toolsServer(env), allow: mine, afterResult: (name) => (name.startsWith("revit_") ? afterRevitResult(name) : null) };
					const theirs = [...own].filter((n) => revitTools.has(n));
					if (revit && theirs.length) mcp["revit"] = { ...withWorkEnv(revit), allow: theirs, pick, afterResult: afterRevitResult };
					// the agent's own MCP servers (agent-mcp.ts), this agent's thread only: never a lane (`delegate`), never another agent. Their tools are `confirm` (or `read`
					// where the user marked them); `app` (this run's own table of the app's levels) and `own` take the names, so the level lookup and the gate below know them.
					if (spec?.mcp?.length) {
						const mine = agentMcpRun(spec);
						Object.assign(mcp, mine.servers);
						Object.assign(app, mine.levels);
						for (const n of Object.keys(mine.levels)) own.add(n);
					}
				} else {
					const leadAppAllow = offered(appToolsForRun, levelOf).filter((n) => !PROCESS_OWN_TOOLS.has(n) && (!leadDelegatedRevitEdit || !REVIT_APP_EDIT_TOOLS.has(n)));
					const leadRevitAllow = revit ? offered(revit.tools, levelOf).filter((n) => !leadDelegatedRevitEdit || !REVIT_MCP_EDIT_TOOLS.has(n)) : [];
					mcp["projektesana-tools"] = { ...this.d.toolsServer(env), allow: leadAppAllow, afterResult: (name) => (name.startsWith("revit_") ? afterRevitResult(name) : null) };
					if (revit && leadRevitAllow.length) mcp["revit"] = { ...withWorkEnv(revit), allow: leadRevitAllow, pick, afterResult: afterRevitResult };
				}

				// a specialist's own thread in Auto mode also has run_subagent and delegate (`extraTools` below)
				const gate = new Gate(own ? (n) => (own.has(n) || n === LOAD_TOOLS_NAME || n === CALL_TOOL_NAME || n === DIALOG_NOTICES_TOOL || n === ASK_USER_TOOL || POPUP_TOOLS.includes(n) || Object.hasOwn(MAIL_TOOL_LEVELS, n) || (full && MAIN_TOOLS.has(n)) ? levelOf(n) : "never") : (n) => (PROCESS_OWN_TOOLS.has(n) ? "never" : levelOf(n)), async (req: ConfirmRequest) => {
					if (signal.aborted) return false;
					const hasRevit = req.batch.some((b) => revitTools.has(b.tool) || b.tool.startsWith("revit_"));
					// a batch that changes the Revit model runs only on this project's working copy (never the office file)
					// except a batch that only opens a document: opening the working copy is how an agent gets onto it (another project's model may be the active one),
					// and the user sees the file in the card; the next batch that changes anything is held to the working copy again
					const revitCalls = req.batch.filter((b) => revitTools.has(b.tool) || b.tool.startsWith("revit_"));
					const onlyOpens = revitCalls.every((b) => b.tool === "open_document");
					// opening a document changes which model is active, and the working-copy check below is made before the batch runs: so an open stands alone, or a change in the same
					// message could land in the model that was opened (an office file). The user's rule, 2026-11-25: the original is never touched.
					if (!onlyOpens && revitCalls.some((b) => b.tool === "open_document")) {
						emit({ type: "text", text: "\n\n[lietotne] Revit partija nav izpildīta: open_document jāizsauc atsevišķi, bez citām Revit izmaiņām tajā pašā ziņā.\n\n" });
						return OPEN_ALONE;
					}
					let offer: OpenModelOffer | undefined;
					if (hasRevit && !onlyOpens) {
						const checked = await revitWorkCheck(req.batch);
						if (checked.refusal) return checked.refusal;
						offer = checked.offer;
					}
					// No click for a change of the project's working copy (2.15.0, the user's ruling of 2026-11-26: the agents work on their own where they touch only their own copy). The checks above
					// are the hard rules and stay: not the working copy, never the office file; open_document alone; the seat. An open_document of any file but the working copy still asks (it
					// may be an office model), and so does any call of the batch that is not a Revit change (run_command, an agent's own MCP server): the card then shows the whole batch.
					const needsClick = (b: { tool: string; args: unknown }) => {
						if (!(revitTools.has(b.tool) || b.tool.startsWith("revit_"))) return true;
						// without the working-copy check (a build that has none) nothing is lifted
						if (b.tool !== "open_document") return !this.d.revitWork;
						const paths = rvtPathsOf(b.args);
						return !paths.length || !paths.every((p) => this.d.isWorkCopyPath?.(projectId, p));
					};
					// the open model the user has not allowed yet: the card asks for it (its first line, revit_open_model) together with the batch. Auto mode never answers it
					// (shared/auto-mode.ts AUTO_STILL_ASKS_TOOLS); an allow is kept for that document in that Revit session (revit/open-model.ts)
					const ok = offer ? await i.ask({ ...req, batch: [openModelCardLine(offer), ...req.batch] }) : req.batch.some(needsClick) ? await i.ask(req) : true;
					if (ok && offer && projectId && this.d.grantOpenModel) {
						const g = await this.d.grantOpenModel(projectId, offer, elementIdsOf(req.batch), revitChoice).catch((e: Error) => ({ notice: null, refusal: `Revit izmaiņa NAV izpildīta (lietotājs partiju NENORAIDĪJA): ${e.message}` }));
						emit({ type: "text", text: `\n\n[lietotne] Aģents strādā atvērtajā modelī «${offer.title}» (ne darba kopijā). Lietotne to nesaglabā un nesinhronizē; to dari tu. Atļauju izslēdz apakšējā joslā.${g.notice ? ` ${g.notice}` : ""}\n\n` });
						if (g.refusal) return g.refusal;
					}
					if (ok) {
						// a confirmed Revit batch stays whole on its Revit session: other agents targeting the same Revit PID wait until it ends; other Revit PIDs run in parallel
						if (hasRevit) {
							try {
								const pid = resolveRevitPidNow();
								this.d.locks.beginBatch(owner, holder, pid, lockMeta());
								batchPid = pid;
								batchOpen = true;
							} catch (e) {
								emit({ type: "text", text: `\n\n[lietotne] Revit izmaiņa nav izpildīta: ${(e as Error).message}\n\n` });
								return `Revit izmaiņa nav izpildīta (lietotājs partiju NENORAIDĪJA): ${(e as Error).message} Mēģini vēlāk vai pasaki lietotājam.`;
							}
						}
						// counted only once the batch can run: afterBatch records a revision for it. Only a batch that changes the model: opening a file (files.open, open_document) or
						// any other confirmed call has nothing to record, and a revision then ran against a Revit that was still loading (2026-11-30)
						if (hasRevit && !onlyOpens) confirmedBatches++;
					}
					return ok;
				}, (tool, args) => OWN_DATA_TOOLS.has(tool) || freeWrite({ ...this.d.ctx, projectId }, tool, args) || this.d.freeCall?.(thread.id, tool, args) === true, (tool, args) => officeBlock({ ...this.d.ctx, projectId }, tool, args) ?? revitArgsBlock(tool, args) ?? openModelCopyBlock(tool, this.d.openModelOn?.(projectId) === true));
				// the lead's own writes take their lock after the gate has let them through, and free it when the call is done
				const locks = this.d.locks;
				const agentId = spec ? spec.id : LEAD_ID;
				// the stage is read at the call, not at the run's start: a gate the user passes mid-run opens or closes the block for the next call
				const inS5 = (): boolean => {
					if (!projectId) return false;
					try {
						const p = readProcess(ProjectStore.load(this.d.ctx.projectsDir, projectId));
						return p?.mode === "process" && p.stage === "S5";
					} catch {
						return false;
					}
				};
				// cheap tests first: only a write call of an agent other than eks reads the process file. The lanes of this run use it too: one started in S4 may still be running in S5
				const s5Refusal = (name: string): string | null => {
					const level = levelOf(name);
					return agentId !== EKS && level !== "never" && LEVEL_RANK[level] >= LEVEL_RANK.propose && !S5_OPEN(name) && inS5() ? S5_BLOCK : null;
				};
				const beforeToolCall: NonNullable<Parameters<typeof runPi>[0]["beforeToolCall"]> = async (ctx, sig) => {
					const selects = ctx.toolCall.name === "select_revit_instance";
					// the gate checks the working copy once per message, at its first change: a session switch after that change would carry the later ones past the check
					if (selects) {
						const calls = ctx.assistantMessage.content.filter((c): c is Extract<typeof c, { type: "toolCall" }> => c.type === "toolCall");
						const at = calls.findIndex((c) => c.id === ctx.toolCall.id);
						const changes = (n: string) => levelOf(n) === "confirm" && (revitTools.has(n) || n.startsWith("revit_"));
						if (calls.slice(0, at < 0 ? calls.length : at).some((c) => changes(c.name))) return { block: true, reason: SELECT_AFTER_CHANGE };
					}
					const refused = s5Refusal(ctx.toolCall.name);
					if (refused) return { block: true, reason: refused };
					const blocked = await gate.before(ctx);
					if (blocked) return blocked;
					// run_subagent / delegate only start lanes; the lanes take the locks their writes need
					if (!MAIN_TOOLS.has(ctx.toolCall.name)) {
						const key = lockKeyOf(ctx.toolCall.name, levelOf(ctx.toolCall.name), revitTools);
						if (key) {
							const lockPid = key === "revit" ? resolveRevitPidNow() : revitPid;
							const got = await locks.acquire(projectId, key, owner, ctx.toolCall.id, sig ?? signal, holder, lockPid, lockMeta());
							if (!got.ok) return { block: true, reason: got.reason };
						}
					}
					// remembered only for a choice that is going to run: a refused one never moved the agent's session
					if (selects) {
						revitChoice = (ctx.args ?? ctx.toolCall.arguments ?? null) as Record<string, unknown> | null;
						revitPid = typeof revitChoice?.pid === "number" ? revitChoice.pid : null;
						// the revit_* tools run in the tools server, another process: it reads the choice from the conversation's file before each Revit call
						try {
							mkdirSync(dirname(choicePath), { recursive: true });
							writeFileSync(choicePath, JSON.stringify(revitChoice ?? {}), "utf8");
						} catch {
							// the folder cannot be written: the tools server then goes by the working copy alone
						}
						resolveRevitPidNow();
						if (revitPid != null) notifyRevitBound({ pid: revitPid });
					}
					// the output register's catch-all (core/output-watch.ts): for a call that can write any file, the agent's output folders are listed before it and what it made is recorded after it
					outputs.before(ctx.toolCall.id, ctx.toolCall.name, ctx.args ?? ctx.toolCall.arguments);
					return undefined;
				};
				const outputs = outputWatch({ projectsDir: this.d.ctx.projectsDir, projectId, legacyDirs: projectId ? [workDirOf(this.d.ctx.appDir, projectId)] : [], scope: { run: runId, agent: agentId, thread: thread.id }, resolveTarget: (p) => resolveWrite({ ...this.d.ctx, projectId }, p) });
				const afterToolCall = async (ctx: { toolCall: { id: string } }) => {
					locks.release(ctx.toolCall.id);
					outputs.after(ctx.toolCall.id);
					return undefined;
				};

				// `let`: a fix turn after a check carries on from the conversation as the first turn left it
				let conv = this.conversations.get(thread.id);
				const rt = await this.d.runtime();
				// Where this run goes (Phase A). The agent's own provider and model (13.3) and its backup; eks, with no provider of its own, on a provider other than its authors';
				// and the backup in place of a provider that is on hold (a usage limit, a lost sign-in) so the run starts there and not on a refusal. An unknown model fails
				// below with the provider's own error.
				const fo = this.d.failover;
				let primary: Target = targetFor(spec, s);
				if (fo && spec?.id === EKS) {
					const checker = await fo.checkerTarget(spec, this.d.agents?.() ?? DEFAULT_AGENTS, s);
					if (checker) primary = checker;
				}
				const backup = backupFor(spec, s);
				const needImages = files.images.length > 0 || (conv ? countImages(this.shrink(conv.messages)) > 0 : false);
				const started = fo ? await fo.start({ agent: agentId, name: label, primary, backup, needImages }) : { on: primary, id: primary.model, took: false, notice: undefined };
				if (started.notice) emit({ type: "text", text: `[lietotne] ${started.notice}\n\n` });
				// a run already on the backup has no second one; a retry on the backup is made once
				let retried = !!started.took;
				// everything that follows the choice of provider: the model, the engine (the Claude Agent SDK for a Claude subscription, pi for every other provider; lanes use the same
				// ones), the conversation's key and, for a Claude session, the one to resume
				const shapeFor = (target: Target) => {
					const model = lookupAgentModel(rt, target.provider, target.model);
					// `claude` is true for the two engines whose own session holds the conversation (resume / onSession): the Claude Agent SDK and Antigravity's ACP server
					const antigravity = isAntigravity(target.provider);
					const claude = isClaudeSub(target.provider) || antigravity;
					const sessionRun = antigravity ? this.d.antigravityRun : this.d.claudeRun;
					if (claude && !sessionRun) throw new Error(antigravity ? ANTIGRAVITY_NOT_CONNECTED : NOT_CONNECTED);
					const key = keyOf(target);
					return { target, provider: target.provider, modelId: target.model, effort: (target.effort || undefined) as PiEffort | undefined, model, claude, engine: claude ? sessionRun! : (this.d.runAgent ?? runPi), key, resume: claude && conv && conv.key === key ? conv.sessionId : undefined, keepRecent: keepRecentFor(model.contextWindow) };
				};
				let shape = shapeFor(started.on);
				this.lastOn.set(thread.id, started.on);
				// the plan lines the user changed belong to the lead: a specialist neither carries nor clears them
				// this project's mailbox: the thread's open topics go into every prompt, and the mail tools write into it
				const mailbox = this.d.mail?.(projectId);
				const topics = mailbox ? topicsLine(openTopicsOf(thread, mailbox.topics(), mailbox.messages())) : "";
				let prompt = buildPrompt(this.pinsOf(projectId), focus, [text.trim(), files.text].filter(Boolean).join("\n\n"), spec ? "" : this.planOf(projectId, true), topics);
				let promptTokens = estimateTextTokens(prompt) + files.images.length * IMAGE_TOKENS;
				// the images go with the first turn only (a fix turn after a check has none)
				let turnImages = files.images;

				// 1. the cheap ways first: old screenshots out, old tool results cut (already-shrunk messages stay shrunk)
				// 2. at the line (80% of the window, at most 200K) the older conversation becomes a summary, before the request is made
				// (a conversation that lives on another model than this run's is not carried over: it is rebuilt from the transcript, as after a change of model)
				const historyFor = async (sh: typeof shape): Promise<AgentMessage[]> => {
					let h = conv && conv.key === sh.key ? this.shrink(conv.messages) : [];
					if (h.length && estimateContext(h).tokens + promptTokens > compactLine(sh.model.contextWindow)) h = (await this.compactHistory({ thread, rt, model: sh.model, history: h, signal, emit, keepRecent: sh.keepRecent })) ?? h;
					// The Claude subscription and Antigravity keep the conversation in their own sessions: past the line the old session stays and a new, compacted one takes over (the size is the engine's own count of its last model call)
					if (sh.claude && conv && conv.key === sh.key && conv.sessionId && (conv.tokens ?? 0) + promptTokens > compactLine(conv.window ?? sh.model.contextWindow)) {
						const done = await this.compactSession({ thread, complete: this.sessionComplete(sh.engine, rt, sh.provider, sh.modelId), model: sh.model, key: sh.key, engine: isAntigravity(sh.provider) ? "antigravity" : "claude", sessionId: conv.sessionId, before: conv.tokens ?? 0, signal, emit });
						if (done) {
							conv = this.conversations.get(thread.id);
							sh.resume = undefined;
						}
					}
					return h;
				};
				const history = await historyFor(shape);

				// Auto mode tells the agent it has everything (and, on the Claude subscription, Claude Code's own tools): it must not answer "I can't"
				const autoLine = (claudeEngine: boolean) => (full ? `

${autoFullText(claudeEngine)}` : "");
				// send_message, close_topic and the task tools: the lead's threads and a specialist's alike, never a lane
				const md: MailDeps | null = mailbox ? ({
							mailbox,
							threads: this.store(thread),
							agents: () => this.d.agents?.() ?? DEFAULT_AGENTS,
							limits: () => limitsOf(this.d.settings()),
							self: { agent: spec ? spec.id : LEAD_ID, threadId: thread.id, projectId, wave: i.wave, depth: i.depth ?? 0 },
							enqueue: () => i.wake?.(),
							note: (line) => emit({ type: "text", text: line }),
							// the project's Atmiņa, from the main process; a thread with no project (or one without data yet) has none
							notes: () => {
								if (!projectId) return null;
								try {
									return ProjectStore.load(this.d.ctx.projectsDir, projectId);
								} catch {
									return null;
								}
							},
							// read at each call: the user may switch the mode while a run goes on
							process: () => {
								if (!projectId) return null;
								try {
									return readProcess(ProjectStore.load(this.d.ctx.projectsDir, projectId));
								} catch {
									return null;
								}
							},
							notesChanged: () => i.notesChanged?.(),
							leadThread: () => this.store(thread).lead(projectId, join(this.d.chatDir, `${projectId ?? "_"}.jsonl`)),
							departments: () => this.d.departments?.() ?? [],
							held: (agent) => this.d.held?.(agent) ?? null,
							incidents: () => this.d.incidents?.(projectId) ?? [],
							retryIncident: (id) => {
								if (!this.d.retryIncident) throw new Error("Atkārtošana šeit nav pieejama.");
								return this.d.retryIncident(id, { agent: spec ? spec.id : LEAD_ID, projectId });
							},
							// the ceiling this run works under goes with the work it hands on (never raised on the way)
							level: () => (spec ? minLevel(capOf(spec) as CapLevel, i.levelCap) : i.levelCap),
							threadChanged: (t) => this.d.onThread?.(t),
							}) : null;
				// state changed inside the callbacks below (a plain object: TypeScript does not follow closure assignments of a local)
				const st = { toolsRan: false, overflowed: null as string | null, retried: false, held: null as (RunEvent & { type: "error" }) | null };
				// the tally of the fix turn now running (check before done): its model turns are added to it as they report
				let fixTally: CheckUsage | null = null;
				const attempt = async (h: AgentMessage[], sh: typeof shape) => {
					const { provider, modelId, effort, key, claude, engine, resume } = sh;
					st.overflowed = null;
					const base = estimateContext(h).tokens;
					const handle = (e: RunEvent): void => {
						if (e.type === "tool") st.toolsRan = true;
						// rule 11: Windows opens the working copy in Revit (app_confirm files.open): its missing-links popup is the same question as open_document's. Until the
						// call returns. (Revit opened by Windows runs no agent command, so the add-in reports no agent work and that popup stays the user's: PopupOwners.)
						if (e.type === "tool" && e.name === "app_confirm") openingWork = opensWorkCopyFile(e.input ?? e.detail);
						else if (e.type === "tool_result" && e.name === "app_confirm") openingWork = false;
						if ((e.type === "tool" || e.type === "tool_result") && (revitTools.has(e.name) || e.name.startsWith("revit_"))) {
							revitFlight.last = Date.now();
							const id = e.id ?? e.name;
							if (e.type === "tool") revitFlight.open.add(id);
							else revitFlight.open.delete(id);
							if (/(^|_)open_document$/.test(e.name)) openingWork = e.type === "tool" && opensWorkCopy(e.input ?? e.detail, (p) => this.d.isWorkCopyPath?.(projectId, p) ?? false);
						}
						// the tools server writes the process file in its own process: a process tool's result is how the main process learns a gate may be waiting
						if (e.type === "tool_result" && e.ok && PROCESS_TOOL.test(e.name)) {
							i.notesChanged?.();
							i.dataChanged?.(["process"]);
						}
						// the planning tools write in the tools server's process too: the window reloads what they changed
						const wrote = e.type === "tool_result" && e.ok ? PLANNING_TOOL_DATA[e.name] : undefined;
						if (wrote) i.dataChanged?.(wrote);
						const indexed = e.type === "tool_result" && e.ok ? INDEXED_TOOL.exec(e.name)?.[1] : undefined;
						if (indexed) i.dataChanged?.([indexed.startsWith("memory_") ? "memory" : "notes"]);
						if (e.type === "usage") {
							if (fixTally) addTurn(fixTally, e);
							// the Claude session's size, for the context meter (the SDK holds the messages)
							if (claude && !e.model) {
								const c = this.conversations.get(thread.id);
								if (c && c.key === key) {
									// Antigravity states the size of its context itself (`e.context`); its `input` / `output` are the sum of every model call of the turn. When it does not state it,
									// the last size grows by what this turn added to the conversation (the new message and the answer): a rough figure, never the sum
									c.tokens = e.context ? e.context.used : isAntigravity(provider) ? (c.tokens ?? 0) + promptTokens + e.output : e.input + e.cacheRead + e.cacheWrite + e.output;
									if (e.context?.window) c.window = e.context.window;
								}
							}
							try {
								appendUsage(join(this.d.ctx.appDir, "usage.jsonl"), { at: new Date().toISOString(), run: runId, project: projectId, model: e.model ?? key, input: e.input, output: e.output, cacheRead: e.cacheRead, cacheWrite: e.cacheWrite, cost: e.cost });
							} catch {
								// the log is a convenience: a full disk must not stop the run
							}
						}
						if (e.type === "done") {
							answer = e.text;
							// an agent whose answer is checked announces it done only when the checks are over (a check and a fix turn may follow)
							if (spec?.check) {
								heldDone = true;
								return;
							}
						}
						if (e.type === "error" && isContextOverflow({ stopReason: "error", errorMessage: e.message } as AssistantMessage)) {
							st.overflowed = e.message;
							// before any tool ran nothing has happened yet: held back, the run is compacted and repeated once
							if (!st.toolsRan && !st.retried) return;
							failed = true;
							emit({ ...e, message: `${e.message}\n\nKonteksts ir pilns. Spied «saspiest» virs ievades vai sāc jaunu sarunu.` });
							return;
						}
						if (e.type === "error") {
							// Before any tool ran, an error that a backup may answer (a limit, a lost sign-in, a provider that is down) is held back: below the run decides whether it is
							// tried again on the backup or shown as it is. After a tool ran nothing is resent, but the hold is still recorded so the next run starts on the backup.
							if (fo && !retried && !st.toolsRan && !signal.aborted && classifyFailure(e.message, e.hint).kind !== "other") {
								st.held = e;
								return;
							}
							fo?.record(sh.target, sh.model.id, e.message, e.hint);
							failed = true;
						}
						emit(e);
					};
					// helpers and specialists (task 8.15): lanes of their own, with the tools the gate allows them, writing one at a time
					const laneDeps: LaneDeps = {
						// each lane on the engine of its own provider (a specialist may be on another one than this run)
						run: (o) => {
							const e = this.engineOf(o.provider ?? provider);
							if (!e) throw new Error(NOT_CONNECTED);
							return e(o);
						},
						base: { runtime: rt, provider, modelId, effort },
						failover: fo,
						// a helper (no spec) carries on where this run's agent would
						backupOf: (sp) => backupFor(sp ?? spec, s),
						// a lane has no Revit (a second connection to the one Revit): no Revit rules in its text, no Revit server below
						// a walled specialist (eks) delegated in Auto mode is not told it has every tool: it has not (subagents.ts Job.walled)
						standing: (sp) => this.standing(s, sp, new Set(), true) + (sp && !autoPowers(sp.id, true) ? "" : autoLine(isClaudeSub(sp?.provider?.trim() || provider))),
						// a delegated specialist's tools run as that specialist, in the lead's thread (the parent conversation): the log names who did the work
						mcpFor: (allowed, agentId) => {
							const m: Record<string, McpLaunchSpec & { allow: readonly string[] }> = {};
							const mine = allowed.filter((n) => appSet.has(n));
							if (mine.length) m["projektesana-tools"] = { ...this.d.toolsServer(agentId ? envOf(agentId) : env), allow: mine };
							return m;
						},
						levelOf,
						refuse: s5Refusal,
						outputs,
						listed,
						revitTools,
						locks: locks.forProject(projectId, () => revitPid, { threadId: thread.id, agentId: agentIdForLock, projectId }),
						ownerPrefix: owner,
						emit: handle,
						log: this.d.agentLog ? { start: (lane, info) => this.d.agentLog!.start(runId, logMeta, info, lane), event: (lane, e) => this.d.agentLog!.event(runId, e, undefined, lane) } : undefined,
						maxParallel: () => this.d.settings().maxParallelAgents,
						maxTurns: s.maxTurnsSub,
						specs: () => this.d.agents?.() ?? DEFAULT_AGENTS,
						// a paused specialist is not handed work (holds.ts): the lead is told not to route around the pause
						held: (agentId) => this.d.held?.(agentId) ?? null,
						// Auto mode: lanes get every tool; their cards go where this run's go (the coordinator answers yes, except what stays with the user), after the same hard refusals
						...(full ? { full: true, ask: i.ask, deny: (tool: string, args: unknown) => officeBlock({ ...this.d.ctx, projectId }, tool, args) ?? revitArgsBlock(tool, args) ?? openModelCopyBlock(tool, this.d.openModelOn?.(projectId) === true), free: (tool: string, args: unknown) => OWN_DATA_TOOLS.has(tool) || freeWrite({ ...this.d.ctx, projectId }, tool, args) || this.d.freeCall?.(thread.id, tool, args) === true } : {}),
						// and a lane's Revit change is held to the working copy by the same check as this run's own (without the check a lane's Revit change is refused)
						...(this.d.revitWork ? { revitWork: revitWorkRefusal } : {}),
					};
					// the check turns of a run with `check` use the same lane machinery, with their own event sink
					lastLaneDeps = laneDeps;
					// a popup of Revit that stays open while a Revit call of this run waits: the add-in's own handler comes first, then the computer-use helper, then the user (agent/dialog-watch.ts)
					// started with the screen helper switched off too: `act` then keeps it to telling the user and the agent, and nothing is clicked
					const popupAct = () => this.d.settings().revitDialogsOnScreen !== false;
					const revitActive = () => revitFlight.open.size > 0 || Date.now() - revitFlight.last < 90_000;
					if (kit === undefined && mcp["revit"])
						kit = popupKit({
							appDir: this.d.ctx.appDir,
							resourcesDir: dirname(this.d.ctx.skillsDir ?? ""),
							run: runId,
							own: ownPathOf(this.d.ctx.appDir, (p) => this.d.isWorkCopyPath?.(projectId, p) ?? false),
							base: laneDeps.base,
							emit: handle,
							sessionPid: () => revitPid,
							openingWorkCopy: () => openingWork,
							// whose popup it is: only the add-in knows whether Revit's thread was doing the agent's work (a user's Type Properties also makes the call wait)
							agentWorking: (pid) => this.d.revitAgentWorking?.(pid) ?? Promise.resolve(null),
						});
					if (!stopDialogWatch && mcp["revit"]) {
						stopDialogWatch = startRevitDialogWatch({
							appDir: this.d.ctx.appDir,
							resourcesDir: dirname(this.d.ctx.skillsDir ?? ""),
							run: runId,
							own: ownPathOf(this.d.ctx.appDir, (p) => this.d.isWorkCopyPath?.(projectId, p) ?? false),
							base: laneDeps.base,
							kit,
							laneDeps,
							emit: handle,
							signal,
							act: popupAct,
							active: revitActive,
							waiting: () => revitFlight.open.size > 0,
							maxTurns: 14,
							tell: (text, critical) => (steerNow ? steerNow.push({ text }, () => undefined) : notices.push(text, critical)),
							onDrain: (fn) => (drainAddin = fn),
						});
					}
					const lanes = spec && !full ? [] : subagentTools(laneDeps);
					// send_message and close_topic, and for every agent report_answer; BPV and a department's lead also assign_task and escalate
					const mail = md ? [...mailTools(md), ...taskTools(md, { chief: chiefOf(md) })] : [];
					// the agent's own computer use on Revit's popups, for one still open after its call ended (the user's ruling of 2026-11-26; the rules say when, rule 10)
					const popups = mcp["revit"] && kit ? agentPopupTools(kit, { act: popupAct }) : [];
					// ask_user: only where the user is in the conversation (the coordinator leaves `question` out for agent mail and Asana runs)
					const asks = i.question ? [askUserTool(i.question, () => signal.aborted)] : [];
					const extraTools = [...lanes, ...mail, ...asks, ...(mcp["revit"] ? [dialogNoticesTool(notices)] : []), ...popups];
					const mode = isClaudeSub(provider) ? "tool_search" : isAntigravity(provider) ? "load_and_call" : "load_tools";
					const offeredAll = new Set([...Object.values(mcp).flatMap((m) => [...m.allow]), ...extraTools.map((t) => t.name)]);
					const initialActive = new Set(this.activeToolsets.get(thread.id) ?? []);
					if (spec?.id === EKS) initialActive.add("expert");
					const revitActiveOnTurn1 = revitConnected && (mode === "tool_search" ? [...offeredAll].some((n) => revitTools.has(n) || REVIT_APP_TOOLS.has(n)) : initialActive.has("revit_read") || initialActive.has("revit_edit"));
					const standingRevitTools = revitActiveOnTurn1 ? new Set([...revitTools, ...REVIT_APP_TOOLS]) : new Set<string>();
					const deferredPlan = planDeferredTools({
						offered: offeredAll,
						initialActive,
						includeRevitRulesHint: !revitActiveOnTurn1,
						revitConnected,
						leadDelegatedRevitEdit,
						mode,
						onActivate: (gid) => {
							const cur = this.activeToolsets.get(thread.id) ?? new Set<string>();
							cur.add(gid);
							this.activeToolsets.set(thread.id, cur);
						},
					});
					const standingForAttempt = this.standing(s, spec, standingRevitTools, false, projectId, deferredPlan.summaryText) + autoLine(isClaudeSub(provider)) + (asks.length ? `\n${ASK_USER_RULE}\n${NEXT_RULE}` : "");
					const seed = resume ? { summary: null, earlier: [] } : this.transcriptSeed(thread);
					const seeded = seed.summary ? withSummary(standingForAttempt, seed.summary) : standingForAttempt;
					const systemPrompt = h.length ? standingForAttempt : withEarlier(seeded, seed.earlier);
					// the agent log: what this attempt sends (the model, the system text, the prompt, the tools); everything that comes back arrives as events
					this.d.agentLog?.start(runId, logMeta, { provider, model: modelId, engine: isAntigravity(provider) ? "antigravity" : claude ? "claude" : "pi", ...(effort ? { effort } : {}), system: systemPrompt, prompt, tools: [...Object.values(mcp).flatMap((m) => [...m.allow]), ...extraTools.map((t) => t.name)], history: h.length, ...(resume ? { resumed: true } : {}), ...(retried ? { backup: true } : {}), ...(turnImages.length ? { images: turnImages.length } : {}) });
					try {
						await engine({
							runtime: rt,
							provider,
							modelId,
							effort,
							prompt,
							images: turnImages,
							systemPrompt,
							mcp,
							signal,
							maxTurns: s.maxTurns,
							beforeToolCall,
							...(full ? { builtins: true } : {}),
							afterToolCall,
							history: h,
							...(claude
								? {
										resume,
										// the session id comes with the run's first message: kept at once, so a stopped run still continues its session
										onSession: (sessionId: string) => this.conversations.set(thread.id, { key, messages: [], lastAdded: null, sessionId, tokens: conv?.key === key ? conv.tokens : undefined, window: conv?.key === key ? conv.window : undefined }),
									}
								: { onMessages: (messages: AgentMessage[]) => this.conversations.set(thread.id, { key, messages, lastAdded: Math.max(0, estimateContext(messages).tokens - base) }) }),
							onEvent: handle,
							extraTools: extraTools.length ? extraTools : undefined,
							...(deferredPlan.config ? { deferred: deferredPlan.config } : {}),
							// a message the user writes while this attempt goes is read after its current step: the engine reads it (pi's steer), the thread keeps it from that moment
							// always taken: the popup watch uses the same handle to tell the agent what the app did in Revit (steerNow), the user's own messages go on as before
							onSteer: (h: SteerHandle | null) => {
								steerNow = h;
								i.onSteer?.(
												h && {
													push: (m, taken) =>
														h.push({ text: buildPrompt([], m.focus, [m.text.trim(), m.files.text].filter(Boolean).join("\n\n")), images: m.files.images.length ? m.files.images : undefined }, () => {
															try {
																this.remember(thread, "user", m.text, m.files.refs);
															} catch {
																// the history is a convenience for reopening the chat; the agent has the message
															}
															emit({ type: "steered", text: m.text, ...(m.files.refs.length ? { attachments: m.files.refs } : {}) });
															taken();
														}),
													withdraw: () => h.withdraw(),
												},
											);
							},
						});
					} finally {
						// an attempt that died in the middle of a Revit tool sends no tool_result: without this the run would look "waiting for Revit" for good
						revitFlight.open.clear();
						openingWork = false;
					}
				};
				await attempt(history, shape);
				if (st.overflowed && !st.toolsRan && !st.retried && !signal.aborted) {
					// the model refused the request for its size, although the estimate said it fits: summarize harder and ask again, once
					st.retried = true;
					const smaller = history.length ? await this.compactHistory({ thread, rt, model: shape.model, history, signal, emit, keepRecent: Math.floor(shape.keepRecent / 2) }) : null;
					if (smaller) await attempt(smaller, shape);
					else {
						failed = true;
						emit({ type: "error", engine: "pi", message: `${st.overflowed}\n\nKonteksts ir pilns, un to nevarēja saspiest. Sāc jaunu sarunu vai pievieno mazāk.` });
					}
				}
				// An error held back before any tool ran (a usage limit, a lost sign-in, a provider that is down): the provider is put on hold when the error says so, and the run is
				// tried once more on the backup when that is allowed (agent-to-agent work, or automatic recovery on); else the error is shown as the provider wrote it. The retry is
				// this same run, so it has the gate, the tools, the depth and the wave it had: a resend never carries more than the first try.
				if (st.held) {
					const err = st.held;
					st.held = null;
					const d = fo ? await fo.afterFailure({ agent: agentId, name: label, on: shape.target, id: shape.model.id, backup: retried ? null : backup, error: err.message, hint: err.hint, toolsRan: st.toolsRan, aborted: signal.aborted, mode: i.peer ? "peer" : "direct", recovery: s.automaticRecovery === true, needImages }) : null;
					if (d?.notice) emit({ type: "text", text: `

[lietotne] ${d.notice}

` });
					let next: typeof shape | null = null;
					if (d?.retryOn) {
						try {
							next = shapeFor(d.retryOn);
						} catch {
							// the backup cannot be set up (its model is gone from the catalogue): the first error stands
						}
					}
					if (next) {
						retried = true;
						shape = next;
						this.lastOn.set(thread.id, d!.retryOn!);
						// the notice above names the switch once per stretch; this line says it for this run
						if (!d?.notice) emit({ type: "text", text: `

[lietotne] Atkārto ar ${fo!.label(d!.retryOn!.provider)} (rezerve).

` });
						await attempt(await historyFor(shape), shape);
					} else {
						failed = true;
						emit(err);
					}
				}
				if (fo && !failed && !signal.aborted) fo.worked(agentId, shape.target, shape.model.id);
				// Check before done (the agent's `check` setting; OpenMausBot server/host/check-work.ts): the answer is read against the request by a checker, and the agent fixes what it
				// found, up to `maxChecks` checks (3) and one fix fewer; each is a full turn, shown on the run card. The loop's bounds are core/check-work.ts's, so they hold whatever the
				// models say. Any failure of the checking leaves the answer as it is.
				if (spec?.check && !failed && !signal.aborted && worthChecking(answer, st.toolsRan)) {
					const cw = spec.check;
					const max = roundsOf(cw);
					const began = Date.now();
					const request = [text.trim(), files.text].filter(Boolean).join("\n\n");
					const specs = this.d.agents?.() ?? DEFAULT_AGENTS;
					const checkerSpec = cw.agent ? findSpec(specs, cw.agent) : undefined;
					// who checks: the named agent; else the named provider and model; else another provider than the worker's; else the worker's own
					const on: Target | null = checkerSpec ? null : cw.provider?.trim() ? { provider: cw.provider.trim(), model: cw.model?.trim() ?? "", effort: "" } : fo ? await fo.otherProvider(shape.target) : null;
					const label = checkerSpec ? checkerSpec.name : fo && on ? fo.label(on.provider) : "pārbaudītājs";
					const usageSink = (e: RunEvent): void => {
						// the check turns' tokens are counted in the run and logged like any turn's; their lane lines are not shown (the check line says it)
						if (e.type !== "usage") return;
						addTurn(turn, e);
						try {
							appendUsage(join(this.d.ctx.appDir, "usage.jsonl"), { at: new Date().toISOString(), run: runId, project: projectId, model: e.model ?? keyOf(shape.target), input: e.input, output: e.output, cacheRead: e.cacheRead, cacheWrite: e.cacheWrite, cost: e.cost });
						} catch {
							// the log is a convenience
						}
						emit(e);
					};
					// what each check turn used on its own (the lane's model turns), and what the whole loop used
					let turn = noUsage();
					const all = noUsage();
					let checksMade = 0;
					let fixesMade = 0;
					const end = (n: number, v: { verdict: "pass" | "issues" | "cannot" | "unclear"; count?: number; report: string }) => {
						addTally(all, turn);
						emit({ type: "check", n, of: max, by: label, phase: "end", ...v, usage: turn });
					};
					let report = "";
					for (let round = 1; !signal.aborted; round++) {
						if (Date.now() - began > CHECK_MAX_MS) {
							end(round, { verdict: "cannot", report: `Pārbaude aizņēma vairāk par ${Math.round(CHECK_MAX_MS / 60_000)} min; atbilde nodota tāda, kāda ir.` });
							break;
						}
						emit({ type: "check", n: round, of: max, by: label, phase: "start" });
						turn = noUsage();
						checksMade++;
						const job: Job = {
							id: `c${Date.now().toString(36)}${round}`,
							label: `Pārbaude ${round}/${max}`,
							agent: checkerSpec?.name,
							...(checkerSpec ? { agentId: checkerSpec.id, spec: checkerSpec } : {}),
							task: checkBrief({ worker: spec.name, round, max, request, answer, earlier: report }),
							system: checkerSpec ? this.standing(s, checkerSpec, new Set(), true) + RULES : CHECKER_SYSTEM,
							// read tools only: it opens the files and pages the answer names, and changes nothing
							allowed: laneTools(listed, levelOf, "read").filter((n) => !revitTools.has(n)),
							...(checkerSpec
								? { ...(checkerSpec.provider?.trim() ? { provider: checkerSpec.provider.trim() } : {}), ...(checkerSpec.model?.trim() ? { model: checkerSpec.model.trim() } : {}), ...(checkerSpec.effort ? { effort: checkerSpec.effort } : {}) }
								: on
									? { provider: on.provider, ...(on.model ? { model: on.model } : {}) }
									: {}),
						};
						const [r] = await runLanes({ ...lastLaneDeps!, emit: usageSink }, [job], signal);
						if (signal.aborted) break;
						if (!r.ok) {
							end(round, { verdict: "cannot", report: `Pārbaudītājs nevarēja strādāt: ${r.report}` });
							break;
						}
						const v = readVerdict(r.report);
						report = r.report;
						end(round, { verdict: v.kind, ...(v.kind === "issues" ? { count: v.count } : {}), report: v.kind === "cannot" ? v.reason || r.report : r.report });
						if (afterCheck(v, round, max).do === "end") break;
						// the fix: a full turn of the agent itself, in its own conversation, on what the checker found
						emit({ type: "check", n: round, of: max, by: label, phase: "fix" });
						const before = answer;
						const fixText = fixBrief(label, r.report, round, max);
						this.remember(thread, "assistant", before);
						// the app's own brief to the agent, not the user's words: marked, so a redo or a fork does not count it as a message the user wrote
						this.remember(thread, "user", fixText, undefined, { from: "app" });
						// the first answer is a line of its own now; the fix turn's text starts again (what the run's card shows between tool calls belongs to the turn that wrote it)
						record.said = "";
						conv = this.conversations.get(thread.id);
						prompt = fixText;
						promptTokens = estimateTextTokens(prompt);
						turnImages = [];
						st.held = null;
						st.overflowed = null;
						answer = "";
						shape = shapeFor(shape.target);
						const fixed = noUsage();
						fixTally = fixed;
						fixesMade++;
						try {
							await attempt(await historyFor(shape), shape);
						} finally {
							fixTally = null;
							addTally(all, fixed);
							emit({ type: "check", n: round, of: max, by: label, phase: "fixed", usage: fixed });
						}
						if (st.held) {
							failed = true;
							emit(st.held);
							st.held = null;
						}
						if (st.overflowed && !failed) {
							failed = true;
							emit({ type: "error", engine: "pi", message: `${st.overflowed}\n\nKonteksts ir pilns pārbaudes laikā.` });
						}
						if (failed || signal.aborted || !answer.trim()) {
							// the fix gave nothing: the answer stays as it was, and the checks end
							answer = before;
							break;
						}
					}
					// one line for the whole loop: the checks and fixes made and what they used
					if (checksMade) emit({ type: "check", n: checksMade, of: max, by: label, phase: "total", checks: checksMade, fixes: fixesMade, usage: all });
				}
				// the answer is final now: the "done" an agent with checks held back goes out with the last answer
				if (heldDone && !failed && !signal.aborted) emit({ type: "done", text: answer });
			} catch (e) {
				failed = true;
				emit({ type: "error", engine: "pi", message: (e as Error).message });
			} finally {
				// the run's work is over. Whether Stop had been pressed by now is fixed here (a Stop during the revision capture below does not make the run "stopped"), and the answer
				// line is written now unless the revision capture is still to come: what the app reports then goes on the same line
				sealedAborted = signal.aborted;
				record.sealedAt = Date.now();
				if (!(!signal.aborted && confirmedBatches > 0 && projectId && this.d.afterBatch)) {
					try {
						save();
					} catch {
						// retried at the run's very end; a failed write must not hide how the run ended
					}
				}
			}
			// the agent's model edits are done: end the batch hold before afterBatch (revision capture only reads Revit and can wait on a popup)
			if (batchOpen) {
				this.d.locks.endBatch(owner, batchPid);
				batchOpen = false;
			}
			// after a batch the user confirmed: the app captures a revision and runs the room check (6.2, 6.5)
			// skipped when stopped, and raced against signal so Stop never hangs behind a blocked Revit call
			if (!signal.aborted && confirmedBatches > 0 && projectId && this.d.afterBatch) {
				try {
					emit({ type: "text", text: "\n\n[lietotne] Fiksē revīziju un pārbauda telpas…" });
					let onAbort: (() => void) | null = null;
					const aborted = new Promise<never>((_, rej) => {
						onAbort = () => rej(new Error("aborted"));
						if (signal.aborted) onAbort();
						else signal.addEventListener("abort", onAbort, { once: true });
					});
					const r = await Promise.race([this.d.afterBatch(projectId, answer.slice(0, 500), revitChoice, signal), aborted]).finally(() => {
						if (onAbort) signal.removeEventListener("abort", onAbort);
					});
					if (!signal.aborted) emit({ type: "text", text: `\n[lietotne] ${r}` });
				} catch (e) {
					if (!signal.aborted) emit({ type: "error", engine: "pi", message: `Revīzija netika fiksēta: ${(e as Error).message}` });
				}
			}
		} finally {
			// whatever happened above (a throw in the revision capture, a lock release), the run's line is written; the abort listener goes with the run
			signal.removeEventListener("abort", onStop);
			try {
				save();
			} catch {
				// the line is a convenience for the chat after a restart; the run's end goes on without it
			}
			stopDialogWatch?.();
			// the seat first (after afterBatch, which ran above): a throw in endBatch or releaseOwner must not keep the next run off Revit for good
			this.d.locks.releaseSeat(owner);
			try {
				if (batchOpen) this.d.locks.endBatch(owner, batchPid);
			} finally {
				this.d.locks.releaseOwner(owner);
			}
		}
		return { ok: !failed && !signal.aborted, answer, confirmedBatches };
	}

	private pinsOf(projectId: string | null): Pin[] {
		if (!projectId) return [];
		try {
			return ProjectStore.load(this.d.ctx.projectsDir, projectId).read("pins");
		} catch {
			return [];
		}
	}

	/** The plan lines this turn carries when the user changed the plan: `take` clears the mark (the prompt is being sent). */
	private planOf(projectId: string | null, take: boolean): string {
		if (!projectId) return "";
		try {
			const store = ProjectStore.load(this.d.ctx.projectsDir, projectId);
			return take ? takePendingPlanText(store) : peekPendingPlanText(store);
		} catch {
			return "";
		}
	}

	/** Forgets the in-memory conversation (new topic, or the model changed). The transcript stays. */
	reset(threadId: string) {
		this.conversations.delete(threadId);
		this.compactions.delete(threadId);
		this.activeToolsets.delete(threadId);
	}

	/** What the next request carries, where the limits are, and what the message being typed would add. */
	async context(thread: Thread, draft?: { text: string; focus: FocusItem[] }): Promise<ContextInfo> {
		const s = this.d.settings();
		// the thread's own agent: the lead's number is the guard's, a specialist's has its own text, declarations and model
		const agent = this.specOf(thread);
		const mf = this.modelFor(s, agent, thread);
		const model = lookupAgentModel(await this.d.runtime(), mf.provider, mf.modelId);
		const conv = this.conversations.get(thread.id);
		const live = conv && conv.key === mf.key && conv.messages.length > 0 ? conv : null;
		const est = live ? estimateContext(live.messages) : null;
		const b = live ? breakdown(live.messages) : null;
		// a Claude session: its size is what the SDK reported for the last turn; there is no breakdown (the messages are the SDK's)
		const sdkTokens = !live && conv && conv.key === mf.key && conv.sessionId ? (conv.tokens ?? null) : null;
		// the window the engine's own server states for the model wins over the catalogue's figure
		const window = !live && sdkTokens !== null && conv?.window ? conv.window : model.contextWindow;
		const fixedEstimate = fixedTokens(agent, this.standingDeps(s, agent, undefined, thread.projectId), declarationTokens(agent));
		return {
			window,
			compactAt: compactLine(window),
			used: est ? est.tokens : sdkTokens,
			source: est ? est.source : sdkTokens !== null ? "usage" : "none",
			// an engine session has no messages here: the size is split into the base (rules, skills, tool descriptions) and the rest, which is the conversation with its tool results
			parts: b ? { fixed: b.fixed, chat: b.chat, docs: b.docs, tools: b.tools, images: b.images } : sdkTokens !== null ? { fixed: Math.min(fixedEstimate, sdkTokens), chat: Math.max(0, sdkTokens - fixedEstimate), docs: 0, tools: 0, images: 0 } : null,
			imageCount: b?.imageCount ?? 0,
			messages: live?.messages.length ?? 0,
			fixedEstimate,
			lastAdded: live?.lastAdded ?? null,
			compactions: this.compactions.get(thread.id) ?? 0,
			// the Fokuss line is sent with every message, "Fokuss: nekas" included
			draft: draft ? { text: estimateTextTokens(draft.text), focus: estimateTextTokens(focusText(draft.focus)), pins: estimateTextTokens(pinsText(this.pinsOf(thread.projectId))), plan: estimateTextTokens(this.planOf(thread.projectId, false)) } : null,
		};
	}

	/** Summarizes the thread's conversation now; the caller guards against a run going on. */
	async compactNow(thread: Thread, signal?: AbortSignal): Promise<{ before: number; after: number }> {
		const mf = this.modelFor(this.d.settings(), this.specOf(thread), thread);
		const conv = this.conversations.get(thread.id);
		if (isAntigravity(mf.provider) || isClaudeSub(mf.provider)) {
			// the engine holds the conversation in its own session: the old session stays, the next message opens a new one from the summary
			if (!conv || conv.key !== mf.key || !conv.sessionId) throw new Error("Nav ko saspiest: šīs sarunas sesijas nav (jauna saruna, mainīts modelis vai lietotne pārstartēta).");
			const engine = this.engineOf(mf.provider);
			if (!engine) throw new Error(isAntigravity(mf.provider) ? ANTIGRAVITY_NOT_CONNECTED : NOT_CONNECTED);
			const rt = await this.d.runtime();
			const before = conv.tokens ?? 0;
			const events: RunEvent[] = [];
			const done = await this.compactSession({ thread, complete: this.sessionComplete(engine, rt, mf.provider, mf.modelId), model: lookupAgentModel(rt, mf.provider, mf.modelId), key: mf.key, engine: isAntigravity(mf.provider) ? "antigravity" : "claude", sessionId: conv.sessionId, before, signal: signal ?? new AbortController().signal, emit: (e) => events.push(e) });
			if (!done) throw new Error((events.find((e) => e.type === "compact" && e.phase === "failed") as { message?: string } | undefined)?.message ?? "Saspiešana neizdevās.");
			const after = (events.find((e) => e.type === "compact" && e.phase === "done") as { after?: number } | undefined)?.after ?? 0;
			return { before, after };
		}
		if (!conv || conv.key !== mf.key || !conv.messages.length) throw new Error("Nav ko saspiest: šīs sarunas konteksts atmiņā ir tukšs (jauna saruna, mainīts modelis vai lietotne pārstartēta).");
		const rt = await this.d.runtime();
		const model = lookupAgentModel(rt, mf.provider, mf.modelId);
		const history = this.shrink(conv.messages);
		const before = estimateContext(conv.messages).tokens;
		const c = await compactMessages(history, { complete: this.completeFn(rt), model, keepRecentTokens: keepRecentFor(model.contextWindow), signal, maxInputTokens: Math.floor(model.contextWindow * 0.7) });
		if (!c) throw new Error(`Nav ko saspiest: sarunā ir tikai viens posms, vai viss (${before} tokeni) ietilpst nesenajā daļā.`);
		const archive = this.store(thread).archive(thread.id, { engine: "pi", tokens: { before, after: c.tokensAfter }, summary: c.summary, body: archiveBody(conv.messages) });
		this.rememberCompaction(thread, c.summary, before, c.tokensAfter, { archive });
		this.conversations.set(thread.id, { key: conv.key, messages: c.messages, lastAdded: null });
		this.activeToolsets.delete(thread.id);
		return { before, after: c.tokensAfter };
	}
}

const LANE_BRIEF_KEEP = 600;
const LANE_REPORT_KEEP = 1500;
const LANE_TOOLS_KEEP = 40;
// what the run card and the chat showed beyond the answer is kept with limits: the transcript is one file per conversation and is read whole
const NOTES_KEEP = 40;
const NOTE_CHARS = 20_000;
const NOTICES_KEEP = 40;
const NOTICE_CHARS = 1000;
const AFTER_KEEP = 10;
const CONFIRMS_KEEP = 40;
const CONFIRM_BATCH_KEEP = 4000;
const ERROR_KEEP = 4000;
/** the app's own notes in the text stream start with this marker (the chat draws them as small notices, not as the agent's words) */
const APP_NOTE = /^\s*\[lietotne\]\s*/i;

/** What one run did, as its events told it: the record the answer line keeps is made from this (`runRecordOf`). Display only, apart from the helpers' reports. */
export interface RunTrace {
	began: number;
	/** the run's own tool calls */
	steps: number;
	lanes: Map<string, LaneRecord & { began: number }>;
	/** the run's own steps in order (the first STEP_RECORD_KEEP); a step with no result yet is in `open` too */
	stepList: StepRecord[];
	open: Map<string, { step: StepRecord; began: number }>;
	/** the text of the model message being written now (a message ends at a `turn` or a `tool`) */
	said: string;
	/** the messages that ended before the last one: the text the agent wrote between its tool calls */
	notes: string[];
	/** retry lines, compaction lines and the app's notes while the run worked */
	notices: string[];
	/** the app's notes after the run's work was over (the revision capture, the room check) */
	after: string[];
	error?: string;
	/** when the run's work was over: what comes after goes to `after` */
	sealedAt?: number;
	/** the notice a retry or a compaction start wrote (its place in `notices`): the next one of its kind replaces it while it is still the last notice */
	live: { at: number; kind: "retry" | "compact" } | null;
	/** a compaction started and is not over yet (kept apart from `live`, which every other notice resets): a "done" with none open is the Claude SDK's own, which has no start and no transcript line */
	compacting: boolean;
	/** the title of a source for a step's words (reading «Title», not an id) */
	title: (id: string) => string | null;
}

export function newTrace(title: (id: string) => string | null = () => null): RunTrace {
	return { began: Date.now(), steps: 0, lanes: new Map(), stepList: [], open: new Map(), said: "", notes: [], notices: [], after: [], live: null, compacting: false, title };
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const safe = (s: string, n: number) => cut(redact(s), n);

/** The message being written is over: what it said becomes a note (unless it is empty). */
function endMessage(r: RunTrace): void {
	const t = r.said.trim();
	r.said = "";
	if (t && r.notes.length < NOTES_KEEP) r.notes.push(safe(t, NOTE_CHARS));
}

/**
 * A line the chat shows as a small notice, in the chat's own way: one line per run of retries (the next attempt replaces the last), one per compaction (its end replaces its
 * start), every other note a line of its own. After the run's work the app's notes go to `after`.
 */
function notice(r: RunTrace, text: string, kind: "retry" | "compact-start" | "compact-end" | "compact-done" | "note"): void {
	if (r.sealedAt !== undefined) {
		if (kind === "compact-done") return;
		if (r.after.length < AFTER_KEEP) r.after.push(safe(text, NOTICE_CHARS));
		return;
	}
	const line = safe(text, NOTICE_CHARS);
	const open = r.live && r.live.at === r.notices.length - 1 ? r.live : null;
	if (kind === "compact-done") {
		if (open?.kind === "compact") r.notices.pop();
		r.live = null;
		return;
	}
	if (open && ((kind === "retry" && open.kind === "retry") || (kind === "compact-end" && open.kind === "compact"))) {
		r.notices[open.at] = line;
		r.live = kind === "retry" ? open : null;
		return;
	}
	if (r.notices.length >= NOTICES_KEEP) return;
	r.notices.push(line);
	r.live = kind === "retry" ? { at: r.notices.length - 1, kind: "retry" } : kind === "compact-start" ? { at: r.notices.length - 1, kind: "compact" } : null;
}

/** Adds one event of the run to its record: its steps, the text it wrote, the notes of the app, and a lane's start, step and end. */
export function noteRun(r: RunTrace, e: RunEvent): void {
	switch (e.type) {
		case "text": {
			// the app's own notes ride in the text stream: they are notices, not the agent's words
			for (const part of e.text.split(/(?=\[lietotne\])/i)) {
				if (APP_NOTE.test(part)) {
					const note = part.replace(APP_NOTE, "").trim();
					if (note) notice(r, note, "note");
				} else if (r.sealedAt === undefined) {
					r.said += part;
					// text on the screen between two retries ends the first stretch: the chat starts a new retry line after it (a tool call or a turn draws no line, so they do not)
					if (part) r.live = null;
				}
			}
			return;
		}
		case "turn":
			endMessage(r);
			return;
		case "tool": {
			endMessage(r);
			r.steps++;
			if (r.stepList.length >= STEP_RECORD_KEEP) return;
			const step: StepRecord = { label: toolLine(e.name, e.detail, r.title).text, tool: e.name, status: "stopped" };
			r.stepList.push(step);
			r.open.set(e.id ?? `${e.name}#${r.steps}`, { step, began: Date.now() });
			return;
		}
		case "tool_result": {
			// the result completes the call it answers; without an id, the newest unfinished call of that tool
			const key = e.id && r.open.has(e.id) ? e.id : [...r.open.keys()].reverse().find((k) => r.open.get(k)!.step.tool === e.name);
			const o = key === undefined ? undefined : r.open.get(key);
			if (!o || key === undefined) return;
			r.open.delete(key);
			o.step.status = e.ok ? "ok" : "failed";
			o.step.ms = Date.now() - o.began;
			const failure = e.ok ? "" : (e.detail ?? e.output ?? "");
			if (failure) o.step.detail = safe(failure, STEP_DETAIL_KEEP);
			return;
		}
		case "retry":
			// what had streamed stays in the chat above the retry line; the next attempt replaces the line
			endMessage(r);
			notice(r, `Savienojums pārtrūka (${e.message}). Atkārto ${e.attempt}/${e.of} pēc ${Math.round(e.delayMs / 1000)} s…`, "retry");
			return;
		case "compact":
			// The app's own finished compaction is a line of the transcript itself (its summary), written before this event: only its start (while it is not over) and a failure are
			// notices. The Claude SDK compacts by itself and sends a "done" with no start and no transcript line: the chat showed "Saruna saspiesta: …", so that one is a notice.
			if (e.phase === "start") {
				r.compacting = true;
				notice(r, `Saruna ir ${fmtTokens(e.before)} tokenu — saspiež vecāko daļu…`, "compact-start");
			} else if (e.phase === "done") {
				const own = r.compacting;
				r.compacting = false;
				if (own) notice(r, "", "compact-done");
				else notice(r, `Saruna saspiesta: ${fmtTokens(e.before)} → ≈${fmtTokens(e.after ?? 0)} tokeni`, "note");
			} else {
				r.compacting = false;
				notice(r, `Saspiešana neizdevās, darbs turpinās bez tās: ${e.message ?? ""}`, "compact-end");
			}
			return;
		case "error":
			// after the run's work an error is the app's report (the revision that was not captured), not the run's own
			if (r.sealedAt !== undefined) notice(r, e.message, "note");
			else r.error = safe(e.message, ERROR_KEEP);
			return;
		case "lane":
			break;
		default:
			return;
	}
	if (e.phase === "start") {
		r.lanes.set(e.id, { id: e.id, label: e.label, ...(e.agent ? { agent: e.agent } : {}), ok: false, ...(e.brief ? { brief: e.brief.slice(0, LANE_BRIEF_KEEP) } : {}), tools: [], began: Date.now() });
		return;
	}
	const l = r.lanes.get(e.id);
	if (!l) return;
	// a step's call (not its result, which comes again with `ok`)
	if (e.phase === "step" && e.n !== undefined && e.ok === undefined && l.tools.length < LANE_TOOLS_KEEP) l.tools.push(e.text ?? e.tool ?? "");
	if (e.phase === "end") {
		l.ok = e.ok === true;
		if (e.report) l.report = e.report.slice(0, LANE_REPORT_KEEP);
		l.ms = e.ms ?? Date.now() - l.began;
	}
}

/**
 * The record an answer line keeps: written for every run that started, also one that only talked, was stopped or failed (the chat rebuilt from the transcript then shows
 * what the live chat showed). `answer`: the run's final answer; when there is none, what had streamed of the last message is kept as a note (the line's own text is then
 * a few words, see `answerWords`).
 */
export function runRecordOf(runId: string, r: RunTrace, ok: boolean, more: { end?: "stopped" | "failed"; confirms?: readonly ConfirmRecord[]; answer?: string } = {}): RunRecord {
	const notes = [...r.notes];
	// an answer written, then one more tool call, then an empty end: the message was moved into the notes and the run's answer is the same words: shown once, as the answer
	const finalWords = (more.answer ?? "").trim() ? safe(more.answer!, NOTE_CHARS).trim() : "";
	if (notes.length && finalWords && notes[notes.length - 1]!.trim() === finalWords) notes.pop();
	const partial = r.said.trim();
	if (!(more.answer ?? "").trim() && partial && notes.length < NOTES_KEEP) notes.push(safe(partial, NOTE_CHARS));
	const confirms = (more.confirms ?? []).slice(0, CONFIRMS_KEEP).map((c) => ({ id: c.id, tool: c.tool, batch: safe(c.batch, CONFIRM_BATCH_KEEP), ...(c.allow !== undefined ? { allow: c.allow } : {}) }));
	return {
		runId,
		ms: Date.now() - r.began,
		steps: r.steps,
		ok,
		lanes: [...r.lanes.values()].map(({ began: _b, ...l }) => l),
		...(r.stepList.length ? { stepList: r.stepList.map((s) => ({ ...s })) } : {}),
		...(more.end ? { end: more.end } : {}),
		// a stopped run's "error" is only the engine saying it was aborted: the end word says it
		...(r.error && more.end !== "stopped" ? { error: r.error } : {}),
		...(notes.length ? { notes } : {}),
		...(confirms.length ? { confirms } : {}),
		...(r.notices.length ? { notices: [...r.notices] } : {}),
		...(r.after.length ? { after: [...r.after] } : {}),
	};
}

/**
 * The words of an answer line. No line is ever empty (an empty line would reach the model): a run that did work, was stopped or failed and wrote nothing says how it ended.
 * A plain successful run that did nothing and said nothing gets "" (no line at all, as before): the readers of the last answer (the Asana worker, the routines) must never
 * take an invented sentence for the agent's words.
 */
export function answerWords(answer: string, o: { did: boolean; aborted: boolean; failed: boolean }): string {
	if (answer.trim()) return answer;
	if (o.aborted) return "(Apturēts pirms atbildes.)";
	if (o.failed) return "(Gājiens beidzās ar kļūdu pirms atbildes.)";
	return o.did ? "(Darbs pabeigts bez teksta atbildes.)" : "";
}
