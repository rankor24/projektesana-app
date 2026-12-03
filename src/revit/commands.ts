// Named Revit read commands the app itself calls (task 3.1), each one short MCP call to a dedicated read tool of
// mcp-server-for-revit. The reply shapes were recorded from a live Revit 2026 on 2026-11-06; the add-in reports areas in
// square feet, lengths in feet (ExportRoomDataEventHandler.cs: "Already in square feet"), so every value is converted here.
import type { RevitCaller } from "./client.js";

export const SQFT_TO_M2 = 0.09290304;
export const FT_TO_MM = 304.8;

export interface RevitInstanceDocument {
	title: string;
	path: string | null;
	isFamily?: boolean;
}

export interface RevitInstance {
	pid: number;
	port?: number;
	version: string;
	document: string | null;
	documentPath: string | null;
	activeView: string | null;
	documents?: RevitInstanceDocument[];
}

export interface RevitRoom {
	id: string;
	uniqueId: string;
	number: string;
	name: string;
	level: string;
	areaM2: number;
	perimeterM: number;
	heightMm: number;
	phase: string;
	department: string;
	comments: string;
}

export interface RevitLevel {
	name: string;
	elevationMm: number;
	elements: number;
}

const json = (text: string): Record<string, unknown> => {
	const i = text.indexOf("{");
	if (i < 0) throw new Error(`Revit atbilde nav JSON: ${text.slice(0, 200)}`);
	return JSON.parse(text.slice(i)) as Record<string, unknown>;
};

const fail = (j: Record<string, unknown>, what: string) => {
	if (j.success === false) throw new Error(`${what}: ${String(j.message ?? "Revit kļūda")}`);
};

/** A Revit that cannot take calls yet (still loading: the add-in starts listening by itself when Revit has loaded) or at all (MCP switched off in it). */
export interface PendingRevit {
	pid: number;
	state: "loading" | "off";
	version: string | null;
	/** the server's own one-line account of it */
	note: string;
}

export function parseInstances(text: string): { selectedPid: number | null; instances: RevitInstance[]; pending: PendingRevit[]; note: string | null } {
	const j = json(text) as {
		selectedPid?: number | null;
		instances?: { pid: number; port?: number; revitVersion?: string; activeDocument?: { title?: string; path?: string } | null; activeView?: string | null; documents?: { title?: string; path?: string; isFamily?: boolean }[] }[];
		// servers since 2026-11-30: Revits still loading, and those with MCP switched off
		loading?: { pid: number; revitVersion?: string | null; note?: string }[];
		off?: { pid: number; revitVersion?: string | null; reason?: string | null }[];
		note?: string;
	};
	return {
		selectedPid: j.selectedPid ?? null,
		instances: (j.instances ?? []).map((x) => ({
			pid: x.pid,
			...(typeof x.port === "number" ? { port: x.port } : {}),
			version: x.revitVersion ?? "",
			document: x.activeDocument?.title ?? null,
			documentPath: x.activeDocument?.path ?? null,
			activeView: x.activeView ?? null,
			...(Array.isArray(x.documents)
				? {
						documents: x.documents.map((d) => ({
							title: d.title ?? "",
							path: d.path ?? null,
							...(typeof d.isFamily === "boolean" ? { isFamily: d.isFamily } : {}),
						})),
					}
				: {}),
		})),
		pending: [
			...(j.loading ?? []).map((x) => ({ pid: x.pid, state: "loading" as const, version: x.revitVersion ?? null, note: x.note ?? `pid ${x.pid}: ielādējas` })),
			...(j.off ?? []).map((x) => ({ pid: x.pid, state: "off" as const, version: x.revitVersion ?? null, note: `pid ${x.pid}: MCP izslēgts (${x.reason ?? "lentē"})` })),
		],
		note: typeof j.note === "string" ? j.note : null,
	};
}

/** No Revit takes calls: say whether one is loading (the add-in then connects by itself, nothing to click), switched off by the user, or not running. */
export function noSessionMessage(pending: readonly PendingRevit[]): string {
	const loading = pending.filter((p) => p.state === "loading");
	if (loading.length) return `Revit vēl ielādējas (pid ${loading.map((p) => p.pid).join(", ")}). Spraudnis pieslēgsies pats, kad ielāde beigsies; nekas nav jāspiež.`;
	const off = pending.filter((p) => p.state === "off");
	if (off.length) return `Revit ir atvērts, bet tajā MCP ir izslēgts (${off.map((p) => p.note).join("; ")}). Ieslēdz to ar «Revit MCP Switch» cilnē Add-ins.`;
	return "Neviens Revit nav palaists. Atver modeli (Versijas → Revit vai Faili); spraudnis pieslēdzas pats, kad Revit ir ielādējies.";
}

