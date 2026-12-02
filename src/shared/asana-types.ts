// Asana worker (docs: asana-worker plan, 2026-12-01): the settings, the ledger rows and the page rows the window shows. Node-free,
// so the window (Iestatījumi → Asana → Savienojums, Grafiks → Asana) and main read the same shapes.
//
// Two lanes, never mixed:
//   Lane 1 "Mani uzdevumi": the person's own Asana tasks (their own PAT or OAuth sign-in). Read only; nothing in it ever runs by itself.
//   Lane 2 "Aģenta rinda": the tasks assigned to this PC's bot account ("AI · <Vārds>", a free Guest on another e-mail domain). Only these
//          run, and only after the requester check.

/** How far an Asana run may go without a click. confirm = every approval card waits in Gaida tevi; auto = Auto mode for this run only
 *  (the hard refusals and AUTO_STILL_ASKS stay). */
export type AsanaAutonomy = "confirm" | "auto";
/** Whose tasks and comments the worker takes: only the person's own, a list of Asana user ids, or anyone whose e-mail is on the office domain
 *  (fails closed when Asana hides the e-mail from the bot). Anything else waits for a click in Aģenta rinda. */
export type AsanaRequesters = "me_only" | "allowlist" | "org_members";

export interface AsanaSettings {
	/** the worker looks at Asana at all */
	enabled: boolean;
	/** the user's pause button: nothing new starts, nothing is fetched (a run already going finishes) */
	paused: boolean;
	/** minutes between looks; 0 = only the scheduled windows, the start-up look and the button */
	pollMinutes: number;
	/** extra looks at fixed times, a 5-field cron expression or the user's words ("darba dienās 8:30"); "" = none */
	windows: string;
	autonomy: AsanaAutonomy;
	requesters: AsanaRequesters;
	/** Asana user ids taken in `allowlist` mode (the person's own id is always taken) */
	allowlist: string[];
	/** the office e-mail domain for `org_members` */
	orgDomain: string;
	/** the most Asana runs started in one day (Europe/Riga) */
	dailyCap: number;
	/** a pure check or report task is marked complete at the end instead of being handed back open */
	autoComplete: boolean;
	/** the largest file the agent uploads to a task, MB (Asana's own limit is 100) */
	uploadMaxMb: number;
	/** the workspace both lanes read (the office's Asana organization) */
	workspaceGid: string;
	workspaceName: string;
	/** the bot account as Asana answered "who am I" at Pārbaudīt */
	botUserGid: string;
	botName: string;
	/** the person this PC belongs to, as Asana knows them: from their own sign-in, or typed (gid or e-mail) */
	humanUserGid: string;
	humanName: string;
	/** OAuth for Lane 1: the office app's client id (the secret is kept encrypted, never here) and the fixed loopback port its redirect URL names */
	oauthClientId: string;
	oauthPort: number;
	/** Asana project gid → BD code, set by hand; wins over the BD code in the Asana project's name */
	projectMap: Record<string, string>;
}

export const DEFAULT_ASANA: AsanaSettings = {
	enabled: false,
	paused: false,
	pollMinutes: 60,
	windows: "",
	autonomy: "confirm",
	requesters: "me_only",
	allowlist: [],
	orgDomain: "buvdizains.lv",
	dailyCap: 15,
	autoComplete: false,
	uploadMaxMb: 25,
	workspaceGid: "",
	workspaceName: "",
	botUserGid: "",
	botName: "",
	humanUserGid: "",
	humanName: "",
	oauthClientId: "",
	oauthPort: 47321,
	projectMap: {},
};

export const POLL_CHOICES = [0, 30, 60, 120] as const;

/** The life of one bot task on this PC (the plan's state diagram). */
export type AsanaState =
	| "queued"
	/** the requester is not one the worker takes by itself: the user clicks Atļaut or Ignorēt */
	| "needs_approval"
	| "running"
	/** an approval card of this run waits in Gaida tevi */
	| "waiting_app_confirm"
	/** the agent asked the requester in Asana; their reply wakes the same thread */
	| "waiting_human"
	| "done"
	| "failed"
	/** the Asana project names no project of this PC */
	| "skipped_unmatched"
	/** the user chose Ignorēt */
	| "ignored";

/** One row of Aģenta rinda. */
export interface AsanaQueueRow {
	taskGid: string;
	name: string;
	url: string;
	state: AsanaState;
	projectId: string | null;
	asanaProject: string;
	agent: string;
	requester: string;
	due: string | null;
	threadId: string | null;
	note: string;
	updatedAt: string;
}

/** One row of Mani uzdevumi (Lane 1). */
export interface AsanaPersonalTask {
	gid: string;
	name: string;
	url: string;
	due: string | null;
	project: string;
	projectId: string | null;
	section: string;
}

export interface AsanaStatus {
	settings: AsanaSettings;
	botToken: boolean;
	humanToken: boolean;
	/** how the person's own lane is connected */
	humanMethod: "pat" | "oauth" | null;
	oauthSecret: boolean;
	/** a refusal that stops the worker (the bot key is the person's own account, no workspace…), else null */
	blocked: string | null;
	lastCheckAt: string | null;
	lastError: string | null;
	nextCheckAt: string | null;
	runsToday: number;
	counts: Record<AsanaState, number>;
}

/** What Pārbaudīt says about a bot key. */
export interface AsanaBotTest {
	ok: boolean;
	userGid: string;
	name: string;
	email: string;
	workspaces: { gid: string; name: string }[];
	/** projects the bot can see in the chosen workspace (a first page) */
	projects: number;
	message: string;
}

/** The saved part of a settings change from the page; the server cleans every field. */
export type AsanaSettingsPatch = Partial<AsanaSettings>;
