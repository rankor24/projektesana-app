// The Asana worker of one PC (Lane 2, "Aģenta rinda"): it reads only the tasks assigned to this PC's bot account, checks who asked, matches
// the BD project, starts one agent run at a time in a thread of its own, and writes the result back to the task (the §7.2 summary, the
// files, the task handed back to the requester). Lane 1 ("Mani uzdevumi", the person's own tasks) is read here too, never run.
//
// When it looks at Asana (API calls): the hourly look (settings.pollMinutes), the scheduled windows (a cron), once 15 s after start-up
// (tasks given while the PC was off), and the button / Ctrl+K / projektesana://asana/check. Between looks a local tick every 30 s only
// reads the app's own queue: a run that ended is written back at once, an approval card is said in Asana, the next task starts.
//
// Safety, in order: the bot key is never the person's own account (identityCollision); a task or comment from someone the requester rule
// does not take waits for a click (needs_approval); the ledger is written before anything is started or posted (a restart never runs a
// task twice); the bot's own comments never wake anything; Asana runs carry their own Auto setting (autoFor), and under it the hard
// refusals and AUTO_STILL_ASKS stay (office folders read-only, Revit only in the working copy, 1.4_Nodevumi copy and "sent" ask the user).
import { existsSync, realpathSync, statSync } from "node:fs";
import { join, relative, isAbsolute, resolve } from "node:path";
import { nextRun, parseCron, DEFAULT_TZ } from "../core/cron.js";
import { readJson } from "../core/safe-file.js";
import { AsanaClient, AsanaError, type AsanaStory, type AsanaTask } from "../asana/client.js";
import { signIn, refreshTokens } from "../asana/oauth.js";
import {
	ACTIVE,
	NOTICES,
	acceptComment,
	cleanAsanaSettings,
	dayKey,
	identityCollision,
	isCheckTask,
	matchProject,
	move,
	newComments,
	pickNext,
	readLedger,
	rememberGids,
	replyPrompt,
	requesterAllowed,
	routeAgent,
	statusOf,
	summaryComment,
	taskPrompt,
	toQueueRow,
	updateLedger,
	windowsCron,
	type AsanaIntakeEvent,
	type Ledger,
	type LedgerEntry,
} from "../asana/ledger.js";
import type { AsanaBotTest, AsanaPersonalTask, AsanaQueueRow, AsanaSettings, AsanaState, AsanaStatus } from "../shared/asana-types.js";
import type { AsanaProjectRow, ChatEntry } from "../shared/api.js";
import { isAnswerPlaceholder, stripMailTags } from "../shared/a2a.js";
import type { QueueView, RunMeta, Thread } from "../shared/thread-types.js";
import type { RunEvent } from "../shared/types.js";

/** The encrypted keys the worker uses (AppSettings.apiKey names). */
export const ASANA_KEYS = { bot: "asana-bot", human: "asana-human", humanRefresh: "asana-human-refresh", oauthSecret: "asana-oauth-secret" } as const;

export interface AsanaWorkerDeps {
	appDir: string;
	settings: () => AsanaSettings;
	saveSettings: (s: AsanaSettings) => void;
	secret: (name: string) => string | null;
	setSecret: (name: string, value: string | null) => void;
	projectIds: () => string[];
	agentIds: () => string[];
	session: {
		openThread(projectId: string | null, agent: string, title?: string): Thread;
		sendToThread(threadId: string, projectId: string | null, text: string, focus: never[], attachments?: never[], onRunId?: undefined, by?: "user" | "app"): Promise<{ runId: string | null; queued: boolean }>;
		queueView(): QueueView;
		threadHistory(threadId: string, projectId: string | null): ChatEntry[];
		listThreads(projectId: string | null): Thread[];
	};
	/** the window should read the Asana pages again */
	changed: () => void;
	log?: (line: string) => void;
	now?: () => number;
	/** tests point the client at a fake server */
	fetch?: typeof fetch;
	apiBase?: string;
	sleep?: (ms: number) => Promise<void>;
	openUrl?: (url: string) => void;
}

/** The local tick (no Asana calls unless something must be written). */
export const TICK_MS = 30_000;
export const STARTUP_MS = 15_000;
const RETRY_MS = 60_000;
const WRITE_RETRY_MS = 5 * 60_000;

const STATES: AsanaState[] = ["queued", "needs_approval", "running", "waiting_app_confirm", "waiting_human", "done", "failed", "skipped_unmatched", "ignored"];

/** The answer the run gave: the newest assistant line of the thread since the run started. */
export function lastAnswer(history: readonly ChatEntry[], sinceMs: number): string {
	// the handoff tags are for the app's chat (shared/a2a.ts): an Asana comment gets the line without the message id
	// a stopped or failed run writes a placeholder line ("(Apturēts pirms atbildes.)") whose record has `end`: that is no answer (a run that wrote its answer and then failed keeps its real answer)
	return stripMailTags([...history].reverse().find((e) => e.role === "assistant" && !e.kind && !(e.run?.end && isAnswerPlaceholder(e.text)) && Date.parse(e.at) >= sinceMs)?.text ?? "");
}

export class AsanaWorkerService {
	private timer: ReturnType<typeof setInterval> | null = null;
	private startTimer: ReturnType<typeof setTimeout> | null = null;
	private polling: Promise<void> | null = null;
	/** the pump going now: a second call joins it */
	private pumping: Promise<void> | null = null;
	/** the ledger was written since the window was last told: every data.changed reloads every open panel, so the 30 s tick tells it only then */
	private dirty = false;
	private lastPollAt = 0;
	private lastWindowAt = 0;
	private lastError: string | null = null;
	private lastCheckAt: string | null = null;
	/** threadId → the run's own Auto setting, refreshed on every ledger write */
	private autoThreads = new Map<string, boolean>();
	/** threadId → task gid of the run going in it */
	private threadTask = new Map<string, string>();
	/** the gids of tasks whose run is going or paused (their waves keep the task's Auto setting) */
	private activeGids = new Set<string>();
	/** wave → task gid: the work an Asana run hands to other agents (mail, delegation) runs in the same wave and keeps the run's Auto setting */
	private waveTask = new Map<string, string>();
	/** Lane 1 and the project list are read from Asana at most every 5 minutes (every data.changed of the app reloads the open page) */
	private cache = new Map<string, { at: number; v: unknown }>();

	constructor(private d: AsanaWorkerDeps) {
		this.refreshMaps(readLedger(this.file));
	}

