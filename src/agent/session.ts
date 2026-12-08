// The agent as the main process runs it: one conversation per project (the lead's thread), one run at a time, the approval gate, the Fokuss.
// The run itself lives in ThreadRunner (thread-runner.ts); this class is the facade the IPC handlers call.
// No Electron imports: the runtime, the settings and the event sink are injected.
import type { Api, Model } from "@earendil-works/pi-ai";
import { join } from "node:path";
import { readWaits, waitsFile } from "../core/waits.js";
import { memberName, ROOM_MAX, ROOM_MIN } from "../shared/room.js";
import type { AgentStatus, ChatAttachment, ChatEntry, ContextInfo, ConversationArchive, FileCost, FocusItem } from "../shared/api.js";
import type { Activity } from "../shared/activity.js";
import { measureAttachment, prepareAttachments, type PreparedAttachments } from "./attachments.js";
import { type Complete } from "./compact.js";
import { archiveText } from "./session-compact.js";
import { imageLimits } from "./context.js";
import type { RunEvent, Settings } from "../shared/types.js";
import { isPiProvider, lookupPiModel, PI_PROVIDERS, piAuthState, piProviderInfo, runPi, seesImages, type McpLaunchSpec, type PiRuntime } from "./pi/index.js";
import { CLAUDE_SUB, CLAUDE_SUB_LABEL, isClaudeSub } from "./claude/provider.js";
import { lookupAgentModel } from "./agent-model.js";
import { Failover, ProviderHolds } from "./failover/index.js";
import type { ClaudeRunOptions } from "./claude/run.js";
import { ANTIGRAVITY, ANTIGRAVITY_LABEL, isAntigravity } from "./antigravity/provider.js";
import type { AntigravityRunOptions } from "./antigravity/run.js";
import type { ToolCtx } from "./tools/context.js";
import type { Level } from "./tools/levels.js";
import { findSpec, type AgentSpec } from "../shared/agent-types.js";
import type { Department } from "../shared/departments.js";
import { parseMention } from "../shared/mention.js";
import { LEAD_ID, type PauseTarget, type QueueView, type RunMeta, type SteerView, type Thread, type WaitingItem } from "../shared/thread-types.js";
import { BPV_ID, DEFAULT_DEPARTMENTS } from "../shared/departments.js";
import { parseEveryone, toEveryoneText } from "../shared/everyone.js";
import { Holds } from "../core/holds.js";
import { IncidentStore } from "../core/incidents.js";
import { DEFAULT_AGENTS } from "./subagents.js";
import { ThreadStore, knownProjects, threadsDir } from "../core/threads.js";
import { Mailbox, mailDir, type Message, type Topic } from "../core/messages.js";
import { waitingQuestions } from "../core/notes.js";
import { eksLastRun, waitingEksStarts, waitingEscalations, waitingGates } from "../core/process-waiting.js";
import { ProjectStore } from "../core/store.js";
import { EKS } from "../core/process-def.js";
import { closeEksQuestions } from "./mail.js";
import { LockRegistry } from "./locks.js";
import { Coordinator, type SystemPost } from "./coordinator.js";
import { ThreadRunner, type Conversation } from "./thread-runner.js";
import type { AgentLog } from "../core/agent-log.js";

/** What the working-copy check found (main.ts revitWork). */
export interface RevitWorkState {
	/** the batch may run here: the project's working copy, or the open model the user allowed (`open`) */
	ok: boolean;
	title: string;
	/** the Revit process id that answered, when known */
	pid?: number | null;
	/** what the agent is told instead of the generic refusal (several Revit sessions and none chosen) */
	hint?: string;
	path?: string;
	workshared?: boolean;
	/** ok because the user allowed this open model (not a working copy): nothing may save it */
	open?: boolean;
	/** not ok, but the user may allow this open model (the gate asks with a card instead of refusing) */
	canOpen?: boolean;
	/** the ownership of the batch's elements on a workshared model */
	ownership?: import("../revit/open-model.js").Ownership;
}

/** The open model the gate asks the user to allow. */
export interface OpenModelOffer {
	title: string;
	path: string;
	pid: number | null;
	workshared: boolean;
}

export interface ToolServer extends McpLaunchSpec {
	/** every tool name the server may list; the gate's level table filters what is offered */
	tools: readonly string[];
	levels: Record<string, Level>;
}

