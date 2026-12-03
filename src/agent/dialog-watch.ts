// Watches Revit for a popup that stays open while an agent holds Revit, and gets it answered or handed to the user (docs/revit-dialogs-plan.md).
//
// Order of help: the add-in's own handler answers what Revit's API events show, at once (its log lines are in the same revit-dialogs.jsonl). This watcher is independent of it: it looks
// at Revit's windows every few seconds, and a popup that is still open after `graceMs` (the add-in did not or could not answer it, the user did not either) goes to the computer-use
// helper (dialog-agent.ts). What the helper may not answer, or could not clear, is said to the user in the chat, once. One watcher per run that holds Revit.
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { Type } from "@earendil-works/pi-ai";
import { dirname, join } from "node:path";
import { appendDialogLog, chatLine, dialogLogFile, LogTail, type DialogLogLine, type DialogWindow, type PolicyContext } from "../revit/dialog-policy.js";
import { powershellRun, RevitScreen } from "../revit/screen.js";
import type { RunEvent } from "../shared/types.js";
import { lookupAgentModel } from "./agent-model.js";
import { newPopupShared, popupAgentTools, popupKey, runDialogAgent, type DialogAgentDeps, type PopupShared } from "./dialog-agent.js";
import type { LaneDeps } from "./subagents.js";

/** Whose popup is it: the agent's work (the add-in said Revit's thread was running an agent command when it was first seen), the user's (it said not), or unknown
 *  (the add-in could not be asked: an old add-in, no answer). Only the agent's is ever acted on. */
export type PopupOwner = "agent" | "user" | "unknown";

const ownerKey = (d: Pick<DialogWindow, "pid" | "hwnd" | "title">) => `${d.pid}:${d.hwnd}:${d.title}`;

/** The owner of each popup of a run, asked of the add-in once per popup (get_dialog_state `agentWorking`, answered on the add-in's socket thread while a popup blocks Revit).
 *
 *  Why not "a Revit call of the run waits": Revit runs a queued agent command only when it is idle, so while the user has Type Properties, V/G or Save As open, the agent's
 *  call waits too, and that wait made the user's own window look like the agent's (the review of 2026-12-01; Escape there loses the user's edits, OK applies half-done
 *  ones). Only the add-in knows whether Revit's thread was doing the agent's work: a popup raised inside an agent command keeps that command running (the flag stays
 *  true while it is up), and a user's popup keeps the agent's command from starting (the flag stays false). "agent" and "user" are kept; "unknown" is asked again
 *  next time. */
export class PopupOwners {
	private known = new Map<string, "agent" | "user">();

	constructor(private agentWorking: (pid: number) => Promise<boolean | null>) {}

	/** what is known now, without asking */
	of(d: Pick<DialogWindow, "pid" | "hwnd" | "title">): PopupOwner {
		return this.known.get(ownerKey(d)) ?? "unknown";
	}

	async ask(d: Pick<DialogWindow, "pid" | "hwnd" | "title">): Promise<PopupOwner> {
		const had = this.known.get(ownerKey(d));
		if (had) return had;
		let working: boolean | null = null;
		try {
			working = await this.agentWorking(d.pid);
		} catch {
			working = null;
		}
		if (working === null) return "unknown";
		const o = working ? "agent" : "user";
		this.known.set(ownerKey(d), o);
		return o;
	}
}

/** Why a popup that is not the agent's is left alone (the chat line, in the app's Latvian). */
export const notAgentsReason = (o: PopupOwner) =>
	o === "user"
		? "spraudnis saka, ka Revit, šim logam atveroties, nedarīja aģenta darbu: tas ir tavs logs (piem., Type Properties vai Save As), lietotne to neaiztiek"
		: "lietotne nevar pārbaudīt pie Revit spraudņa (get_dialog_state), vai šo logu atvēra aģenta darbs, tāpēc to neaiztiek";