	get file(): string {
		return join(this.d.appDir, "asana-ledger.json");
	}
	private now = () => this.d.now?.() ?? Date.now();
	private log = (s: string) => this.d.log?.(`asana: ${s}`);
	private client(token: string): AsanaClient {
		return new AsanaClient(token, { fetch: this.d.fetch, base: this.d.apiBase, sleep: this.d.sleep });
	}
	private botClient(): AsanaClient {
		const t = this.d.secret(ASANA_KEYS.bot);
		if (!t) throw new Error("Bota Asana atslēga nav ievadīta (Iestatījumi → Asana → Savienojums).");
		return this.client(t);
	}

	private update<T>(fn: (l: Ledger) => T): T {
		let out!: T;
		const l = updateLedger(this.file, (l) => {
			out = fn(l);
			return l;
		});
		this.dirty = true;
		this.refreshMaps(l);
		return out;
	}

	private refreshMaps(l: Ledger): void {
		const auto = this.d.settings().autonomy === "auto";
		this.autoThreads.clear();
		this.threadTask.clear();
		this.activeGids.clear();
		for (const e of Object.values(l.tasks)) {
			if (!e.threadId) continue;
			if (["running", "waiting_app_confirm", "waiting_human", "queued"].includes(e.state)) {
				this.autoThreads.set(e.threadId, auto);
				this.threadTask.set(e.threadId, e.taskGid);
				this.activeGids.add(e.taskGid);
			}
		}
		for (const [wave, gid] of [...this.waveTask]) if (!this.activeGids.has(gid)) this.waveTask.delete(wave);
	}

	// ---- the session's questions -------------------------------------------------------------------------------------------------------------

	/** The Auto setting of a run in this thread: the Asana worker's own while the thread works on an Asana task; undefined = the app's. */
	autoFor(threadId: string, wave?: string): boolean | undefined {
		const own = this.autoThreads.get(threadId);
		if (own !== undefined) return own;
		const gid = wave ? this.waveTask.get(wave) : undefined;
		return gid && this.activeGids.has(gid) ? this.d.settings().autonomy === "auto" : undefined;
	}

	/** Every run event (main's session emit): the wave of an Asana run is learned from its first event, and the app's refusal of a Revit change
	 *  (the active document is not this project's working copy, or several Revit sessions) is said in the Asana task once per run. The app never
	 *  opens or switches a model for the worker: the agent is told to ask the requester and stop (taskPrompt). */
	runEvent(e: RunEvent, meta: RunMeta): void {
		const own = this.threadTask.get(meta.threadId);
		if (own && meta.wave && !this.waveTask.has(meta.wave)) this.waveTask.set(meta.wave, own);
		const gid = own ?? (meta.wave ? this.waveTask.get(meta.wave) : undefined);
		if (!gid || e.type !== "text" || !e.text.includes("Revit izmaiņa nav izpildīta")) return;
		const entry = readLedger(this.file).tasks[gid];
		if (!entry || entry.revitNoticed || !this.d.secret(ASANA_KEYS.bot)) return;
		this.update((l) => {
			l.tasks[gid].revitNoticed = true;
			l.tasks[gid].note = "Revit: aktīvais dokuments nav projekta darba kopija";
		});
		void this.post(this.botClient(), gid, NOTICES.revit);
	}

	/** The Asana task this thread works on now, or null. */
	taskOfThread(threadId: string): string | null {
		return this.threadTask.get(threadId) ?? null;
	}

	/** The gate's "no click needed" for the Asana tools: a comment or a file to the thread's OWN task (a file only from the app's data folder). */
	freeCall(threadId: string, tool: string, args: unknown): boolean {
		const name = tool.replace(/^.*__/, "");
		if (name !== "asana_post_comment" && name !== "asana_attach_file") return false;
		const own = this.taskOfThread(threadId);
		const a = (args ?? {}) as { taskGid?: unknown; path?: unknown };
		if (!own || (a.taskGid !== undefined && String(a.taskGid) !== own)) return false;
		return name === "asana_post_comment" || (typeof a.path === "string" && this.insideData(a.path, this.projectOfTask(own)));
	}

	/** A file the agent may send to Asana: only what the agents made for this task's project (agent-work\<project>) and the project's own data
	 *  folder (the delivery draft, exports, the working families). Never the rest of the app folder: keys, sign-ins, settings, the ledger, runs. */
	private insideData(p: string, projectId: string | null): boolean {
		if (!isAbsolute(p)) return false;
		// the project's exports, its work folder and its delivery drafts' staging folders; never threads, mail, notes or the project's records
		const proj = projectId ? join(this.d.appDir, "projects", projectId) : null;
		const staging = proj ? (readJson<{ draft?: { stagingDir?: string } }[]>(join(proj, "deliveries.json"), Array.isArray) ?? []).map((x) => x.draft?.stagingDir).filter((x): x is string => typeof x === "string" && isAbsolute(x)) : [];
		const roots = [join(this.d.appDir, "agent-work", projectId ?? "general"), ...(proj ? [join(proj, "exports"), join(proj, "work")] : []), ...staging];
		try {
			const real = realpathSync(resolve(p));
			return roots.some((r) => {
				if (!existsSync(r)) return false;
				const rel = relative(realpathSync(r), real);
				return !!rel && !rel.startsWith("..") && !isAbsolute(rel);
			});
		} catch {
			return false;
		}
	}

	private projectOfTask(gid: string | null): string | null {
		return gid ? (readLedger(this.file).tasks[gid]?.projectId ?? null) : null;
	}

	// ---- status and settings -----------------------------------------------------------------------------------------------------------

	private humanMethod(): "pat" | "oauth" | null {
		const t = this.d.secret(ASANA_KEYS.human);
		return !t ? null : t.startsWith("{") ? "oauth" : "pat";
	}

	blocked(): string | null {
		const s = this.d.settings();
		const c = identityCollision(s.botUserGid, s.humanUserGid);
		if (c) return c;
		if (!this.d.secret(ASANA_KEYS.bot)) return "Bota atslēga nav ievadīta.";
		if (!s.botUserGid) return "Bota atslēga nav pārbaudīta (Pārbaudīt).";
		if (!s.workspaceGid) return "Nav izvēlēta Asana darbvieta.";
		// the person must be known before the bot works: only then can the bot ≠ person rule be checked (a person's own key pasted as the bot is caught here)
		if (!s.humanUserGid) return "Tavs Asana lietotājs nav zināms (Mana Asana → Atrast vai Pieslēgt).";
		return null;
	}