export interface SessionDeps {
	runtime: () => Promise<PiRuntime>;
	settings: () => Settings;
	/** how to start the app's tools server with a given context */
	/** how to start the app's tools server with a given context (env includes the Revit launch for the named commands) */
	toolsServer: (env: Record<string, string>) => McpLaunchSpec;
	/** the Revit MCP server, when configured; null = not connected */
	revit: () => ToolServer | null;
	/** whether at least one live Revit session is currently running; absent = treat revit() !== null as connected */
	revitLive?: () => boolean;
	ctx: Omit<ToolCtx, "projectId" | "runDir" | "agent" | "thread">;
	/** the specialists the agent may delegate to (task 8.15); the shipped ones when absent */
	agents?: () => AgentSpec[];
	/** the departments, in their order, with their leads: who may hand out tasks in a department (core/chief.ts) and the name in a pause refusal; none when absent */
	departments?: () => Department[];
	runsDir: string;
	/** the agent log: what each run starts with (system text, prompt, tools); its events come through `emit`. Absent in tests that do not look at it. */
	agentLog?: AgentLog;
	chatDir: string;
	/** every event of a run; `meta` is the envelope the coordinator stamps (thread, agent, project, wave) */
	emit: (runId: string, event: RunEvent, meta: RunMeta) => void;
	/** a thread's stored state changed (running, waiting-confirm, idle) */
	onThread?: (t: Thread) => void;
	/** an agent made or dropped a wait (check_back): the Rutīnas tab reads them again */
	onWaits?: (projectId: string | null) => void;
	/** the run table or the queue changed */
	onQueue?: (v: QueueView) => void;
	/** what waits for the user changed (Gaida tevi) */
	onWaiting?: (items: WaitingItem[]) => void;
	onData?: (projectId: string | null, what: string[]) => void;
	/** one model call for the summaries; the app streams through pi, tests inject a fake */
	complete?: Complete;
	/** the agent loop; defaults to pi's, tests inject a scripted one */
	runAgent?: typeof runPi;
	/** the Claude subscription engine (Agent SDK), bound to the user's setup-token; absent = not offered (tests, or not built in) */
	claudeRun?: (o: ClaudeRunOptions) => Promise<void>;
	/** how the Claude subscription is connected: a pasted setup-token, a login made by Sign in, or false (the status line) */
	claudeConnected?: () => "setup-token" | "login" | false;
	/** the Antigravity engine (Google's ACP server, signed in with the user's Google account); absent = not offered (tests, or not built in) */
	antigravityRun?: (o: AntigravityRunOptions) => Promise<void>;
	/** is a Google account signed in to Antigravity (the last look at the disk; nothing is read here) */
	antigravityConnected?: () => boolean;
	/** is the active Revit document this project's working copy? (6.3) */
	revitWork?: (projectId: string | null, choice?: Record<string, unknown> | null, /** element ids the batch names: their worksharing ownership is read (revit/open-model.ts) */ ids?: string[]) => Promise<RevitWorkState>;
	/** The user allowed the open model (the card's revit_open_model line): remember it for this document and Revit session; returns the chat notice (what other users hold)
	 *  and a refusal when this batch names elements Revit would refuse. */
	grantOpenModel?: (projectId: string, offer: OpenModelOffer, ids: string[], choice?: Record<string, unknown> | null) => Promise<{ notice: string | null; refusal: string | null }>;
	/** is this file the open model the user allowed for this project? (the session picker counts it like the working copy) */
	isOpenModelPath?: (projectId: string | null, path: string) => boolean;
	/** is the open-model permission on for this project? (revit_save_copy is refused while it is) */
	openModelOn?: (projectId: string | null) => boolean;
	/** is this file the project's working copy (<name>_WORK.rvt in its data folder)? An open_document of it needs no click; of any other file it does */
	isWorkCopyPath?: (projectId: string | null, path: string) => boolean;
	/** The Revit add-in's own word on whether Revit's thread is doing an agent command right now (get_dialog_state `agentWorking`, for the Revit with this pid), on a
	 *  connection of its own so it is never queued behind a call that waits for a popup. null = it cannot be read (an old add-in, no answer). The popup handling acts
	 *  only on popups first seen while this was true (dialog-watch.ts PopupOwners). */
	revitAgentWorking?: (pid: number) => Promise<boolean | null>;
	/** after a run with a confirmed batch: capture a revision, run the room check; returns a line for the chat (6.2) */
	afterBatch?: (projectId: string, summary: string, choice?: Record<string, unknown> | null, signal?: AbortSignal) => Promise<string>;
	/** the providers that can run now; by default the ones with a key, a sign-in or a token stored (tests name them) */
	ready?: () => Promise<ReadonlySet<string>>;
	/** the provider holds changed (a limit was met, a hold ended): the settings page shows them */
	onHolds?: () => void;
	/** a run starts for a message the user wrote while the chat's agent was answering: the activity log titles it with the text; the returned function takes the title back when the start fails */
	titleRun?: (projectId: string | null, text: string, runId: string) => () => void;
	/** A thread's own Auto setting (the Asana worker's runs, main/asana-worker.ts): true / false wins over Settings.autoApprove for that thread's runs; undefined = the app's. */
	autoFor?: (threadId: string, wave?: string) => boolean | undefined;
	/** A confirm call that needs no click in this thread (the Asana worker: a comment or a file to the thread's own task). The hard refusals come first. */
	freeCall?: (threadId: string, tool: string, args: unknown) => boolean;
}

const BUSY = "Aģents jau strādā. Aptur vai pagaidi.";

/** A provider as the person knows it. */
export const providerLabel = (provider: string): string => (isClaudeSub(provider) ? CLAUDE_SUB_LABEL : isAntigravity(provider) ? ANTIGRAVITY_LABEL : isPiProvider(provider) ? piProviderInfo(provider).label : provider);

export class AgentSession {
	private runner: ThreadRunner;
	private coordinator: Coordinator;
	private stores = new Map<string, ThreadStore>();
	private mailboxes = new Map<string, Mailbox>();
	/** the providers on hold (a usage limit, no credit, a sign-in gone) and the backups that take over; the holds are saved in the app data folder */
	readonly failover: Failover;