export interface WatchDeps {
	screen: Pick<RevitScreen, "popups">;
	/** the helper, started on the popups that waited too long; resolves when it is done */
	help: (popups: DialogWindow[]) => Promise<{ cleared: boolean; person: boolean; report: string }>;
	log: (l: Omit<DialogLogLine, "at" | "source">) => void;
	/** false = never touch the screen, only tell the user */
	act: () => boolean;
	/** new lines the add-in wrote in the shared log since the last look */
	tail?: () => DialogLogLine[];
	/** one add-in line, to show and, when it matters, to tell the agent */
	onAddin?: (l: DialogLogLine) => void;
	/** is a Revit call of the run going now (or just ended)? A popup the user opened themselves, while no agent call waits for Revit, is not touched or reported. Default: always. */
	active?: () => boolean;
	/** is a Revit call of the run waiting right now? Only then is a popup answered on the screen: in the minutes after a call (`active` still true) a popup is most likely
	 *  the user's own, from their own work, and is only told to them. Default: same as `active`. */
	waiting?: () => boolean;
	graceMs?: number;
	/** a popup the helper tried this often and still open goes to the user */
	maxTries?: number;
	/** whose popup it is (the add-in's agentWorking, asked once per popup): only the agent's is helped */
	owners: PopupOwners;
	/** the pid of the Revit session the run's calls go to (target.ts pickSession). Popups of any other Revit are never touched, helped or told (another Revit is
	 *  the user's own); while it is not known (null: no call has picked a session yet), popups are told to the user but never helped. Absent = no session filter. */
	sessionPid?: () => number | null;
	now?: () => number;
}

interface Seen {
	since: number;
	tries: number;
	told: boolean;
}

const keyOf = (d: DialogWindow) => `${d.pid}:${d.hwnd}:${d.title}`;

/** One look. Separate from the timer so a test can drive it. */
export class DialogWatch {
	private seen = new Map<string, Seen>();
	private busy = false;

	constructor(private d: WatchDeps) {}

	/** Drains new add-in log lines belonging to this watcher's Revit session (never another Revit PID). */
	drainAddin(): void {
		const session = this.d.sessionPid ? this.d.sessionPid() : undefined;
		for (const l of this.d.tail?.() ?? []) {
			if (l.source !== "addin") continue;
			if (session !== undefined) {
				if (session === null) continue;
				if (l.pid !== undefined && l.pid !== session) continue;
			}
			this.d.onAddin?.(l);
		}
	}

	async tick(): Promise<void> {
		if (this.busy) return;
		this.busy = true;
		try {
			this.drainAddin();
			if (this.d.active && !this.d.active()) {
				this.seen.clear();
				return;
			}
			const now = (this.d.now ?? Date.now)();
			const session = this.d.sessionPid ? this.d.sessionPid() : undefined;
			const popups = (await this.d.screen.popups()).filter((p) => session == null || p.pid === session);
			const keys = new Set(popups.map(keyOf));
			for (const k of [...this.seen.keys()])
				if (!keys.has(k)) {
					this.seen.delete(k);
				}
			for (const p of popups) {
				if (!this.seen.has(keyOf(p))) {
					this.seen.set(keyOf(p), { since: now, tries: 0, told: false });
					// asked at once, while the popup is new: the add-in's flag says what Revit's thread was doing when it opened
					if (session !== null) await this.d.owners.ask(p);
					this.d.log({ action: "seen", title: p.title, text: p.text, pid: p.pid });
				}
			}
			const waiting = popups.filter((p) => now - this.seen.get(keyOf(p))!.since >= (this.d.graceMs ?? 8000));
			if (!waiting.length) return;
			const fresh = waiting.filter((p) => !this.seen.get(keyOf(p))!.told);
			if (!fresh.length) return;
			if (!this.d.act()) {
				for (const p of fresh) {
					this.seen.get(keyOf(p))!.told = true;
					this.d.log({ action: "person", title: p.title, text: p.text, reason: "ekrāna palīgs ir izslēgts (Iestatījumi)", pid: p.pid });
				}
				return;
			}
			if (this.d.waiting && !this.d.waiting()) {
				for (const p of fresh) {
					this.seen.get(keyOf(p))!.told = true;
					this.d.log({ action: "person", title: p.title, text: p.text, reason: "neviens aģenta Revit izsaukums to negaida, tātad tas ir tavs logs: lietotne to neaiztiek", pid: p.pid });
				}
				return;
			}
			if (session === null) {
				for (const p of fresh) {
					this.seen.get(keyOf(p))!.told = true;
					this.d.log({ action: "person", title: p.title, text: p.text, reason: "lietotne nezina, kurā Revit sesijā aģents strādā, tāpēc neviena Revit logu neaiztiek", pid: p.pid });
				}
				return;
			}
			// only the agent's own popups go to the helper; the user's (or one whose owner the add-in could not tell) are told once and never touched
			const agents: DialogWindow[] = [];
			for (const p of fresh) {
				const owner = await this.d.owners.ask(p);
				if (owner === "agent") agents.push(p);
				else {
					this.seen.get(keyOf(p))!.told = true;
					this.d.log({ action: "person", title: p.title, text: p.text, reason: notAgentsReason(owner), pid: p.pid });
				}
			}
			if (!agents.length) return;
			for (const p of agents) this.seen.get(keyOf(p))!.tries++;
			const out = await this.d.help(agents);
			const left = await this.d.screen.popups().catch(() => [] as DialogWindow[]);
			for (const p of agents) {
				const s = this.seen.get(keyOf(p));
				if (!s) continue;
				const stillOpen = left.some((l) => keyOf(l) === keyOf(p));
				if (!stillOpen) continue;
				if (out.person) s.told = true; // the helper already said it
				else if (s.tries >= (this.d.maxTries ?? 2)) {
					s.told = true;
					this.d.log({ action: "person", title: p.title, text: p.text, reason: `palīgs to neatrisināja (${out.report.slice(0, 200)})`, pid: p.pid });
				} else s.told = false;
			}
		} catch (e) {
			// no desktop (screen locked, remote session closed) or no helper script: say it once, keep watching
			if (!this.seen.has("error")) {
				this.seen.set("error", { since: Date.now(), tries: 0, told: true });
				this.d.log({ action: "failed", reason: (e as Error).message });
			}
		} finally {
			this.busy = false;
		}
	}
}