	nextCheckAt(): number | null {
		const s = this.d.settings();
		if (!s.enabled || s.paused) return null;
		const c: number[] = [];
		if (s.pollMinutes > 0) c.push((this.lastPollAt || this.now()) + s.pollMinutes * 60_000);
		try {
			const w = windowsCron(s.windows);
			const p = w ? parseCron(w) : null;
			if (p?.ok) {
				const n = nextRun(p.cron, DEFAULT_TZ, Math.max(this.lastWindowAt, this.now() - 60_000));
				if (n !== null) c.push(n);
			}
		} catch {
			// an unreadable window is refused when saved
		}
		return c.length ? Math.min(...c) : null;
	}

	status(): AsanaStatus {
		const l = readLedger(this.file);
		const counts = Object.fromEntries(STATES.map((s) => [s, 0])) as Record<AsanaState, number>;
		for (const e of Object.values(l.tasks)) counts[e.state]++;
		const next = this.nextCheckAt();
		return {
			settings: this.d.settings(),
			botToken: !!this.d.secret(ASANA_KEYS.bot),
			humanToken: !!this.d.secret(ASANA_KEYS.human),
			humanMethod: this.humanMethod(),
			oauthSecret: !!this.d.secret(ASANA_KEYS.oauthSecret),
			blocked: this.blocked(),
			lastCheckAt: this.lastCheckAt,
			lastError: this.lastError,
			nextCheckAt: next ? new Date(next).toISOString() : null,
			runsToday: l.runsByDay[dayKey(this.now())] ?? 0,
			counts,
		};
	}

	/** A change from the settings page. The identity check runs on every save: a bot that is the person is never enabled. */
	saveConfig(patch: Partial<AsanaSettings>): AsanaStatus {
		// identity fields come from Asana (Pārbaudīt, sign-in, the user lookup), never from the page
		const { botUserGid: _b, botName: _bn, humanName: _hn, ...rest } = patch;
		const next = cleanAsanaSettings(rest, this.d.settings());
		const clash = identityCollision(next.botUserGid, next.humanUserGid);
		if (clash) throw new Error(clash);
		if (next.enabled && !this.d.secret(ASANA_KEYS.bot)) throw new Error("Vispirms ievadi un pārbaudi bota atslēgu.");
		this.d.saveSettings(next);
		this.refreshMaps(readLedger(this.file));
		this.d.changed();
		return this.status();
	}

	/** Pārbaudīt: who the key belongs to, its workspaces and how many projects it sees. A new key is saved only when it passes. */
	async testBot(token?: string): Promise<AsanaBotTest> {
		const key = token?.trim() || this.d.secret(ASANA_KEYS.bot);
		if (!key) throw new Error("Ielīmē bota Personal Access Token.");
		const c = this.client(key);
		const me = await c.me();
		const s = this.d.settings();
		const clash = identityCollision(me.gid, s.humanUserGid);
		const workspaces = (me.workspaces ?? []).map((w) => ({ gid: w.gid, name: w.name ?? w.gid }));
		if (clash) return { ok: false, userGid: me.gid, name: me.name, email: me.email ?? "", workspaces, projects: 0, message: clash };
		const ws = workspaces.find((w) => w.gid === s.workspaceGid) ?? (workspaces.length === 1 ? workspaces[0] : undefined);
		const projects = ws ? (await c.projects(ws.gid, 300).catch(() => [])).length : 0;
		if (token?.trim()) this.d.setSecret(ASANA_KEYS.bot, token.trim());
		this.d.saveSettings(cleanAsanaSettings({ botUserGid: me.gid, botName: me.name, ...(ws ? { workspaceGid: ws.gid, workspaceName: ws.name } : {}) }, s));
		this.d.changed();
		const message = ws ? `Bots «${me.name}» redz ${projects} projektus darbvietā «${ws.name}».` : workspaces.length ? "Izvēlies darbvietu." : "Bots nav nevienā darbvietā: uzaicini to kā viesi (Guest) birojas Asana komandā.";
		return { ok: true, userGid: me.gid, name: me.name, email: me.email ?? "", workspaces, projects, message };
	}

	/** Lane 1 with a personal access token: who it is becomes this PC's person. */
	async setHumanToken(token: string): Promise<AsanaStatus> {
		const t = token.trim();
		if (!t) throw new Error("Atslēga ir tukša.");
		const me = await this.client(t).me();
		const s = this.d.settings();
		const clash = identityCollision(s.botUserGid, me.gid);
		if (clash) throw new Error(clash);
		this.d.setSecret(ASANA_KEYS.human, t);
		this.d.setSecret(ASANA_KEYS.humanRefresh, null);
		this.cache.clear();
		const ws = s.workspaceGid || (me.workspaces?.length === 1 ? me.workspaces[0].gid : "");
		this.d.saveSettings(cleanAsanaSettings({ humanUserGid: me.gid, humanName: me.name, ...(ws && !s.workspaceGid ? { workspaceGid: ws, workspaceName: me.workspaces?.[0]?.name ?? "" } : {}) }, s));
		this.d.changed();
		return this.status();
	}

	/** The person by e-mail or Asana id, looked up with the bot's key (for the requester rule without connecting Lane 1). */
	async setHumanByLookup(idOrEmail: string): Promise<AsanaStatus> {
		const q = idOrEmail.trim();
		if (!q) throw new Error("Ievadi savu Asana e-pastu vai lietotāja ID.");
		const u = await this.botClient().user(q);
		const s = this.d.settings();
		const clash = identityCollision(s.botUserGid, u.gid);
		if (clash) throw new Error(clash);
		this.d.saveSettings(cleanAsanaSettings({ humanUserGid: u.gid, humanName: u.name }, s));
		this.d.changed();
		return this.status();
	}

	setOauthSecret(secret: string): AsanaStatus {
		if (!secret.trim()) this.d.setSecret(ASANA_KEYS.oauthSecret, null);
		else this.d.setSecret(ASANA_KEYS.oauthSecret, secret.trim());
		this.d.changed();
		return this.status();
	}

	/** Lane 1 with OAuth (PKCE): the browser, the loopback answer, the tokens kept encrypted. */
	async oauthStart(): Promise<AsanaStatus> {
		const s = this.d.settings();
		const tokens = await signIn({ clientId: s.oauthClientId, clientSecret: this.d.secret(ASANA_KEYS.oauthSecret) ?? "", port: s.oauthPort, openUrl: this.d.openUrl ?? (() => undefined), fetch: this.d.fetch });
		const me = tokens.user?.gid ? tokens.user : await this.client(tokens.accessToken).me();
		const clash = identityCollision(s.botUserGid, me.gid);
		if (clash) throw new Error(clash);
		this.d.setSecret(ASANA_KEYS.human, JSON.stringify({ accessToken: tokens.accessToken, expiresAt: tokens.expiresAt }));
		this.d.setSecret(ASANA_KEYS.humanRefresh, tokens.refreshToken || null);
		this.cache.clear();
		this.d.saveSettings(cleanAsanaSettings({ humanUserGid: me.gid, humanName: me.name }, this.d.settings()));
		this.d.changed();
		return this.status();
	}

