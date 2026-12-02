// Revit exports into the output register (core/outputs.ts): the folder and the names come from the app, one PDF per sheet or view, and
// every file is recorded as the next version of its series. Used by the agent tools (revit_export_pdf, revit_export_ifc) and by the
// user's own export clicks. An export does not change the model; files are never written over.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { autoKey, freeName, nextCheckName, outputDir, recordBatch, safePart, stageFolder, type OutputPurpose, type Recorded } from "../core/outputs.js";
import type { ProjectStore } from "../core/store.js";
import type { RevitCaller } from "./client.js";
import { revitExport } from "./exports.js";
import { ifcFileName, sheetFileName } from "./sheet-names.js";

export interface ExportResult {
	dir: string;
	files: string[];
	recorded: Recorded[];
}

/** The file stem of one view: "<number>_<name>" for a sheet (the office rule, sheet-names.ts), the view's name otherwise. */
export function viewStem(v: { id: string; name: string; number: string | null }): string {
	if (v.number) {
		try {
			return sheetFileName(v.number, v.name);
		} catch {
			// a sheet without a usable number: its name
		}
	}
	return safePart(v.name, `skats_${v.id}`);
}

/** The stems of an export, made unique within it ("Plans", "Plans (2)"…): two views with one name must not overwrite each other. */
export function uniqueStems(views: { id: string; name: string; number: string | null }[]): string[] {
	const seen = new Map<string, number>();
	return views.map((v) => {
		const s = viewStem(v);
		const k = s.toLowerCase();
		const n = (seen.get(k) ?? 0) + 1;
		seen.set(k, n);
		return n === 1 ? s : `${s} (${n})`;
	});
}

/**
 * Exports views or sheets, one PDF each.
 *   set   → exports\<STAGE>\<YYMMDD>_<HHMM>\<name>\<number>_<sheet>.pdf, series "sheet:<file>" (a sheet chains across exports and deliveries)
 *   check → work\checks\<name>\<stem>_v<N>.pdf, series "check:<name>/<stem>"
 */
export async function exportViewsToOutputs(
	store: ProjectStore,
	r: RevitCaller,
	o: { viewIds: string[]; name: string; purpose: Exclude<OutputPurpose, "work">; stage?: string | null; note?: string; by?: string },
): Promise<ExportResult> {
	const found = await revitExport.viewNames(r, o.viewIds);
	const byId = new Map(found.map((v) => [v.id, v]));
	const missing = o.viewIds.filter((id) => !byId.has(id));
	if (missing.length) throw new Error(`Modelī nav skatu ar id ${missing.join(", ")}.`);
	const views = o.viewIds.map((id) => byId.get(id)!);
	const stems = uniqueStems(views);
	const stage = o.purpose === "set" ? stageFolder(store, o.stage) : undefined;
	const dir = outputDir(store, { purpose: o.purpose, stage, set: o.name, topic: o.name });
	const made: { abs: string; key: string; title: string }[] = [];
	// recorded in `finally`: when sheet 30 of 60 fails, the 29 made before it are still versions of their series
	const record = () =>
		recordBatch(
			store,
			made.map((m) => ({ abs: m.abs, info: { purpose: o.purpose, key: m.key, title: m.title, ...(stage ? { stage, set: o.name } : { topic: o.name }), note: o.note, filed: true, by: o.by } })),
		);
	try {
		for (let i = 0; i < views.length; i++) {
			let file: string;
			let key: string;
			if (o.purpose === "set") {
				file = freeName(dir, `${stems[i]}.pdf`);
				key = views[i].number ? `sheet:${stems[i].toLowerCase()}.pdf` : `view:${stems[i].toLowerCase()}.pdf`;
			} else {
				file = nextCheckName(dir, stems[i], "pdf").file;
				key = autoKey(store, file); // "check:<topic>/<name>.pdf": the same key a script's check file of this folder gets
			}
			const stem = file.slice(dir.length + 1).replace(/\.pdf$/i, "");
			try {
				await revitExport.exportPdf(r, dir, stem, [views[i].id]);
			} catch (e) {
				throw new Error(`${views[i].number ? `Lapa ${views[i].number}` : "Skats"} “${views[i].name}”: ${(e as Error).message} (eksportēti ${made.length} no ${views.length})`);
			}
			if (!existsSync(file)) {
				const near = readdirSync(dir).filter((n) => n.toLowerCase().startsWith(stem.toLowerCase().slice(0, 6)));
				throw new Error(`Revit neizveidoja ${file}${near.length ? ` (mapē ir: ${near.slice(0, 3).join(", ")})` : ""}. Eksportēti ${made.length} no ${views.length}.`);
			}
			made.push({ abs: file, key, title: stems[i] });
		}
	} catch (e) {
		record();
		throw e;
	}
	return { dir, files: made.map((m) => m.abs), recorded: record() };
}

/**
 * Exports the open model to IFC.
 *   set   → exports\<STAGE>\<YYMMDD>_<HHMM>\IFC\<BD>_<daļa>_<YYMMDD>.ifc, series "ifc:<daļa>"
 *   check → work\checks\<name>\<BD>_<daļa>_v<N>.ifc
 */
export async function exportIfcToOutput(
	store: ProjectStore,
	r: RevitCaller,
	o: { purpose: Exclude<OutputPurpose, "work">; part?: string; name?: string; stage?: string | null; note?: string; by?: string; version?: "IFC4" | "IFC2x3" },
): Promise<ExportResult> {
	const part = (o.part ?? "AR").trim() || "AR";
	const stage = o.purpose === "set" ? stageFolder(store, o.stage) : undefined;
	const topic = o.name ?? "IFC";
	const dir = outputDir(store, { purpose: o.purpose, stage, set: "IFC", topic });
	// local date, as the folder stamp: between 00:00 and 03:00 in Riga the UTC date is the day before
	const now = new Date();
	const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
	const file = o.purpose === "set" ? freeName(dir, ifcFileName(store.project.id, part, today)) : nextCheckName(dir, ifcFileName(store.project.id, part, today).replace(/_\d{6}\.ifc$/i, ""), "ifc").file;
	const name = file.slice(dir.length + 1);
	await revitExport.exportIfc(r, dir, name, o.version);
	if (!existsSync(join(dir, name))) throw new Error(`Revit neizveidoja ${name}`);
	const key = o.purpose === "set" ? `ifc:${part.toLowerCase()}` : autoKey(store, file);
	// the export stands even when the register cannot record it (a lock not free in time, a disk full while copying)
	const rec = recordBatch(store, [{ abs: file, info: { purpose: o.purpose, key, title: `${store.project.id} ${part} IFC`, ...(stage ? { stage, set: "IFC" } : { topic }), note: o.note, filed: true, by: o.by } }]);
	return { dir, files: [file], recorded: rec };
}