	constructor(private d: SessionDeps) {
		this.failover = new Failover({
			holds: new ProviderHolds({ file: join(d.ctx.appDir, "provider-holds.json"), onChange: () => d.onHolds?.() }),
			ready: d.ready ?? (() => this.readyProviders()),
			describe: (t) => this.describeModel(t),
			label: providerLabel,
			log: (line) => console.warn(line),
		});
		const locks = new LockRegistry();
		this.runner = new ThreadRunner({ ...d, threads: (projectId) => this.threads(projectId), locks, mail: (projectId) => this.mailbox(projectId), failover: this.failover, agentBusy: (projectId, agent) => { const q = this.coordinator.view(); return [...q.running, ...q.queued].some((x) => x.agent === agent && x.projectId === projectId); }, held: (agent) => this.coordinator.handoffRefusal(agent), incidents: (projectId) => this.coordinator.listIncidents(projectId), retryIncident: (id, by) => this.coordinator.retryIncident(id, by) });
		this.coordinator = new Coordinator({ keepOpen: (threadId) => readWaits(waitsFile(d.ctx.appDir)).waits.some((w) => w.threadId === threadId), runner: this.runner, threads: (projectId) => this.threads(projectId), settings: d.settings, emit: (runId, e, meta) => d.emit(runId, e, meta), onThread: d.onThread, onQueue: d.onQueue, onWaiting: d.onWaiting, onData: d.onData, onRunEnded: (runId) => locks.releaseOwner(`run:${runId}`), queueFile: join(d.ctx.appDir, "queue.json"), specs: () => this.specs(), projects: () => knownProjects(d.ctx.appDir, d.ctx.projectsDir), mail: (projectId) => this.mailbox(projectId), eksAnswered: (projectId, topic) => this.eksAnswered(projectId, topic), questions: () => waitingQuestions(d.ctx.projectsDir), gates: () => waitingGates(d.ctx.projectsDir), escalations: () => waitingEscalations(d.ctx.projectsDir), eksStarts: () => waitingEksStarts(d.ctx.projectsDir, (projectId) => eksLastRun(this.threads(projectId).list({ agent: EKS }))), holds: new Holds(join(d.ctx.appDir, "paused.json")), incidents: new IncidentStore(join(d.ctx.appDir, "incidents.json")), departments: () => d.departments?.() ?? DEFAULT_DEPARTMENTS, titleRun: d.titleRun, autoFor: d.autoFor });
		// the stall watchdog: a run silent for 20 minutes is stopped and listed (core/incidents.ts)
		this.coordinator.watch();
	}

	/** The coordinator answered eks's ask for the recipient: the question note closes. A project that cannot be read has no note to close. */
	private eksAnswered(projectId: string | null, topic: string): void {
		if (!projectId) return;
		try {
			closeEksQuestions(ProjectStore.load(this.d.ctx.projectsDir, projectId), topic);
		} catch {
			// the mail is written; the note stays open until the next answer
		}
	}

	/** A project's mailbox (it reads the disk on every call, so one handle per project is enough). */
	private mailbox(projectId: string | null): Mailbox {
		const id = projectId ?? "_";
		let m = this.mailboxes.get(id);
		if (!m) {
			m = new Mailbox(mailDir(this.d.ctx.appDir, this.d.ctx.projectsDir, projectId));
			this.mailboxes.set(id, m);
		}
		return m;
	}

	/** Read-only snapshot of agent-to-agent topics and messages in a project's mailbox. */
	listMailbox(projectId: string | null): { topics: Topic[]; messages: Message[] } {
		const mb = this.mailbox(projectId);
		return { topics: mb.topics(), messages: mb.messages() };
	}

	private threads(projectId: string | null): ThreadStore {
		const id = projectId ?? "_";
		let s = this.stores.get(id);
		if (!s) this.stores.set(id, (s = new ThreadStore(threadsDir(this.d.ctx.appDir, this.d.ctx.projectsDir, projectId))));
		return s;
	}

	/** The specialists as they are now (the settings page may change them between two runs). */
	private specs(): AgentSpec[] {
		return this.d.agents?.() ?? DEFAULT_AGENTS;
	}

	/** For the waits' timer: the conversation, or null when it is gone. */
	findThread(threadId: string, projectId: string | null): Thread | null {
		const t = this.threads(projectId).get(threadId);
		return t && t.projectId === projectId ? t : null;
	}

	waitDropped(projectId: string | null, threadId: string, why: string): void {
		this.coordinator.dropWait(projectId, threadId, why);
	}

	/** The thread of this project, or a refusal. The id is looked up in this project's folder only, and the thread must say it belongs here. */
	private threadOf(threadId: string, projectId: string | null): Thread {
		const t = this.threads(projectId).get(threadId);
		if (!t || t.projectId !== projectId) throw new Error(`Saruna ${threadId} nav atrasta.`);
		return t;
	}

	/** The one chat of a project is the lead's thread; the old chat file is copied in once, when that thread is first made. */
	private leadOf(projectId: string | null): Thread {
		return this.threads(projectId).lead(projectId, join(this.d.chatDir, `${projectId ?? "_"}.jsonl`));
	}