	/** Forgets a key. The bot: the worker stops. The person: Lane 1 goes; their id stays for the requester rule. */
	disconnect(which: "bot" | "human"): AsanaStatus {
		if (which === "bot") {
			this.d.setSecret(ASANA_KEYS.bot, null);
			this.d.saveSettings(cleanAsanaSettings({ enabled: false, botUserGid: "", botName: "" }, this.d.settings()));
		} else {
			this.d.setSecret(ASANA_KEYS.human, null);
			this.d.setSecret(ASANA_KEYS.humanRefresh, null);
			this.cache.clear();
		}
		this.d.changed();
		return this.status();
	}

	/** The person's own token for Lane 1, refreshed when an OAuth token has run out. */
	private async humanToken(): Promise<string | null> {
		const raw = this.d.secret(ASANA_KEYS.human);
		if (!raw) return null;
		if (!raw.startsWith("{")) return raw;
		const j = JSON.parse(raw) as { accessToken: string; expiresAt: number };
		if (j.expiresAt - 60_000 > this.now()) return j.accessToken;
		const refresh = this.d.secret(ASANA_KEYS.humanRefresh);
		if (!refresh) throw new Error("Asana pieteikšanās beigusies: pieslēdz savu Asana vēlreiz.");
		const t = await refreshTokens({ clientId: this.d.settings().oauthClientId, clientSecret: this.d.secret(ASANA_KEYS.oauthSecret) ?? "", refreshToken: refresh, fetch: this.d.fetch, now: this.now() });
		this.d.setSecret(ASANA_KEYS.human, JSON.stringify({ accessToken: t.accessToken, expiresAt: t.expiresAt }));
		if (t.refreshToken && t.refreshToken !== refresh) this.d.setSecret(ASANA_KEYS.humanRefresh, t.refreshToken);
		return t.accessToken;
	}

	// ---- the pages -----------------------------------------------------------------------------------------------------------------------

	queue(): AsanaQueueRow[] {
		const order: Record<AsanaState, number> = { running: 0, waiting_app_confirm: 1, waiting_human: 2, needs_approval: 3, queued: 4, failed: 5, skipped_unmatched: 6, done: 7, ignored: 8 };
		return Object.values(readLedger(this.file).tasks)
			.sort((a, b) => order[a.state] - order[b.state] || b.updatedAt.localeCompare(a.updatedAt))
			.slice(0, 200)
			.map(toQueueRow);
	}

	/** The Asana projects the bot sees, with the BD project each is matched to (Projektu sasaiste). */
	private async cached<T>(key: string, refresh: boolean, load: () => Promise<T>): Promise<T> {
		const c = this.cache.get(key);
		if (!refresh && c && this.now() - c.at < 5 * 60_000) return c.v as T;
		const v = await load();
		this.cache.set(key, { at: this.now(), v });
		return v;
	}

	async asanaProjects(refresh = false): Promise<AsanaProjectRow[]> {
		const s = this.d.settings();
		if (!s.workspaceGid || !this.d.secret(ASANA_KEYS.bot)) return [];
		const list = await this.cached(`projects:${s.workspaceGid}`, refresh, () => this.botClient().projects(s.workspaceGid));
		const known = this.d.projectIds();
		return list.map((p) => ({ gid: p.gid, name: p.name ?? p.gid, projectId: matchProject([{ gid: p.gid, name: p.name ?? "" }], known, s.projectMap).projectId, mapped: !!s.projectMap[p.gid] }));
	}

	/** Lane 1: the person's own open tasks. Shown only; nothing here runs unless they click Uzdot aģentam. */
	async personalTasks(refresh = false): Promise<AsanaPersonalTask[]> {
		const s = this.d.settings();
		if (!this.d.secret(ASANA_KEYS.human)) return [];
		if (!s.workspaceGid) throw new Error("Nav izvēlēta Asana darbvieta.");
		const tasks = await this.cached(`mine:${s.workspaceGid}`, refresh, async () => {
			const token = await this.humanToken();
			return token ? this.client(token).myTasks(s.workspaceGid) : [];
		});
		const known = this.d.projectIds();
		return tasks.map((t) => {
			const m = matchProject((t.projects ?? []).map((p) => ({ gid: p.gid, name: p.name ?? "" })), known, s.projectMap);
			return { gid: t.gid, name: t.name, url: t.permalink_url ?? `https://app.asana.com/0/0/${t.gid}`, due: t.due_on ?? t.due_at?.slice(0, 10) ?? null, project: m.asanaProject, projectId: m.projectId, section: t.memberships?.[0]?.section?.name ?? "" };
		});
	}

	/** Lane 1 → Lane 2 by the person's own click: the task is assigned to the bot in Asana (with their key) and taken without the requester check. */
	async assignToAgent(taskGid: string): Promise<AsanaQueueRow[]> {
		const s = this.d.settings();
		if (!s.botUserGid) throw new Error("Bots nav pārbaudīts.");
		const token = await this.humanToken();
		if (!token) throw new Error("Pieslēdz savu Asana (Mani uzdevumi), lai uzdotu uzdevumu aģentam.");
		await this.client(token).update(taskGid, { assignee: s.botUserGid });
		this.cache.clear();
		this.update((l) => {
			const e = l.tasks[taskGid];
			if (e) e.approved = true;
			else l.approvedGids = rememberGids(l.approvedGids ?? [], [taskGid]);
		});
		await this.checkNow("manual");
		return this.queue();
	}

	/** A task from someone the rule does not take: the user lets it run. */
	approve(taskGid: string): AsanaQueueRow[] {
		this.update((l) => {
			const e = l.tasks[taskGid];
			if (!e) throw new Error("Uzdevums nav rindā.");
			e.approved = true;
			if (e.state === "needs_approval") move(e, "queued", "atļauts ar roku", this.now());
		});
		this.d.changed();
		void this.pump();
		return this.queue();
	}

	ignore(taskGid: string): AsanaQueueRow[] {
		this.update((l) => {
			const e = l.tasks[taskGid];
			if (!e) throw new Error("Uzdevums nav rindā.");
			if (ACTIVE.has(e.state)) throw new Error("Darbs jau notiek: aptur to sarunā.");
			move(e, "ignored", "ignorēts ar roku", this.now());
		});
		this.d.changed();
		return this.queue();
	}

