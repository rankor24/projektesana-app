// Worker thread that holds the Whisper model. Loading it takes seconds and up to a couple of GB of memory, and one transcription
// keeps a few CPU cores busy for seconds: none of that may happen in the main process, where it would freeze every window.
// The VoiceService (manager.ts) starts this worker on the first use and ends it after a quiet spell; the model stays loaded meanwhile.
// One request at a time (the service queues them); each is one message in, progress messages, one reply out.
import { parentPort } from "node:worker_threads";
import type { VoiceLang, VoiceModelId } from "../shared/voice-types.js";
import { VOICE_MODELS, loadTranscriber, type Transcriber } from "./whisper.js";

export type VoiceRequest =
	| { type: "load"; id: number; model: VoiceModelId; modelsDir: string; download: boolean; threads?: number }
	| { type: "transcribe"; id: number; model: VoiceModelId; modelsDir: string; lang: VoiceLang; pcm: Float32Array; threads?: number };

export type VoiceReply = { type: "progress"; id: number; loaded: number; total: number } | { type: "done"; id: number; text?: string } | { type: "error"; id: number; error: string };

let current: Transcriber | null = null;

async function ensure(model: VoiceModelId, modelsDir: string, download: boolean, threads: number | undefined, id: number): Promise<Transcriber> {
	if (current && current.model === model && !download) return current;
	if (current) {
		await current.dispose().catch(() => undefined);
		current = null;
	}
	current = await loadTranscriber(VOICE_MODELS[model], { modelsDir, download, threads, onProgress: (loaded, total) => parentPort!.postMessage({ type: "progress", id, loaded, total } satisfies VoiceReply) });
	return current;
}

parentPort!.on("message", async (r: VoiceRequest) => {
	try {
		if (r.type === "load") {
			await ensure(r.model, r.modelsDir, r.download, r.threads, r.id);
			parentPort!.postMessage({ type: "done", id: r.id } satisfies VoiceReply);
		} else {
			const t = await ensure(r.model, r.modelsDir, false, r.threads, r.id);
			parentPort!.postMessage({ type: "done", id: r.id, text: await t.transcribe(r.pcm, r.lang) } satisfies VoiceReply);
		}
	} catch (e) {
		parentPort!.postMessage({ type: "error", id: r.id, error: e instanceof Error ? e.message : String(e) } satisfies VoiceReply);
	}
});
