// Electron main process: window and wiring. Logic lives in api.ts and the modules it calls.
// Carried from v1 src/main/main.ts: crash log, link handling, reload / devtools keys, renderer recovery.
import { app, BrowserWindow, dialog, nativeImage, net, Notification, protocol, safeStorage, shell } from "electron";
import { pathToFileURL } from "node:url";
import { BIMCRAFT_SCHEME, bimcraftResponse, bimcraftSite, CADCRAFT_SCHEME, craftSite } from "./bimcraft-protocol.js";
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { userInfo } from "node:os";
import { createRequire } from "node:module";
import { join, sep } from "node:path";
import { EVENT_NAMES, type EventName, type EventSpec } from "../shared/api.js";
import type { PiRuntime } from "../agent/pi/index.js";
import { ClaudeAccount } from "../agent/claude/login.js";
import { CLAUDE_SUB } from "../agent/claude/provider.js";
import type { ClaudeRunOptions } from "../agent/claude/run.js";
import { AntigravityAccount } from "../agent/antigravity/account.js";
import { AntigravityHost } from "../agent/antigravity/host.js";
import { ANTIGRAVITY } from "../agent/antigravity/provider.js";
import type { AntigravityRunOptions } from "../agent/antigravity/run.js";
import { AgentSession } from "../agent/session.js";
import { createHandlers } from "./api.js";
import { registerIpc } from "./ipc.js";
import { ActivityLog } from "./activity.js";
import { Notifier } from "./notify.js";
import { LEAD_ID } from "../shared/thread-types.js";
import { AgentLog } from "../core/agent-log.js";
import { forWindow } from "../shared/agent-log.js";
import { RunLineSaver } from "./run-lines.js";
import { TASKS } from "../agent/tasks.js";
import { makeLevelOf } from "../agent/tools/levels.js";
import { appLevels } from "../agent/tools/defs.js";
import { AppSettings } from "./settings.js";
import { PopoutManager } from "./windows.js";
import { popTitle } from "../shared/popout.js";
import { Registry } from "../core/registry.js";
import { compressIfc, snapshotAppData, trimRevitBackups } from "../core/safe-file.js";
import { ProjectEngine } from "./engine.js";
import { setBundledSolibriDir } from "../solibri/bundled.js";
import { RevitClientPool, defaultServerJs, launchSpec, localAppDataDir, resolveRevitLaunch, setBundledRevitDir, bundledRevitDir } from "../revit/client.js";
import { syncAddins } from "../revit/addin-install.js";
import { revitAgentWorking, revitRead } from "../revit/commands.js";
import { readLocalRevitInstances } from "../revit/registry.js";
import { SessionRefused, SESSION_TOOLS, choiceFile, pickSession, readChoice } from "../revit/target.js";
import { revitExport, runSnippet } from "../revit/exports.js";
import { OpenModelLeases, OWNERSHIP_SNIPPET, openModelFile, ownershipNotice, ownershipRefusal, parseOwnership } from "../revit/open-model.js";
import { captureRevision, isWorkCopy, projectSession } from "../revit/revision.js";
import { REVIT_LEVELS, REVIT_TOOLS, revitLevelsFor } from "../agent/tools/revit-levels.js";
import { Ocr } from "../sources/text/ocr.js";
import { officeText } from "../sources/text/office-com.js";
import { officeConvert } from "../sources/view/office-preview.js";
import { ocrHook } from "./ocr-hook.js";
import { startAgentBridge } from "./agent-bridge.js";
import { createAppSettingsHost } from "./app-settings/handlers.js";
import { setupFleet } from "./handlers/agents.js";
import { sendIssues } from "./handlers/routines.js";
import { officeFolder } from "../agent/app-issues-office.js";
import { PageRenderer } from "./offscreen.js";
import { RoutineService } from "./routines-scheduler.js";
import { WaitService } from "./waits-scheduler.js";
import { AsanaWorkerService } from "./asana-worker.js";
import { SearchIndexer } from "../search/manager.js";
import { VoiceService } from "../voice/manager.js";

const here = import.meta.dirname; // dist/main
const dataDir = app.isPackaged ? join(process.resourcesPath, "data") : join(here, "..", "..", "data");

let win: BrowserWindow | null = null;

const crypto = {
	available: () => safeStorage.isEncryptionAvailable(),
	encrypt: (s: string) => safeStorage.encryptString(s),
	decrypt: (b: Buffer) => safeStorage.decryptString(b),
};
const appDir = join(app.getPath("appData"), "Projektesana");
// Chromium's own caches go to a subfolder, so the app data folder holds only app data
app.setPath("userData", join(appDir, "chromium"));
// One copy of the app (2.14.5: nine copies were running at once, most of them started by tools, with no window, and they blocked the build). A second start hands over to the first and
// ends before it reads or writes anything; the first brings its window forward, or opens one if it has none (a copy that lost its window shows itself instead of hiding for ever).
if (!app.requestSingleInstanceLock()) {
	app.exit(0);
	process.exit(0);
}
// Windows shows a notice only under the app's own id (the installer's shortcut carries the same one, electron-builder.yml appId)
if (process.platform === "win32") app.setAppUserModelId("lv.buvdizains.projektesana");
const settings = new AppSettings(appDir, crypto);
// before anything reads or writes: a copy of settings, project list, layout and the key files (see core/safe-file.ts)
snapshotAppData(appDir);
// disk space on C: old Revit backups of the working copies go, IFC files are compressed in place
trimRevitBackups(join(appDir, "projects"));
compressIfc(join(appDir, "projects"));