	/** Takes a task again from the start (a failed, ignored or unmatched one) after the user fixed the cause. */
	retry(taskGid: string): AsanaQueueRow[] {
		this.update((l) => {
			const e = l.tasks[taskGid];
			if (!e) throw new Error("Uzdevums nav rindā.");
			if (!["failed", "ignored", "skipped_unmatched", "done"].includes(e.state)) throw new Error("Šo uzdevumu nevar sākt no jauna tagad.");
			if (!e.projectId) throw new Error("Projekts nav piesaistīts: piesaisti to Projektu sasaistē.");
			// "start again" is not "allow": a stranger's task still needs Atļaut
			const ok = !!e.approved || requesterAllowed(e.requesterGid, l.users[e.requesterGid]?.email, this.ruleOf(this.d.settings()));
			e.handedBack = false;
			move(e, ok ? "queued" : "needs_approval", ok ? "sākts no jauna ar roku" : "uzdevējs nav atļauto sarakstā: atļauj vai ignorē", this.now());
		});
		this.d.changed();
		void this.pump();
		return this.queue();
	}

	setPaused(paused: boolean): AsanaStatus {
		this.d.saveSettings(cleanAsanaSettings({ paused }, this.d.settings()));
		this.d.changed();
		return this.status();
	}

	// ---- the timer -------------------------------------------------------------------------------------------------------------------------

	start(firstAfterMs = STARTUP_MS): void {
		if (this.timer) return;
		this.timer = setInterval(() => void this.tick(), TICK_MS);
		this.startTimer = setTimeout(() => void this.checkNow("startup"), firstAfterMs);
	}

	stop(): void {
		if (this.timer) clearInterval(this.timer);
		if (this.startTimer) clearTimeout(this.startTimer);
		this.timer = null;
		this.startTimer = null;
	}

	/** Every 30 s: a look at Asana when one is due (hourly / a window), then the local pump. */
	async tick(): Promise<void> {
		const s = this.d.settings();
		if (s.enabled && !s.paused && !this.blocked()) {
			const now = this.now();
			let kind: AsanaIntakeEvent["kind"] | null = null;
			// the first look is the start-up one; when that could not run (the worker was off, the key not yet checked) the next tick makes it
			if (s.pollMinutes > 0 && (!this.lastPollAt || now - this.lastPollAt >= s.pollMinutes * 60_000)) kind = "poll";
			try {
				const w = windowsCron(s.windows);
				const p = w ? parseCron(w) : null;
				if (p?.ok) {
					if (!this.lastWindowAt) this.lastWindowAt = now;
					const n = nextRun(p.cron, DEFAULT_TZ, this.lastWindowAt);
					if (n !== null && n <= now) {
						this.lastWindowAt = now;
						kind = "window";
					}
				}
			} catch {
				// refused when saved
			}
			if (kind) await this.checkNow(kind);
		}
		await this.pump();
	}

	/** One look at Asana now (the button, the palette, the protocol link, the timer). A look already going is joined. */
	checkNow(kind: AsanaIntakeEvent["kind"] = "manual"): Promise<void> {
		if (this.polling) return this.polling;
		this.polling = this.poll({ kind, at: this.now() })
			.catch((e) => {
				this.lastError = (e as Error).message;
				this.log(`look failed: ${this.lastError}`);
			})
			.finally(() => {
				this.polling = null;
				this.d.changed();
			});
		return this.polling.then(() => this.pump());
	}

	private async poll(ev: AsanaIntakeEvent): Promise<void> {
		const s = this.d.settings();
		if (!s.enabled || s.paused) return;
		const why = this.blocked();
		if (why) {
			this.lastError = why;
			return;
		}
		this.lastPollAt = ev.at;
		const c = this.botClient();
		let tasks: AsanaTask[];
		try {
			tasks = await c.myTasks(s.workspaceGid);
		} catch (e) {
			// no network just after start-up or wake: the next look comes in 5 minutes, not in an hour
			// a refused key (401/403) is not a passing problem: it waits for the hour (or the user), not 12 tries an hour
			const refused = e instanceof AsanaError && (e.status === 401 || e.status === 403);
			if (s.pollMinutes > 0 && !refused) this.lastPollAt = this.now() - Math.max(0, s.pollMinutes * 60_000 - 5 * 60_000);
			throw e;
		}
		const assigned = new Set(tasks.map((t) => t.gid));
		// a task that is no longer the bot's (completed, given to a person, deleted) is neither started nor waited on; given back to the bot later, it is new again
		this.update((l) => {
			for (const e of Object.values(l.tasks))
				if (["queued", "needs_approval", "waiting_human"].includes(e.state) && !assigned.has(e.taskGid)) {
					move(e, "ignored", "vairs nav uzdots botam Asana", this.now());
					e.left = true;
				}
		});
		for (const t of tasks) {
			try {
				await this.intake(c, t, s);
			} catch (e) {
				this.log(`task ${t.gid}: ${(e as Error).message}`);
			}
		}
		// the comments of the tasks that wait for a person, and of finished ones still assigned to the bot (a reply = a new instruction)
		const listen = Object.values(readLedger(this.file).tasks).filter((e) => e.state === "waiting_human" || ((e.state === "done" || e.state === "failed") && !e.handedBack && assigned.has(e.taskGid)));
		for (const e of listen) {
			try {
				await this.readReplies(c, e.taskGid, s);
			} catch (err) {
				this.log(`comments ${e.taskGid}: ${(err as Error).message}`);
			}
		}
		this.lastCheckAt = new Date(this.now()).toISOString();
		this.lastError = null;
	}

	/** Who a user is (cached a week): name and e-mail, as far as the bot may see them. */
	private async userOf(c: AsanaClient, gid: string): Promise<{ name: string; email: string }> {
		if (!gid) return { name: "", email: "" };
		const cached = readLedger(this.file).users[gid];
		if (cached && this.now() - Date.parse(cached.at) < 7 * 86_400_000) return cached;
		let u = { name: "", email: "" };
		try {
			const r = await c.user(gid);
			u = { name: r.name ?? "", email: r.email ?? "" };
		} catch {
			// a Guest may not read other users: the gid is all the rule has
		}
		this.update((l) => void (l.users[gid] = { ...u, at: new Date(this.now()).toISOString() }));
		return u;
	}

	private ruleOf(s: AsanaSettings) {
		return { mode: s.requesters, humanUserGid: s.humanUserGid, allowlist: s.allowlist, orgDomain: s.orgDomain, botUserGid: s.botUserGid };
	}

