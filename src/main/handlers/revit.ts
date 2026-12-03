// Revit read state for the panels: connection status and the open model's rooms.
import { bundledRevitDir, defaultServerJs, localAppDataDir, type RevitCaller, type RevitClient } from "../../revit/client.js";
import { addinStatus, installAddins } from "../../revit/addin-install.js";
import { noSessionMessage, revitRead, revitSelect, writeInvArea } from "../../revit/commands.js";
import type { Registry } from "../../core/registry.js";
import { compareRooms, normNo } from "../../checks/checks/rooms.js";
import { inventoryTables } from "../../sources/room-table.js";
import type { Handlers } from "../../shared/api.js";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { revitExport } from "../../revit/exports.js";
import { exportIfcToOutput, exportViewsToOutputs } from "../../revit/output-export.js";
import { outRefPath } from "../../core/outputs.js";
import { captureRevision, makeWorkCopy, onWorkCopy, projectSession } from "../../revit/revision.js";
import { TASKS } from "../../agent/tasks.js";
import { OpenModelLeases } from "../../revit/open-model.js";
import { join } from "node:path";
import { checkRead } from "../../core/guard.js";
import { listProjectFiles, projectModels } from "../../sources/models.js";
import { drawingSets, isRevitBackup, openRevitMatch } from "../../shared/drawing-sets.js";
import { sourceBytes } from "../../sources/bytes.js";
import { insideBase } from "../../sources/tree.js";
import { rootDir } from "./files.js";
import type { FileRoot } from "../../shared/api.js";

type K = "revit.openModels" | "revit.openModelOff" | "revit.views" | "revit.exportView" | "revit.exportIfc" | "revit.workCopy" | "revisions.capture" | "tasks.list" | "models.list" | "sheets.sets" | "revit.files" | "models.bytes" | "revisions.list" | "revisions.ifc" | "revit.status" | "revit.addins" | "revit.installAddins" | "revit.rooms" | "revit.select" | "rooms.compare" | "rooms.invAreaPlan" | "rooms.writeInvArea";