mkdirSync(settings.logsDir(), { recursive: true });
const logFile = join(settings.logsDir(), "app.log");
const log = (line: string) => {
	try {
		appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`, "utf8");
	} catch {
		// logging must never take the app down
	}
};
process.on("uncaughtException", (e) => log(`main uncaughtException: ${e.stack ?? e}`));
process.on("unhandledRejection", (e) => log(`main unhandledRejection: ${(e as Error)?.stack ?? e}`));

const openUrl = (url: string) => {
	if (/^https:\/\//i.test(url)) void shell.openExternal(url);
};

// The OS windows of popped-out layout windows (task 9.11): the same renderer bundle with ?pop=<id>, the same preload; closing one
// tells the main window to dock the layout window back.
const popouts = new PopoutManager(
	(id) => {
		const w = new BrowserWindow({
			width: 1100,
			height: 800,
			minWidth: 360,
			minHeight: 240,
			title: popTitle(id),
			backgroundColor: "#161615",
			webPreferences: { preload: join(here, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
		});
		w.setMenuBarVisibility(false);
		w.webContents.setWindowOpenHandler(({ url }) => {
			openUrl(url);
			return { action: "deny" };
		});
		w.webContents.on("console-message", (e) => {
			if (e.level === "error" || e.level === "warning") log(`popout ${id} ${e.level}: ${e.message} (${e.sourceId}:${e.lineNumber})`);
		});
		void w.loadFile(join(here, "..", "renderer", "index.html"), { query: { pop: id } });
		return {
			focus: () => w.focus(),
			close: () => (w.isDestroyed() ? undefined : w.close()),
			send: (channel, payload) => (w.isDestroyed() ? undefined : w.webContents.send(channel, payload)),
			onClosed: (cb) => w.on("closed", cb),
		};
	},
	(id) => emit("layout.popped", { id }),
);

const events = new Set<string>(EVENT_NAMES);
// set below, once the search index exists: what a data change means for it
let indexOnData: ((p: EventSpec["data.changed"]) => void) | null = null;
const emit = <E extends EventName>(event: E, payload: EventSpec[E]) => {
	if (event === "data.changed") indexOnData?.(payload as EventSpec["data.changed"]);
	// the folder scan also shows in the activity feed, beside the agent's runs
	if (event === "scan.progress") activity.scan(payload as EventSpec["scan.progress"]);
	if (!events.has(event)) return;
	win?.webContents.send(`ev:${event}`, payload);
	popouts.broadcast(`ev:${event}`, payload);
};

// The desktop notice (2.37.0): a conversation the user started ended, or an agent asks or waits for approval, while no window of the app is in front.
// A click brings the main window forward. Never throws into a run: a notice that cannot be shown is only logged.
const notifier = new Notifier({
	focused: () => BrowserWindow.getFocusedWindow() !== null,
	name: (agent) => (agent === LEAD_ID ? "Vadošais aģents" : (settings.agentSpecs().specs.find((s) => s.id === agent)?.name ?? agent)),
	show: (n) => {
		try {
			if (!Notification.isSupported()) return;
			const note = new Notification({ title: n.title, body: n.body, silent: false });
			note.on("click", () => {
				if (!win || win.isDestroyed()) return;
				if (win.isMinimized()) win.restore();
				win.show();
				win.focus();
			});
			note.show();
		} catch (e) {
			log(`notice: ${(e as Error).message}`);
		}
	},
});

// every run line of a thread is saved as it is sent (run-lines.ts), so a chat drawn again shows the same run card (threads.steps)
const runLines = new RunLineSaver({
	save: (projectId, threadId, item, a) => session.saveRunLine(projectId, threadId, item, a),
	saved: (projectId, threadId, line) => emit("threads.step", { projectId, threadId, line }),
});
// What the agent and the folder scan are doing, as lines a person reads: the dock's run card and the status strip.
const activity = new ActivityLog({
	send: (a) => {
		emit("activity", a);
		runLines.line(a);
	},
	sources: (projectId) => registry.store(projectId).read("sources"),
	levelOf: makeLevelOf(appLevels(), REVIT_LEVELS),
	templates: TASKS,
});

// The agent log (Žurnāls): every event of every run and what each run started with, in full and with secrets masked, for the log panel.
const agentLog = new AgentLog({ runsDir: join(appDir, "runs"), send: (n) => emit("agentlog.entry", n) });

// pi loads on first use (about 1.4 s to import), so the window opens at once.
let piRuntime: Promise<PiRuntime> | null = null;
const pi = () =>
	(piRuntime ??= import("../agent/pi/index.js").then((m) =>
		m.createPiRuntime({
			path: settings.piCredentialsFile(),
			seal: crypto,
			apiKey: (provider) => settings.apiKey(provider),
			modelCachePath: settings.modelCacheFile(),
			identity: { name: "Projektesana App", url: "https://buvdizains.lv" },
		}),
	));

// The Claude subscription engine (Agent SDK) loads on first use, like pi. Its claude.exe ships in the SDK's platform package; in the
// installed app that package is unpacked from the asar (electron-builder asarUnpack), since an exe inside an asar cannot be started.
// Claude Code keeps its sessions in the app's own folder, never the user's ~/.claude: none of their settings, hooks or memory reach a run.
const claudeDir = join(appDir, "claude-code");
let claudeEngine: Promise<(o: ClaudeRunOptions) => Promise<void>> | null = null;
// The sign-in runs this same claude.exe by its path (`claude auth login`), so in development too the path is resolved, not left to the SDK.
const claudeBinary = (): string => {
	const exe = createRequire(import.meta.url).resolve(`@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/claude${process.platform === "win32" ? ".exe" : ""}`);
	return app.isPackaged ? exe.replace(`app.asar${sep}`, `app.asar.unpacked${sep}`) : exe;
};
const claudeExecutable = (): string | undefined => (app.isPackaged ? claudeBinary() : undefined);
// Sign in (`claude auth login` into claudeDir), its status and Sign out; a run with no pasted setup-token uses this login.
const claudeAccount = new ClaudeAccount({
	cli: claudeBinary,
	configDir: claudeDir,
	onChange: () => emit("data.changed", { projectId: null, what: ["agent"] }),
	log: (line) => log(`claude: ${line}`),
});
const claudeRun = async (o: ClaudeRunOptions) =>
	(await (claudeEngine ??= import("../agent/claude/run.js").then((m) => {
		mkdirSync(join(claudeDir, "work"), { recursive: true });
		return m.createClaudeRun({
			token: () => settings.apiKey(CLAUDE_SUB),
			login: () => claudeAccount.ensureSignedIn(),
			executable: claudeExecutable(),
			configDir: claudeDir,
			cwd: join(claudeDir, "work"),
			clientApp: `projektesana/${app.getVersion()}`,
			log: (line) => log(`claude: ${line.trimEnd()}`),
		});
	})))(o);

// Google Antigravity (Google's ACP server, signed in with the user's Google account): one server process for the whole app, started on first use and
// ended after ten idle minutes; its install, its profile and the models of the account are in <appData>\antigravity. The run loads on first use, like pi.
// The relay it starts for the app's tools is dist/agent/antigravity/bridge-stdio.js, on Electron's own node.
const antigravityHost = new AntigravityHost({ root: join(appDir, "antigravity"), nodePath: process.execPath, log: (line) => log(`antigravity: ${line}`) });
const antigravityAccount = new AntigravityAccount({
	host: antigravityHost,
	onChange: () => emit("data.changed", { projectId: null, what: ["agent"] }),
	// a finished sign-in ends a "signed out" hold on the provider (failover/holds.ts)
	onSignedIn: () => session.signedIn(ANTIGRAVITY),
	log: (line) => log(`antigravity: ${line}`),
});
void antigravityAccount.refresh();
let antigravityEngine: Promise<(o: AntigravityRunOptions) => Promise<void>> | null = null;
const antigravityRun = async (o: AntigravityRunOptions) =>
	(await (antigravityEngine ??= import("../agent/antigravity/run.js").then((m) => {
		mkdirSync(antigravityHost.folders.work, { recursive: true });
		return m.createAntigravityRun({ host: antigravityHost, nodePath: process.execPath, bridgeScript: join(here, "..", "agent", "antigravity", "bridge-stdio.js"), log: (line) => log(`antigravity: ${line}`) });
	})))(o);

// The project search index (src/search): built in a background worker after every scan and conversation turn and a little after
// the app starts; the model files are fetched into <appDir>\models on the first build. Declared before the session because its
// thread callback asks for a run, and `registry` (further down) is only touched when a run starts.
const searchIndex = new SearchIndexer({
	appDir,
	projectsDir: settings.projectsDir(),
	sources: (projectId) =>
		registry.store(projectId).read("sources").flatMap((s) => {
			const v = s.versions[s.versions.length - 1];
			return s.kind === "document" && v?.sha256 ? [{ id: s.id, title: s.title, sha: v.textCache ? v.textCache.replace(/\.json$/, "") : v.sha256 }] : [];
		}),
	emit: (s) => emit("search.progress", s),
	log,
});

// Voice input of the agent chat (src/voice): Whisper in a worker thread, the model fetched into <appDir>\models once, on the user's «Lejupielādēt».
const voice = new VoiceService({
	appDir,
	prefs: () => settings.get().voice,
	savePrefs: (v) => settings.setVoice(v),
	emit: (s) => emit("voice.progress", s),
	log,
});

// The Markdown memory (Atmiņa) and the notes of a project's decision and question logs are in the index too: a write to them, by the user
// (the Atmiņa page, a decision cancelled) or by an agent (memory_write, write_note, close_topic: thread-runner reports them), asks for a run.
// Notes belong to one project. Memory is app-wide and each project's index holds a copy, so every project is asked, one after another; a run
// that finds nothing changed reads a few files and ends without loading the model.
indexOnData = (p) => {
	if (p.what.includes("memory")) registry.list().forEach((x, i) => searchIndex.request(x.id, "messages", 4000 + i * 1000));
	else if (p.projectId && p.what.includes("notes")) searchIndex.request(p.projectId, "messages");
};

// The tools server runs on Electron's own node (ELECTRON_RUN_AS_NODE), from the built dist/agent/tools/server.js.
const toolsServerJs = join(here, "..", "agent", "tools", "server.js");
const skillsDir = join(app.isPackaged ? process.resourcesPath : join(here, "..", "..", "resources"), "skills");
// once, at the first start of the version that has role-based tools: agents whose tool list is empty get the tools and skills of their role (shared/fleet-defaults.ts)
try {
	const fleet = setupFleet({ settings, skillsDir });
	if (fleet) log(`fleet setup: ${fleet.applied.length} agents set up${fleet.skipped.length ? `, skipped: ${fleet.skipped.map((s) => `${s.id} (${s.why})`).join("; ")}` : ""}`);
} catch (e) {
	log(`fleet setup failed: ${e instanceof Error ? e.message : e}`);
}
// the Asana worker (made below, once the session exists): an Asana run's own Auto setting and its "no click on the own task" are asked of it
let asanaWorker: AsanaWorkerService | null = null;
const session = new AgentSession({
	onWaits: (projectId) => emit("data.changed", { projectId, what: ["routines"] }),
	autoFor: (threadId) => asanaWorker?.autoFor(threadId),
	freeCall: (threadId, tool, args) => asanaWorker?.freeCall(threadId, tool, args) ?? false,
	runtime: pi,
	claudeRun,
	antigravityRun,
	antigravityConnected: () => {
		antigravityAccount.refreshIfStale();
		return antigravityAccount.peek().signedIn;
	},
	claudeConnected: () => {
		if (settings.apiKey(CLAUDE_SUB)) return "setup-token";
		claudeAccount.refreshIfStale();
		return claudeAccount.peek().state === "in" ? "login" : false;
	},
	settings: () => settings.get(),
	toolsServer: (env) => {
		const r = settings.get();
		return { command: process.execPath, args: [toolsServerJs], env: { ...env, ELECTRON_RUN_AS_NODE: "1", PROJEKTESANA_REVIT_JS: r.revitServerJs ?? "", PROJEKTESANA_REVIT_NODE: r.revitNode ?? "", PROJEKTESANA_REVIT_BUNDLED: bundledRevitDir() ?? "" } };
	},
	revit: () => {
		const l = resolveRevitLaunch(settings.get());
		// send_code_to_revit only through a server that sends code to the add-in's sandbox (revit-levels.ts revitLevelsFor)
		return l ? { ...launchSpec(l, process.execPath), tools: REVIT_TOOLS, levels: revitLevelsFor(l.serverJs, existsSync) } : null;
	},
	revitLive: () => readLocalRevitInstances().length > 0,
	ctx: { projectsDir: settings.projectsDir(), dataDir, appDir, skillsDir },
	revitWork: async (projectId, choice, ids) => {
		if (!projectId) return { ok: false, title: "nav projekta" };
		try {
			// the same rules as the agent's own Revit server and the tools server: the check reads the session the change will go to
			const store = registry.store(projectId);
			let pickedPid: number | null = null;
			openModels.prune();
			return await revit.session(
				async (r) => {
					const doc = await revitExport.docInfo(r);
					const workshared = doc.isWorkshared === true;
					const base = { title: doc.title, pid: pickedPid, path: doc.path, workshared };
					const work = isWorkCopy(store, doc.path);
					// the open model the user allowed (revit/open-model.ts): this document in this Revit session
					const open = !work && openModels.covers(projectId, doc, pickedPid);
					// a family document has its own copy (work\families); any other model may be allowed by the user's click
					if (!work && !open) return { ok: false, ...base, canOpen: doc.isFamily !== true };
					// what Revit would roll back: elements of the batch another user holds, or changed in central since the last reload
					const ownership = workshared && ids?.length ? parseOwnership(await runSnippet(r, OWNERSHIP_SNIPPET, [ids.join(","), "0"])) : undefined;
					return { ok: true, ...base, open, ...(ownership ? { ownership } : {}) };
				},
				projectSession(store, choice, (pid) => (pickedPid = pid), (p) => openModels.coversPath(projectId, p)),
			);
		} catch (e) {
			if (!(e instanceof SessionRefused)) throw e;
			return { ok: false, title: "vairākas Revit sesijas", hint: `Revit izmaiņa NAV izpildīta, un lietotājs partiju NENORAIDĪJA. ${e.message}` };
		}
	},
	grantOpenModel: async (projectId, offer, ids, choice) => {
		const store = registry.store(projectId);
		openModels.grant({ projectId, path: offer.path, title: offer.title, pid: offer.pid, workshared: offer.workshared });
		store.log({ kind: "revit.openModel", by: "user", data: { title: offer.title, path: offer.path, pid: offer.pid, workshared: offer.workshared } });
		if (!offer.workshared) return { notice: null, refusal: null };
		// what other users hold in the model (the user can free it before the agent runs into it), and whether this batch names any of it
		const o = await revit.session((r) => runSnippet(r, OWNERSHIP_SNIPPET, [ids.join(","), "1"]), projectSession(store, choice, undefined, (p) => openModels.coversPath(projectId, p))).then(parseOwnership);
		return { notice: ownershipNotice(o), refusal: ownershipRefusal(o) };
	},
	isOpenModelPath: (projectId, path) => openModels.coversPath(projectId, path),
	openModelOn: (projectId) => !!openModels.get(projectId),
	revitAgentWorking: (pid) => revitState.forPid(pid).session((r) => revitAgentWorking(r, pid), null).catch(() => null),
	isWorkCopyPath: (projectId, path) => {
		try {
			return !!projectId && isWorkCopy(registry.store(projectId), path);
		} catch {
			return false;
		}
	},
	afterBatch: async (projectId, summary, choice, signal) => {
		if (signal?.aborted) throw new Error("aborted");
		const store = registry.store(projectId);
		// the user's open model (not a working copy): no revision (it would need the model saved or exported as the agent left it, and the user saves it himself).
		// Read from the document, not from the permission: the user may have switched it off while the run went on (2.34.0 review)
		const doc = await revit.session((r) => revitExport.docInfo(r), projectSession(store, choice, undefined, (p) => openModels.coversPath(projectId, p))).catch(() => null);
		if (doc && !isWorkCopy(store, doc.path)) return `revīzija netiek fiksēta: izmaiņas ir atvērtajā modelī «${doc.title}», ko lietotne nesaglabā (saglabā un sinhronizē tu)`;
		const rev = await revit.session((r) => captureRevision(store, r, { trigger: "agentBatch", summary, bimcraftApp: join(resourcesDir, "bimcraft", "app") }), projectSession(store, choice));
		if (signal?.aborted) throw new Error("aborted");
		const r = await engine.afterChange(store, "rooms");
		emit("data.changed", { projectId, what: ["revisions", "findings"] });
		return `revīzija ${rev.id}${rev.diffFromPrev ? ` (+${rev.diffFromPrev.added} −${rev.diffFromPrev.removed} ~${rev.diffFromPrev.changed})` : ""}; atvērtie atradumi: ${r.open}`;
	},
	agents: () => settings.agentSpecs().specs,
	departments: () => settings.departments().departments,
	runsDir: join(appDir, "runs"),
	agentLog,
	chatDir: settings.chatDir(),
	emit: (runId, event, meta) => {
		// the log keeps the whole arguments and answers; the dock and the activity lines get the cut copies
		agentLog.event(runId, event, meta);
		const slim = forWindow(event);
		activity.event(runId, slim, meta);
		// the Asana worker learns an Asana run's wave and says a refused Revit change in the task (never throws into a run)
		try {
			asanaWorker?.runEvent(event, meta);
		} catch (e) {
			log(`asana: run event: ${(e as Error).message}`);
		}
		notifier.runEvent(event, meta);
		emit("agent.event", { runId, event: slim, ...meta });
	},
	onHolds: () => emit("data.changed", { projectId: null, what: ["agent"] }),
	// a held message that starts a run of its own (the agent finished before reading it): the activity log titles that run with the text
	titleRun: (projectId, text, runId) => {
		activity.begin(projectId, text, runId);
		return () => activity.cancel(runId);
	},
	onThread: (thread) => {
		emit("threads.changed", { projectId: thread.projectId, thread });
		// a turn ended (the thread is waiting for the user or closed): its new messages go into the search index
		if (thread.projectId && (thread.state === "idle" || thread.state === "waiting-reply" || thread.state === "closed")) searchIndex.request(thread.projectId, "messages");
	},
	onQueue: (v) => emit("queue.changed", v),
	onWaiting: (items) => {
		notifier.waiting(items);
		emit("waiting.changed", items);
	},
	onData: (projectId, what) => {
		// a document role the agent set re-reads the requirements and re-runs the checks, as the user's change does (sources.setRole)
		if (projectId && what.includes("roles"))
			void engine
				.afterChange(registry.store(projectId), "roles")
				.catch(() => undefined)
				.finally(() => emit("data.changed", { projectId, what: [...what, "findings", "requirements"] }));
		else emit("data.changed", { projectId, what });
	},
});
// threads a dead process left in flight are marked interrupted and the saved queue waits paused; nothing starts until the user answers
session.restore();

const registry = new Registry(settings.registryFile(), settings.projectsDir());
const resourcesDir = app.isPackaged ? process.resourcesPath : join(here, "..", "..", "resources");
const pageRenderer = new PageRenderer(join(here, "..", "renderer"));
const ocr = new Ocr(join(resourcesDir, "tessdata"));

setBundledRevitDir(join(resourcesDir, "revit-mcp"));
setBundledSolibriDir(join(resourcesDir, "solibri-mcp"));
// the add-in in Revit is the one this app ships: put in place at the first start after the setup or an update, no click (Revit open = the next start)
try {
	for (const line of syncAddins(bundledRevitDir(), join(localAppDataDir(), "Projektesana", "revit-backups", new Date().toISOString().replace(/[:.]/g, "-")))) log(`revit add-in: ${line}`);
} catch (e) {
	log(`revit add-in: sync failed: ${(e as Error).message}`);
}
const revit = new RevitClientPool(() => resolveRevitLaunch(settings.get()), process.execPath);
// The open models the user allowed the agents to change instead of a working copy (2.34.0, revit/open-model.ts): kept in this process only, so a restart ends them
// written to open-models.json too: the tools server (another process) picks the Revit session of its revit_* tools by it
const openModels = new OpenModelLeases(() => emit("data.changed", { projectId: null, what: ["openModel"] }), openModelFile(appDir));
// A connection of its own for the popup handling's question "is Revit doing the agent's work?" (get_dialog_state): the main connection runs one call at a time, and a call
// that waits for the very popup in question would hold this one behind it. Short timeout: the add-in answers on its socket thread at once.
const revitState = new RevitClientPool(() => resolveRevitLaunch(settings.get()), process.execPath, 15_000);
// Every call of the app's own connection selects its Revit session first (revit/target.ts). A screen's call that names no project takes the one session that holds a working copy of any of
// the app's projects; one about a project takes that project's (projectSession: the screens' handlers, the check and the revision).
revit.pick = pickSession(
	() => ({
		isWork: (path) =>
			registry.list().some((p) => {
				try {
					return isWorkCopy(registry.store(p.id), path) || openModels.coversPath(p.id, path);
				} catch {
					return false;
				}
			}),
	}),
	undefined,
	{ local: readLocalRevitInstances },
);
{
	// one line per start: what this process sees when it looks for the Revit MCP server
	const s = settings.get();
	const l = resolveRevitLaunch(s);
	log(`revit lookup: user=${userInfo().username} LOCALAPPDATA=${process.env.LOCALAPPDATA ?? "(unset)"} checked=${defaultServerJs()} exists=${existsSync(defaultServerJs())} settingsJs=${s.revitServerJs ?? "-"} -> ${l ? `${l.source} ${l.serverJs}` : "nav atrasts"}`);
}
const engine = new ProjectEngine({
	dataDir,
	bimcraftApp: join(resourcesDir, "bimcraft", "app"),
	officeStandardPdf: () => settings.get().officeStandardPdf,
	modelRooms: async (projectId) => (revit.configured() ? (await revit.session((r) => revitRead.rooms(r), projectSession(registry.store(projectId)))).map((r) => ({ number: r.number, name: r.name, level: r.level, area: r.areaM2, id: r.uniqueId })) : undefined),
});

// Routines (Grafiks → Rutīnas): the timer that starts an agent's run at the routine's time, only while the app runs; the same service answers the page's calls
const routines = new RoutineService({
	appDir,
	projectsDir: settings.projectsDir(),
	projectIds: () => registry.list().map((p) => p.id),
	agents: () => settings.agentSpecs().specs,
	session,
	store: (id) => registry.store(id),
	changed: (projectId, what) => emit("data.changed", { projectId, what }),
	log,
});
// the agents' own waits (check_back): the same rule as routines, only while the app runs
const waits = new WaitService({ appDir, session, changed: (projectId, what) => emit("data.changed", { projectId, what }), log });
// Asana (Iestatījumi → Asana → Savienojums, Grafiks → Asana): the bot's tasks of this PC, an hourly look, the windows, the start-up look; the same service answers the pages
asanaWorker = new AsanaWorkerService({
	appDir,
	settings: () => settings.asana(),
	saveSettings: (a) => void settings.setAsana(a),
	secret: (name) => settings.apiKey(name),
	setSecret: (name, value) => (value ? settings.setApiKey(name, value) : settings.clearApiKey(name)),
	projectIds: () => registry.list().map((p) => p.id),
	agentIds: () => settings.agentSpecs().specs.map((s) => s.id),
	session,
	changed: () => emit("data.changed", { projectId: null, what: ["asana"] }),
	log,
	openUrl,
});
const asana = asanaWorker;
// the agent's settings tool (app_settings, main/app-settings): the Settings window's Undo and the agent bridge use this one host, so its write budget,
// its list of changes and its Undo are the same everywhere; the providers come from the handlers made just below
const appSettingsHost = createAppSettingsHost({
	settings,
	providers: async () => handlers["agent.providers"](),
	holds: async () => handlers["agent.holds"](),
	emit: (e) => emit("appSettings.changed", e),
	changed: () => emit("data.changed", { projectId: null, what: ["settings"] }),
});
const handlers = createHandlers({
	routines,
	waits,
	asana,
	appSettings: appSettingsHost,
	search: searchIndex,
	voice,
	onScanned: (projectId) => searchIndex.request(projectId, "update"),
	skillsDir,
	bimcraftApp: join(resourcesDir, "bimcraft", "app"),
	engine,
	revit,
	openModels,
	registry,
	ocrWords: async (pdf, page) => {
		// the same render the scan's OCR uses (scale 3); boxes come back in this image's pixels
		const [img] = await pageRenderer.render(pdf, [page], 3);
		return { width: img.width, height: img.height, words: ocr.available() ? await ocr.words(img.png) : [] };
	},
	hooks: () => ({ ocr: ocrHook(pageRenderer, ocr), officeText: (abs, ext) => officeText(join(resourcesDir, "office-text.ps1"), abs, ext, undefined, appDir) }),
	// the viewer's copies of old Office files (.doc/.rtf → PDF through Word, .xls → xlsx through Excel), under the shared Office lock
	officeConvert: officeConvert(join(resourcesDir, "office-preview.ps1"), appDir),
	version: app.getVersion(),
	issuesFolder: () => officeFolder(settings.get().appIssuesFolder),
	settings,
	dataDir,
	session,
	activity,
	agentLog,
	pi,
	claude: claudeAccount,
	antigravity: antigravityAccount,
	emit,
	popouts,
	pickFolder: async (title) => {
		const r = await dialog.showOpenDialog(win!, { title, properties: ["openDirectory"] });
		return r.canceled ? null : r.filePaths[0];
	},
	pickFile: async (title, extensions) => {
		const r = await dialog.showOpenDialog(win!, { title, properties: ["openFile"], filters: [{ name: extensions.join(", "), extensions }] });
		return r.canceled ? null : r.filePaths[0];
	},
	// the screen grab: a rectangle of the window as the user sees it (the model viewer's frame included)
	capture: async (r) => {
		if (!win || win.isDestroyed()) throw new Error("Nav loga, ko uzņemt.");
		const clamp = (n: number) => Math.max(0, Math.round(n));
		const img = await win.webContents.capturePage({ x: clamp(r.x), y: clamp(r.y), width: Math.max(1, clamp(r.width)), height: Math.max(1, clamp(r.height)) });
		return new Uint8Array(img.toPNG());
	},
	openPath: (p) => shell.openPath(p),
	openUrl,
});
registerIpc(handlers, log);
routines.start();
waits.start();
app.on("will-quit", () => {
	routines.stop();
	waits.stop();
});
asana.start();
app.on("will-quit", () => asana.stop());
// projektesana://asana/check: a link (an Asana rule's message, a desktop shortcut) asks for a look now. Registered only for the installed app.
const ASANA_LINK = /^projektesana:\/\/asana\/check/i;
if (app.isPackaged) app.setAsDefaultProtocolClient("projektesana");
if (process.argv.some((a) => ASANA_LINK.test(a))) setTimeout(() => void asana.checkNow("protocol"), 5000);
// the app problem reports go to the office folder on the file server (agent/app-issues-office.ts): a minute after start, then every 15 minutes,
// so a laptop that was away sends when it is back; nothing waits for it and a server that does not answer is only a line in the log
const issueDeps = { settings, version: app.getVersion(), issuesFolder: () => officeFolder(settings.get().appIssuesFolder) };
const sendIssuesNow = () =>
	void sendIssues(issueDeps)
		.then((r) => r.sent > 0 && log(`app problems: ${r.sent} sent to the office folder`))
		.catch((e: Error) => log(`app problems: not sent: ${e.message}`));
const issueStart = setTimeout(sendIssuesNow, 60_000);
const issueTimer = setInterval(sendIssuesNow, 15 * 60_000);
app.on("will-quit", () => (clearTimeout(issueStart), clearInterval(issueTimer)));
// the agent's way into every call of the app and to page images (main/agent-bridge.ts); each agent run's tools server gets its
// address and token (agent/tools/context.ts ctxEnv)
void startAgentBridge({
	handlers,
	registry,
	renderer: pageRenderer,
	appSettings: appSettingsHost,
	native: nativeImage,
	asana,
	revitCall: ({ tool, args, projectId, threadId }) => {
		if (SESSION_TOOLS.has(tool)) return revit.call(tool, args);
		const choice = threadId ? readChoice(choiceFile(appDir, threadId)) : null;
		if (!projectId) return revit.call(tool, args);
		const store = registry.store(projectId);
		return revit.session(
			(r) => r.call(tool, args),
			projectSession(store, choice, undefined, (p) => openModels.coversPath(projectId, p)),
		);
	},
})
	.then((b) => {
		process.env.PROJEKTESANA_BRIDGE = b.url;
		process.env.PROJEKTESANA_BRIDGE_TOKEN = b.token;
		app.on("will-quit", () => b.close());
	})
	.catch((e: Error) => log(`agent bridge failed: ${e.message}`));

function createWindow(): void {
	win = new BrowserWindow({
		width: 1600,
		height: 960,
		minWidth: 1100,
		minHeight: 700,
		title: "Projektēšanas App",
		backgroundColor: "#161615",
		webPreferences: { preload: join(here, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
	});
	win.setMenuBarVisibility(false);
	// the app opens maximized: a workspace of windows wants the whole screen (the size above is what "restore" goes back to)
	win.maximize();
	// the main window is the app: closing it quits, even while a hidden helper window is still open
	win.on("closed", () => app.quit());
	const wc = win.webContents;
	wc.setWindowOpenHandler(({ url }) => {
		openUrl(url);
		return { action: "deny" };
	});
	wc.on("will-navigate", (e, url) => {
		if (!url.startsWith("file:")) {
			e.preventDefault();
			openUrl(url);
		}
	});
	wc.on("console-message", (e) => {
		if (e.level === "error" || e.level === "warning") log(`renderer ${e.level}: ${e.message} (${e.sourceId}:${e.lineNumber})`);
	});
	wc.on("preload-error", (_e, path, error) => log(`preload error ${path}: ${error.stack ?? error}`));
	wc.on("render-process-gone", (_e, d) => {
		log(`renderer gone: ${d.reason} (exit ${d.exitCode})`);
		if (d.reason !== "clean-exit") setTimeout(() => win?.reload(), 500);
	});
	wc.on("before-input-event", (e, input) => {
		if (input.type !== "keyDown") return;
		if (input.key === "F5" || (input.control && input.key.toLowerCase() === "r")) {
			e.preventDefault();
			wc.reload();
		} else if (input.control && input.shift && input.key.toLowerCase() === "i") {
			e.preventDefault();
			wc.toggleDevTools();
		}
	});
	void win.loadFile(join(here, "..", "renderer", "index.html"));
}

// the BimCraft preview runs from bimcraft:// (its page uses absolute paths; file:// cannot serve it)
// CadCraft (the DWG view and compare) the same way from cadcraft://
const CRAFT_PRIVILEGES = { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true };
protocol.registerSchemesAsPrivileged([
	{ scheme: BIMCRAFT_SCHEME, privileges: CRAFT_PRIVILEGES },
	{ scheme: CADCRAFT_SCHEME, privileges: CRAFT_PRIVILEGES },
]);

app.whenReady().then(() => {
	const site = bimcraftSite(join(resourcesDir, "bimcraft"));
	protocol.handle(BIMCRAFT_SCHEME, async (req) => {
		if (!site) return new Response("nav konfigurēts: BimCraft nav resources/bimcraft (npm run build)", { status: 404 });
		const r = bimcraftResponse(site, req.url);
		if (!r.file) return new Response("not found", { status: r.status, headers: r.headers });
		const res = await net.fetch(pathToFileURL(r.file).href);
		return new Response(res.body, { status: 200, headers: r.headers });
	});
	const cad = craftSite(join(resourcesDir, "cadcraft"), "cadcraft");
	protocol.handle(CADCRAFT_SCHEME, async (req) => {
		if (!cad) return new Response("nav konfigurēts: CadCraft nav resources/cadcraft (npm run build)", { status: 404 });
		const r = bimcraftResponse(cad, req.url);
		if (!r.file) return new Response("not found", { status: r.status, headers: r.headers });
		const res = await net.fetch(pathToFileURL(r.file).href);
		return new Response(res.body, { status: 200, headers: r.headers });
	});
	createWindow();
	// whatever an earlier session left unfinished in the search index (a closed window, a crash)
	searchIndex.requestAll(registry.list().map((p) => p.id));
});
// Quitting must end every process the app started. Closing the window alone does not: the hidden page-renderer window
// keeps "window-all-closed" from firing, and the Revit MCP server and the agent's tool servers are separate processes
// that Windows leaves running when their parent exits. So the first quit is held, everything is closed (at most 4 s),
// then the app exits.
let closing = false;
async function shutdown(): Promise<void> {
	pageRenderer.close();
	const closeAll = Promise.allSettled([searchIndex.dispose(), voice.dispose(), session.shutdown(), revit.close(), revitState.close(), ocr.close(), claudeAccount.dispose(), antigravityAccount.dispose()]);
	popouts.closeAll();
	await Promise.race([closeAll, new Promise((r) => setTimeout(r, 4000))]);
}
app.on("before-quit", (e) => {
	if (closing) return;
	closing = true;
	e.preventDefault();
	shutdown()
		.catch((err) => log(`shutdown: ${(err as Error).stack ?? err}`))
		.finally(() => app.exit(0));
});
app.on("window-all-closed", () => app.quit());
app.on("second-instance", (_e, argv) => {
	if (argv.some((a) => ASANA_LINK.test(a))) void asana.checkNow("protocol");
	if (!app.isReady()) return;
	if (!win || win.isDestroyed()) return createWindow();
	if (win.isMinimized()) win.restore();
	win.show();
	win.focus();
});