/** What the popup helper and the agent's own popup tools of one run share: the screen, the log, the rules' context, the lock and record of presses, the popups that came
 *  while the run's Revit call waited. */
export interface PopupKit {
	screen: Pick<RevitScreen, "popups" | "shot" | "cursor" | "click" | "key" | "type" | "press" | "probe" | "listOpen">;
	log: WatchDeps["log"];
	file: string;
	ctx: PolicyContext;
	shared: PopupShared;
	/** whose popup it is (the add-in's agentWorking): only the agent's is acted on */
	owners: PopupOwners;
	/** does the run's model take pictures? */
	sees: boolean;
	/** the pid of the Revit session the run's calls go to, once known: popups of any other Revit are never touched */
	sessionPid: () => number | null;
	/** is this popup of that session? (while the session is not known yet: no) */
	mine: (d: DialogWindow) => boolean;
}

export interface KitOptions {
	appDir: string;
	/** the folder with the app's resources (revit-screen.ps1 lies there) */
	resourcesDir: string;
	run: string;
	/** the project's working copy, or anything in the app's own folders */
	own: (path: string) => boolean;
	/** the run's model (does it take pictures?) */
	base: LaneDeps["base"];
	emit: (e: RunEvent) => void;
	/** tests: the screen, the script runner */
	screen?: Pick<RevitScreen, "popups" | "shot" | "cursor" | "click" | "key" | "type" | "press" | "probe" | "listOpen">;
	/** the pid of the Revit session the run's calls go to (target.ts pickSession), null until the first call */
	sessionPid?: () => number | null;
	/** is the run's last open_document one of the project's working copy? (the missing-links popup on open, the user's ruling of 2026-12-01) */
	openingWorkCopy?: () => boolean;
	/** the add-in's get_dialog_state `agentWorking` for the Revit with this pid (session.ts revitAgentWorking); null = it cannot be read. Absent: never known, so no
	 *  popup is ever acted on (only told to the user). */
	agentWorking?: (pid: number) => Promise<boolean | null>;
}

/** The kit for one run; null off Windows (no screen to look at). */
export function popupKit(o: KitOptions): PopupKit | null {
	if (!o.screen && process.platform !== "win32") return null;
	const screen = o.screen ?? new RevitScreen(powershellRun(join(o.resourcesDir, "revit-screen.ps1")));
	const file = dialogLogFile(o.appDir);
	const log: WatchDeps["log"] = (l) => {
		const line: DialogLogLine = { at: new Date().toISOString(), source: "screen", run: o.run, ...l };
		appendDialogLog(file, line);
		o.emit({ type: "text", text: `\n[lietotne] ${chatLine(line)}\n` });
	};
	let sees = false;
	try {
		const m = lookupAgentModel(o.base.runtime, o.base.provider ?? "", o.base.modelId);
		sees = m.input.includes("image");
	} catch {
		sees = false;
	}
	const sessionPid = o.sessionPid ?? (() => null);
	const ctx: PolicyContext = { own: o.own, ...(o.openingWorkCopy ? { openingWorkCopy: o.openingWorkCopy } : {}) };
	return { screen, log, file, ctx, shared: newPopupShared(), owners: new PopupOwners(o.agentWorking ?? (async () => null)), sees, sessionPid, mine: (d) => sessionPid() === d.pid };
}

