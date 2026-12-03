// Working copy and revisions (task 6.2). Read and cleaned from v1 src/main/loop/revision.ts: the agent edits a working copy
// (<name>_WORK.rvt in the project's data folder, never the office file); after each batch the user confirmed, a revision is
// captured: IFC, the room table, optional sheets PDF, a summary and the diff from the previous revision (BimCraft's
// compareModels by GlobalId). Changed from v1: data folder instead of .bv in the project, nonce on every Revit call,
// BimCraft's IFC diff instead of v1's line diff, revision ids from the stored list.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Revision } from "../core/model.js";
import { checkWrite } from "../core/guard.js";
import type { ProjectStore } from "../core/store.js";
import { diffIfc } from "../sources/ifc-diff.js";
import type { RevitCaller } from "./client.js";
import { revitRead } from "./commands.js";
import { revitExport, workName } from "./exports.js";
import { readLocalRevitInstances } from "./registry.js";
import { pickSession, type SessionPicker, type SessionPickInfo } from "./target.js";

export const workDir = (store: ProjectStore) => join(store.dir, "work");
/** The project's own families (2.27.0): copies of library families an agent inspected or changed, new families from a template. Never B:. */
export const familiesDir = (store: ProjectStore) => join(workDir(store), "families");

/** What the Revit MCP server is started with for a project (2.27.0): its create_family, create_column_family, find_family_files, open_document and
 *  family_code_sandboxed then put and find work files in the project's own folder, not in %TEMP% or Documents. Only folders the guard lets the app write. */
export function revitWorkEnv(store: ProjectStore): Record<string, string> {
	const work = workDir(store);
	const fam = familiesDir(store);
	if (!checkWrite(store.guard, work).ok || !checkWrite(store.guard, fam).ok) return {};
	return { REVIT_MCP_WORK_DIR: work, REVIT_MCP_FAMILIES_DIR: fam };
}

/** The same, from a tools server's or run's project ids; {} without a project (or one that cannot be loaded). */
export function revitWorkEnvFor(projectsDir: string | undefined | null, projectId: string | undefined | null, load: (dir: string, id: string) => ProjectStore): Record<string, string> {
	if (!projectsDir || !projectId) return {};
	try {
		return revitWorkEnv(load(projectsDir, projectId));
	} catch {
		return {};
	}
}

/** "Durvis 900.rfa" → "Durvis 900.rfa", any character a file name cannot hold replaced; for the family copy of revit_save_copy. */
export function familyCopyName(title: string): string {
	const base = title.replace(/\.rfa$/i, "").replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_").trim() || "family";
	return `${base}.rfa`;
}
export const revisionDir = (store: ProjectStore, id: string) => join(store.dir, "revisions", id);

export function nextRevisionId(existing: Revision[]): string {
	const n = existing.map((r) => Number(/^r(\d+)$/.exec(r.id)?.[1] ?? 0));
	return `r${(n.length ? Math.max(...n) : 0) + 1}`;
}

const norm = (p: string) => resolve(p).toLowerCase();

/** Is the active Revit document this project's working copy? */
export function isWorkCopy(store: ProjectStore, docPath: string): boolean {
	return !!docPath && /_WORK\.rvt$/i.test(docPath) && norm(docPath).startsWith(norm(workDir(store)));
}

/** The session of a project's Revit work (target.ts): the agent's own choice while it runs, else the one session whose active document is this project's working copy
 *  (or, with `alsoTarget`, the open model the user allowed: revit/open-model.ts). */
export const projectSession = (store: ProjectStore, choice: Record<string, unknown> | null = null, onPick?: (pid: number, info?: SessionPickInfo) => void, alsoTarget?: (path: string) => boolean): SessionPicker =>
	pickSession(() => ({ choice, isWork: (path) => isWorkCopy(store, path) || alsoTarget?.(path) === true }), onPick, { local: readLocalRevitInstances });

/** Runs a write of the app's own into the Revit model (INV Area into rooms) only when the session's active document is this project's working copy. The agents'
 *  batches have the same check in the gate; this one is for calls of the app itself, which Auto mode may approve without the user (app_confirm
 *  rooms.writeInvArea: the 2026-11-30 re-review found it wrote into whatever model was active, an office one included). */
export async function onWorkCopy<T>(store: ProjectStore, revit: RevitCaller, fn: (r: RevitCaller) => Promise<T>): Promise<T> {
	const doc = await revitExport.docInfo(revit);
	if (!isWorkCopy(store, doc.path))
		throw new Error(`Revit izmaiņa NAV izpildīta: aktīvais dokuments «${doc.title}» nav šī projekta darba kopija. Lietotne Revit modeli maina tikai darba kopijā (Versijas → Revit → Darba kopija); biroja failā nerakstīs.`);
	return fn(revit);
}

/** Saves the open document as the working copy in the data folder (the user's click). The office file stays as it was. A family document (.rfa, 2.27.0)
 *  is saved as <project>\work\families\<name>.rfa instead (its tab then shows that copy; the library file on B: is not written). */
