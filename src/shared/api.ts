// The IPC contract: every method the renderer may call and every event main may send, with their types.
// main/api.ts must implement exactly API_NAMES (checked by test/0.4-ipc.test.ts); the preload exposes one invoke and one on.
// Types only from ../core/model (pure) and ./types, so the renderer can import this file.
import type { BimStage, Delivery, Fact, Finding, Markup, Note, NoteType, Pin, PinIntent, PinTarget, Project, Requirement, Revision, Source, Task, TaskPriority } from "../core/model.js";
import type { StageDates } from "./gantt.js";
import type { GrafikItem } from "./calendar.js";
import type { DrawingSet } from "./drawing-sets.js";
import type { ProjectDashboard, ProjectSummary } from "../core/summary-types.js";
import type { AuditReport, CoordReference, Declared } from "../core/coordination-types.js";
import type { UndoRow } from "../core/undo-types.js";
import type { TraceView } from "./trace-types.js";
import type { RenameMode, RenameResult, RenameRow } from "./rename.js";
import type { AgentMcpServer, AgentSpec, AgentsView, McpProbe, TeamImportReport } from "./agent-types.js";
import type { Department } from "./departments.js";
import type { SkillInfo } from "./skill-types.js";
import type { ExpertRemark, ExpertSummary, ImportResult, RemarkState, ReviewSource } from "./expert-types.js";
import type { LoginNotice, RunEvent, Settings } from "./types.js";
import type { Activity } from "./activity.js";
import type { LogEntry, LogNotice, LogRun } from "./agent-log.js";
import type { AppSettingChange, AppSettingEvent } from "./app-settings.js";
import type { PauseTarget, QueueView, SteerView, Thread, WaitingItem } from "./thread-types.js";
import type { Message, Topic } from "./message-types.js";
import type { SearchKind, SearchResult, SearchStatus } from "./search-types.js";
import type { MailView, WorkbookView } from "./doc-view-types.js";
import type { VoiceLang, VoiceModelId, VoicePrefs, VoiceStatus } from "./voice-types.js";
import type { ChecklistRow, CopyPlan, StageSheetsResult } from "./nodevums.js";
import type { LayoutStore } from "./layout.js";
import type { PlanStep } from "./plan.js";
import type { DwgCompare, DwgView } from "./compare2d.js";
import type { RelayMsg } from "./popout.js";
import type { PlanDoc } from "../core/model.js";
import type { ProcessState } from "../core/process.js";
import type { Depth, DocType, Stage } from "../core/process-def.js";
import type { AppIssue, AppIssueStatus, AppIssuesOffice, MemoryFileInfo, OfficeDecision, MemoryFileText, MemoryKind, SelfChange } from "./memory-types.js";
import type { RoutineInput, RoutineOccurrence, RoutinePreview, RoutineRow } from "./routine-types.js";
import type { AsanaBotTest, AsanaPersonalTask, AsanaQueueRow, AsanaSettingsPatch, AsanaStatus } from "./asana-types.js";

/** An Asana project the bot sees, and the BD project it is matched to (a mapping by hand, else the BD code in its name; null = none). */
export interface AsanaProjectRow {
	gid: string;
	name: string;
	projectId: string | null;
	mapped: boolean;
}


export interface AppInfo {
	version: string;
	dataDir: string;
	platform: string;
}

export interface AgentStatus {
	provider: string;
	providerLabel: string;
	model: string;
	/** `nav pieslēgts` when the provider has no credential */
	signedIn: boolean;
	reason: string;
	revit: "nav savienojuma" | "savienots" | "nav konfigurēts";
	/** the chosen model takes images (screenshots); null = not known (not signed in, unknown model) */
	images: boolean | null;
	/** the model's own limits for images (from pi's catalog); null = it takes none, or the model is not known */
	imageLimits: { maxEdge: number; maxBytes: number; maxPerRequest: number | null; maxRequestBytes: number | null } | null;
}

/** What the next request carries and where the limits are. Numbers are tokens. */
export interface ContextInfo {
	window: number;
	/** compaction starts here: min(200K, 80% of the window) */
	compactAt: number;
	/** the context now; null = no conversation in memory yet (a new project, or the app was restarted) */
	used: number | null;
	/** `usage` = the provider's own count of the last prompt (+ an estimate of what came after); `estimate` = sizes alone */
	source: "usage" | "estimate" | "none";
	/** where it goes, by size; null when `used` is null */
	parts: { fixed: number; chat: number; docs: number; tools: number; images: number } | null;
	imageCount: number;
	messages: number;
	/** what every request carries before the user types (system prompt, rules, skills, the app's tool declarations); Revit's tools are added when connected */
	fixedEstimate: number;
	/** what the last run added to the context; null = not known */
	lastAdded: number | null;
	/** compactions of this conversation since the app started */
	compactions: number;
	/** what the message being typed would add, without files: the text, the Fokuss, the open pins */
	draft: { text: number; focus: number; pins: number; plan: number } | null;
}

/** What one attached file will add to the context. */
export interface FileCost {
	kind: "image" | "document";
	tokens: number;
	pages?: number;
	/** a document longer than the limit per file: only the beginning goes */
	cut?: boolean;
	/** characters of the document text that go */
	chars?: number;
}

/** A file attached to a chat message, as the window sends it. */
export interface ChatAttachment {
	name: string;
	mimeType: string;
	/** the file's bytes, base64 (an image already downscaled by the window) */
	data: string;
	/** images: a small JPEG data URL the transcript keeps */
	thumb?: string;
}

/** What the transcript remembers of an attachment. */
export interface ChatAttachmentRef {
	name: string;
	kind: "image" | "document";
	thumb?: string;
	/** where the app saved the file (the run's folder): the agent can open it again later, also in a new session where the picture itself is gone */
	path?: string;
}

/** One line of a project's chat transcript. A `compaction` line holds the summary that replaced the older conversation. */
export interface ChatEntry {
	role: "user" | "assistant";
	text: string;
	at: string;
	attachments?: ChatAttachmentRef[];
	kind?: "compaction";
	/** compaction: estimated context before and after */
	tokens?: { before: number; after: number };
	/** compaction: the id of the stored original (the whole conversation as it was before it was summarized), readable with `threads.archive` */
	archive?: number;
	/** compaction of a conversation kept in an engine's own session (Antigravity): the number of lines before the line that asked for it which stay word for word in the new session */
	keep?: number;
	/** a user line that is not the user's words: the mail of other agents that started this run (the chat shows it as agent mail, with a way to the sender's thread) */
	mail?: ChatMail[];
	/** an assistant line: what the run did beside its answer (its steps, its helpers and specialists), kept so the run's card is still there after a restart */
	run?: RunRecord;
	/** a user line the app wrote, not the user (the fix brief of a checked agent): the chat shows it as an app notice, never as the user's bubble */
	from?: "app";
}

/** One message of another agent, as the transcript remembers it (shared/message-types.ts Message, cut to what the chat shows). */
export interface ChatMail {
	id: string;
	from: string;
	kind: "task" | "reply" | "ask";
	topic: string;
	topicTitle: string;
	fromThread: string;
	/** a UZDEVUMS: its id, stage and round ("1 no 3") */
	taskId?: string;
	stage?: string;
	iteration?: number;
	of?: number;
	/** an ATBILDE: its status */
	status?: string;
}

/** One helper or specialist that worked beside a run (run_subagent / delegate), as the transcript keeps it. */
export interface LaneRecord {
	id: string;
	label: string;
	agent?: string;
	ok: boolean;
	/** what it was asked (cut) */
	brief?: string;
	/** its tool calls in words, in order (at most the first 40) */
	tools: string[];
	/** what it reported back (cut) */
	report?: string;
	ms?: number;
}

/** One step of a run's own work as the chat card showed it, kept so the card looks the same after a thread switch, a reload or a restart.
 *  Display only: never sent to a model, never part of what a session is seeded with. */
export interface StepRecord {
	/** the step in words (what the card's line said) */
	label: string;
	/** the tool it ran, when it was a tool call */
	tool?: string;
	status: "ok" | "failed" | "stopped";
	ms?: number;
	/** a failed step's error, or a short result (cut to STEP_DETAIL_KEEP, masked) */
	detail?: string;
}

/** An approval the run asked for and how it was answered (`allow` missing: closed without an answer, e.g. the run was stopped). Display only. */
export interface ConfirmRecord {
	id: string;
	tool: string;
	batch: string;
	allow?: boolean;
}