/** The agent's own popup tools (popup_look, popup_press, popup_click, popup_key, popup_type, popup_wait) for one run. They see and act only on popups of the Revit session
 *  the run's calls go to, and act only on a popup of the agent's own work (the add-in's agentWorking when it was first seen, PopupOwners) with the screen switch in
 *  Iestatījumi on. The user's own windows (Type Properties, V/G, Save As, ...) and any popup whose owner cannot be read are only looked at. */
export function agentPopupTools(kit: PopupKit, o: { act: () => boolean }): AgentTool<any>[] {
	return popupAgentTools(
		{ screen: kit.screen, shared: kit.shared, ctx: kit.ctx, log: kit.log, seesImages: kit.sees },
		{
			only: kit.mine,
			mayAct: async (d) => {
				if (!o.act()) return "The user has switched off answering Revit's windows on the screen (Iestatījumi → Revit logu atbildēšana uz ekrāna): tell them in your reply that Revit waits for them, and do not call Revit until it is closed.";
				if (!kit.mine(d)) return "This popup belongs to another Revit session than the one you work in (or you have not called Revit yet): it is not touched. Tell the user if it stops your work.";
				const owner = await kit.owners.ask(d);
				if (owner === "user") return "This popup is the user's own window: the Revit add-in says Revit was not doing your work when it opened (the user has it open, e.g. Type Properties or Save As). It is not touched; your Revit call waits until the user closes it. Tell the user in your reply.";
				if (owner === "unknown") return "The app cannot ask the Revit add-in (get_dialog_state) whether your work opened this popup, so it is left to the user: tell them in your reply that Revit waits for them.";
				return null;
			},
		},
	);
}

export interface StartWatch extends KitOptions {
	laneDeps: Pick<LaneDeps, "run" | "base">;
	signal: AbortSignal;
	/** Iestatījumi: may the helper use the screen? (default yes) */
	act: () => boolean;
	/** is a Revit call of this run going now (or just ended)? */
	active: () => boolean;
	/** is a Revit call of this run waiting right now? Only then does the helper act on the screen */
	waiting?: () => boolean;
	/** puts a message into the running conversation (the agent reads it after its current step); absent = the engine cannot */
	tell?: (text: string, critical?: boolean) => void;
	/** receives a synchronous add-in log drain function so a Revit tool result can surface rollbacks right away */
	onDrain?: (fn: () => void) => void;
	maxTurns?: number;
	intervalMs?: number;
	/** the run's kit, shared with the agent's own popup tools (default: a new one) */
	kit?: PopupKit | null;
}

