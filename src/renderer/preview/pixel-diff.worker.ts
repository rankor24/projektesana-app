// Web worker: the pixel diff of two rendered sheets (an A1 sheet is ~10 million pixels per page), off the window's thread.
// The diff goes back transferred, not copied.
import { diffPixels } from "./pixel-diff-core";

self.onmessage = (e: MessageEvent<{ width: number; height: number; a: Uint8ClampedArray; b: Uint8ClampedArray }>) => {
	const { width, height, a, b } = e.data;
	try {
		const { data, zones } = diffPixels(width, height, a, b);
		(self as unknown as Worker).postMessage({ ok: true, data, zones }, [data.buffer as ArrayBuffer]);
	} catch (err) {
		(self as unknown as Worker).postMessage({ ok: false, message: (err as Error).message });
	}
};