	/** The lead's in-memory conversation by project id ("_" = no project). Kept for tests that seed or inspect it; the runner keys by thread. */
	get conversations() {
		const lead = (k: string) => this.leadOf(k === "_" ? null : k).id;
		return {
			get: (k: string) => this.runner.conversations.get(lead(k)),
			set: (k: string, c: Conversation) => this.runner.conversations.set(lead(k), c),
			clear: () => this.runner.conversations.clear(),
		};
	}

	/** The providers that can run now: a key or a sign-in is stored (pi), or the Claude subscription's token. Nothing is refreshed and no network is used. */
	private async readyProviders(): Promise<ReadonlySet<string>> {
		const out = new Set<string>();
		if (this.d.claudeConnected?.()) out.add(CLAUDE_SUB);
		if (this.d.antigravityConnected?.()) out.add(ANTIGRAVITY);
		try {
			const rt = await this.d.runtime();
			for (const p of PI_PROVIDERS) if ((await piAuthState(rt, p.id)).configured) out.add(p.id);
		} catch {
			// no runtime: only what is known without it
		}
		return out;
	}

	/** A model as the catalogue knows it (the provider's default when none is named), and whether it takes images; null when unknown. */
	private async describeModel(t: { provider: string; model: string }): Promise<{ id: string; images: boolean } | null> {
		try {
			const m = lookupAgentModel(await this.d.runtime(), t.provider, t.model);
			return { id: m.id, images: seesImages(m) };
		} catch {
			return null;
		}
	}

	/** The holds as the settings page lists them. */
	holds() {
		return this.failover.holds.rows().map((h) => ({ ...h, label: providerLabel(h.provider) }));
	}

	/** The user ends a provider's holds by hand (a plan was upgraded, a limit reset early). */
	releaseHold(provider: string): void {
		this.failover.holds.release(provider);
	}

	/** A key was saved or a sign-in finished: the provider is signed in again, its hold ends and its next sign-out is told. */
	signedIn(provider: string): void {
		this.failover.holds.signedIn(provider);
	}

	async status(): Promise<AgentStatus> {
		const s = this.d.settings();
		const revit = this.d.revit() ? "savienots" : s.revitServerJs ? "nav savienojuma" : "nav konfigurēts";
		if (isClaudeSub(s.provider) || isAntigravity(s.provider)) {
			const antigravity = isAntigravity(s.provider);
			const via = antigravity ? (this.d.antigravityConnected?.() ? "google" : false) : (this.d.claudeConnected?.() ?? false);
			const on = via !== false;
			let images: boolean | null = null;
			let limits: AgentStatus["imageLimits"] = null;
			try {
				const m = lookupAgentModel(await this.d.runtime(), s.provider, s.model);
				images = seesImages(m);
				limits = imageLimits(m);
			} catch {
				// unknown model: the run says why
			}
			return { provider: s.provider, providerLabel: antigravity ? ANTIGRAVITY_LABEL : CLAUDE_SUB_LABEL, model: s.model || "(noklusējums)", signedIn: on, reason: on ? via : "nav pieslēgts", revit, images, imageLimits: limits };
		}
		if (!isPiProvider(s.provider)) return { provider: s.provider, providerLabel: s.provider, model: s.model, signedIn: false, reason: `nezināms pakalpojums: ${s.provider}`, revit, images: null, imageLimits: null };
		const info = piProviderInfo(s.provider);
		try {
			const rt = await this.d.runtime();
			const auth = await piAuthState(rt, s.provider);
			let images: boolean | null = null;
			let limits: AgentStatus["imageLimits"] = null;
			try {
				const m = lookupPiModel(rt, s.provider, s.model);
				images = seesImages(m);
				limits = imageLimits(m);
			} catch {
				// unknown model: the run says why
			}
			return { provider: s.provider, providerLabel: info.label, model: s.model || "(noklusējums)", signedIn: auth.configured, reason: auth.configured ? `${auth.method ?? ""}` : "nav pieslēgts", revit, images, imageLimits: limits };
		} catch (e) {
			return { provider: s.provider, providerLabel: info.label, model: s.model, signedIn: false, reason: `nav pieslēgts: ${(e as Error).message}`, revit, images: null, imageLimits: null };
		}
	}

	history(projectId: string | null): ChatEntry[] {
		const t = this.leadOf(projectId);
		return this.threads(projectId).transcript(t.id);
	}

	/** Every thread of the project, newest `lastAt` first. */
	listThreads(projectId: string | null): Thread[] {
		return this.threads(projectId).list();
	}

