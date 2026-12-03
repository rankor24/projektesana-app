// Worker thread: reads two issues of a sheet set (pdfjs) and diffs their vectors. pdfjs and the diff run here, not on the app's
// main thread: a large sheet takes seconds, and on the main thread every window of the app stood still meanwhile.
import { parentPort, workerData } from "node:worker_threads";
import type { SheetDiffRow } from "../../shared/api.js";
import { readSheet, sheetRows } from "./vector-diff.js";

export type DiffMessage = { type: "rows"; rows: SheetDiffRow[] } | { type: "error"; message: string };

const { a, b } = workerData as { a: Uint8Array; b: Uint8Array };
try {
	const [pa, pb] = await Promise.all([readSheet(a), readSheet(b)]);
	parentPort!.postMessage({ type: "rows", rows: sheetRows(pa, pb) } satisfies DiffMessage);
} catch (e) {
	parentPort!.postMessage({ type: "error", message: (e as Error).message } satisfies DiffMessage);
}
