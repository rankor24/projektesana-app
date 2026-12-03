// Speech to text for the agent chat's microphone button: Whisper, run on the user's own CPU through transformers.js (ONNX Runtime),
// the same library and the same models folder as the search index (src/search/embedder.ts). No sound ever goes to a server.
// The model files are NOT in the installer: they are fetched once from Hugging Face into <appDir>\models\ when the user presses
// «Lejupielādēt» under the microphone, with progress; after that they load from there with remote access off. A marker file
// records that a download finished, so a half-fetched model is not mistaken for a ready one.
//
// Two models, the user picks (Whisper's Latvian is much better in the large models than in the small ones; the small one is quicker):
//   turbo  onnx-community/whisper-large-v3-turbo  encoder q8 (645 MB) + decoder q4 (334 MB)  ≈ 980 MB   MIT
//   small  onnx-community/whisper-small           encoder q8  (92 MB) + decoder q8 (157 MB)  ≈ 250 MB   MIT
// (file sizes read from the Hugging Face file list of both repositories, 2026-12-03). Measured through VoiceService on an 8-core
// office PC, an 11 s English clip (Xenova/transformers.js-docs jfk.wav), model already loaded: Small 8.4 s, Turbo 21–27 s, both
// word-for-word right. Whisper pads every window to 30 s, so a short message costs nearly as much as an 11 s one. Latvian not measured. The turbo encoder's fp32 file is 2.5 GB and its
// fp16 1.3 GB, too big for a download on first use; q8 keeps the encoder at 8 bits, the decoder (4 layers in turbo) takes q4.
//
// Language must be given. transformers.js 4.3 has no Whisper language detection: without `language` it writes a warning and
// transcribes as English (models/whisper/modeling_whisper.js, "TODO: Implement language detection"), which turns Latvian speech
// into an English paraphrase. So the language is a setting (lv / en / ru), never "auto".
//
// Written against transformers.js 4.3.2 as installed: pipeline("automatic-speech-recognition", …) with cache_dir, local_files_only,
// dtype per file, session_options (pipelines.js), the progress callback's "progress_total" (utils/core.js DefaultProgressCallback),
// and the Whisper call options language / task / chunk_length_s / stride_length_s (pipelines/automatic-speech-recognition.js).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { VoiceLang, VoiceModelId } from "../shared/voice-types.js";

export interface VoiceModelSpec {
	id: VoiceModelId;
	repo: string;
	label: string;
	approxMB: number;
	/** weight file per ONNX part (q8 → *_quantized.onnx, q4 → *_q4.onnx) */
	dtype: { encoder_model: "q8" | "q4"; decoder_model_merged: "q8" | "q4" };
	license: string;
}

export const VOICE_MODELS: Record<VoiceModelId, VoiceModelSpec> = {
	turbo: { id: "turbo", repo: "onnx-community/whisper-large-v3-turbo", label: "Whisper Large v3 Turbo", approxMB: 980, dtype: { encoder_model: "q8", decoder_model_merged: "q4" }, license: "MIT" },
	small: { id: "small", repo: "onnx-community/whisper-small", label: "Whisper Small", approxMB: 250, dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, license: "MIT" },
};

/** Whisper's language codes for the three languages the office speaks to its agents. */
export const VOICE_LANGS: readonly VoiceLang[] = ["lv", "en", "ru"];

/** Whisper's sampling rate: the window sends mono PCM at this rate. */
export const SAMPLE_RATE = 16000;
/** The longest recording taken (the window stops itself here): five minutes, 4.8 M samples, 19 MB of floats over IPC. */
export const MAX_SECONDS = 300;

const markerFile = (modelsDir: string, spec: VoiceModelSpec) => join(modelsDir, "_ready", `voice-${spec.id}.json`);
const dtypeKey = (spec: VoiceModelSpec) => `${spec.dtype.encoder_model}/${spec.dtype.decoder_model_merged}`;

/** True when this model was downloaded completely with the weight files it uses now. */
export function voiceModelReady(modelsDir: string, spec: VoiceModelSpec): boolean {
	try {
		return existsSync(markerFile(modelsDir, spec)) && (JSON.parse(readFileSync(markerFile(modelsDir, spec), "utf8")) as { dtype?: string }).dtype === dtypeKey(spec);
	} catch {
		return false;
	}
}

