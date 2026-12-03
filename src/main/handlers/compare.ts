// Comparisons for the preview: sheets (two PDFs: sources or files of the project) and models (two IFCs: project files or
// revisions). Refs: "src:<sourceId>", "rev:<revisionId>", or a path relative to the project folder.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { checkRead } from "../../core/guard.js";
import { outRefPath, saveSetFile } from "../../core/outputs.js";
import type { Registry } from "../../core/registry.js";
import type { ProjectStore } from "../../core/store.js";
import type { Handlers } from "../../shared/api.js";
import { sourceBytes } from "../../sources/bytes.js";
import { versionsBetween } from "../../core/versions.js";
import { findingOfTopic, findingsToBcf, pinsToBcf, readBcfFile } from "../../checks/bcf.js";
import { checkWrite } from "../../core/guard.js";
import { listModels } from "../../sources/models.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { diffIfc } from "../../sources/ifc-diff.js";
import { bimcraftStatus } from "../bimcraft-status.js";
import { pairPages, diffPages, readSheet } from "../../sources/sheets/vector-diff.js";
import { diffSheetsOffThread } from "../../sources/sheets/diff-run.js";
import { describeMatch, itemsFromPage, traceItem, type TraceModel } from "../../sources/sheets/trace.js";
import { withTraceModel } from "../../sources/ifc-trace-model.js";
import { insideBase } from "../../sources/tree.js";
import { rootDir } from "./files.js";
import type { FileRoot } from "../../shared/api.js";
import type { TraceItem, TraceRow, TraceView } from "../../shared/trace-types.js";

/** How many labelled changes one trace works through: each one looks at the model, and a sheet reissued whole has hundreds. */
const TRACE_MAX = 60;

type K = "sheets.bytes" | "sheets.diff" | "sheets.trace" | "models.diff" | "versions.between" | "bcf.export" | "bcf.exportPins" | "bcf.import" | "bimcraft.status";

export function refBytes(store: ProjectStore, ref: string, ext: RegExp): Uint8Array {
	if (ref.startsWith("src:")) return sourceBytes(store, ref.slice(4));
	if (ref.startsWith("blob:")) {
		if (!/^blob:[0-9a-f]{64}$/.test(ref)) throw new Error("Nederīga atsauce.");
		return new Uint8Array(readFileSync(join(store.dir, "blobs", `${ref.slice(5)}.pdf`)));
	}
	// a kept version of an output (core/outputs.ts): "out:<sha>.<ext>", only a name inside output-blobs
	if (ref.startsWith("out:")) {
		const p = outRefPath(store, ref);
		if (!ext.test(p)) throw new Error(`Nepareizs faila veids: ${ref}`);
		return new Uint8Array(readFileSync(p));
	}
	if (ref.startsWith("rev:")) {
		const r = store.read("revisions").find((x) => x.id === ref.slice(4));
		if (!r?.ifc) throw new Error(`Revīzijai ${ref.slice(4)} nav IFC.`);
		const g = checkRead(store.guard, join(store.dir, r.ifc));
		if (!g.ok) throw new Error(g.reason);
		return new Uint8Array(readFileSync(g.path));
	}
	if (ref.startsWith("file:")) {
		// the Faili tab's refs: "file:<root>:<path under that root>"
		const [, key, ...rest] = ref.split(":");
		const abs = insideBase(rootDir(store, key as FileRoot["key"]), rest.join(":"));
		if (!abs || !ext.test(abs)) throw new Error(`Nepareizs faila veids: ${ref}`);
		return new Uint8Array(readFileSync(abs));
	}
	const g = checkRead(store.guard, ref);
	if (!g.ok) throw new Error(g.reason);
	if (!ext.test(g.path)) throw new Error(`Nepareizs faila veids: ${ref}`);
	return new Uint8Array(readFileSync(g.path));
}