export function parseRooms(text: string): RevitRoom[] {
	const j = json(text);
	fail(j, "Telpas");
	const rooms = (j.rooms ?? []) as { id: number; uniqueId: string; number: string; name: string; level: string; area: number; perimeter: number; unboundedHeight: number; phase?: string; department?: string; comments?: string }[];
	return rooms.map((r) => ({
		id: String(r.id),
		uniqueId: r.uniqueId,
		number: r.number ?? "",
		name: r.name ?? "",
		level: r.level ?? "",
		areaM2: Math.round(r.area * SQFT_TO_M2 * 100) / 100,
		perimeterM: Math.round(r.perimeter * FT_TO_MM) / 1000,
		heightMm: Math.round(r.unboundedHeight * FT_TO_MM),
		phase: r.phase ?? "",
		department: r.department ?? "",
		comments: r.comments ?? "",
	}));
}

export function parseLevels(text: string): RevitLevel[] {
	const j = json(text);
	fail(j, "Līmeņi");
	return ((j.levels ?? []) as { levelName: string; elevation: number; elementCount: number }[]).map((l) => ({ name: l.levelName, elevationMm: Math.round(l.elevation * FT_TO_MM) + 0, elements: l.elementCount })).sort((a, b) => a.elevationMm - b.elevationMm);
}

export const revitRead = {
	instances: async (r: RevitCaller) => parseInstances(await r.call("list_revit_instances", {})),
	rooms: async (r: RevitCaller) => parseRooms(await r.call("export_room_data", { includeUnplacedRooms: false, includeNotEnclosedRooms: false })),
	levels: async (r: RevitCaller) => parseLevels(await r.call("analyze_model_statistics", { includeDetailedTypes: false })),
};

/** The add-in's `agentWorking` in a get_dialog_state answer (the server prints the add-in's JSON, possibly wrapped): true or false, or null when it is not there (an add-in
 *  older than 2026-12-01, an error text). */
export function agentWorkingOf(text: string): boolean | null {
	const m = /"agentWorking"\s*:\s*(true|false)\b/.exec(text);
	return m ? m[1] === "true" : null;
}

/** Is Revit's thread of session `pid` doing an agent command right now? Asked on a connection that serves nothing else (get_dialog_state is answered on the add-in's
 *  socket thread, also while a popup blocks Revit). null = it cannot be said: the session could not be selected, the add-in has no such flag, or the call failed. */
export async function revitAgentWorking(r: RevitCaller, pid: number): Promise<boolean | null> {
	try {
		if (!(await selectSession(r, { pid }))) return null;
		return agentWorkingOf(await r.call("get_dialog_state", {}));
	} catch {
		return null;
	}
}

/** Chooses the agent's Revit session on this connection too. The server answers a choice it cannot make with plain text, not an error, and keeps its old session: only "Selected: …" counts. */
export async function selectSession(r: RevitCaller, choice: Record<string, unknown>): Promise<boolean> {
	return /^Selected:/.test((await r.call("select_revit_instance", choice)).trim());
}

/** The user's click on a room row selects that element in Revit (Select only: one short call). */
export async function revitSelect(r: RevitCaller, elementIds: number[]): Promise<void> {
	if (!elementIds.length || elementIds.some((x) => !Number.isInteger(x))) throw new Error("Nederīgs elementa id.");
	await r.call("operate_element", { data: { elementIds, action: "Select" } });
}

// ---- named code commands the app runs itself (their own snippets; agents may send their own code too since 2.23.0, working copy only) ----

/** Reply of send_code_to_revit, recorded from the live add-in on 2026-11-06:
 *  "Code execution successful!\nResult: {\"success\":true,\"result\":\"\\\"…\\\"\",\"errorMessage\":\"\"}" — the result is
 *  JSON-encoded once more inside. v1 expected {Success, Result} and never ran live. */
export function parseCodeResult(text: string): unknown {
	const t = text.trim();
	if (/^Code execution failed/i.test(t)) throw new Error(t);
	const i = t.indexOf("Result:");
	const env = JSON.parse((i >= 0 ? t.slice(i + 7) : t).trim()) as { success?: boolean; Success?: boolean; result?: unknown; Result?: unknown; errorMessage?: string; ErrorMessage?: string };
	const ok = env.success ?? env.Success;
	if (ok === false) throw new Error(env.errorMessage || env.ErrorMessage || "Revit kļūda");
	const r = env.result ?? env.Result;
	if (typeof r !== "string") return r ?? null;
	try {
		return JSON.parse(r);
	} catch {
		return r;
	}
}

export const SNIPPETS = {
	/** parameters: [elementId, areaM2 with a dot]. One room, one parameter. */
	setInvArea: `var e = document.GetElement(new ElementId(long.Parse((string)parameters[0])));
var p = e == null ? null : e.LookupParameter("INV Area");
if (p == null || p.IsReadOnly) return "no-param";
p.Set(UnitUtils.ConvertToInternalUnits(double.Parse((string)parameters[1], System.Globalization.CultureInfo.InvariantCulture), UnitTypeId.SquareMeters));
return "ok";`,
} as const;

export { writeInvArea, type InvAreaItem } from "./exports.js";