	/** A new thread with `agent`: "lead" or a specialist (by id or name). The title defaults to the specialist's name. */
	openThread(projectId: string | null, agent: string, title?: string, members?: string[]): Thread {
		const name = title?.trim();
		let t: Thread;
		if (members?.length) {
			const ids = [...new Set(members.map((m) => (m === LEAD_ID ? LEAD_ID : (findSpec(this.specs(), m)?.id ?? "")))) ];
			if (ids.includes("") || ids.length < ROOM_MIN || ids.length > ROOM_MAX) throw new Error(`Grupā ir ${ROOM_MIN} līdz ${ROOM_MAX} esoši aģenti.`);
			t = this.threads(projectId).create({ projectId, agent: ids[0], title: name || `Grupa: ${ids.map((i) => memberName(i, this.specs())).join(", ")}`.slice(0, 80), startedBy: "user", members: ids });
		} else if (agent === LEAD_ID) t = this.threads(projectId).create({ projectId, agent: LEAD_ID, title: name || "Saruna", startedBy: "user" });
		else {
			const spec = findSpec(this.specs(), agent);
			if (!spec) throw new Error(`Nav speciālista: ${agent}.`);
			t = this.threads(projectId).create({ projectId, agent: spec.id, title: name || spec.name, startedBy: "user" });
		}
		this.d.onThread?.(t);
		return t;
	}

	/** Ends a conversation: kept on disk, closed to new messages. Refused while its agent is running or waiting in the queue. */
	closeThread(threadId: string, projectId: string | null): Thread {
		const t = this.threadOf(threadId, projectId);
		if (this.coordinator.threadBusy(t.id)) throw new Error(BUSY);
		const next = this.threads(projectId).patch(t.id, { state: "closed", done: false });
		this.d.onThread?.(next);
		return next;
	}

	/** A new title for a thread (the sidebar's rename). Allowed while it runs and when it is closed: only `title` of thread.json changes, never the conversation. */
	renameThread(threadId: string, projectId: string | null, title: string): Thread {
		const t = this.threadOf(threadId, projectId);
		const name = typeof title === "string" ? title.replace(/\s+/g, " ").trim() : "";
		if (name.length < 1 || name.length > 80) throw new Error("Sarunas nosaukums: 1–80 zīmes.");
		const next = this.threads(projectId).patch(t.id, { title: name });
		this.d.onThread?.(next);
		return next;
	}

	/** Pins or unpins a thread: pinned ones are listed first in their agent's threads. */
	pinThread(threadId: string, projectId: string | null, pinned: boolean): Thread {
		const t = this.threadOf(threadId, projectId);
		const next = this.threads(projectId).patch(t.id, { pinned: !!pinned });
		this.d.onThread?.(next);
		return next;
	}

	/** The user has this conversation open: everything in it counts as read from now on. A thread with nothing unread is answered as it is, with no write and no push. */
	seenThread(threadId: string, projectId: string | null): Thread {
		const t = this.threadOf(threadId, projectId);
		if (!t.unread) return t;
		const next = this.threads(projectId).patch(t.id, { seen: true });
		this.d.onThread?.(next);
		return next;
	}

	/** Takes an archived (closed) conversation back: idle again, its transcript as it was. Refused for one that is not archived. */
	reopenThread(threadId: string, projectId: string | null): Thread {
		const t = this.threadOf(threadId, projectId);
		if (t.state !== "closed") throw new Error("Šī saruna nav arhivēta.");
		if (t.agent !== LEAD_ID && !this.specs().some((s) => s.id === t.agent)) throw new Error(`Nav speciālista: ${t.agent}. Saruni neatjauno.`);
		const next = this.threads(projectId).patch(t.id, { state: "idle", done: false });
		this.d.onThread?.(next);
		return next;
	}

	threadHistory(threadId: string, projectId: string | null): ChatEntry[] {
		return this.threads(projectId).transcript(this.threadOf(threadId, projectId).id);
	}

	/** The saved run lines of a thread, for the chat (threads.steps). */
	threadSteps(threadId: string, projectId: string | null): Activity[] {
		return this.threads(projectId).runLines(this.threadOf(threadId, projectId).id);
	}

	/** Saves a run line of this thread (main's activity feed calls it for every line); a failure to save never reaches the run. */
	saveRunLine(projectId: string | null, threadId: string, item: string, a: Activity): boolean {
		try {
			this.threads(projectId).putRunLine(threadId, item, a);
			return true;
		} catch {
			return false;
		}
	}

	/** A branch of a conversation (Atzarot): a new thread of the same agent holding the transcript before the `beforeUser`-th (1-based) message of the user, or all of it
	 *  when there are fewer. The new thread has no engine session: its first run starts from these lines (seedFromTranscript), as after a restart. The original stays as it was. */
	forkThread(threadId: string, projectId: string | null, beforeUser: number | null, title?: string): Thread {
		const t = this.threadOf(threadId, projectId);
		if (t.agent !== LEAD_ID && !this.specs().some((s) => s.id === t.agent)) throw new Error(`Nav speciālista: ${t.agent}.`);
		const store = this.threads(projectId);
		const entries = store.transcript(t.id);
		let cut = entries.length;
		if (beforeUser !== null && beforeUser > 0) {
			let n = 0;
			const at = entries.findIndex((e) => e.role === "user" && e.kind !== "compaction" && ++n === beforeUser);
			if (at >= 0) cut = at;
		}
		const name = (title ?? `${t.title} · zars`).replace(/\s+/g, " ").trim().slice(0, 80) || "Saruna";
		const next = store.create({ projectId, agent: t.agent, title: name, startedBy: "user", ...(t.members ? { members: t.members } : {}) });
		for (const e of entries.slice(0, cut)) store.append(next.id, e);
		this.d.onThread?.(next);
		return next;
	}