/** At most this many steps are kept per run in `RunRecord.stepList`; a step's `detail` is cut to STEP_DETAIL_KEEP chars. */
export const STEP_RECORD_KEEP = 300;
export const STEP_DETAIL_KEEP = 400;

/** What a run did, kept on its answer line. `steps`: the run's own tool calls (its helpers' are in `lanes`).
 *  Written for EVERY run that started (also tool-less, stopped and failed ones), so the chat rebuilt from the transcript shows what the
 *  live chat showed. Everything after `lanes` is display only (older records lack it): seedFromTranscript, entriesAsMessages, export to a
 *  model, fork seeding and the search index must ignore it. */
export interface RunRecord {
	runId: string;
	ms: number;
	steps: number;
	ok: boolean;
	lanes: LaneRecord[];
	/** the run's own steps in order (first STEP_RECORD_KEEP) */
	stepList?: StepRecord[];
	/** how the run ended when it did not end with its answer */
	end?: "stopped" | "failed";
	/** the error the live chat showed (cut, masked) */
	error?: string;
	/** text the agent wrote before its final answer, in order: text between tool calls, and on Stop / error what had streamed. The final answer is the entry's own text. */
	notes?: string[];
	/** approvals the run asked for, with their answers */
	confirms?: ConfirmRecord[];
	/** notices the live chat showed during the run: retry lines, compaction lines, `[lietotne]` notes */
	notices?: string[];
	/** what the app reported after the answer (revision capture, room check, or their failure) */
	after?: string[];
}

/** A conversation as it was before a compaction replaced it by its summary, kept in the threads database. `engine`: where the context lived; `sessionId`: that engine's own session (it stays with the engine, the thread has moved on to a new one). */
export interface ConversationArchive {
	id: number;
	threadId: string;
	at: string;
	engine: string;
	sessionId: string | null;
	tokens: { before: number; after: number };
	summary: string;
	/** the original, readable: every line with its tool calls and answers, in full */
	text: string;
}

/** A provider on hold: it refused a run for its usage limit, for want of credit, or because its sign-in is gone; the agents carry on with their backups until `until`. */
export interface HoldRow {
	provider: string;
	label: string;
	/** a model's own limit names the model */
	model?: string;
	scope: "provider" | "model" | "credits" | "signed-out";
	/** when it is tried again, epoch ms */
	until: number;
	/** when the provider said the limit resets, epoch ms */
	resetsAt?: number;
}

export interface ProviderRow {
	id: string;
	label: string;
	auth: readonly ("api_key" | "oauth")[];
	configured: boolean;
	method?: string;
	keyUrl?: string;
	/** how to get the key when there is no page for it (the Claude subscription: `claude setup-token`); also the field's placeholder */
	keyHelp?: string;
	models: { id: string; name: string; legacy: boolean; efforts: string[]; defaultEffort: string }[];
}

/** The Claude subscription's sign-in as `claude auth status --json` last said (src/agent/claude/login.ts). */
export interface ClaudeAuthStatus {
	/** a login made by Sign in in the app's own Claude folder; only `loggedIn: false` is "out", a check with no answer is "unknown" */
	login: "in" | "out" | "unknown";
	/** a setup-token is pasted (it wins over the login in a run) */
	token: boolean;
	account?: { email?: string; organization?: string };
	/** a sign-in or sign-out is running */
	busy: boolean;
}

/** What the agent receives as the Fokuss: what the user has selected in panels and the preview. */
export interface FocusItem {
	kind: "source" | "page-region" | "fact" | "requirement" | "finding" | "room" | "delivery" | "element" | "pin" | "note" | "sketch" | "text" | "view";
	id: string;
	label: string;
	/** details the agent needs, kept small */
	data?: Record<string, unknown>;
}

export interface ScanProgress {
	projectId: string;
	phase: "walk" | "hash" | "text" | "done" | "error";
	done: number;
	total: number;
	current?: string;
	message?: string;
}

export interface ProjectRow extends Project {
	missing: boolean;
	stage: BimStage | null;
	/** open errors and warnings: what needs action */
	openFindings: number;
	/** open info notes: shown, never red */
	openInfo: number;
	/** when the user last opened the project in the app (app data, meta "opened"); null = not since this was recorded */
	openedAt: string | null;
}

export interface ScanSummaryRow {
	at: string;
	inputsRel: string | null;
	files: number;
	surveys: number;
	added: number;
	changed: number;
	gone: number;
	skipped: { archive: number; junk: number };
	problems: string[];
	folders: { folderKey: string; name: string; rel: string; role: string; roleFrom: "folder" | "confirmed" | "unconfirmed"; files: number }[];
}

export interface RoleQuestion {
	folderKey: string;
	folderName: string;
	proposed: string;
	files: number;
	options: readonly string[];
}

export interface InventoryTable {
	sourceId: string;
	title: string;
	rows: { id: string; floor: string; no: string; name: string; area: number; height: number | null; page: number; group?: string }[];
	totals: { floor: string; stated: number; sum: number; ok: boolean; group?: string }[];
	unread: { page: number; line: string }[];
	/** "teksts" / "skenēts": read by code from a text layer / from a scan (OCR, often wrong); "labots": corrected rows */
	state: "teksts" | "skenēts" | "labots";
	correctedBy?: "user" | "agent" | "app";
}

export interface RevitSessionInfo {
	pid: number;
	version: string;
	document: string | null;
	documentPath: string | null;
	activeView: string | null;
	port?: number;
	projectId?: string | null;
	isWorkCopy?: boolean;
}

export interface RevitStatusRow {
	state: "nav konfigurēts" | "nav savienojuma" | "savienots";
	document: string | null;
	activeView: string | null;
	version: string | null;
	message?: string;
	/** the MCP server the app starts, and how it was found */
	server?: { serverJs: string; node: string | null; source: "iestatījumi" | "automātiski" | "iekļauts" } | null;
	/** all running Revit instances (multi-Revit) */
	instances?: RevitSessionInfo[];
	/** when queried for a projectId, the PID of the instance holding that project's model (if any) */
	matchedPid?: number | null;
}

/** Where the Faili tab can look (task 8.3): the office folder, the drafts' staging, the app's own data for the project. */
export interface FileRoot {
	key: "projekts" | "uzmetumi" | "dati";
	label: string;
	exists: boolean;
}

export interface FileEntry {
	name: string;
	/** relative to the root; "<container>::<inner>" for a file inside an .edoc / .asice */
	rel: string;
	kind: "dir" | "file";
	size: number | null;
	mtime: string | null;
	/** folder: files below it, counted by name (stops at 5 000: capped) */
	files?: number;
	capped?: boolean;
	/** the scan's source for this file, and its role (for a folder: the office folder map's role) */
	sourceId?: string;
	role?: string;
	roleFrom?: string;
	/** a container with files the scan registered inside it */
	inner?: number;
}

export interface FileList {
	entries: FileEntry[];
	/** entries not shown (the list is cut at 400; a search at 200) */
	hidden: number;
}

/** Where a model sits (task 8.1): the office tree's parts, a draft's staging folder, a captured revision. */
export type ModelOrigin = "izejas dati" | "projekta daļas" | "nodevumi" | "cits" | "uzmetums" | "revīzija";

export interface ModelRow {
	/** what the preview opens it by: a path under the project folder, an absolute path in the data folder, "src:<id>" or "rev:<id>" */
	rel: string;
	name: string;
	section: string | null;
	size: number;
	mtime: string;
	origin: ModelOrigin;
	/** in an arhīvs folder: older than the file kept in its section */
	archived: boolean;
}

/** The Revit tab: the .rvt files of the project folder (Revit's own backups counted, not listed) and the document open in Revit. */
export interface RevitFilesView {
	files: ModelRow[];
	backups: number;
	/** null = no Revit session answers; `rel` = the listed file it is ("path": Revit's path is that file, "name": only the name matches) */
	open: { title: string; path: string; rel: string | null; by: "path" | "name" | null } | null;
	/** why `open` is null, in words */
	message: string | null;
}

/** The coordination panel's one answer (task 8.9): the reference, the audit of the models against it, what a seeded reference
 *  leaves undecided, how many models there are and which could not be read, and why Revit is not in it when it is not. */
export interface CoordinationView {
	reference: CoordReference | null;
	audit: AuditReport | null;
	warnings: string[];
	models: number;
	/** the models that are measured, each with what models.bytes opens it by: the federated 3D of Koordinācija (9.8) shows them all */
	files: { file: string; key: string }[];
	errors: { file: string; message: string }[];
	revit: string | null;
}

