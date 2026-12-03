// Runs the sheet diff in a worker thread and remembers the last few answers: the Lapu izmaiņas list and the compare tab ask
// for the same pair one after the other, and turning back to a pair should not read both PDFs again.
import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import type { SheetDiffRow } from "../../shared/api.js";
import type { DiffMessage } from "./diff-worker.js";

/** The worker file next to this one: .ts under tsx (tests), .js in the built app. */
const workerUrl = () => new URL(import.meta.url.endsWith(".ts") ? "./diff-worker.ts" : "./diff-worker.js", import.meta.url);

const KEEP = 6;
const cache = new Map<string, Promise<SheetDiffRow[]>>();

const sha = (b: Uint8Array) => createHash("sha1").update(b).digest("hex");

function run(a: Uint8Array, b: Uint8Array): Promise<SheetDiffRow[]> {
	return new Promise((resolve, reject) => {
		const w = new Worker(workerUrl(), { workerData: { a, b } });
		let answered = false;
		w.on("message", (m: DiffMessage) => {
			answered = true;
			void w.terminate();
			if (m.type === "rows") resolve(m.rows);
			else reject(new Error(m.message));
		});
		w.on("error", (e) => ((answered = true), reject(e)));
		w.on("exit", (code) => !answered && reject(new Error(`Lapu salīdzināšana apstājās (kods ${code}).`)));
	});
}

/** The diff of two PDFs (by content, so a file saved again under the same name is diffed again). */
export function diffSheetsOffThread(a: Uint8Array, b: Uint8Array): Promise<SheetDiffRow[]> {
	const key = `${sha(a)}|${sha(b)}`;
	const hit = cache.get(key);
	if (hit) {
		// most recently used last
		cache.delete(key);
		cache.set(key, hit);
		return hit;
	}
	const p = run(a, b);
	cache.set(key, p);
	// a failed diff is not remembered: the next ask tries again
	p.catch(() => cache.get(key) === p && cache.delete(key));
	while (cache.size > KEEP) cache.delete(cache.keys().next().value!);
	return p;
}