/** Starts the watch for one run; returns the function that stops it. Does nothing off Windows. */
export function startRevitDialogWatch(o: StartWatch): () => void {
	const kit = o.kit ?? popupKit(o);
	if (!kit) return () => undefined;
	const { screen, log, ctx, file } = kit;
	const help: WatchDeps["help"] = async (popups) => {
		const agent: DialogAgentDeps = { screen, only: kit.mine, shared: kit.shared, ctx, log, run: o.laneDeps.run, base: o.laneDeps.base, signal: o.signal, seesImages: kit.sees, maxTurns: o.maxTurns, onEvent: (e) => (e.type === "usage" ? o.emit(e) : undefined) };
		const out = await runDialogAgent(agent, popups).catch((e) => ({ cleared: false, person: false, actions: 0, report: `(${(e as Error).message})` }));
		const titles = popups.map((p) => `«${p.title}»`).join(", ");
		// the agent's call may have been cancelled by the answer: it must not assume the batch worked
		if (out.actions > 0) o.tell?.(`[lietotne] Revit rādīja logu ${titles}, un lietotne to atbildēja uz ekrāna (${out.report.slice(0, 300)}). Revit izsaukums, kas to gaidīja, varēja tikt atcelts: pirms turpini, pārbaudi modeļa stāvokli, nepieņem, ka partija izdevās.`);
		else if (out.person) o.tell?.(`[lietotne] Revit rāda logu ${titles}, ko lietotnei nevajag atbildēt (pieteikšanās, licence, oriģināla modelis, Revit brīdinājumu logs vai kas nezināms). Lietotājs ir informēts. Negaidi to ar jauniem izsaukumiem; pasaki lietotājam, ka Revit gaida viņu.`);
		else if (!out.cleared) o.tell?.(`[lietotne] Revit rāda logu ${titles}, un lietotnes palīgs to neaizvēra (${out.report.slice(0, 200)}). Apskati to ar popup_look un, ja noteikumi atļauj, atbildi ar popup_press vai popup_click (vienu reizi); citādi pasaki lietotājam, ka Revit gaida viņu.`);
		return out;
	};
	const tail = new LogTail(file);
	const onAddin = (l: DialogLogLine) => {
		if (l.action === "seen" || l.action === "installed") return;
		o.emit({ type: "text", text: `\n[lietotne] ${chatLine(l)}\n` });
		// a rolled-back transaction means the change did not happen, and the call that made it may have reported success
		if (l.action === "rollback") o.tell?.(`[lietotne] Revit atcēla darbību (kļūda, ko nevar ignorēt): ${(l.text ?? "").slice(0, 300)}. Izmaiņa NENOTIKA. Pārbaudi modeļa stāvokli un izlabo cēloni; neatkārto to pašu partiju neizmainītu.`, true);
		// the add-in answered Revit's failures window itself (Cancel): the same, the change was rolled back
		if (l.action === "answered" && /DocWarnDialog|ExtendedErrorDialog/i.test(l.title ?? "")) o.tell?.(`[lietotne] Revit rādīja kļūdas logu, un spraudnis to atcēla (Cancel). Izmaiņa NENOTIKA. Pārbaudi modeļa stāvokli un izlabo cēloni; neatkārto to pašu partiju neizmainītu.`, true);
	};
	const watch = new DialogWatch({ screen, help, log, act: o.act, active: o.active, waiting: o.waiting, tail: () => tail.read(), onAddin, owners: kit.owners, sessionPid: kit.sessionPid });
	o.onDrain?.(() => watch.drainAddin());
	const timer = setInterval(() => void watch.tick(), o.intervalMs ?? 3000);
	timer.unref?.();
	const stop = () => clearInterval(timer);
	o.signal.addEventListener("abort", stop, { once: true });
	return stop;
}

/** What the app did in Revit that the agent must know (an answered popup, a rolled-back change). The pi engine takes it as a message at once (steer); the Claude and
 *  Antigravity engines cannot be steered, so the notice waits here until the agent calls `dialog_notices` (the Revit rules say to do so after a timeout or an error). */
export class Notices {
	private list: { text: string; critical: boolean }[] = [];
	push(text: string, critical = false): void {
		const existing = this.list.find((x) => x.text === text);
		if (existing) {
			if (critical) existing.critical = true;
			return;
		}
		this.list.push({ text, critical });
		if (this.list.length > 20) this.list.shift();
	}
	/** Takes all of them (each is told once). */
	take(): string[] {
		return this.takeDetailed().map((x) => x.text);
	}
	/** Takes all notices with whether any marks a rolled-back / cancelled transaction. */
	takeDetailed(): { text: string; critical: boolean }[] {
		const out = this.list;
		this.list = [];
		return out;
	}
}

export const DIALOG_NOTICES_TOOL = "dialog_notices";

/** The agent's way to read the notices on every engine. Read level: it changes nothing. */
export function dialogNoticesTool(n: Notices): AgentTool<any> {
	const schema = Type.Object({});
	return {
		name: DIALOG_NOTICES_TOOL,
		label: "Revit: lietotnes ziņas",
		description: "What the app did in Revit while your call waited: a popup it answered or left to the user, a change Revit rolled back. Call it after a Revit call times out or fails, and before repeating a batch.",
		parameters: schema,
		execute: async () => {
			const t = n.take();
			return { content: [{ type: "text", text: t.length ? t.join("\n\n") : "Nav jaunu ziņu: lietotne Revit logos neko nedarīja." }], details: {} };
		},
	} as AgentTool<any>;
}

/** Is `p` the project's working copy or inside the app's own folder? (the watcher's `own`) */
export function ownPathOf(appDir: string, workCopy: (p: string) => boolean): (p: string) => boolean {
	const root = appDir.replace(/[\\/]+$/, "").toLowerCase();
	return (p) => workCopy(p) || p.toLowerCase().startsWith(root) || dirname(p).toLowerCase().startsWith(root);
}