export async function makeWorkCopy(store: ProjectStore, revit: RevitCaller, by: "user" | "agent" = "user"): Promise<string> {
	const doc = await revitExport.docInfo(revit);
	if (doc.isFamily || /\.rfa$/i.test(doc.path || doc.title)) return makeFamilyCopy(store, revit, doc);
	if (isWorkCopy(store, doc.path)) return doc.path;
	if (doc.path && /[\\/]projects[\\/][^\\/]+[\\/]work[\\/][^\\/]+_WORK\.rvt$/i.test(doc.path)) {
		throw new Error(`Aktīvais dokuments «${doc.title}» ir cita projekta darba kopija (${doc.path}). Pārslēdzies uz šī projekta modeli vai atver tā darba kopiju; cita projekta modeli nekad nesaglabā šī projekta mapē.`);
	}
	// 2.34.0: an agent never copies a workshared model (it once detached the user's central to make one). Only the user's click does; otherwise the agent
	// works in the open model itself, once the user allows it (revit/open-model.ts)
	if (by === "agent" && doc.isWorkshared)
		throw new Error(`«${doc.title}» ir koplietojams (workshared) modelis: aģents no tā darba kopiju neveido. Maini atvērto modeli tieši (lietotne prasīs lietotāja atļauju, un modelis netiks ne saglabāts, ne sinhronizēts), vai lūdz lietotāju: Versijas → Revit → Darba kopija.`);
	mkdirSync(workDir(store), { recursive: true });
	const target = join(workDir(store), workName(doc.title));
	if (existsSync(target)) throw new Error(`Darba kopija jau ir: ${target}. Atver to Revit un turpini tajā.`);
	const path = await revitExport.saveAsWork(revit, target);
	store.log({ kind: "revit.workCopy", by, data: { from: doc.title, to: target } });
	return path;
}

async function makeFamilyCopy(store: ProjectStore, revit: RevitCaller, doc: { title: string; path: string }): Promise<string> {
	const dir = familiesDir(store);
	if (doc.path && norm(doc.path).startsWith(norm(dir) + "\\")) return doc.path;
	const g = checkWrite(store.guard, dir);
	if (!g.ok) throw new Error(g.reason);
	mkdirSync(dir, { recursive: true });
	const target = join(dir, familyCopyName(doc.title));
	if (existsSync(target)) throw new Error(`Saimes kopija jau ir: ${target}. Strādā tajā (revit_family_edit ar source: file un šo ceļu), vai atver to Revit.`);
	const path = await revitExport.saveAsWork(revit, target);
	store.log({ kind: "revit.familyCopy", by: "user", data: { from: doc.title, to: target } });
	return path;
}

export interface CaptureOptions {
	trigger: Revision["trigger"];
	summary: string;
	/** sheet view ids to export into sheets.pdf; empty = no sheets */
	sheetIds?: string[];
	/** BimCraft's app folder (IFC diff) */
	bimcraftApp: string;
}

/** Exports everything the user reviews; throws on the first failure, nothing half-written is stored as a revision. */
export async function captureRevision(store: ProjectStore, revit: RevitCaller, o: CaptureOptions): Promise<Revision> {
	const doc = await revitExport.docInfo(revit);
	if (!isWorkCopy(store, doc.path)) throw new Error(`Aktīvais Revit dokuments nav šī projekta darba kopija (${doc.title}). Revīziju nefiksē.`);
	const all = store.read("revisions");
	const id = nextRevisionId(all);
	const dir = revisionDir(store, id);
	mkdirSync(dir, { recursive: true });
	await revitExport.exportIfc(revit, dir, "model.ifc");
	if (!existsSync(join(dir, "model.ifc"))) throw new Error(`Revit neizveidoja model.ifc mapē ${dir}.`);
	const rooms = await revitRead.rooms(revit);
	writeFileSync(join(dir, "rooms.json"), JSON.stringify(rooms, null, 1), "utf8");
	const sheets: string[] = [];
	if (o.sheetIds?.length) {
		await revitExport.exportPdf(revit, dir, "sheets", o.sheetIds);
		if (!existsSync(join(dir, "sheets.pdf"))) throw new Error(`Revit neizveidoja sheets.pdf mapē ${dir}.`);
		sheets.push(`revisions/${id}/sheets.pdf`);
	}
	const prev = [...all].reverse().find((r) => r.ifc);
	let diffFromPrev: Revision["diffFromPrev"] = null;
	if (prev?.ifc && existsSync(join(store.dir, prev.ifc))) {
		const d = await diffIfc(o.bimcraftApp, new Uint8Array(readFileSync(join(store.dir, prev.ifc))), new Uint8Array(readFileSync(join(dir, "model.ifc"))));
		writeFileSync(join(dir, "diff.json"), JSON.stringify({ against: prev.id, ...d }, null, 1), "utf8");
		diffFromPrev = { added: d.added.length, removed: d.removed.length, changed: d.changed.length };
	}
	const rev: Revision = { id, at: new Date().toISOString(), trigger: o.trigger, ifc: `revisions/${id}/model.ifc`, sheets, roomTable: `revisions/${id}/rooms.json`, summary: o.summary, diffFromPrev };
	store.write("revisions", [...all, rev], { kind: "revision.created", by: "app", data: { id, prev: prev?.id ?? null } });
	return rev;
}

/** The difference between two revision IFCs as counts (for the summary line). */
export async function revisionDiff(bimcraftApp: string, prevIfc: Uint8Array, ifc: Uint8Array): Promise<NonNullable<Revision["diffFromPrev"]>> {
	const d = await diffIfc(bimcraftApp, prevIfc, ifc);
	return { added: d.added.length, removed: d.removed.length, changed: d.changed.length };
}