/** What the model turns of a project used (task 8.7); cost = the known prices added, `priced` of `turns` had one. */
export interface UsageRow {
	project: string | null;
	runs: number;
	turns: number;
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
	cost: number | null;
	priced: number;
	lastAt: string;
}

/** The BimCraft copy the app ships (task 8.0): present, where from, and whether our bridge add-on is on. */
export interface BimcraftStatusRow {
	state: "gatavs" | "nav tilta" | "nav konfigurēts";
	dir: string;
	/** the checkout the build copied it from (SOURCE.txt) */
	source: string | null;
	copiedAt: string | null;
	/** pinned vendor libraries in the copy */
	vendor: number;
	addon: boolean;
	message?: string;
}

export interface RevitRoomRow {
	id: string;
	uniqueId: string;
	number: string;
	name: string;
	level: string;
	areaM2: number;
	phase: string;
}

export interface InvAreaRow {
	elementId: number;
	number: string;
	name: string;
	areaM2: number;
}

export interface RoomCompareRow {
	state: "ok" | "nav savienojuma" | "nav inventarizācijas";
	message?: string;
	inventory: number;
	model: number;
	matched: number;
	diffs: { kind: string; no: string; message: string; inventory?: { floor: string; no: string; name: string; area: number }; model?: { number: string; name: string; level: string; area: number; id: string }; delta?: number; tolerance?: number }[];
}

export interface ClockRow {
	id: string;
	kind: "tn" | "approval";
	issuer: string;
	issuerKind: "state_municipal" | "network_owner";
	requestedOn: string;
	extended: boolean;
	receivedOn: string | null;
	label: string;
	due: string;
	daysLeft: number;
	point: string;
	caveat: string;
	state: "gaida" | "kavē" | "saņemts";
}

export interface VersionRow {
	at: string;
	/** output = a version of something the agent or the app output (core/outputs.ts) */
	kind: "source" | "delivery" | "revision" | "output" | "data";
	label: string;
	detail?: string;
	/** compare A (older) → B (newer), when both exist */
	compare?: { a: string; b: string; mode: import("./compare2d.js").CompareMode; aLabel: string; bLabel: string };
	/** open in the preview */
	open?: { sourceId?: string; ifc?: string; /** a kept output version: "out:<sha>.pdf" / ".dwg" (core/outputs.ts) */ pdf?: string; dwg?: string };
}

export interface SheetDiffRow {
	a: number;
	b: number;
	sheetNo: string | null;
	summary: string[];
	/** every change with where it is on A's page (shared/sheet-changes.ts); summary[i] is changes[i].text */
	changes: import("./sheet-changes.js").SheetChangeRow[];
	frameA: { x0: number; y0: number; x1: number; y1: number } | null;
	frameB: { x0: number; y0: number; x1: number; y1: number } | null;
}

/** The law library (global, in the app data): one act or standard. Same shape as rules/library.ts Source. */
export type LibraryCategory = "likums" | "mk" | "lvs" | "es";
export interface LibraryRow {
	id: string;
	title: string;
	category: LibraryCategory;
	kind: "builtin" | "url" | "file";
	url: string | null;
	file: string | null;
	/** ISO date the text was read */
	readOn: string;
	paragraphs: number;
	sha256: string;
	/** set by a re-read when the live text differs from what was saved */
	changedOn?: string;
}

/** One act or standard of data/applicable-acts.json, judged against the project's CONFIRMED profile facts. */
export interface ApplicableRow {
	id: string;
	title: string;
	category: LibraryCategory;
	/** likumi = free text on likumi.lv (one click to fetch); paid = LVS / EN / ISO standard, the user adds their own PDF */
	kind: "likumi" | "paid";
	url: string | null;
	actId: string | null;
	ref: string | null;
	catalogue: string | null;
	state: "attiecas" | "nav zināms" | "neattiecas";
	/** confirmed facts that make it apply */
	because: string[];
	/** conditions with no confirmed fact yet */
	missing: string[];
	/** confirmed facts that rule it out */
	notMatched: string[];
	/** the act's own paragraph that says what it covers */
	why: { act: string; actId: string; point: string; url: string; quote: string };
	caveat: string | null;
	inLibrary: { id: string; readOn: string; changedOn: string | null } | null;
	/** the quote found in the library text of the citing act; null = that act is not in the library */
	quoteFound: boolean | null;
}

