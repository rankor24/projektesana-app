// The office side of the app problem log: every PC's reports reach the app's author through one folder on the office file server, with no
// account for anyone. The folder:
//   reports\<date>_<pc>_<id>.json   one file per report, written by the PC it came from (one writer per file: PCs never share a file)
//   decisions\<id>.json             the author's Apstiprināt / Noraidīt, written by the author's app
//   status.json                     where each report stands (OfficeIssueStatus), written only by the author's daily triage (scripts/app-issues.ts)
// A report is written to the local log first (agent/app-issues.ts) and sent from there by the main process in the background, so an agent's
// report_app_issue never waits for the network; a laptop away from the office sends on the next start or the next try. Every network step has a
// time limit, so a file server that does not answer leaves the page with "not reachable", not hanging.
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { listIssues, markSent } from "./app-issues.js";
import { OFFICE_ISSUE_STATES, type AppIssue, type OfficeDecision, type OfficeIssue, type OfficeIssueStatus } from "../shared/memory-types.js";

/** The office default: a folder beside the Revit MCP bundle on the file server, by its network path so a PC with another drive letter for it gets there too. */
export const DEFAULT_OFFICE_ISSUES = String.raw`\\192.168.10.22\Dokumenti\03_Veidlapas\05_Revit_Template\Add-Ins\Revit-MCP-Bundle (BV24)\Projektesana-problemas`;

export const officeFolder = (configured?: string | null): string => configured?.trim() || DEFAULT_OFFICE_ISSUES;
const reportsDir = (folder: string) => join(folder, "reports");
const decisionsDir = (folder: string) => join(folder, "decisions");
export const statusFile = (folder: string): string => join(folder, "status.json");

/** Who sends: written into each report so the author knows whose PC and which version it came from. */
export interface Sender {
	pc: string;
	user: string;
	version: string;
}

const NET_MS = 8000;

/** A network step with a time limit: the step itself may go on in the background, the caller does not wait for it. */
export function withTimeout<T>(p: Promise<T>, ms = NET_MS): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const t = setTimeout(() => reject(new Error(`Biroja mape neatbild ${Math.round(ms / 1000)} s.`)), ms);
		p.then(
			(v) => (clearTimeout(t), resolve(v)),
			(e: unknown) => (clearTimeout(t), reject(e instanceof Error ? e : new Error(String(e)))),
		);
	});
}

const safe = (s: string) => s.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "pc";
const SAFE_ID = /^[\w-]{3,80}$/;

/** A file the others may read at any moment: written beside it and renamed into place, so a reader never sees half of it. */
async function writeWhole(file: string, text: string): Promise<void> {
	const tmp = `${file}.${process.pid}.tmp`;
	await writeFile(tmp, text, "utf8");
	await rename(tmp, file);
}

/** Sends this PC's reports that are not in the office folder yet. Each one sent is marked in the local log at once, so a break half way loses nothing
 *  and sends nothing twice. → how many went, how many still wait, and whether the folder answered. */
export async function sendPending(appDir: string, folder: string, who: Sender, ms = NET_MS): Promise<{ sent: number; pending: number; reachable: boolean }> {
	const waiting = listIssues(appDir).filter((i) => !i.sentAt);
	if (waiting.length === 0) return { sent: 0, pending: 0, reachable: true };
	let sent = 0;
	try {
		await withTimeout(mkdir(reportsDir(folder), { recursive: true }), ms);
		for (const i of waiting.reverse()) {
			const row: OfficeIssue = { id: i.id, at: i.at, agent: i.agent, title: i.title, details: i.details, where: i.where, status: i.status, pc: who.pc, user: who.user, version: who.version };
			await withTimeout(writeWhole(join(reportsDir(folder), `${i.at.slice(0, 10)}_${safe(who.pc)}_${i.id}.json`), JSON.stringify(row, null, 2)), ms);
			markSent(appDir, i.id);
			sent++;
		}
		return { sent, pending: 0, reachable: true };
	} catch {
		return { sent, pending: waiting.length - sent, reachable: false };
	}
}