	/** A task assigned to the bot: new → queued / needs_approval / skipped_unmatched; one handed back and given again → queued again. */
	private async intake(c: AsanaClient, t: AsanaTask, s: AsanaSettings): Promise<void> {
		const l = readLedger(this.file);
		const e = l.tasks[t.gid];
		const now = this.now();
		const iso = new Date(now).toISOString();
		// a task that left the bot and came back is taken like one handed back and given again
		if (e && !["skipped_unmatched", "done", "failed"].includes(e.state) && !(e.state === "ignored" && e.left)) {
			if (e.name !== t.name || e.due !== (t.due_on ?? null)) this.update((x) => void Object.assign(x.tasks[t.gid], { name: t.name, due: t.due_on ?? null }));
			return;
		}
		if (e && (e.state === "done" || e.state === "failed") && !e.handedBack) return; // its comments decide (readReplies)
		const projects = await c.projectsOf(t);
		const m = matchProject(projects.map((p) => ({ gid: p.gid, name: p.name ?? "" })), this.d.projectIds(), s.projectMap);
		const requesterGid = t.created_by?.gid ?? "";
		const who = await this.userOf(c, requesterGid);
		const approved = !!e?.approved || (l.approvedGids ?? []).includes(t.gid);
		const allowed = approved || requesterAllowed(requesterGid, who.email, this.ruleOf(s));
		const state: AsanaState = !m.projectId ? "skipped_unmatched" : allowed ? "queued" : "needs_approval";
		const note = !m.projectId ? "projekts nav piesaistīts šim datoram" : allowed ? (e ? "atkal uzdots aģentam" : "") : "uzdevējs nav atļauto sarakstā: atļauj vai ignorē";
		if (e?.state === "skipped_unmatched" && state === "skipped_unmatched") return;
		this.update((x) => {
			const cur = x.tasks[t.gid];
			if (cur) {
				Object.assign(cur, { name: t.name, url: t.permalink_url ?? cur.url, due: t.due_on ?? null, projectId: m.projectId, asanaProjectGid: m.asanaProjectGid, asanaProject: m.asanaProject, approved: approved || undefined });
				cur.handedBack = false;
				delete cur.left;
				move(cur, state, note, now);
			} else {
				x.tasks[t.gid] = { taskGid: t.gid, name: t.name, url: t.permalink_url ?? `https://app.asana.com/0/0/${t.gid}`, state, projectId: m.projectId, asanaProjectGid: m.asanaProjectGid, asanaProject: m.asanaProject, agent: routeAgent(t, this.d.agentIds()), requesterGid, requesterName: who.name, due: t.due_on ?? null, createdAt: t.created_at ?? iso, updatedAt: iso, seen: [], own: [], note, runs: 0, ...(approved ? { approved: true } : {}) };
				x.approvedGids = (x.approvedGids ?? []).filter((g) => g !== t.gid);
			}
		});
		if (state === "skipped_unmatched" && !readLedger(this.file).tasks[t.gid].unmatchedNoticed) {
			await this.post(c, t.gid, NOTICES.unmatched(m.asanaProject));
			this.update((x) => void (x.tasks[t.gid].unmatchedNoticed = true));
		}
	}

	/** New comments on a task: the bot's own and those already read are skipped; one from a person the rule takes wakes the task. */
	private async readReplies(c: AsanaClient, gid: string, s: AsanaSettings): Promise<void> {
		const e = readLedger(this.file).tasks[gid];
		if (!e) return;
		const stories = await c.comments(gid, e.lastStoryAt);
		const fresh = newComments(stories, e, s.botUserGid);
		if (!fresh.length) {
			if (stories.length) this.update((l) => void (l.tasks[gid].lastStoryAt = stories.at(-1)!.created_at));
			return;
		}
		const take: { gid: string; by: string; text: string; at: string }[] = [];
		for (const st of fresh) {
			const by = st.created_by?.gid ?? "";
			const u = await this.userOf(c, by);
			if (e.approved && by === e.requesterGid) take.push({ gid: st.gid, by: st.created_by?.name ?? u.name, text: st.text ?? "", at: st.created_at });
			else if (requesterAllowed(by, u.email, this.ruleOf(s))) take.push({ gid: st.gid, by: st.created_by?.name ?? u.name, text: st.text ?? "", at: st.created_at });
		}
		this.update((l) => {
			const x = l.tasks[gid];
			x.seen = rememberGids(x.seen, fresh.map((f) => f.gid));
			x.lastStoryAt = stories.at(-1)?.created_at ?? x.lastStoryAt;
			if (!take.length) return;
			x.replies = [...(x.replies ?? []), ...take].slice(-10);
			x.handedBack = false;
			move(x, "queued", "uzdevējs atbildēja Asana", this.now());
		});
	}

	private async post(c: AsanaClient, gid: string, text: string, parent?: string): Promise<AsanaStory | null> {
		try {
			const st = await c.comment(gid, text, parent);
			this.update((l) => {
				const x = l.tasks[gid];
				if (x) x.own = rememberGids(x.own, [st.gid]);
			});
			return st;
		} catch (e) {
			this.log(`comment ${gid}: ${(e as Error).message}`);
			return null;
		}
	}

	// ---- the local pump ---------------------------------------------------------------------------------------------------------------------

	/** No Asana reading here: runs that ended are written back, a waiting approval card is said once, and the next task starts when none runs. */
	pump(): Promise<void> {
		if (this.pumping) return this.pumping;
		this.pumping = this.pumpOnce().finally(() => {
			this.pumping = null;
			if (this.dirty) {
				this.dirty = false;
				this.d.changed();
			}
		});
		return this.pumping;
	}

