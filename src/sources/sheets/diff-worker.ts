// Worker thread: reads two issues of a sheet set (pdfjs) and diffs their vectors. pdfjs and the diff run here, not on the app's
// main thread: a large sheet takes seconds, and on the main thread every window of the app stood still meanwhile.
// Two jobs: "rows" (the compare list, sheets.diff) and "trace" (the labelled changes to look up in a model, sheets.trace).
import { parentPort, workerData } from "node:worker_threads";
import type { SheetDiffRow } from "../../shared/api.js";
import type { TraceItem, TraceView } from "../../shared/trace-types.js";
import { diffPages, pairPages, readSheet, sheetRows } from "./vector-diff.js";
import { itemsFromPage } from "./trace.js";

export interface TraceItems {
	items: { sheetNo: string | null; page: number; item: TraceItem }[];
	untraceable: TraceView["untraceable"];
}
export type DiffJob = "rows" | "trace";
export type DiffMessage = { type: "rows"; rows: SheetDiffRow[] } | { type: "trace"; trace: TraceItems } | { type: "error"; message: string };

const { job, a, b } = workerData as { job: DiffJob; a: Uint8Array; b: Uint8Array };
try {
	const [pa, pb] = await Promise.all([readSheet(a), readSheet(b)]);
	if (job === "rows") parentPort!.postMessage({ type: "rows", rows: sheetRows(pa, pb) } satisfies DiffMessage);
	else {
		const out: TraceItems = { items: [], untraceable: [] };
		for (const [x, y] of pairPages(pa, pb)) {
			const diff = diffPages(x, y);
			const r = itemsFromPage(diff, x, y, `${diff.sheetNo ?? `lpp${x.page}`}:`);
			for (const item of r.items) out.items.push({ sheetNo: diff.sheetNo, page: x.page, item });
			for (const u of r.untraceable) out.untraceable.push({ sheetNo: diff.sheetNo, ...u });
		}
		parentPort!.postMessage({ type: "trace", trace: out } satisfies DiffMessage);
	}
} catch (e) {
	parentPort!.postMessage({ type: "error", message: (e as Error).message } satisfies DiffMessage);
}