	/** Edit and resend, or retry (the chat's buttons on the last message): the conversation goes on in a branch made just before the user's last message, which is sent there
	 *  again (with `text` when edited). The original thread is closed, not deleted: Atjaunot brings it back. Attachments of that message are not sent again (only their names are kept). */
	async redoLast(threadId: string, projectId: string | null, text: string | null, focus: FocusItem[], onRunId?: (runId: string, sent: string) => void): Promise<{ threadId: string; runId: string | null; queued: boolean }> {
		const t = this.threadOf(threadId, projectId);
		if (t.state === "closed") throw new Error("Saruna ir slēgta.");
		if (this.coordinator.threadBusy(t.id)) throw new Error(BUSY);
		const entries = this.threads(projectId).transcript(t.id);
		const users = entries.filter((e) => e.role === "user" && e.kind !== "compaction");
		const last = users[users.length - 1];
		if (!last) throw new Error("Šajā sarunā vēl nav tavas ziņas.");
		if (last.mail?.length) throw new Error("Pēdējā ziņa ir citu aģentu pasts, nevis tava: to nevar labot vai atkārtot.");
		const body = (text ?? last.text).trim();
		if (!body) throw new Error("Tukšs ziņojums.");
		const next = this.forkThread(t.id, projectId, users.length, t.title);
		const closed = this.threads(projectId).patch(t.id, { state: "closed" });
		this.d.onThread?.(closed);
		try {
			const r = await this.sendTo(next, body, focus, [], onRunId);
			return { threadId: next.id, ...r };
		} catch (e) {
			// the send was refused (the queue is busy): the original comes back, the branch stays with the message not sent
			const back = this.threads(projectId).patch(t.id, { state: "idle" });
			this.d.onThread?.(back);
			throw e;
		}
	}

	/** The original of a conversation a compaction line stands for: what the thread held before the summary replaced it. */
	threadArchive(threadId: string, projectId: string | null, archiveId: number): ConversationArchive {
		const id = this.threadOf(threadId, projectId).id;
		const a = this.threads(projectId).readArchive(id, archiveId);
		if (!a) throw new Error("Šīs saspiešanas oriģināls nav saglabāts (tā tika veikta ar vecāku versiju).");
		return { id: a.id, threadId: a.threadId, at: a.at, engine: a.engine, sessionId: a.sessionId, tokens: a.tokens, summary: a.summary, text: archiveText(a.body) };
	}

	stopThread(threadId: string): void {
		this.coordinator.stopThread(threadId);
	}

	queueView(): QueueView {
		return this.coordinator.view();
	}

	pauseQueue(): void {
		this.coordinator.pause();
	}

	resumeQueue(): void {
		this.coordinator.resume();
	}

	/** Pause or resume one agent, one department, or everything (a full stop). Pausing stops what is running of what it holds; resuming starts what waited. */
	setHold(target: PauseTarget, paused: boolean): { stopped: number } {
		return this.coordinator.setHold(target, paused);
	}

	retryIncident(id: string): { runId: string | null; queued: boolean } {
		return this.coordinator.retryIncident(id);
	}

	askIncident(id: string): { threadId: string } {
		return this.coordinator.askChief(id);
	}

	dismissIncident(id: string): void {
		this.coordinator.dismissIncident(id);
	}

	/** A wave that stopped at a limit goes on, its counts from zero. */
	resumeWave(wave: string): void {
		this.coordinator.resumeWave(wave);
	}

	/** The chat box: a text that starts with `@agent` goes to that agent's newest open thread in the project (one is opened when there is none),
	 *  without the mention; any other text goes to the lead. `onRunId` hears the run's id and the text that was sent. */
	async send(projectId: string | null, text: string, focus: FocusItem[], attachments: ChatAttachment[] = [], onRunId?: (runId: string, sent: string) => void): Promise<{ runId: string | null; queued: boolean }> {
		// "@visi …" goes to BPV alone (OpenMausBot: a line to everyone comes to the Chief, who decides whom it concerns); with no BPV in the team, to the lead as it is
		const everyone = parseEveryone(text);
		if (everyone) {
			if (!everyone.text.trim() && !attachments.length) throw new Error("Tukšs ziņojums.");
			if (!this.specs().some((s) => s.id === BPV_ID)) return this.sendTo(this.leadOf(projectId), everyone.text, focus, attachments, onRunId);
			const open = this.threads(projectId).list({ agent: BPV_ID, open: true })[0];
			return this.sendTo(open ?? this.openThread(projectId, BPV_ID), toEveryoneText(everyone.text), focus, attachments, onRunId);
		}
		const m = parseMention(text, this.specs());
		if (!m) return this.sendTo(this.leadOf(projectId), text, focus, attachments, onRunId);
		// refused before a thread is opened for it
		if (!m.text.trim() && !attachments.length) throw new Error("Tukšs ziņojums.");
		if (m.agent === LEAD_ID) return this.sendTo(this.leadOf(projectId), m.text, focus, attachments, onRunId);
		const open = this.threads(projectId).list({ agent: m.agent, open: true })[0];
		return this.sendTo(open ?? this.openThread(projectId, m.agent), m.text, focus, attachments, onRunId);
	}