export function compareHandlers(d: { registry: Registry; bimcraftApp: string; openPath(p: string): Promise<string> }): Pick<Handlers, K> {
	return {
		"bcf.export": async (id, ids) => {
			const store = d.registry.store(id);
			const all = store.read("findings");
			const pick = ids ? all.filter((f) => ids.includes(f.id)) : all.filter((f) => f.state !== "closed");
			if (!pick.length) throw new Error("Nav atradumu eksportam.");
			const models = (await listModels(store.project.root)).filter((m) => !m.archived);
			const bytes = await findingsToBcf(d.bimcraftApp, pick, store.read("requirements"), models[0] ? { name: models[0].name } : null);
			// exports\<STAGE>\<YYMMDD>_<HHMM>\BCF\, a version of the findings BCF (core/outputs.ts)
			const out = saveSetFile(store, { set: "BCF", name: `${id}_atradumi`, ext: "bcf", bytes, by: "user", title: "Atradumi (BCF)" });
			store.log({ kind: "bcf.exported", by: "user", data: { topics: pick.length } });
			await d.openPath(dirname(out.path));
			return out.path;
		},
		"bcf.exportPins": async (id) => {
			const store = d.registry.store(id);
			const pins = store.read("pins").filter((p) => "elementGuid" in p.target);
			if (!pins.length) throw new Error("Nav piezīmju uz modeļa elementiem.");
			const bytes = await pinsToBcf(d.bimcraftApp, pins, null);
			const out = saveSetFile(store, { set: "BCF", name: `${id}_piezimes`, ext: "bcf", bytes, by: "user", title: "Piezīmes (BCF)" });
			store.log({ kind: "bcf.pinsExported", by: "user", data: { topics: pins.length } });
			await d.openPath(dirname(out.path));
			return out.path;
		},
		"bcf.import": async (id, file) => {
			const store = d.registry.store(id);
			if (!/\.bcf(zip)?$/i.test(file)) throw new Error("Tikai .bcf / .bcfzip.");
			const models = (await listModels(store.project.root)).filter((m) => !m.archived);
			const r = await readBcfFile(d.bimcraftApp, new Uint8Array(readFileSync(file)), models.map((m) => m.name));
			const incoming = r.topics.map((t) => findingOfTopic(t));
			store.update("findings", (all) => [...all.filter((f) => !incoming.some((x) => x.key === f.key)), ...incoming], { kind: "bcf.imported", by: "user", data: { topics: incoming.length } });
			return { topics: incoming.length, byDiscipline: r.byDiscipline, notes: r.notes };
		},
		"sheets.bytes": (id, ref) => refBytes(d.registry.store(id), ref, /\.pdf$/i),
		// in a worker thread (pdfjs and the diff of a large sheet take seconds: on this thread the whole app stood still), and
		// remembered by content, so the Lapu izmaiņas list and the compare tab share one run
		"sheets.diff": (id, a, b) => {
			const store = d.registry.store(id);
			return diffSheetsOffThread(refBytes(store, a, /\.pdf$/i), refBytes(store, b, /\.pdf$/i));
		},
		"sheets.trace": async (id, a, b, newIfc, oldIfc) => {
			const store = d.registry.store(id);
			const [pa, pb] = await Promise.all([readSheet(refBytes(store, a, /\.pdf$/i)), readSheet(refBytes(store, b, /\.pdf$/i))]);
			const items: { sheetNo: string | null; page: number; item: TraceItem }[] = [];
			const untraceable: TraceView["untraceable"] = [];
			for (const [x, y] of pairPages(pa, pb)) {
				const diff = diffPages(x, y);
				const r = itemsFromPage(diff, x, y, `${diff.sheetNo ?? `lpp${x.page}`}:`);
				for (const item of r.items) items.push({ sheetNo: diff.sheetNo, page: x.page, item });
				for (const u of r.untraceable) untraceable.push({ sheetNo: diff.sheetNo, ...u });
			}
			const cut = items.slice(0, TRACE_MAX);
			const newBytes = refBytes(store, newIfc, /\.ifc$/i);
			const oldBytes = oldIfc ? refBytes(store, oldIfc, /\.ifc$/i) : null;
			const run = (nw: TraceModel, old: TraceModel | null): TraceRow[] =>
				cut.map(({ sheetNo, page, item }) => {
					const r = traceItem(item, nw, old);
					return { sheetNo, page, item, tokens: r.tokens, matches: r.matches.map((m) => ({ ...m, lines: describeMatch(item, m) })) };
				});
			const rows = await withTraceModel(d.bimcraftApp, newBytes, "jaunais modelis", (nw) => (oldBytes ? withTraceModel(d.bimcraftApp, oldBytes, "vecais modelis", (old) => run(nw, old)) : run(nw, null)));
			store.log({ kind: "sheets.traced", by: "user", data: { items: cut.length, found: rows.filter((r) => r.matches.length).length } });
			return { rows, untraceable, total: items.length };
		},
		"versions.between": (id, from, to) => versionsBetween(d.registry.store(id), from, to),
		"bimcraft.status": () => bimcraftStatus(d.bimcraftApp),
		"models.diff": (id, a, b) => {
			const store = d.registry.store(id);
			return diffIfc(d.bimcraftApp, refBytes(store, a, /\.ifc$/i), refBytes(store, b, /\.ifc$/i));
		},
	};
}
