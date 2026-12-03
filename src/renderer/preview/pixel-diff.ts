// Pixel diff of two rendered sheets (the loop is pixel-diff-core.ts). B is drawn onto A's frame before the compare (see
// SheetCompare), so a re-plotted sheet does not light up everywhere. It runs in a web worker: on the window's thread the
// loop over two A1 pages stalled the whole window for a moment on every sheet.
import { tr } from "../i18n";
import { diffPixels, type DiffZone } from "./pixel-diff-core";

export type { DiffZone } from "./pixel-diff-core";

export function computeDiff(a: ImageData, b: ImageData, threshold = 240): { diff: ImageData; zones: DiffZone[] } {
	if (a.width !== b.width || a.height !== b.height) throw new Error(tr("Izmēri nesakrīt: {aw}×{ah} pret {bw}×{bh}", { aw: a.width, ah: a.height, bw: b.width, bh: b.height }));
	const { data, zones } = diffPixels(a.width, a.height, a.data, b.data, threshold);
	return { diff: new ImageData(data as Uint8ClampedArray<ArrayBuffer>, a.width, a.height), zones };
}

/**
 * The same, in a web worker. The pixels go to the worker as copies (A and B stay here for the A | B view and for the inline
 * fallback); the diff comes back transferred. If the worker cannot start or fails, the diff runs here.
 */
export function computeDiffOffThread(a: ImageData, b: ImageData): Promise<{ diff: ImageData; zones: DiffZone[] }> {
	const inline = () => Promise.resolve().then(() => computeDiff(a, b));
	if (a.width !== b.width || a.height !== b.height) return inline();
	let w: Worker;
	try {
		w = new Worker(new URL("./pixel-diff.worker.ts", import.meta.url), { type: "module" });
	} catch {
		return inline();
	}
	return new Promise((resolve, reject) => {
		w.onmessage = (e: MessageEvent<{ ok: true; data: Uint8ClampedArray<ArrayBuffer>; zones: DiffZone[] } | { ok: false; message: string }>) => {
			w.terminate();
			const m = e.data;
			if (m.ok) resolve({ diff: new ImageData(m.data, a.width, a.height), zones: m.zones });
			else inline().then(resolve, reject);
		};
		w.onerror = (ev) => {
			ev.preventDefault();
			w.terminate();
			inline().then(resolve, reject);
		};
		w.postMessage({ width: a.width, height: a.height, a: a.data, b: b.data });
	});
}