export interface ApiSpec {
	"app.info": () => AppInfo;
	"settings.get": () => Settings;
	"settings.set": (patch: Partial<Settings>) => Settings;
	/** the settings an agent changed through app_settings in this session, newest first, with their before and after (Settings shows them with Undo) */
	"appSettings.recent": () => AppSettingChange[];
	/** Undo of one of those changes; refused when the setting has been changed since (so a newer change is never overwritten) */
	"appSettings.undo": (id: string) => AppSettingChange;
	/** where each window is, per page (task 9.0): the renderer's own state, kept in the app's data folder */
	"layout.get": () => LayoutStore;
	/** `origin` names the window that saved: it is told "layout.changed" like the others, and ignores its own */
	"layout.set": (store: LayoutStore, origin?: string) => void;
	/** open the OS window of a layout window (a second monitor); closing it docks the window back (task 9.11) */
	"layout.popOut": (id: string) => void;
	/** close that OS window (the layout window was docked back in the main window) */
	"layout.popIn": (id: string) => void;
	/** a popped window asks the main window to do something (open a file in the viewer, fly the camera, go to a page) */
	"layout.relay": (msg: RelayMsg) => void;
	/** the plan above the chat input (task 9.2): the agent writes it with update_plan, the user edits it here */
	"plan.get": (id: string) => PlanDoc;
	"plan.set": (id: string, steps: PlanStep[]) => PlanDoc;
	"dialog.pickFolder": (title: string) => string | null;
	"dialog.pickFile": (title: string, extensions: string[]) => string | null;
	/** a rectangle of the app window as a PNG (the screen grab of the comment tools; CSS px of the window) */
	"screen.capture": (rect: { x: number; y: number; width: number; height: number }) => Uint8Array;
	"agent.status": () => AgentStatus;
	"agent.providers": () => ProviderRow[];
	/** the providers on hold now (a usage limit, no credit, a sign-in gone) */
	"agent.holds": () => HoldRow[];
	/** the user ends a provider's holds by hand: its agents try it again at their next run */
	"agent.releaseHold": (provider: string) => void;
	"agent.setKey": (provider: string, key: string) => void;
	"agent.clearKey": (provider: string) => void;
	"agent.login": (provider: string) => void;
	"agent.loginAnswer": (text: string) => void;
	"agent.logout": (provider: string) => void;
	/** stops a sign-in that is waiting for the code (the Claude subscription's `claude auth login`; the other providers' flows end by a new login) */
	"agent.loginCancel": (provider: string) => void;
	/** the Claude subscription's sign-in: what `claude auth status --json` says; `refresh` asks the program now instead of using the last answer */
	"claude.authStatus": (refresh?: boolean) => ClaudeAuthStatus;
	"agent.send": (projectId: string | null, text: string, focus: FocusItem[], attachments?: ChatAttachment[]) => { runId: string | null; queued: boolean };
	"agent.stop": () => void;
	/** What the start-up found left in flight, until the user answers; null when nothing waits for an answer. */
	"queue.restored": () => { interrupted: number; queued: number } | null;
	/** Go on: the restored queue starts, the interrupted threads wait their turn or are idle. */
	"queue.resumeInterrupted": () => void;
	/** Drop it: the restored items stay as stopped, the threads are idle. */
	"queue.discardInterrupted": () => void;
	/** The run table and the queue as they are now (the same view `queue.changed` sends). */
	"queue.view": () => QueueView;
	/** Nothing queued starts until resume; runs already going continue. */
	"queue.pause": () => void;
	"queue.resume": () => void;
	/** A wave stopped at a limit (Gaida tevi, "Turpināt"): its counts start again from zero and what it held back starts. */
	"queue.resumeWave": (wave: string) => void;
	/** Everything that waits for the user, of every project, not only the open one (Gaida tevi). */
	"waiting.list": () => WaitingItem[];
	/** Every thread of the project, newest first. */
	"threads.list": (projectId: string | null) => Thread[];
	/** A new thread with an agent: "lead" or a specialist's id. The title defaults to the specialist's name. */
	"threads.open": (projectId: string | null, agent: string, title?: string) => Thread;
	/** A message to one thread. Refused for a closed thread, a removed specialist, and a thread that is running or queued. */
	"threads.send": (threadId: string, projectId: string | null, text: string, focus: FocusItem[], attachments?: ChatAttachment[]) => { runId: string | null; queued: boolean };
	/** A message written while this thread's agent is answering (steering): held, shown in the chat, read by the agent after its current step, else sent as a new run when this one ends. Null when the agent is not working in the thread (nothing is held: the window sends the message the normal way). */
	"threads.hold": (threadId: string, projectId: string | null, text: string, focus: FocusItem[], attachments?: ChatAttachment[]) => SteerView | null;
	/** Cancels the held message of a thread (Atcelt). False when the agent is reading it right now or nothing is held. */
	"threads.unhold": (threadId: string, projectId: string | null) => boolean;
	/** Changes the text of the held message (Labot); the files stay. Null when the agent is reading it right now or nothing is held. */
	"threads.holdEdit": (threadId: string, projectId: string | null, text: string) => SteerView | null;
	/** Sends a held message that will not go by itself (its run was stopped or failed) now. */
	"threads.holdSend": (threadId: string, projectId: string | null) => { runId: string | null; queued: boolean };
	"threads.history": (threadId: string, projectId: string | null) => ChatEntry[];
	/** The context meter of any thread (a specialist's too): what its next request carries and what the message being typed would add. */
	"threads.context": (threadId: string, projectId: string | null, draft?: { text: string; focus: FocusItem[] }) => ContextInfo;
	/** Summarizes the older part of a thread's conversation now (any agent's thread). Refused while an agent is working. */
	"threads.compact": (threadId: string, projectId: string | null) => { before: number; after: number };
	"threads.stop": (threadId: string) => void;
	/** Closes a thread (kept on disk); refused while it is running or queued. */
	"threads.close": (threadId: string, projectId: string | null) => Thread;
	/** A thread as a file: JSONL (one entry per line) or Markdown. Answers with the file name and the text; saving it is the window's job. */
	"threads.export": (threadId: string, projectId: string | null, format: "jsonl" | "md") => { fileName: string; mime: string; text: string };
	/** The original conversation a compaction line stands for (`ChatEntry.archive`): kept in the threads database, read here without changing anything. */
	"threads.archive": (threadId: string, projectId: string | null, archiveId: number) => ConversationArchive;
	/** Gives a thread a new title (1-80 characters); the conversation itself is not touched. */
	"threads.rename": (threadId: string, projectId: string | null, title: string) => Thread;
	/** Pins or unpins a thread: pinned threads are listed first in their agent's list. */
	"threads.pin": (threadId: string, projectId: string | null, pinned: boolean) => Thread;
	/** Takes an archived conversation back (Atjaunot): idle again, its transcript as it was. */
	"threads.reopen": (threadId: string, projectId: string | null) => Thread;
	/** The user has the thread open: its unread messages count as read. Answers the thread with `unread` gone, and pushes it to the windows. */
	"threads.seen": (threadId: string, projectId: string | null) => Thread;
	/** Read-only snapshot of agent-to-agent topics and messages in a project's mailbox. */
	"mailbox.list": (projectId: string | null) => { topics: Topic[]; messages: Message[] };
	/** Pauses or resumes an agent, a department or everything (a full stop). Pausing stops what the held agents are doing and the work they handed out; they start nothing new until resumed. Answers how many runs it stopped. */
	"pause.set": (target: PauseTarget, paused: boolean) => { stopped: number };
	/** Retry an incident (a run that failed, stalled or could not start): its thread carries on where it stopped. Refused after two retries in an hour. */
	"incidents.retry": (id: string) => { runId: string | null; queued: boolean };
	/** Drop an incident from the list without retrying it. */
	"incidents.dismiss": (id: string) => void;
	"agent.confirm": (confirmId: string, allow: boolean) => void;
	/** The user's answer to an agent's question card (`ask_user`): one list per question (picked labels and own words); null closes it unanswered. */
	"agent.answer": (questionId: string, answers: string[][] | null) => void;
	/** A branch of a thread (Atzarot): a new thread of the same agent with the transcript before the user's `beforeUser`-th message (null: all of it). The original is not touched. */
	"threads.fork": (threadId: string, projectId: string | null, beforeUser: number | null) => Thread;
	/** Edit and resend / retry the user's last message: it is sent again (as `text` when edited, null = as it was) in a branch made just before it; the original thread is closed. */
	"threads.redo": (threadId: string, projectId: string | null, text: string | null, focus: FocusItem[]) => { threadId: string; runId: string | null; queued: boolean };
	"agent.history": (projectId: string | null) => ChatEntry[];
	"agent.reset": (projectId: string | null) => void;
	"agent.context": (projectId: string | null, draft?: { text: string; focus: FocusItem[] }) => ContextInfo;
	"agent.measureFile": (attachment: ChatAttachment) => FileCost;
	/** Summarizes the older part of the conversation now (the same compaction that starts by itself at the limit). */
	"agent.compact": (projectId: string | null) => { before: number; after: number };
	/** The activity lines main still keeps (all projects, oldest first), for a window that opened or reloaded mid-run. */
	"activity.recent": () => Activity[];
	/** The agent log (Žurnāls): the runs that have a log, newest first. A project id (or null) keeps only that project's runs; none = every project. */
	"agentlog.runs": (projectId?: string | null) => LogRun[];
	/** One run's whole log: every entry in order, with the system text, the prompt, the reasoning, each tool call with its arguments and answer, errors and timings. Secrets are masked. */
	"agentlog.read": (runId: string) => LogEntry[];
	/** One run's log as a file: Markdown for a person or JSONL (one entry per line); saving it is the window's job. */
	"agentlog.export": (runId: string, format: "md" | "jsonl") => { fileName: string; mime: string; text: string };
	"projects.list": () => ProjectRow[];
	/** the dashboard: per project the stage, next delivery, open findings, closest clock, last scan and why it needs attention (task 8.4) */
	"projects.summaries": () => ProjectSummary[];
	/** the open project's own page (task 9.6): tiles, stage timeline, Jāizdara, Fakti, recent changes, folders, findings history */
	"projects.dashboard": (id: string) => ProjectDashboard;
	"projects.add": (root: string) => ProjectRow;
	"projects.forget": (id: string) => void;
	/** The user opened the project: its time is kept in the app's data (meta "opened"), never in the office folder. The Projekti cards show it. */
	"projects.opened": (id: string) => void;
	"projects.scan": (id: string) => void;
	"projects.scanSummary": (id: string) => ScanSummaryRow | null;
	"projects.roleQuestions": (id: string) => RoleQuestion[];
	"projects.confirmRole": (id: string, folderKey: string, role: string) => void;
	/** the role of one document (wins over its folder's); null = back to the folder's role */
	"sources.setRole": (id: string, sourceId: string, role: string | null) => void;
	"sources.list": (id: string) => Source[];
	"sources.text": (id: string, sourceId: string) => { pages: string[]; state: string; reason?: string } | null;
	"sources.bytes": (id: string, sourceId: string) => Uint8Array;
	/** Where a quote is on a scanned page (no text layer): OCR word boxes as page fractions; null = OCR missing or the quote not on the page. */
	"sources.quoteBoxes": (id: string, sourceId: string, page: number, quote: string) => { kind: "whole" | "near" | "start"; boxes: { x: number; y: number; w: number; h: number }[] } | null;
	"sources.openOriginal": (id: string, sourceId: string) => void;
	/** The project's search index (source pages and conversations, words + meaning): which model, how many pieces have a vector, whether a run is going, the model download. */
	"search.status": (id: string) => SearchStatus;
	/** Builds what is missing in the background (the model is downloaded the first time); the page watches `search.progress`. */
	"search.update": (id: string) => void;
	/** Throws the index away and builds it again from the sources and conversations. */
	"search.reindex": (id: string) => void;
	/** The agent's search_project, for the Avoti page: passages with their citation. */
	"search.query": (id: string, query: string, kind?: SearchKind, limit?: number) => SearchResult;
	/** Voice input of the agent chat (src/voice): the chosen Whisper model and language, which models are on disk, a download going on. */
	"voice.status": () => VoiceStatus;
	/** Saves the model / language choice (settings.json → voice). */
	"voice.setPrefs": (patch: Partial<VoicePrefs>) => VoiceStatus;
	/** Fetches a Whisper model once in the background; the window watches `voice.progress`. */
	"voice.download": (model: VoiceModelId) => void;
	/** Mono PCM at 16 kHz from the microphone → text, on this PC (no server). Empty for silence. */
	"voice.transcribe": (pcm: Float32Array, lang?: VoiceLang) => string;
	"rooms.table": (id: string) => InventoryTable[];
	/** Deletes rooms from a document's inventory: the row ids from rooms.table, or "all" for the whole table. The table becomes a correction (labots), so re-reading the document does not bring them back; rooms.restore is the way back. */
	"rooms.delete": (id: string, sourceId: string, rowIds: string[] | "all") => { removed: number; left: number };
	/** Changes fields of one room of a document's inventory (row id from rooms.table): floor, no, name, area, height, page. */
	"rooms.update": (id: string, sourceId: string, rowId: string, patch: { floor?: string; no?: string; name?: string; area?: number; height?: number | null; page?: number }) => void;
	/** Drops a document's corrections and deletions: its inventory is what code reads from the document again. */
	"rooms.restore": (id: string, sourceId: string) => void;
	"facts.list": (id: string) => Fact[];
	"deliveries.list": (id: string) => Delivery[];
	"deliveries.prepare": (id: string, deliveryId: string) => { open: number };
	"deliveries.markSent": (id: string, deliveryId: string) => void;
	"deliveries.setPlanned": (id: string, deliveryId: string, date: string | null) => void;
	"deliveries.addPlanned": (id: string, kind: string, date: string) => void;
	/** "Nodot projektu": a draft delivery of this kind for this date (ISO), with its staging folder (7.1). */
	"deliveries.start": (id: string, kind: string, date: string) => Delivery;
	/** The draft's checklist (7.2); withRevit compares the staged sheets with the open model (answers within a few seconds or says why not). */
	"deliveries.checklist": (id: string, deliveryId: string, withRevit: boolean) => { rows: ChecklistRow[]; revitNote: string | null };
	/** Revit sheets → one PDF each into the draft's staging folder (7.3); all, or the listed sheet numbers. */
	"deliveries.stageSheets": (id: string, deliveryId: string, opts: { numbers?: string[]; replace?: boolean }) => StageSheetsResult;
	"deliveries.stageIfc": (id: string, deliveryId: string, opts: { part?: string; replace?: boolean }) => { file: string };
	/** A file the project has (a source, an export) copied into staging under a name. */
	"deliveries.stageFile": (id: string, deliveryId: string, from: string, name?: string) => { file: string };
	"deliveries.unstage": (id: string, deliveryId: string, name: string) => void;
	/** what the staged files would be called by the office convention (or BIS upload names), and which cannot be decided or collide (task 8.12) */
	"deliveries.renamePlan": (id: string, deliveryId: string, mode: RenameMode, revision?: string) => RenameRow[];
	/** renames inside the draft's staging folder only, never over a file; every rename is recorded so the batch can be taken back */
	"deliveries.renameApply": (id: string, deliveryId: string, pairs: { file: string; to: string }[]) => RenameResult;
	"deliveries.renameUndo": (id: string, deliveryId: string, batch: string) => { reverted: number; errors: string[] };
	/** the specialists the agent can delegate to (8.15), edited in Iestatījumi → Aģenti */
	"agents.list": () => AgentsView;
	"agents.save": (specs: AgentSpec[]) => AgentSpec[];
	/** Files one agent in a department (an id from departments.list; null = in none), before the agent `before` of that department or last, and changes nothing else of the specs: the drag in the conversations panel. Returns the saved list. */
	"agents.move": (id: string, department: string | null, before: string | null) => AgentSpec[];
	/** The departments (nodaļas) in the order the panels show them; `defaults` are the eight of the plan, `shipped` = none saved yet. Which department an agent is in is `AgentSpec.department`, or the default of its id. */
	"departments.list": () => { departments: Department[]; defaults: Department[]; shipped: boolean };
	/** Saves the departments: add, rename (the id stays), reorder, remove an empty one (refused while an agent is in it; the agents are moved first). A new one needs no id. Returns the saved list. */
	"departments.save": (departments: Department[]) => Department[];
	/** the role text of an agent (agents\<id>.md), null without a file; set keeps the replaced text under versions (16 000 characters at most) */
	"agents.role.get": (id: string) => string | null;
	"agents.role.set": (id: string, text: string) => void;
	/** a UTF-8 .md the user picked becomes the role file (the replaced text kept); `roleFile` on the spec is set only by the user's save */
	"agents.role.import": (id: string, path: string) => { chars: number };
	/** the rules every agent gets (agents\_kopejie.md, 6 000 characters at most) */
	"agents.shared.get": () => string;
	"agents.shared.set": (text: string) => void;
	/** Reads a team folder (the 16 BD role files and `skilli\`) at run time and makes or updates the agents: name from the heading, description from the first sentence of «Loma», the file as the role text,
	 *  department by id, skills into the library and onto the agents; an agent that exists keeps the user's own settings. The folder is remembered (`Settings.teamFolder`). Returns what was created, updated and skipped. */
	"agents.importTeam": (folder: string) => TeamImportReport;
	/** Starts an agent's MCP server once and lists its tools (the dialog's «Pārbaudīt»); secrets the window shows as the mask are the saved ones of `agent`. Rejects with the server's own reason. Never from an agent: it starts a program. */
	"agents.mcp.probe": (agent: string, server: AgentMcpServer) => McpProbe;
	/** the skills library (13.6): the synced Revit skills and the office's own, with state and placeholder count; assignment to an agent is agents.save (spec.skills) */
	"skills.list": () => SkillInfo[];
	/** every <group>/<name>/SKILL.md under the folder is copied into <appDir>\skills; a name that exists is replaced and the old one kept under versions */
	"skills.import": (folder: string) => { imported: string[]; refused: { name: string; why: string }[] };
	/** the user's mark that a skill's test example was checked; refused while the skill has placeholders */
	"skills.tested": (name: string, tested: boolean) => SkillInfo;
	/** a skill's SKILL.md (or one of its files) for the page's read-only view; a draft is readable here */
	"skills.read": (name: string, path?: string) => string;
	/** expert reviews (8.14): the remarks, the counts, and the documents that can be read as a review */
	"expert.list": (id: string) => { remarks: ExpertRemark[]; summary: ExpertSummary; sources: ReviewSource[] };
	"expert.read": (id: string, sourceId: string) => ImportResult;
	/** the user closes a remark (done, or not applicable with a reason) or reopens it */
	"expert.setState": (id: string, remarkId: string, state: RemarkState, note: string | null) => void;
	"expert.edit": (id: string, remarkId: string, patch: { responsible?: string | null; daļa?: string | null }) => void;
	"expert.fixList": (id: string, daļa: string | null) => string;
	/** The project's process state; null until the first switch to process mode. */
	"process.get": (projectId: string) => ProcessState | null;
	/** Process mode on or off. The first switch builds the state from the profile facts and the agents that exist; refused without an agent `bpv`. Switching back keeps everything else. */
	"process.setMode": (projectId: string, mode: "cowork" | "process") => ProcessState;
	/** Changes doc type, depth per stage or agents. Needs a `why`; `bpv` must stay, ids must exist, S6 and S7 cannot be skipped. Each change is logged in profile.changes. */
	"process.setProfile": (projectId: string, p: { docType?: DocType; depth?: Partial<Record<Stage, Depth>>; agents?: string[]; why: string }) => ProcessState;
	/** The user decides the waiting gate: approve (H5: `fix` = the remark ids to correct) or return (a comment is required). The only way a gate is passed; no agent tool does it.
	 *  `noteId`: the gate note the card showed; the decision is refused when another gate waits now (the user decided on what they read). */
	"process.gate": (projectId: string, d: { approve: boolean; comment?: string; fix?: string[]; noteId?: string }) => ProcessState;
	/** Writes the decision, question, risk and change registers, the status page and one file per gate into <project data>\export\00_vadiba (never the office folder); returns the paths. */
	"process.export": (projectId: string) => string[];
	/** The user records a change the client asked for (process mode): a `change` note at the stage that is on, and bpv is asked to judge its impact (process_change_impact). Refused in co-work. */
	"process.change": (projectId: string, text: string) => Note;
	/** After H7 (stage mācības): every agent of the profile is given one task, to write the project's lessons to the office memory as proposals. Returns the agents asked. Refused before H7. */
	"process.learn": (projectId: string) => { asked: string[] };
	/** "Pabeigt": the user has gone through the lessons; mācības → done. */
	"process.finish": (projectId: string) => ProcessState;
	"deliveries.openStaging": (id: string, deliveryId: string) => void;
	/** Where "Kopēt uz 1.4_Nodevumi" would write and what stops it now (7.6). */
	"deliveries.copyPlan": (id: string, deliveryId: string) => CopyPlan;
	/** The user's click: copies the staged set into 1.4_Nodevumi<kind><YYMMDD>, then re-reads the deliveries. */
	"deliveries.copy": (id: string, deliveryId: string) => { target: string; files: number };
	"timeline.clocks": (id: string) => ClockRow[];
	"clocks.add": (id: string, c: { kind: "tn" | "approval"; issuer: string; issuerKind: "state_municipal" | "network_owner"; requestedOn: string }) => void;
	"clocks.update": (id: string, clockId: string, patch: { receivedOn?: string | null; extended?: boolean }) => void;
	"requirements.list": (id: string) => Requirement[];
	"requirements.notes": (id: string) => string[];
	"requirements.decide": (id: string, reqId: string, state: "confirmed" | "rejected") => void;
	"requirements.refresh": (id: string) => number;
	"findings.list": (id: string) => Finding[];
	"findings.override": (id: string, findingId: string, reason: string) => void;
	"findings.reopen": (id: string, findingId: string) => void;
	/** only info notes, BCF topics and closed findings; errors and warnings need a fix or a reason */
	"findings.remove": (id: string, findingId: string) => void;
	"findings.runAll": (id: string) => number;
	"bcf.export": (id: string, findingIds: string[] | null) => string;
	/** the project's pins on model elements as a BCF file (task 8.2); → the file */
	"bcf.exportPins": (id: string) => string;
	"bcf.import": (id: string, file: string) => { topics: number; byDiscipline: Record<string, number>; notes: string[] };
	"pins.list": (id: string) => Pin[];
	/** a comment on anything a page shows (task 9.4): a target, the text, what the user means and the marks drawn with it */
	"pins.add": (id: string, target: PinTarget, text: string, opts?: { intent?: PinIntent; markup?: Markup[] }) => Pin;
	"pins.comment": (id: string, pinId: string, text: string) => void;
	"pins.close": (id: string, pinId: string) => void;
	"pins.reopen": (id: string, pinId: string) => void;
	"notes.list": (id: string, type?: NoteType) => Note[];
	"notes.write": (id: string, type: NoteType, title: string, body: string) => Note;
	/** the user closes (or reopens) a question the agents left (task 12.3); "Gaida tevi" is sent again */
	"notes.setStatus": (id: string, noteId: string, status: "open" | "closed", answer?: string) => Note;
	/** the user has seen an agents' decision */
	"notes.review": (id: string, noteId: string) => Note;
	/** the user cancels a decision: a new decision note that names it; nothing is deleted */
	"notes.cancel": (id: string, noteId: string, reason: string) => Note;
	"revit.status": (projectId?: string) => RevitStatusRow;
	/** the Revit add-in years shipped with the app / already installed */
	"revit.addins": () => { year: string; available: boolean; installed: boolean }[];
	/** copies the shipped add-in into the user's Revit add-ins folder; one line per year */
	"revit.installAddins": (years: string[]) => string[];
	"revit.views": (projectId?: string) => { id: string; name: string; type: string }[];
	"revit.exportView": (id: string, viewId: string, name: string) => string;
	"revit.exportIfc": (id: string) => string;
	"revit.workCopy": (id: string) => string;
	/** the open models the user allowed the agents to change instead of a working copy (2.34.0): never saved or synced by the app; the bottom strip shows them */
	"revit.openModels": () => { projectId: string; title: string; path: string; pid: number | null; at: string; workshared: boolean }[];
	/** ends that permission for a project (the strip's ✕) */
	"revit.openModelOff": (projectId: string) => boolean;
	"revisions.capture": (id: string, summary: string, sheetIds: string[]) => Revision;
	"tasks.list": () => { id: string; label: string; text: string }[];
	"models.list": (id: string) => ModelRow[];
	/** the PDF and DWG files of the project folder grouped by drawing: version chains and the PDF = DWG check */
	"sheets.sets": (id: string) => DrawingSet[];
	/** the Revit files of the project folder and which one is open in Revit */
	"revit.files": (id: string) => RevitFilesView;
	"models.bytes": (id: string, rel: string) => Uint8Array;
	"revisions.list": (id: string) => Revision[];
	"sheets.bytes": (id: string, ref: string) => Uint8Array;
	/** the bytes of a Word (.docx/.docm/.dotx) or Markdown file for the document view: "src:<id>" or a Faili ref "file:<root>:<rel>" */
	"docs.bytes": (id: string, ref: string) => Uint8Array;
	/** a workbook (.xlsx/.xlsm, or .xls through Excel) for the spreadsheet view: cells as Excel shows them, styles, merges, widths */
	"workbook.view": (id: string, ref: string) => WorkbookView;
	/** an old Word or RTF file (.doc/.rtf) as the PDF Word prints, made once through Word and kept in the app folder */
	"office.pdf": (id: string, ref: string) => Uint8Array;
	/** an Outlook message (.msg): header, body (HTML with inline pictures, or text), attachments */
	"mail.view": (id: string, ref: string) => MailView;
	/** opens attachment `index` of an Outlook message with the PC's program (a copy in the app folder) */
	"mail.attachment": (id: string, ref: string, index: number) => void;
	"versions.between": (id: string, from: string, to: string) => VersionRow[];
	"sheets.diff": (id: string, a: string, b: string) => SheetDiffRow[];
	/** one DWG as lines per space (CadCraft's reader) */
	"dwg.view": (id: string, ref: string) => DwgView;
	/** two DWGs, `a` the older: added / removed / changed per space (CadCraft's DWGCOMPARE) */
	"dwg.compare": (id: string, a: string, b: string) => DwgCompare;
	/** the text of two documents for the word diff; `note` says when one has no text to compare */
	"compare.text": (id: string, a: string, b: string) => { a: string; b: string; note: string | null };
	/** a DWG's bytes for CadCraft's frame */
	"dwg.bytes": (id: string, ref: string) => Uint8Array;
	/** CadCraft is installed (resources/cadcraft): DWG opens in it, else in the plain line view */
	"dwg.craft": () => boolean;
	/** the labelled changes between two issues of a sheet traced to elements of the model (task 8.11); oldIfc = the model of the older issue, when there is one */
	"sheets.trace": (id: string, a: string, b: string, newIfc: string, oldIfc: string | null) => TraceView;
	"bimcraft.status": () => BimcraftStatusRow;
	/** tokens and cost per project, from the log the agent's turns are written to */
	"usage.summary": () => UsageRow[];
	"coordination.get": (id: string, withRevit: boolean) => CoordinationView;
	"coordination.save": (id: string, reference: CoordReference) => void;
	/** (re)build the reference from the models, with BIP values typed in when there are any; saves and returns it */
	"coordination.seed": (id: string, declared?: Declared) => CoordReference;
	/** the audit as an HTML file: into the draft's staging when a delivery is given, else the project's exports; → the file */
	"coordination.report": (id: string, deliveryId: string | null) => string;
	/** the shared-coordinates guide for this project (task 8.10): returned as text and kept as a note in Atmiņa */
	"coordination.guide": (id: string) => string;
	/** the office memory (task 8.8): lessons for every project; proposals from the agent are in the list, marked */
	"memory.list": (type?: NoteType) => Note[];
	"memory.write": (type: NoteType, title: string, body: string) => Note;
	/** lift one of the project's notes up to the office memory (a copy; the project's stays) */
	"memory.promote": (id: string, noteId: string) => Note;
	"memory.decide": (noteId: string, accept: boolean) => void;
	/** what an agent run changed, newest last, and whether each change can still be taken back (task 8.7) */
	"undo.list": (id: string, run: string) => UndoRow[];
	"undo.apply": (id: string, key: string) => string;
	/** the project's tasks (not the agent's task templates, which are tasks.list) */
	"todos.list": (id: string) => Task[];
	"todos.add": (id: string, input: { title: string; due?: string | null; start?: string | null; priority?: TaskPriority; assignee?: string | null; checklist?: { id?: string; text: string; done?: boolean }[]; refs?: Task["refs"]; note?: string }) => Task;
	"todos.update": (id: string, taskId: string, patch: { title?: string; due?: string | null; start?: string | null; priority?: TaskPriority; assignee?: string | null; checklist?: { id?: string; text: string; done?: boolean }[]; note?: string; state?: Task["state"] }) => Task;
	/** where each BIM stage starts and ends (the Gantt) */
	"stages.dates": (id: string) => StageDates;
	/** sets one stage's dates, or clears them (null) */
	"stages.setDates": (id: string, stage: BimStage, range: { start: string; end: string } | null) => StageDates;
	"todos.remove": (id: string, taskId: string) => void;
	/** what falls on each day from `from` to `to`: planned and sent deliveries, clock ends, tasks; of one project or of all */
	"grafiks.items": (scope: "project" | "all", projectId: string | null, from: string, to: string) => GrafikItem[];
	/** Routines (Grafiks → Rutīnas): an agent + an instruction + a schedule, of one project or (projectId null) of the whole app */
	"routines.list": (projectId: string | null) => RoutineRow[];
	/** timing in words or a cron expression → the checked expression, its sentence and the next three runs; nothing is saved */
	"routines.preview": (when: string, tz?: string) => RoutinePreview;
	"routines.save": (projectId: string | null, input: RoutineInput) => RoutineRow;
	"routines.setPaused": (projectId: string | null, routineId: string, paused: boolean) => RoutineRow;
	"routines.remove": (projectId: string | null, routineId: string) => void;
	/** starts the routine's agent now, as a run of its own; the answer is the thread it opened */
	"routines.runNow": (projectId: string | null, routineId: string) => { thread: string };
	/** the days a project's routines (and the whole app's) run, from "from" to "to", for the calendar */
	"routines.occurrences": (projectId: string | null, from: string, to: string) => RoutineOccurrence[];
	/** the Asana worker: keys present (never their values), the identity, the last and next look, the counts */
	"asana.status": () => AsanaStatus;
	/** Pārbaudīt: a pasted bot key (saved only when it passes) or the saved one; who it is, its workspaces, how many projects it sees */
	"asana.testBot": (token?: string) => AsanaBotTest;
	/** the Asana page's settings; refused when the bot would be the person (identity check) */
	"asana.saveConfig": (patch: AsanaSettingsPatch) => AsanaStatus;
	/** Lane 1 (Mani uzdevumi) with the person's own personal access token */
	"asana.setHumanToken": (token: string) => AsanaStatus;
	/** the person by Asana e-mail or id, looked up with the bot key (for the requester rule) */
	"asana.setHuman": (idOrEmail: string) => AsanaStatus;
	/** the office Asana app's client secret for OAuth (kept encrypted); empty clears it */
	"asana.setOauthSecret": (secret: string) => AsanaStatus;
	/** Lane 1 sign-in with OAuth + PKCE in the browser */
	"asana.oauthStart": () => AsanaStatus;
	/** forgets the bot key (the worker stops) or the person's own */
	"asana.disconnect": (which: "bot" | "human") => AsanaStatus;
	/** one look at Asana now (the button, Ctrl+K) */
	"asana.checkNow": () => AsanaStatus;
	/** Pauzēt / Turpināt: nothing new is fetched or started while paused */
	"asana.setPaused": (paused: boolean) => AsanaStatus;
	/** Aģenta rinda: the bot's tasks on this PC and their state */
	"asana.queue": () => AsanaQueueRow[];
	/** Mani uzdevumi: the person's own open Asana tasks (shown only, never run) */
	"asana.personalTasks": (refresh?: boolean) => AsanaPersonalTask[];
	/** Uzdot aģentam: a task of Lane 1 is assigned to the bot in Asana and taken without the requester check */
	"asana.assignToAgent": (taskGid: string) => AsanaQueueRow[];
	/** Atļaut: a task from a requester the rule does not take may run */
	"asana.approve": (taskGid: string) => AsanaQueueRow[];
	/** Ignorēt: the task is left alone on this PC */
	"asana.ignore": (taskGid: string) => AsanaQueueRow[];
	/** Sākt no jauna: a failed, ignored or newly matched task is queued again */
	"asana.retry": (taskGid: string) => AsanaQueueRow[];
	/** the Asana projects the bot sees, with the BD project each is matched to (Projektu sasaiste) */
	"asana.projects": (refresh?: boolean) => AsanaProjectRow[];
	/** the agents' Markdown memory (Atmiņa → Aģentu atmiņa): every file with who keeps it and how much of it a run starts with */
	"memoryMd.list": () => MemoryFileInfo[];
	"memoryMd.read": (kind: MemoryKind, id: string) => MemoryFileText;
	/** the user's edit of a memory file; expectedHash is the hash that was read, so a write by an agent meanwhile is not covered */
	"memoryMd.write": (kind: MemoryKind, id: string, text: string, expectedHash: string) => MemoryFileText;
	/** what agents changed in themselves (memory, role text, skill drafts), newest first, with the text before and after */
	"selfChanges.list": () => SelfChange[];
	/** puts the text from before a change back; → what it did */
	"selfChanges.undo": (changeId: string) => string;
	/** problems with the app itself that agents reported (report_app_issue), newest first, each with what the app's author did about it (office status) */
	"appIssues.list": () => AppIssue[];
	"appIssues.setStatus": (issueId: string, status: AppIssueStatus) => AppIssue;
	/** sends this PC's unsent reports to the office folder on the file server and says whether it answered; on the author's PC also every PC's reports */
	"appIssues.office": () => AppIssuesOffice;
	/** the app author's Apstiprināt / Noraidīt on a report from any PC (author's PC only); the daily triage acts on it */
	"appIssues.decide": (issueId: string, decision: "approve" | "reject", note?: string) => OfficeDecision;
	"files.roots": (id: string) => FileRoot[];
	"files.list": (id: string, root: FileRoot["key"], rel: string) => FileList;
	"files.search": (id: string, root: FileRoot["key"], q: string) => FileList;
	/** the file in the PC's own program, or a folder in Explorer */
	"files.open": (id: string, root: FileRoot["key"], rel: string) => void;
	"models.diff": (id: string, a: string, b: string) => { added: string[]; removed: string[]; changed: { guid: string; props: string[]; moved: number; reshaped: boolean }[]; same: number; dupes: number };
	"revisions.ifc": (id: string, revisionId: string) => Uint8Array;
	"revit.rooms": (projectId?: string) => RevitRoomRow[];
	"revit.select": (elementIds: number[], projectId?: string) => void;
	"rooms.compare": (id: string) => RoomCompareRow;
	"rooms.invAreaPlan": (id: string) => InvAreaRow[];
	"rooms.geometry": (id: string, sourceId: string) => { page: number; floor: string | null; fractions: { x1: number; y1: number; x2: number; y2: number }[]; segments: number }[];
	"rooms.geometryCsv": (id: string, sourceId: string) => string;
	"rooms.writeInvArea": (id: string, items: InvAreaRow[]) => { written: number; noParam: string[] };
	"facts.decide": (id: string, factId: string, state: "confirmed" | "rejected") => void;
	"facts.setByUser": (id: string, key: string, value: string) => void;
	"rooms.exportXlsx": (id: string, sourceId: string) => string;
	"library.list": () => LibraryRow[];
	"library.paragraphs": (sourceId: string) => { source: LibraryRow; paragraphs: string[] };
	/** likumi.lv only; fetched in main, saved with its read date */
	"library.addUrl": (url: string, category: LibraryCategory, title?: string) => LibraryRow;
	/** a file the user owns (paid LVS / EN / ISO PDF); a copy is kept in the library */
	"library.addFile": (file: string, category: LibraryCategory, title?: string) => LibraryRow;
	"library.remove": (sourceId: string) => void;
	"library.reread": (sourceId: string) => { changed: boolean; source: LibraryRow };
	/** which acts apply to the project, from its confirmed profile facts and data/applicable-acts.json */
	"library.applicable": (id: string) => { rows: ApplicableRow[]; readOn: string; notRead: string };
}