	/** A message to one thread (task 11.4). Refused for a closed thread, one whose specialist no longer exists, and one that is running or queued. */
	/** `by: "app"`: a routine or an Asana task sends it for the user (StartInput.cause). */
	async sendToThread(threadId: string, projectId: string | null, text: string, focus: FocusItem[], attachments: ChatAttachment[] = [], onRunId?: (runId: string, sent: string) => void, by: "user" | "app" = "user", level?: "run" | "confirm"): Promise<{ runId: string | null; queued: boolean }> {
		return this.sendTo(this.threadOf(threadId, projectId), text, focus, attachments, onRunId, by, level);
	}

	/** Starts a run; events arrive through `emit`. Runs now, or waits in the queue when the cap is reached; refuses while this chat's own run is going or queued. Attachments are read and checked
	 *  first, so a file the model cannot take is refused here (the window keeps it in the strip) and no run starts. */
	private async sendTo(thread: Thread, text: string, focus: FocusItem[], attachments: ChatAttachment[], onRunId?: (runId: string, sent: string) => void, by: "user" | "app" = "user", level?: "run" | "confirm"): Promise<{ runId: string | null; queued: boolean }> {
		const projectId = thread.projectId;
		if (thread.state === "closed") throw new Error("Saruna ir slēgta.");
		if (thread.agent !== LEAD_ID && !this.specs().some((s) => s.id === thread.agent)) throw new Error(`Nav speciālista: ${thread.agent}.`);
		if (this.coordinator.busy() || this.coordinator.threadBusy(thread.id)) throw new Error(BUSY);
		if (!text.trim() && !attachments.length) throw new Error("Tukšs ziņojums.");
		const runId = this.coordinator.newRunId();
		let files: PreparedAttachments = { images: [], text: "", refs: [] };
		if (attachments.length) {
			const s = this.d.settings();
			const model = await this.modelOf(s);
			files = await prepareAttachments(attachments, {
				seesImages: model ? seesImages(model) : true,
				model: s.model || model?.id || "(noklusējums)",
				saveDir: join(this.d.runsDir, runId, "attachments"),
				limits: model ? imageLimits(model) : null,
				imagesInContext: this.runner.imagesInContext(thread),
			});
			// reading the files took a moment: another message may have started meanwhile
			if (this.coordinator.busy() || this.coordinator.threadBusy(thread.id)) throw new Error(BUSY);
		}
		// the files are already prepared (above), so the coordinator is handed them and does not read `attachments` itself
		// the caller learns the run's id before it starts (a queued start keeps this id when it begins)
		onRunId?.(runId, text);
		const r = await this.coordinator.start({ threadId: thread.id, projectId, text, focus, cause: by === "app" && level ? { by, level } : { by }, files, runId });
		return { runId, queued: r.queued };
	}

	/** A message written while this chat's agent is answering (steering): it is held, shown in the chat where it can be edited or cancelled, and reaches the agent after its current step;
	 *  when the engine cannot take it mid-run, or the run ends first, it starts a new run. Attachments are read and checked like in a normal send. Null when the agent is not working in this thread
	 *  (nothing is held: the window then sends the message the normal way). */
	async holdTo(threadId: string, projectId: string | null, text: string, focus: FocusItem[], attachments: ChatAttachment[] = []): Promise<SteerView | null> {
		const thread = this.threadOf(threadId, projectId);
		if (thread.state === "closed") throw new Error("Saruna ir slēgta.");
		if (thread.agent !== LEAD_ID && !this.specs().some((s) => s.id === thread.agent)) throw new Error(`Nav speciālista: ${thread.agent}.`);
		if (!text.trim() && !attachments.length) throw new Error("Tukšs ziņojums.");
		if (!this.coordinator.threadBusy(thread.id)) return null;
		let files: PreparedAttachments | undefined;
		if (attachments.length) {
			const s = this.d.settings();
			const model = await this.modelOf(s);
			files = await prepareAttachments(attachments, {
				seesImages: model ? seesImages(model) : true,
				model: s.model || model?.id || "(noklusējums)",
				saveDir: join(this.d.runsDir, this.coordinator.newRunId(), "attachments"),
				limits: model ? imageLimits(model) : null,
				imagesInContext: this.runner.imagesInContext(thread),
			});
		}
		// the files took a moment to read: the run may have ended meanwhile
		if (!this.coordinator.threadBusy(thread.id)) return null;
		return this.coordinator.hold({ threadId: thread.id, projectId, text, focus, files });
	}

	/** Cancels the held message of a thread. True when it was taken back; false when nothing was held or the agent is reading it right now. */
	unhold(threadId: string, projectId: string | null): boolean {
		return this.coordinator.unhold(this.threadOf(threadId, projectId).id) !== null;
	}

	/** Changes the text of the held message; null when the agent is reading it right now (or nothing is held). */
	holdEdit(threadId: string, projectId: string | null, text: string): SteerView | null {
		return this.coordinator.edit(this.threadOf(threadId, projectId).id, text);
	}