export interface VoiceLoadOptions {
	/** <appDir>\models */
	modelsDir: string;
	/** true: fetch what is missing; false: the files must be there already */
	download: boolean;
	onProgress?: (loaded: number, total: number) => void;
	threads?: number;
}

export interface Transcriber {
	readonly model: VoiceModelId;
	transcribe(pcm: Float32Array, lang: VoiceLang): Promise<string>;
	dispose(): Promise<void>;
}

type Asr = ((audio: Float32Array, o: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>) & { dispose?: () => Promise<void> };

export async function loadTranscriber(spec: VoiceModelSpec, o: VoiceLoadOptions): Promise<Transcriber> {
	if (!o.download && !voiceModelReady(o.modelsDir, spec)) throw new Error(`Balss modelis ${spec.label} nav lejupielādēts.`);
	mkdirSync(o.modelsDir, { recursive: true });
	const tf = await import("@huggingface/transformers");
	tf.env.cacheDir = o.modelsDir;
	tf.env.useFSCache = true;
	tf.env.allowLocalModels = false;
	tf.env.allowRemoteModels = true;
	const asr = (await tf.pipeline("automatic-speech-recognition", spec.repo, {
		cache_dir: o.modelsDir,
		local_files_only: !o.download,
		dtype: spec.dtype,
		device: "cpu",
		session_options: { intraOpNumThreads: o.threads },
		progress_callback: (p: { status?: string; loaded?: number; total?: number }) => {
			if (o.onProgress && p.status === "progress_total" && typeof p.loaded === "number" && typeof p.total === "number") o.onProgress(p.loaded, p.total);
		},
	} as never)) as unknown as Asr;
	if (o.download) {
		mkdirSync(join(o.modelsDir, "_ready"), { recursive: true });
		writeFileSync(markerFile(o.modelsDir, spec), JSON.stringify({ repo: spec.repo, dtype: dtypeKey(spec), at: new Date().toISOString() }));
	}
	return {
		model: spec.id,
		async transcribe(pcm, lang) {
			// 30 s windows with 5 s overlap: Whisper sees at most 30 s at once, a longer recording is cut and joined again
			// max_new_tokens bounds a window's text: 30 s of fast speech is well under 300 tokens even in Latvian, while a decoder caught in
			// a loop (it happens on noise: "of the house of the house …" for 450 tokens, 70 s of CPU, seen on a test) stops there
			const out = await asr(pcm, { language: lang, task: "transcribe", chunk_length_s: 30, stride_length_s: 5, max_new_tokens: 300 });
			return cleanText((Array.isArray(out) ? out[0]?.text : out.text) ?? "");
		},
		async dispose() {
			await asr.dispose?.();
		},
	};
}

/** Whisper's text as the message box takes it: no leading space, no run of spaces, a looped phrase once, and nothing for its known silence phrases. */
export function cleanText(s: string): string {
	const t = collapseRepeats(s.replace(/\s+/g, " ").trim());
	// what Whisper writes over silence or a click (its training subtitles); a message box is better left empty than given these
	if (/^(\[[^\]]*\]|\([^)]*\)|\.+|…|Paldies(?: par uzmanību)?[.!]?|Thank you[.!]?|Thanks for watching[.!]?|Спасибо[.!]?|Продолжение следует\.*)$/i.test(t)) return "";
	return t;
}

const norm = (w: string) => w.toLocaleLowerCase().replace(/[\p{P}\p{S}]/gu, "");

/** A phrase of 1–8 words said three or more times in a row is Whisper looping, not the speaker: it is kept once.
 *  (Twice in a row stays: "ļoti ļoti", "nē, nē" are real speech.) Word by word, because \b does not see Latvian letters. */
export function collapseRepeats(text: string): string {
	const w = text.split(" ").filter(Boolean);
	const out: string[] = [];
	let i = 0;
	while (i < w.length) {
		let skipped = false;
		for (let len = 1; len <= 8 && i + len * 3 <= w.length; len++) {
			const key = w.slice(i, i + len).map(norm).join(" ");
			if (!key) continue;
			let reps = 1;
			while (i + (reps + 1) * len <= w.length && w.slice(i + reps * len, i + (reps + 1) * len).map(norm).join(" ") === key) reps++;
			if (reps >= 3) {
				out.push(...w.slice(i, i + len));
				i += reps * len;
				skipped = true;
				break;
			}
		}
		if (!skipped) out.push(w[i++]);
	}
	return out.join(" ");
}
