// Markdown memory, the agents' own changes and the app problem log as the window sees them (Atmiņa → Aģentu atmiņa).
// Node-free types only; the files and rules are agent/memory-md.ts, agent/self-changes.ts and agent/app-issues.ts.

export type MemoryKind = "agent" | "department" | "office";

export interface MemoryFileInfo {
	kind: MemoryKind;
	/** an agent id (or "lead"), a department id, or "office" */
	id: string;
	label: string;
	/** the only agent that writes this file (the user may always edit it) */
	keeper: string;
	exists: boolean;
	bytes: number;
	lines: number;
	/** how many characters of it go into a run's start, of the characters it has */
	loaded: number;
	chars: number;
}

export interface MemoryFileText {
	kind: MemoryKind;
	id: string;
	text: string;
	/** hash of the text, sent back with a save so a save never covers a write the user has not seen */
	hash: string;
	keeper: string;
}

export type SelfChangeKind = "memory" | "role" | "skill";

export interface SelfChange {
	id: string;
	at: string;
	by: "agent" | "user";
	agent: string;
	kind: SelfChangeKind;
	/** the file or skill that changed, as the app names it */
	target: string;
	reason: string;
	before: string | null;
	after: string;
	undone: boolean;
	/** what the undo did, when it was undone */
	undoneAt?: string;
}

export type AppIssueStatus = "open" | "fixed";

export interface AppIssue {
	id: string;
	at: string;
	agent: string;
	title: string;
	details: string;
	where: string;
	status: AppIssueStatus;
	statusAt?: string;
	/** when the report reached the office folder (agent/app-issues-office.ts); absent = still waiting for the network */
	sentAt?: string;
	/** what the app's author decided or did about it, read from the office folder's status.json */
	office?: OfficeIssueStatus;
}

/** Where a report stands for the whole office, set by the author's daily triage (scripts/app-issues.ts):
 *  waiting = needs the author's decision; approved / rejected = the decision; fixed = in a version; duplicate = the same as another report;
 *  elsewhere = a fault of another program (the Revit MCP add-in), passed on. */
export type OfficeIssueState = "waiting" | "approved" | "rejected" | "fixed" | "duplicate" | "elsewhere";
export const OFFICE_ISSUE_STATES: readonly OfficeIssueState[] = ["waiting", "approved", "rejected", "fixed", "duplicate", "elsewhere"];
/** the states after which nothing more happens: the report no longer counts as open on anyone's PC */
export const OFFICE_CLOSED: readonly OfficeIssueState[] = ["fixed", "duplicate", "rejected"];

export interface OfficeIssueStatus {
	state: OfficeIssueState;
	at: string;
	/** a line for the person who reported it, e.g. what was changed */
	note?: string;
	/** the app version the fix is in */
	version?: string;
	/** the report this one repeats */
	dupOf?: string;
}

/** The author's click on Apstiprināt / Noraidīt; the triage reads it on its next run. */
export interface OfficeDecision {
	decision: "approve" | "reject";
	by: string;
	at: string;
	note?: string;
}

/** A report as it lies in the office folder: the agent's report plus whose PC it came from. */
export interface OfficeIssue extends Omit<AppIssue, "sentAt" | "office" | "statusAt"> {
	pc: string;
	user: string;
	version: string;
	office?: OfficeIssueStatus;
	decision?: OfficeDecision;
}

/** The office side of the problem list: where reports go, whether it was reachable, how many still wait, and for the author every PC's reports. */
export interface AppIssuesOffice {
	folder: string;
	reachable: boolean;
	/** this PC's reports not yet in the office folder */
	pending: number;
	/** this PC is the app author's (Settings.appAuthor): it sees every report and decides */
	author: boolean;
	/** every report in the office folder, newest first; empty unless author */
	reports: OfficeIssue[];
}