export function revitHandlers(d: { revit: RevitClient; registry: Registry; bimcraftApp: string; openPath(p: string): Promise<string>; openModels?: OpenModelLeases }): Pick<Handlers, K> {
	const openModels = d.openModels ?? new OpenModelLeases();
	const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
	/** A project's own Revit work: with several sessions open it goes to the one whose active document is this project's working copy (or the open model the user
	 *  allowed, revit/open-model.ts), for every call inside `fn`. */
	const inProject = <T>(id: string, fn: (r: RevitCaller) => Promise<T>): Promise<T> => d.revit.session(fn, projectSession(d.registry.store(id), null, undefined, (p) => openModels.coversPath(id, p)));
	return {
		"tasks.list": () => TASKS,
		"revit.openModels": () => {
			openModels.prune();
			return openModels.list();
		},
		"revit.openModelOff": (projectId) => {
			const had = openModels.revoke(projectId);
			if (had) d.registry.store(projectId).log({ kind: "revit.openModelOff", by: "user" });
			return had;
		},
		"revit.views": () => revitExport.listViews(d.revit),
		// the user's own exports go through the output register too (core/outputs.ts): exports\<STAGE>\<YYMMDD>_<HHMM>\<set>\, one PDF per view, each a version of its series
		"revit.exportView": async (id, viewId, name) => {
			const store = d.registry.store(id);
			const r = await inProject(id, (rv) => exportViewsToOutputs(store, rv, { viewIds: [viewId], name: name || "Skats", purpose: "set", by: "user" }));
			store.log({ kind: "revit.exported", by: "user", data: { kind: "pdf", viewId } });
			await d.openPath(r.files[0]);
			return r.files[0];
		},
		"revit.exportIfc": async (id) => {
			const store = d.registry.store(id);
			const r = await inProject(id, (rv) => exportIfcToOutput(store, rv, { purpose: "set", by: "user" }));
			store.log({ kind: "revit.exported", by: "user", data: { kind: "ifc" } });
			return r.files[0];
		},
		"revit.workCopy": (id) => inProject(id, (r) => makeWorkCopy(d.registry.store(id), r)),
		"revisions.capture": (id, summary, sheetIds) => inProject(id, (r) => captureRevision(d.registry.store(id), r, { trigger: "manualSave", summary, sheetIds, bimcraftApp: d.bimcraftApp })),
		"models.list": (id) => projectModels(d.registry.store(id)),
		"sheets.sets": async (id) => drawingSets(await listProjectFiles(d.registry.store(id).project.root, [".pdf", ".dwg"])),
		"revit.files": async (id) => {
			const root = d.registry.store(id).project.root;
			const all = await listProjectFiles(root, [".rvt"]);
			const files = all.filter((f) => !isRevitBackup(f.name));
			// the open document's full path (Revit's PathName), so the file is known by where it is, not guessed from its title
			let open = null;
			let message: string | null = null;
			if (!d.revit.where()) message = "Revit MCP serveris nav atrasts (Iestatījumi → Integrācijas).";
			else
				try {
					const doc = await revitExport.docInfo(d.revit);
					const m = openRevitMatch(files, root, doc);
					open = { title: doc.title, path: doc.path, rel: m?.rel ?? null, by: m?.by ?? null };
				} catch (e) {
					message = (e as Error).message;
				}
			return { files, backups: all.length - files.length, open, message };
		},
		"models.bytes": (id, rel) => {
			const store = d.registry.store(id);
			if (rel.startsWith("src:")) {
				// an .ifc the scan registered as a source (Avoti): the same bytes the source reader serves
				const s = store.read("sources").find((x) => x.id === rel.slice(4));
				const name = s?.container?.inner ?? s?.paths.find((p) => !p.includes("::")) ?? s?.paths[0]?.split("::")[1] ?? "";
				if (!/\.ifc$/i.test(name)) throw new Error("Tikai IFC faili.");
				return sourceBytes(store, rel.slice(4));
			}
			// a kept IFC version of an output (core/outputs.ts): Versijas compares two of them
			if (rel.startsWith("out:")) {
				const p = outRefPath(store, rel);
				if (!/\.ifc$/i.test(p)) throw new Error("Tikai IFC faili.");
				return new Uint8Array(readFileSync(p));
			}
			if (rel.startsWith("file:")) {
				// the Faili tab: "file:<root>:<path under that root>" (office folder, staging, project data)
				const [, key, ...rest] = rel.split(":");
				const abs = insideBase(rootDir(store, key as FileRoot["key"]), rest.join(":"));
				if (!abs || !/\.ifc$/i.test(abs)) throw new Error("Tikai IFC faili projekta mapēs.");
				return new Uint8Array(readFileSync(abs));
			}
			const g = checkRead(store.guard, rel);
			if (!g.ok) throw new Error(g.reason);
			if (!/\.ifc$/i.test(g.path)) throw new Error("Tikai IFC faili.");
			return new Uint8Array(readFileSync(g.path));
		},
		"revisions.list": (id) => d.registry.store(id).read("revisions"),
		"revisions.ifc": (id, revisionId) => {
			const store = d.registry.store(id);
			const r = store.read("revisions").find((x) => x.id === revisionId);
			if (!r?.ifc) throw new Error(`Revīzijai ${revisionId} nav IFC.`);
			const g = checkRead(store.guard, join(store.dir, r.ifc));
			if (!g.ok) throw new Error(g.reason);
			return new Uint8Array(readFileSync(g.path));
		},
		"revit.addins": async () => addinStatus(bundledRevitDir()),
		"revit.installAddins": async (years) => installAddins(bundledRevitDir(), years, join(localAppDataDir(), "Projektesana", "revit-backups", stamp())),
		"revit.status": async () => {
			const w = d.revit.where();
			if (!w) return { state: "nav konfigurēts", document: null, activeView: null, version: null, server: null, message: `Revit MCP serveris nav atrasts: ne Iestatījumos norādītajā ceļā, ne standarta instalācijā (pārbaudīts: ${defaultServerJs()}), ne lietotnes mapē (${bundledRevitDir() ?? "nav iekļauts šajā versijā"}).` };
			const server = { serverJs: w.serverJs, node: w.node, source: w.source ?? "iestatījumi" } as const;
			try {
				const r = await revitRead.instances(d.revit);
				const i = r.instances.find((x) => x.pid === r.selectedPid) ?? r.instances[0];
				if (!i) return { state: "nav savienojuma", document: null, activeView: null, version: null, server, message: noSessionMessage(r.pending) };
				return { state: "savienots", document: i.document, activeView: i.activeView, version: i.version, server };
			} catch (e) {
				return { state: "nav savienojuma", document: null, activeView: null, version: null, server, message: (e as Error).message };
			}
		},
		"revit.rooms": async () => (await revitRead.rooms(d.revit)).map((r) => ({ id: r.id, uniqueId: r.uniqueId, number: r.number, name: r.name, level: r.level, areaM2: r.areaM2, phase: r.phase })),
		"revit.select": (ids) => revitSelect(d.revit, ids),
		"rooms.invAreaPlan": async (id) => {
			const tables = await inventoryTables(d.registry.store(id));
			const inv = new Map(tables.flatMap((t) => t.table.rows).map((r) => [normNo(r.no), r]));
			const model = await inProject(id, (r) => revitRead.rooms(r));
			// only rooms whose number is in the inventory; the value is the inventory area as written there
			return model.filter((m) => inv.has(normNo(m.number))).map((m) => ({ elementId: Number(m.id), number: m.number, name: m.name, areaM2: inv.get(normNo(m.number))!.area }));
		},
		"rooms.writeInvArea": async (id, items) => {
			const store = d.registry.store(id);
			// the working copy only, like every agent change: Auto mode may approve this call without the user (the 2026-11-30 re-review)
			const r = await inProject(id, (revit) => onWorkCopy(store, revit, (w) => writeInvArea(w, items)));
			store.log({ kind: "revit.invArea.written", by: "user", data: { written: r.written, noParam: r.noParam.length } });
			return r;
		},
		"rooms.compare": async (id) => {
			const tables = await inventoryTables(d.registry.store(id));
			const inv = tables.flatMap((t) => t.table.rows.map((r) => ({ floor: r.floor, no: r.no, name: r.name, area: r.area })));
			if (!inv.length) return { state: "nav inventarizācijas", inventory: 0, model: 0, matched: 0, diffs: [] };
			let model;
			try {
				model = (await inProject(id, (r) => revitRead.rooms(r))).map((r) => ({ number: r.number, name: r.name, level: r.level, area: r.areaM2, id: r.id }));
			} catch (e) {
				return { state: "nav savienojuma", message: (e as Error).message, inventory: inv.length, model: 0, matched: 0, diffs: [] };
			}
			const c = compareRooms(inv, model);
			return { state: "ok", inventory: inv.length, model: model.length, matched: c.matched, diffs: c.diffs };
		},
	};
}