export type ApiName = keyof ApiSpec;

/** Runtime list of the contract, so the test can hold main's handlers against it. */
export const API_NAMES = [
	"app.info",
	"settings.get",
	"settings.set",
	"appSettings.recent",
	"appSettings.undo",
	"layout.get",
	"layout.set",
	"layout.popOut",
	"layout.popIn",
	"layout.relay",
	"plan.get",
	"plan.set",
	"dialog.pickFolder",
	"dialog.pickFile",
	"screen.capture",
	"agent.status",
	"agent.providers",
	"agent.holds",
	"agent.releaseHold",
	"agent.setKey",
	"agent.clearKey",
	"agent.login",
	"agent.loginAnswer",
	"agent.logout",
	"agent.loginCancel",
	"claude.authStatus",
	"agent.send",
	"agent.stop",
	"queue.restored",
	"queue.resumeInterrupted",
	"queue.discardInterrupted",
	"queue.view",
	"queue.pause",
	"queue.resume",
	"queue.resumeWave",
	"waiting.list",
	"threads.list",
	"threads.open",
	"threads.send",
	"threads.hold",
	"threads.unhold",
	"threads.holdEdit",
	"threads.holdSend",
	"threads.history",
	"threads.context",
	"threads.compact",
	"threads.stop",
	"threads.close",
	"threads.export",
	"threads.archive",
	"threads.rename",
	"threads.pin",
	"threads.reopen",
	"threads.seen",
	"mailbox.list",
	"pause.set",
	"incidents.retry",
	"incidents.dismiss",
	"agent.confirm",
	"agent.answer",
	"threads.fork",
	"threads.redo",
	"agent.history",
	"agent.reset",
	"agent.context",
	"agent.measureFile",
	"agent.compact",
	"activity.recent",
	"agentlog.runs",
	"agentlog.read",
	"agentlog.export",
	"projects.list",
	"projects.summaries",
	"projects.dashboard",
	"projects.add",
	"projects.forget",
	"projects.opened",
	"projects.scan",
	"projects.scanSummary",
	"projects.roleQuestions",
	"projects.confirmRole",
	"sources.setRole",
	"sources.list",
	"sources.text",
	"sources.bytes",
	"sources.quoteBoxes",
	"sources.openOriginal",
	"search.status",
	"search.update",
	"search.reindex",
	"search.query",
	"voice.status",
	"voice.setPrefs",
	"voice.download",
	"voice.transcribe",
	"rooms.table",
	"rooms.delete",
	"rooms.update",
	"rooms.restore",
	"facts.list",
	"deliveries.list",
	"deliveries.prepare",
	"deliveries.markSent",
	"deliveries.setPlanned",
	"deliveries.addPlanned",
	"deliveries.start",
	"deliveries.checklist",
	"deliveries.stageSheets",
	"deliveries.stageIfc",
	"deliveries.stageFile",
	"deliveries.unstage",
	"deliveries.renamePlan",
	"deliveries.renameApply",
	"deliveries.renameUndo",
	"agents.list",
	"agents.save",
	"agents.move",
	"departments.list",
	"departments.save",
	"agents.role.get",
	"agents.role.set",
	"agents.role.import",
	"agents.shared.get",
	"agents.shared.set",
	"agents.importTeam",
	"agents.mcp.probe",
	"skills.list",
	"skills.import",
	"skills.tested",
	"skills.read",
	"expert.list",
	"expert.read",
	"expert.setState",
	"expert.edit",
	"expert.fixList",
	"process.get",
	"process.setMode",
	"process.setProfile",
	"process.gate",
	"process.export",
	"process.change",
	"process.learn",
	"process.finish",
	"deliveries.openStaging",
	"deliveries.copyPlan",
	"deliveries.copy",
	"timeline.clocks",
	"clocks.add",
	"clocks.update",
	"requirements.list",
	"requirements.notes",
	"requirements.decide",
	"requirements.refresh",
	"findings.list",
	"findings.override",
	"findings.reopen",
	"findings.remove",
	"findings.runAll",
	"bcf.export",
	"bcf.exportPins",
	"bcf.import",
	"pins.list",
	"pins.add",
	"pins.comment",
	"pins.close",
	"pins.reopen",
	"notes.list",
	"notes.write",
	"notes.setStatus",
	"notes.review",
	"notes.cancel",
	"revit.status",
	"revit.addins",
	"revit.installAddins",
	"revit.views",
	"revit.exportView",
	"revit.exportIfc",
	"revit.workCopy",
	"revit.openModels",
	"revit.openModelOff",
	"revisions.capture",
	"tasks.list",
	"models.list",
	"sheets.sets",
	"revit.files",
	"models.bytes",
	"revisions.list",
	"sheets.bytes",
	"docs.bytes",
	"workbook.view",
	"office.pdf",
	"mail.view",
	"mail.attachment",
	"versions.between",
	"sheets.diff",
	"dwg.view",
	"dwg.compare",
	"compare.text",
	"dwg.bytes",
	"dwg.craft",
	"sheets.trace",
	"models.diff",
	"bimcraft.status",
	"usage.summary",
	"coordination.get",
	"coordination.save",
	"coordination.seed",
	"coordination.report",
	"coordination.guide",
	"memory.list",
	"memory.write",
	"memory.promote",
	"memory.decide",
	"undo.list",
	"undo.apply",
	"todos.list",
	"todos.add",
	"todos.update",
	"todos.remove",
	"stages.dates",
	"stages.setDates",
	"grafiks.items",
	"routines.list",
	"routines.preview",
	"routines.save",
	"routines.setPaused",
	"routines.remove",
	"routines.runNow",
	"routines.occurrences",
	"asana.status",
	"asana.testBot",
	"asana.saveConfig",
	"asana.setHumanToken",
	"asana.setHuman",
	"asana.setOauthSecret",
	"asana.oauthStart",
	"asana.disconnect",
	"asana.checkNow",
	"asana.setPaused",
	"asana.queue",
	"asana.personalTasks",
	"asana.assignToAgent",
	"asana.approve",
	"asana.ignore",
	"asana.retry",
	"asana.projects",
	"memoryMd.list",
	"memoryMd.read",
	"memoryMd.write",
	"selfChanges.list",
	"selfChanges.undo",
	"appIssues.list",
	"appIssues.setStatus",
	"appIssues.office",
	"appIssues.decide",
	"files.roots",
	"files.list",
	"files.search",
	"files.open",
	"revisions.ifc",
	"revit.rooms",
	"revit.select",
	"rooms.compare",
	"rooms.invAreaPlan",
	"rooms.geometry",
	"rooms.geometryCsv",
	"rooms.writeInvArea",
	"facts.decide",
	"facts.setByUser",
	"rooms.exportXlsx",
	"library.list",
	"library.paragraphs",
	"library.addUrl",
	"library.addFile",
	"library.remove",
	"library.reread",
	"library.applicable",
] as const satisfies readonly ApiName[];

