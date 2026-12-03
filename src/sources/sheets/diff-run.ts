// Runs the sheet diff in a worker thread and remembers the last few answers: the Lapu izmaiņas list and the compare tab ask
// for the same pair one after the other, and turning back to a pair should not read both PDFs again.
import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import type { SheetDiffRow } from "../../shared/api.js";
import type { DiffJob, DiffMessage, TraceItems } from "./diff-worker.js";

/** The worker file next to this one: .ts under tsx (tests), .js in the built app. */
const workerUrl = () => new URL(import.meta.url.endsWith(".ts") ? "./diff-worker.ts" : "./diff-worker.js", import.meta.url);

const KEEP = 6;
/** A sheet set that takes longer than this is stuck (a broken PDF can hang pdfjs): the worker is stopped and the ask fails. */
export const DIFF_TIMEOUT_MS = 180_000;
const cache = new Map<string, Promise<unknown>>();

const sha = (b: Uint8Array) => createHash("sha1").update(b).digest("hex");

function run<T>(job: DiffJob, a: Uint8Array, b: Uint8Array, timeoutMs: number): Promise<T> {
	return new Promise((resolve, reject) => {
		const w = new Worker(workerUrl(), { workerData: { job, a, b } });
		let settled = false;
		const done = (f: () => void) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			void w.terminate();
			f();
		};
		const timer = setTimeout(() => done(() => reject(new Error(`Lapu salīdzināšana nepabeidzās ${Math.round(timeoutMs / 1000)} s laikā.`))), timeoutMs);
		w.on("message", (m: DiffMessage) =>
			done(() => {
				if (m.type === "rows") resolve(m.rows as T);
				else if (m.type === "trace") resolve(m.trace as T);
				else reject(new Error(m.message));
			}),
		);
		w.on("error", (e) => done(() => reject(e)));
		w.on("exit", (code) => done(() => reject(new Error(`Lapu salīdzināšana apstājās (kods ${code}).`))));
	});
}

function cached<T>(job: DiffJob, a: Uint8Array, b: Uint8Array, timeoutMs: number): Promise<T> {
	const key = `${job}|${sha(a)}|${sha(b)}`;
	const hit = cache.get(key) as Promise<T> | undefined;
	if (hit) {
		// most recently used last
		cache.delete(key);
		cache.set(key, hit);
		return hit;
	}
	const p = run<T>(job, a, b, timeoutMs);
	cache.set(key, p);
	// a failed diff is not remembered: the next ask tries again
	p.catch(() => cache.get(key) === p && cache.delete(key));
	while (cache.size > KEEP) cache.delete(cache.keys().next().value!);
	return p;
}

/** The compare list of two PDFs (by content, so a file saved again under the same name is diffed again). */
export function diffSheetsOffThread(a: Uint8Array, b: Uint8Array, timeoutMs = DIFF_TIMEOUT_MS): Promise<SheetDiffRow[]> {
	return cached<SheetDiffRow[]>("rows", a, b, timeoutMs);
}

/** The labelled changes of two PDFs for a trace in the model, read and diffed off the main thread. */
export function traceItemsOffThread(a: Uint8Array, b: Uint8Array, timeoutMs = DIFF_TIMEOUT_MS): Promise<TraceItems> {
	return cached<TraceItems>("trace", a, b, timeoutMs);
}