	/** Sends a kept message (its run was stopped or failed) now. */
	holdSend(threadId: string, projectId: string | null): { runId: string | null; queued: boolean } {
		return this.coordinator.release(this.threadOf(threadId, projectId).id);
	}

	stop() {
		this.coordinator.stopAll();
	}

	/** Once at start-up, before the window opens: marks what the last process left in flight and holds the queue paused. Starts nothing. */
	restore(): void {
		this.coordinator.restore();
	}

	/** What the start-up found, until the user answers (resume or discard); the window asks for it with `queue.restored`. */
	queueRestored(): { interrupted: number; queued: number } | null {
		return this.coordinator.restoreFound();
	}

	resumeInterrupted(): void {
		this.coordinator.resumeInterrupted();
	}

	discardInterrupted(): void {
		this.coordinator.discardInterrupted();
	}

	/** Everything that waits for the user, of every project. */
	waiting(): WaitingItem[] {
		return this.coordinator.waiting();
	}

	/** A question for the user was written or closed (an agent's `close_topic`, the user's button) or a gate was decided: "Gaida tevi" is told. */
	notesChanged(): void {
		this.coordinator.notesChanged();
	}

	/** Messages the app writes between agents (a client change for bpv, the learning round): into the project's mailbox, the recipients woken as for any mail (14.7). Returns what was written. */
	postSystem(projectId: string | null, items: readonly SystemPost[], o?: { once?: boolean }): { to: string }[] {
		return this.coordinator.postSystem(projectId, items, o);
	}

	/** The user answered a question an agent had put to them (a "Slēgt" with a text in Gaida tevi): the answer is mail from the app to the asking agent, as a reply in the thread that asked
	 *  (the one that sent the topic up, else the agent's newest open thread, else a thread made for it), so the agent hears it at its next run. An agent that no longer exists hears nothing. */
	answerQuestion(projectId: string | null, q: { agent?: string; topic?: string; title: string }, text: string): void {
		const agent = q.agent;
		if (!agent || !text.trim()) return;
		if (agent !== LEAD_ID && !this.specs().some((s) => s.id === agent)) return;
		const threads = this.threads(projectId);
		const asked = q.topic ? this.mailbox(projectId).messages().filter((m) => m.topic === q.topic && m.from === agent).at(-1)?.fromThread : undefined;
		const toThread = [asked, threads.list({ agent, open: true })[0]?.id].find((id) => id && threads.get(id)?.agent === agent && threads.get(id)?.state !== "closed");
		this.coordinator.postSystem(projectId, [{ from: LEAD_ID, to: agent, kind: "reply", title: `Lietotāja atbilde: ${q.title.slice(0, 80)}`, text: text.trim(), ...(toThread ? { toThread } : {}) }]);
	}

	/** App is quitting: abort the run and wait until it has closed its tool servers (the Revit MCP child and the tools child). */
	async shutdown(): Promise<void> {
		await this.coordinator.shutdown();
	}

	confirm(id: string, allow: boolean) {
		this.coordinator.confirm(id, allow);
	}

	/** The user's answer to an agent's question (`ask_user`); null closes it unanswered. */
	answerAsk(id: string, answers: unknown[] | null) {
		this.coordinator.answerAsk(id, answers);
	}

	/** Auto mode was switched on: answer the cards that already wait, as far as Auto mode may. */
	approveWaiting() {
		this.coordinator.approveWaiting();
	}

	/** The chosen model, or null when it cannot be looked up (the run itself reports why). */
	private async modelOf(s: Settings): Promise<Model<Api> | null> {
		try {
			return lookupAgentModel(await this.d.runtime(), s.provider, s.model);
		} catch {
			return null;
		}
	}

	/** Forgets the in-memory conversation (new topic, or the model changed). The transcript stays. */
	reset(projectId: string | null) {
		this.runner.reset(this.leadOf(projectId).id);
	}

	/** What the next request carries, where the limits are, and what the message being typed would add. */
	context(projectId: string | null, draft?: { text: string; focus: FocusItem[] }): Promise<ContextInfo> {
		return this.runner.context(this.leadOf(projectId), draft);
	}

	/** What one attached file adds to the context; throws when it could not be sent (a scanned PDF, an unknown format). */
	measureFile(a: ChatAttachment): Promise<FileCost> {
		return measureAttachment(a);
	}

	/** The context meter of any thread of the project (a specialist's has its own text, tools and model). */
	threadContext(threadId: string, projectId: string | null, draft?: { text: string; focus: FocusItem[] }): Promise<ContextInfo> {
		return this.runner.context(this.threadOf(threadId, projectId), draft);
	}

	/** "Saspiest" on any thread: the same summary as at the limit, now. Refused while an agent is working (as the lead's). */
	async compactThread(threadId: string, projectId: string | null): Promise<{ before: number; after: number }> {
		const thread = this.threadOf(threadId, projectId);
		return this.coordinator.exclusive((signal) => this.runner.compactNow(thread, signal));
	}

	/** The user's own "saspiest": the same summary as at the limit, now. Refused while a run is going. */
	async compactNow(projectId: string | null): Promise<{ before: number; after: number }> {
		const thread = this.leadOf(projectId);
		return this.coordinator.exclusive((signal) => this.runner.compactNow(thread, signal));
	}
}