// Compile-time check that API_NAMES lists every key of ApiSpec (and no other).
type Missing = Exclude<ApiName, (typeof API_NAMES)[number]>;
const _complete: [Missing] extends [never] ? true : Missing = true;
void _complete;

export interface EventSpec {
	"data.changed": { projectId: string | null; what: string[] };
	"agent.event": { runId: string; event: RunEvent; threadId: string; agent: string; projectId: string | null; wave: string };
	/** a thread was made or changed state (running, waiting-confirm, idle) */
	"threads.changed": { projectId: string | null; thread: Thread };
	/** the run table or the queue changed (task 11.2) */
	"queue.changed": QueueView;
	/** a confirmation opened or was answered, or the restart question was answered: the whole list as it is now (task 11.5) */
	"waiting.changed": WaitingItem[];
	"agent.login": LoginNotice;
	/** an agent changed a setting (with Undo), the change was undone, or the agent asks the user to change one only the user may */
	"appSettings.changed": AppSettingEvent;
	/** the layout file was saved (by `origin`): every window adopts it (task 9.11) */
	"layout.changed": { store: LayoutStore; origin: string };
	/** the OS window of a popped layout window was closed */
	"layout.popped": { id: string };
	/** a popped window's request to the main window */
	"layout.relay": { msg: RelayMsg };
	"scan.progress": ScanProgress;
	/** the search index of a project changed state or moved on (a run started, the model download, vectors made, a run ended) */
	"search.progress": SearchStatus;
	/** voice input changed state: a model download moved on or ended, the model / language choice changed */
	"voice.progress": VoiceStatus;
	/** What the agent or the folder scan is doing, as a line a person reads (shared/activity.ts). */
	activity: Activity;
	/** A new or changed line of an agent run's log (the Žurnāls panel follows a run live). */
	"agentlog.entry": LogNotice;
}

export type EventName = keyof EventSpec;
export const EVENT_NAMES = ["data.changed", "agent.event", "agent.login", "appSettings.changed", "layout.changed", "layout.popped", "layout.relay", "scan.progress", "search.progress", "voice.progress", "activity", "agentlog.entry", "threads.changed", "queue.changed", "waiting.changed"] as const satisfies readonly EventName[];

export type Handlers = { [K in ApiName]: (...args: Parameters<ApiSpec[K]>) => ReturnType<ApiSpec[K]> | Promise<ReturnType<ApiSpec[K]>> };