	private async pumpOnce(): Promise<void> {
		try {
			const s = this.d.settings();
			const q = this.d.session.queueView();
			const live = new Map(q.running.map((r) => [r.threadId, r]));
			const queued = new Set(q.queued.map((x) => x.threadId));
			const now = this.now();
			for (const e of Object.values(readLedger(this.file).tasks)) {
				// a claim that never got its thread (the app was killed between the two): back to the queue after 2 minutes, else nothing would ever start again
				if (!e.threadId && ACTIVE.has(e.state) && now - Date.parse(e.startedAt ?? e.updatedAt) > 120_000) {
					this.update((l) => {
						const x = l.tasks[e.taskGid];
						x.state = "queued";
						x.note = "atsākts: iepriekšējais sākums netika pabeigts";
						x.updatedAt = new Date(now).toISOString();
					});
					continue;
				}
				if (!e.threadId || !ACTIVE.has(e.state)) continue;
				if (e.retryAt && Date.parse(e.retryAt) > now) continue;
				const r = live.get(e.threadId);
				if (r || queued.has(e.threadId)) {
					if (r?.waitingConfirm && e.state === "running") {
						this.update((l) => move(l.tasks[e.taskGid], "waiting_app_confirm", "gaida apstiprinājumu lietotnē", now));
						if (!e.confirmNoticed && this.d.secret(ASANA_KEYS.bot)) {
							await this.post(this.botClient(), e.taskGid, NOTICES.confirm);
							this.update((l) => void (l.tasks[e.taskGid].confirmNoticed = true));
						}
					} else if (r && !r.waitingConfirm && e.state === "waiting_app_confirm") this.update((l) => move(l.tasks[e.taskGid], "running", "", now));
					continue;
				}
				// a run just handed over is not in the table for a moment
				if (now - Date.parse(e.startedAt ?? e.updatedAt) < 10_000) continue;
				await this.finish(e.taskGid, s);
			}
			// one Asana task at a time, and none while one waits on a person in this app
			const l = readLedger(this.file);
			const busy = Object.values(l.tasks).some((e) => ACTIVE.has(e.state) || (e.threadId && (live.has(e.threadId) || queued.has(e.threadId)) && e.state === "waiting_human"));
			if (!busy && s.enabled && !s.paused && !this.blocked() && (l.runsByDay[dayKey(now)] ?? 0) < s.dailyCap) {
				const next = pickNext(Object.values(l.tasks).filter((e) => !e.retryAt || Date.parse(e.retryAt) <= now));
				if (next) await this.startRun(next.taskGid, s);
			}
		} catch (e) {
			this.log(`pump: ${(e as Error).message}`);
		}
	}

	/** Claims the task in the ledger first, then says so in Asana, then hands the run to the agent. A refused start goes back to the queue. */
	private async startRun(gid: string, s: AsanaSettings): Promise<void> {
		const now = this.now();
		const before = readLedger(this.file).tasks[gid];
		if (!before || before.state !== "queued") return;
		const resume = !!before.replies?.length && !!before.threadId;
		// 1. the claim
		this.update((l) => {
			const e = l.tasks[gid];
			move(e, "running", resume ? "turpina ar uzdevēja atbildi" : "strādā", now);
			e.startedAt = new Date(now).toISOString();
			e.runs++;
			e.confirmNoticed = false;
			delete e.retryAt;
			// a new instruction is not an answer to an old question: its summary is not threaded under it
			if (!resume) delete e.askCommentGid;
			const day = dayKey(now);
			l.runsByDay[day] = (l.runsByDay[day] ?? 0) + 1;
		});
		const e = readLedger(this.file).tasks[gid];
		try {
			const c = this.botClient();
			// 2. the task must still be the bot's and open: someone may have taken it back since the last look
			const task = await c.task(gid);
			if (task.completed || (task.assignee?.gid && task.assignee.gid !== s.botUserGid)) {
				this.update((l) => {
					const x = l.tasks[gid];
					x.state = "ignored";
					x.left = true;
					x.note = "vairs nav uzdots botam Asana";
					x.runs = Math.max(0, x.runs - 1);
					const day = dayKey(now);
					l.runsByDay[day] = Math.max(0, (l.runsByDay[day] ?? 1) - 1);
				});
				return;
			}
			// 3. the thread: the task's own while it is open, else a new one
			let threadId = e.threadId;
			const open = threadId ? this.d.session.listThreads(e.projectId).find((t) => t.id === threadId && t.state !== "closed") : undefined;
			if (!open) {
				threadId = this.d.session.openThread(e.projectId, e.agent, `Asana · ${e.name}`.slice(0, 80)).id;
				this.update((l) => void (l.tasks[gid].threadId = threadId));
			}
			// 4. the message
			let text: string;
			if (resume && open) {
				text = replyPrompt(gid, e.replies ?? []);
			} else {
				const [subtasks, stories, files] = await Promise.all([task.num_subtasks ? c.subtasks(gid).catch(() => []) : Promise.resolve([]), c.comments(gid).catch(() => [] as AsanaStory[]), c.attachments(gid).catch(() => [])]);
				// only the comments of people the rule takes (or of the approved requester) reach the agent: anyone else's words are not task input
				const people: AsanaStory[] = [];
				for (const st of stories) {
					const by = st.created_by?.gid ?? "";
					if (by === s.botUserGid || e.own.includes(st.gid)) continue;
					if ((e.approved && by === e.requesterGid) || requesterAllowed(by, (await this.userOf(c, by)).email, this.ruleOf(s))) people.push(st);
				}
				this.update((l) => {
					const x = l.tasks[gid];
					x.seen = rememberGids(x.seen, stories.map((st) => st.gid));
					if (stories.length) x.lastStoryAt = stories.at(-1)!.created_at;
				});
				text = taskPrompt({ task, entry: readLedger(this.file).tasks[gid], subtasks, comments: people.map((st) => ({ by: st.created_by?.name ?? "", text: st.text ?? "", at: st.created_at })), attachments: files.map((f) => ({ name: f.name ?? f.gid })), resume: !!e.replies?.length });
				if (!e.accepted && (await this.post(c, gid, acceptComment(e.agent, e.projectId)))) this.update((l) => void (l.tasks[gid].accepted = true));
			}
			this.refreshMaps(readLedger(this.file));
			const sent = await this.d.session.sendToThread(threadId!, e.projectId, text, [], [], undefined, "app");
			// the run's wave: work it hands to other agents keeps this run's Auto setting (runEvent learns it too, from the run's first event)
			const q = this.d.session.queueView();
			const wave = q.running.find((r) => r.runId === sent.runId || r.threadId === threadId)?.wave ?? q.queued.find((x) => x.threadId === threadId)?.wave;
			if (wave) this.waveTask.set(wave, gid);
			this.update((l) => {
				const x = l.tasks[gid];
				delete x.replies;
				x.uploaded = [];
				x.revitNoticed = false;
			});
			this.log(`started ${gid} in ${threadId}`);
		} catch (err) {
			const msg = (err as Error).message;
			this.update((l) => {
				const x = l.tasks[gid];
				x.state = "queued";
				x.note = `gaida: ${msg}`.slice(0, 300);
				x.runs = Math.max(0, x.runs - 1);
				x.retryAt = new Date(this.now() + RETRY_MS).toISOString();
				const day = dayKey(now);
				l.runsByDay[day] = Math.max(0, (l.runsByDay[day] ?? 1) - 1);
			});
			this.log(`start ${gid} refused: ${msg}`);
		}
	}

