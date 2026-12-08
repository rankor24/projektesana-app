// The IPC calls of Grafiks → Rutīnas, Atmiņa → Aģentu atmiņa, the agents' own changes and the app problem log. Routines go through the
// RoutineService (main/routines-scheduler.ts) that main also starts as the timer; the rest are the plain functions of agent/*.
import { RoutineService } from "../routines-scheduler.js";
import type { WaitService } from "../waits-scheduler.js";
import { hostname, userInfo } from "node:os";
import { listIssues, setIssueStatus } from "../../agent/app-issues.js";
import { readOfficeReports, readStatus, sendPending, withOffice, writeDecision, type Sender } from "../../agent/app-issues-office.js";
import { listMemoryFiles, readMemoryFile, writeMemory } from "../../agent/memory-md.js";
import { undoChange } from "../../agent/self-changes.js";
import { listChanges } from "../../agent/self-journal.js";
import type { AgentSession } from "../../agent/session.js";
import type { Registry } from "../../core/registry.js";
import type { EventName, EventSpec, Handlers } from "../../shared/api.js";
import { LEAD_ID } from "../../shared/thread-types.js";
import type { AppSettings } from "../settings.js";

type K = "routines.list" | "routines.preview" | "routines.save" | "routines.setPaused" | "routines.remove" | "routines.runNow" | "routines.occurrences" | "routines.waits" | "routines.cancelWait" | "memoryMd.list" | "memoryMd.read" | "memoryMd.write" | "selfChanges.list" | "selfChanges.undo" | "appIssues.list" | "appIssues.setStatus" | "appIssues.office" | "appIssues.decide";

export interface RoutineHandlerDeps {
	registry: Registry;
	settings: AppSettings;
	session: AgentSession;
	emit<E extends EventName>(event: E, payload: EventSpec[E]): void;
	skillsDir?: string;
	/** the one service main also runs as the timer; tests and the contract test build their own */
	routines?: RoutineService;
	/** the timer of the agents' waits; without it (tests) the list is empty */
	waits?: WaitService;
	/** the app version, written into each problem report sent to the office folder */
	version?: string;
	/** the office folder for problem reports (agent/app-issues-office.ts); only main names it, so tests and other callers never reach the file server */
	issuesFolder?: () => string;
}

/** Who this PC is in a problem report: the computer's name, the user's name from Iestatījumi (else the Windows login) and the version. */
function sender(d: Pick<RoutineHandlerDeps, "settings" | "version">): Sender {
	let login = "";
	try {
		login = userInfo().username;
	} catch {
		// no login name on this PC
	}
	return { pc: hostname(), user: d.settings.get().userName || login, version: d.version ?? "" };
}

const sending = new Map<string, Promise<{ sent: number; pending: number; reachable: boolean }>>();

/** Sends this PC's unsent problem reports to the office folder; a send already under way is joined, never started twice (main's timer and the page). */
export function sendIssues(d: Pick<RoutineHandlerDeps, "settings" | "version" | "issuesFolder">): Promise<{ sent: number; pending: number; reachable: boolean }> {
	const key = d.settings.dir;
	const folder = d.issuesFolder?.();
	if (!folder) return Promise.resolve({ sent: 0, pending: listIssues(key).filter((i) => !i.sentAt).length, reachable: false });
	const running = sending.get(key);
	if (running) return running;
	const p = sendPending(key, folder, sender(d)).finally(() => sending.delete(key));
	sending.set(key, p);
	return p;
}

/** The service for these deps: main passes its own (the one with the timer), anything else gets one that is never started. */
export function routineService(d: RoutineHandlerDeps): RoutineService {
	return (
		d.routines ??
		new RoutineService({
			appDir: d.settings.dir,
			projectsDir: d.settings.projectsDir(),
			projectIds: () => d.registry.list().map((p) => p.id),
			agents: () => d.settings.agentSpecs().specs,
			session: d.session,
			store: (id) => d.registry.store(id),
			changed: (projectId, what) => d.emit("data.changed", { projectId, what }),
		})
	);
}

export function routineHandlers(d: RoutineHandlerDeps): Pick<Handlers, K> {
	const svc = routineService(d);
	const app = () => d.settings.dir;
	const changed = (what: string[]) => d.emit("data.changed", { projectId: null, what });
	const agents = () => [{ id: LEAD_ID, name: "Galvenais aģents" }, ...d.settings.agentSpecs().specs.map((s) => ({ id: s.id, name: s.name }))];
	return {
		"routines.list": (projectId) => svc.list(projectId),
		"routines.preview": (when, tz) => svc.preview(when, tz),
		"routines.save": (projectId, input) => svc.save(projectId, input),
		"routines.setPaused": (projectId, id, paused) => svc.setPaused(projectId, id, paused),
		"routines.remove": (projectId, id) => svc.remove(projectId, id),
		"routines.runNow": (projectId, id) => svc.runNow(projectId, id),
		"routines.occurrences": (projectId, from, to) => svc.occurrences(projectId, from, to),
		"routines.waits": (projectId) => d.waits?.list(projectId) ?? [],
		"routines.cancelWait": (id) => d.waits?.cancel(id),
		"memoryMd.list": () => listMemoryFiles(app(), agents()),
		"memoryMd.read": (kind, id) => readMemoryFile(app(), { kind, id }),
		"memoryMd.write": (kind, id, text, expectedHash) => {
			writeMemory(app(), { kind, id }, text, { by: "user", expectedHash });
			changed(["memory"]);
			return readMemoryFile(app(), { kind, id });
		},
		"selfChanges.list": () => listChanges(app()),
		"selfChanges.undo": (changeId) => {
			const r = undoChange(app(), d.skillsDir ?? "", changeId);
			changed(["memory", "agents", "skills"]);
			return r;
		},
		// the office status has a short time limit: a file server that does not answer leaves the list as this PC knows it
		"appIssues.list": async () => {
			void sendIssues(d);
			const folder = d.issuesFolder?.();
			return folder ? withOffice(listIssues(app()), await readStatus(folder, 4000)) : listIssues(app());
		},
		"appIssues.setStatus": (id, status) => setIssueStatus(app(), id, status),
		"appIssues.office": async () => {
			const folder = d.issuesFolder?.() ?? "";
			const r = await sendIssues(d);
			const author = d.settings.get().appAuthor === true;
			return { folder, reachable: r.reachable, pending: r.pending, author, reports: author && r.reachable ? await readOfficeReports(folder) : [] };
		},
		"appIssues.decide": async (id, decision, note) => {
			if (d.settings.get().appAuthor !== true) throw new Error("Lēmumu par lietotnes izmaiņām pieņem tikai lietotnes autors.");
			if (decision !== "approve" && decision !== "reject") throw new Error("Lēmums: approve vai reject.");
			const folder = d.issuesFolder?.();
			if (!folder) throw new Error("Biroja mape problēmām nav iestatīta.");
			const r = await writeDecision(folder, id, { decision, by: sender(d).user, at: new Date().toISOString(), ...(note?.trim() ? { note: note.trim().slice(0, 1000) } : {}) });
			changed(["memory"]);
			return r;
		},
	};
}

