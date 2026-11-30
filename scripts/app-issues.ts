// The app author's side of the office problem reports (agent/app-issues-office.ts), for the daily triage routine (docs/app-issues-triage.md):
//   node --import tsx scripts/app-issues.ts list [--all]          reports that need action, as JSON: no status yet, a decision not acted on, or approved
//   node --import tsx scripts/app-issues.ts set <id>[,<id>…] <state> [--note "…"] [--version 2.21.0] [--dup-of <id>]
// <state> is waiting | approved | rejected | fixed | duplicate | elsewhere. The folder is the one the app uses (settings.json appIssuesFolder,
// else the office default); --folder <path> overrides it. Only this script writes status.json, so it has one writer.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { officeFolder, readOfficeReports, writeStatus } from "../src/agent/app-issues-office.ts";
import { OFFICE_ISSUE_STATES, type OfficeIssue, type OfficeIssueState, type OfficeIssueStatus } from "../src/shared/memory-types.ts";

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 ? args[i + 1] : undefined;
};

function folder(): string {
	const given = flag("folder");
	if (given) return given;
	try {
		const s = JSON.parse(readFileSync(join(process.env.APPDATA ?? "", "Projektesana", "settings.json"), "utf8")) as { appIssuesFolder?: string | null };
		return officeFolder(s.appIssuesFolder);
	} catch {
		return officeFolder(null);
	}
}

const words = (s: string) => new Set(s.toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter((w) => w.length > 2));
/** Two titles that share most of their words: a hint for the triage, which decides itself whether it is the same problem. */
function similar(a: OfficeIssue, b: OfficeIssue): boolean {
	const x = words(`${a.title} ${a.where}`);
	const y = words(`${b.title} ${b.where}`);
	const common = [...x].filter((w) => y.has(w)).length;
	return common / Math.max(1, Math.min(x.size, y.size)) >= 0.5;
}

/** Needs the routine: never triaged, decided by the author since it was triaged, or approved and not yet done. */
const needsAction = (r: OfficeIssue) => !r.office || r.office.state === "approved" || (r.decision !== undefined && r.decision.at > r.office.at);

async function list(): Promise<void> {
	const f = folder();
	const all = await readOfficeReports(f);
	const rows = args.includes("--all") ? all : all.filter(needsAction);
	const out = rows.map((r) => ({ ...r, similar: all.filter((o) => o.id !== r.id && similar(r, o)).map((o) => ({ id: o.id, title: o.title, state: o.office?.state ?? null })) }));
	console.log(JSON.stringify({ folder: f, total: all.length, shown: out.length, reports: out }, null, 2));
}

async function set(): Promise<void> {
	const [, ids, state] = args;
	if (!ids || !state || !OFFICE_ISSUE_STATES.includes(state as OfficeIssueState)) throw new Error(`set <id>[,<id>…] <${OFFICE_ISSUE_STATES.join("|")}> [--note …] [--version …] [--dup-of …]`);
	const at = new Date().toISOString();
	const note = flag("note");
	const version = flag("version");
	const dupOf = flag("dup-of");
	const items: Record<string, OfficeIssueStatus> = {};
	for (const id of ids.split(",").map((s) => s.trim()).filter(Boolean)) items[id] = { state: state as OfficeIssueState, at, ...(note ? { note } : {}), ...(version ? { version } : {}), ...(dupOf ? { dupOf } : {}) };
	await writeStatus(folder(), items);
	console.log(`${Object.keys(items).length} → ${state}`);
}

const run = args[0] === "list" ? list : args[0] === "set" ? set : null;
if (!run) {
	console.error("node --import tsx scripts/app-issues.ts list [--all] | set <id>[,<id>…] <state> [--note …] [--version …] [--dup-of …] [--folder …]");
	process.exit(2);
}
run().catch((e: Error) => {
	console.error(e.message);
	process.exit(1);
});