const isStatus = (v: unknown): v is OfficeIssueStatus => !!v && typeof v === "object" && OFFICE_ISSUE_STATES.includes((v as OfficeIssueStatus).state) && typeof (v as OfficeIssueStatus).at === "string";

/** Where every report stands, by report id. A missing or damaged file is no statuses (the triage has not run yet). */
export async function readStatus(folder: string, ms = NET_MS): Promise<Record<string, OfficeIssueStatus>> {
	try {
		const j = JSON.parse(await withTimeout(readFile(statusFile(folder), "utf8"), ms)) as { items?: Record<string, unknown> };
		return Object.fromEntries(Object.entries(j.items ?? {}).filter((e): e is [string, OfficeIssueStatus] => isStatus(e[1])));
	} catch {
		return {};
	}
}

/** The triage's write: the given statuses over the ones there. Only the author's triage calls it, so status.json has one writer. */
export async function writeStatus(folder: string, items: Record<string, OfficeIssueStatus>, now = new Date()): Promise<Record<string, OfficeIssueStatus>> {
	for (const [id, s] of Object.entries(items)) if (!SAFE_ID.test(id) || !isStatus(s)) throw new Error(`Nederīgs statuss: ${id}`);
	const all = { ...(await readStatus(folder)), ...items };
	await mkdir(folder, { recursive: true });
	await writeWhole(statusFile(folder), JSON.stringify({ updated: now.toISOString(), items: all }, null, 2));
	return all;
}

async function readJsonFiles<T>(dir: string, ms: number): Promise<T[]> {
	let names: string[];
	try {
		names = (await withTimeout(readdir(dir), ms)).filter((n) => n.endsWith(".json"));
	} catch {
		return [];
	}
	const out: T[] = [];
	for (const n of names) {
		try {
			out.push(JSON.parse(await withTimeout(readFile(join(dir, n), "utf8"), ms)) as T);
		} catch {
			// a file being written or damaged: the next read gets it
		}
	}
	return out;
}

export async function readDecisions(folder: string, ms = NET_MS): Promise<Record<string, OfficeDecision>> {
	const rows = await readJsonFiles<OfficeDecision & { id: string }>(decisionsDir(folder), ms);
	return Object.fromEntries(rows.filter((r) => typeof r.id === "string" && (r.decision === "approve" || r.decision === "reject")).map(({ id, ...d }) => [id, d]));
}

/** Every PC's reports, newest first, each with its status and the author's decision. */
export async function readOfficeReports(folder: string, ms = NET_MS): Promise<OfficeIssue[]> {
	const [rows, status, decisions] = await Promise.all([readJsonFiles<OfficeIssue>(reportsDir(folder), ms), readStatus(folder, ms), readDecisions(folder, ms)]);
	return rows
		.filter((r) => typeof r.id === "string" && typeof r.title === "string")
		.map((r) => ({ ...r, office: status[r.id], decision: decisions[r.id] }))
		.sort((a, b) => b.at.localeCompare(a.at));
}

/** The author's Apstiprināt / Noraidīt on one report: a file of its own, so it never races the triage writing status.json. */
export async function writeDecision(folder: string, id: string, d: OfficeDecision, ms = NET_MS): Promise<OfficeDecision> {
	if (!SAFE_ID.test(id)) throw new Error(`Nederīgs ziņojuma id: ${id}`);
	await withTimeout(mkdir(decisionsDir(folder), { recursive: true }), ms);
	await withTimeout(writeWhole(join(decisionsDir(folder), `${id}.json`), JSON.stringify({ id, ...d }, null, 2)), ms);
	return d;
}

/** The local list with what the office knows of each report. */
export const withOffice = (local: AppIssue[], status: Record<string, OfficeIssueStatus>): AppIssue[] => local.map((i) => (status[i.id] ? { ...i, office: status[i.id] } : i));