	/** The run ended: its answer goes to Asana as the §7.2 summary, the task is handed back to the requester (or completed, for a check task
	 *  with autoComplete). A write that fails is tried again in five minutes; the ledger keeps the run until it is written. */
	private async finish(gid: string, s: AsanaSettings): Promise<void> {
		const e = readLedger(this.file).tasks[gid];
		if (!e?.threadId) return;
		let answer = "";
		try {
			answer = lastAnswer(this.d.session.threadHistory(e.threadId, e.projectId), Date.parse(e.startedAt ?? e.updatedAt) - 1000);
		} catch {
			// an unreadable thread: closed as failed below
		}
		try {
			const c = this.botClient();
			// after a question, the summary goes under it as a threaded reply (Asana falls back to a plain comment if it refuses the thread)
			const posted = await c.comment(gid, answer ? summaryComment(answer, e.uploaded ?? []) : NOTICES.failed("aģents neatbildēja (skaties sarunu lietotnē)"), e.askCommentGid);
			const complete = !!answer && s.autoComplete && isCheckTask(e.name) && statusOf(answer) === "izpildīts";
			const back = e.requesterGid && e.requesterGid !== s.botUserGid ? e.requesterGid : s.humanUserGid;
			let handedBack = false;
			try {
				// someone took the task back while the agent worked: the summary is there, the task is not taken from them
				const cur = await c.task(gid).catch(() => null);
				const stillBots = !cur || (!cur.completed && (!cur.assignee?.gid || cur.assignee.gid === s.botUserGid));
				if (stillBots) {
					await c.update(gid, complete ? { completed: true } : back ? { assignee: back } : {});
					handedBack = complete || !!back;
				} else handedBack = true;
			} catch (err) {
				this.log(`hand back ${gid}: ${(err as Error).message}`);
			}
			this.update((l) => {
				const x = l.tasks[gid];
				x.own = rememberGids(x.own, [posted.gid]);
				x.lastStoryAt = posted.created_at ?? x.lastStoryAt;
				x.handedBack = handedBack;
				x.finishedAt = new Date(this.now()).toISOString();
				delete x.retryAt;
				const st = answer ? statusOf(answer) : null;
				move(x, answer ? "done" : "failed", answer ? `${st ?? "bez §7.2 atskaites — pārskati"}${complete ? ", atzīmēts kā pabeigts" : handedBack ? ", atdots uzdevējam" : ""}` : "aģents neatbildēja", this.now());
			});
		} catch (err) {
			const msg = err instanceof AsanaError ? err.message : (err as Error).message;
			this.update((l) => {
				const x = l.tasks[gid];
				x.note = `rezultātu neizdevās ierakstīt Asana: ${msg}`.slice(0, 300);
				x.retryAt = new Date(this.now() + WRITE_RETRY_MS).toISOString();
			});
		}
	}

	// ---- the agent's tools (through the bridge) -----------------------------------------------------------------------------------------------

	/** One call of the asana_* tools. `threadId` is the calling run's thread (from its tools server's environment, not from the model). */
	async tool(threadId: string | null, action: string, args: Record<string, unknown>): Promise<unknown> {
		const own = threadId ? this.taskOfThread(threadId) : null;
		const target = typeof args.taskGid === "string" && args.taskGid.trim() ? args.taskGid.trim() : own;
		switch (action) {
			case "list":
				return this.queue().map((r) => ({ ...r, ownTask: r.taskGid === own }));
			case "get": {
				if (!target) throw new Error("taskGid: kuru uzdevumu? (šī saruna nestrādā pie Asana uzdevuma)");
				const c = this.botClient();
				const [task, stories] = await Promise.all([c.task(target), c.comments(target).catch(() => [] as AsanaStory[])]);
				return { ...task, comments: stories.slice(-20).map((st) => ({ by: st.created_by?.name ?? st.created_by?.gid, at: st.created_at, text: st.text })) };
			}
			case "comment": {
				if (!target) throw new Error("taskGid: kuram uzdevumam?");
				const text = String(args.text ?? "").trim();
				if (!text) throw new Error("Tukšs komentārs.");
				const st = await this.botClient().comment(target, text);
				this.update((l) => {
					const x = l.tasks[target];
					if (x) x.own = rememberGids(x.own, [st.gid]);
				});
				return { ok: true, story: st.gid };
			}
			case "attach": {
				if (!target) throw new Error("taskGid: kuram uzdevumam?");
				const path = String(args.path ?? "");
				if (!this.insideData(path, this.projectOfTask(target))) throw new Error("Asana pievieno tikai šī projekta aģentu darba failus (agent-work\\<projekts>) un projekta datu mapes failus (Nodevumi melnraksts, eksporti): biroja mapju faili, atslēgas, pieteikšanās un iestatījumi netiek sūtīti ārā.");
				if (!existsSync(path) || !statSync(path).isFile()) throw new Error(`Faila nav: ${path}`);
				const max = this.d.settings().uploadMaxMb * 1_000_000;
				const r = await this.botClient().attach(target, path, max);
				this.update((l) => {
					const x = l.tasks[target];
					if (x) x.uploaded = [...(x.uploaded ?? []), r.name ?? path].slice(-30);
				});
				return { ok: true, attachment: r.gid, name: r.name };
			}
			case "ask": {
				if (!own) throw new Error("asana_ask_human strādā tikai sarunā, kas izpilda Asana uzdevumu.");
				if (target !== own) throw new Error("Jautāt var tikai par šīs sarunas uzdevumu.");
				const q = String(args.question ?? "").trim();
				if (!q) throw new Error("Tukšs jautājums.");
				const e = readLedger(this.file).tasks[own];
				const who = e?.requesterName ? `${e.requesterName}, ` : "";
				const st = await this.botClient().comment(own, `${who}jautājums no aģenta (${e?.agent ?? "aģents"}):\n${q}\n\nAtbildi šeit komentārā — darbs turpināsies automātiski.`);
				this.update((l) => {
					const x = l.tasks[own];
					x.own = rememberGids(x.own, [st.gid]);
					x.askCommentGid = st.comment_gid ?? undefined;
					x.lastStoryAt = st.created_at ?? x.lastStoryAt;
					if (x.state === "running" || x.state === "waiting_app_confirm") move(x, "waiting_human", "gaida uzdevēja atbildi Asana", this.now());
				});
				this.d.changed();
				return { ok: true, note: "Jautājums ir Asana. Beidz darbu tagad; atbilde atmodinās šo sarunu." };
			}
			default:
				throw new Error(`Nezināma Asana darbība: ${action}`);
		}
	}
}
