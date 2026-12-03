// The app side of voice input: which model and language the user picked, whether the model is on disk, the one download, and the
// transcriptions, all run in the Whisper worker (voice-worker.ts). Same shape as the search index's SearchIndexer (src/search/manager.ts):
// no Electron imports, everything from the app handed in, so a test can run it on a temporary folder.
import { cpus } from "node:os";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { DEFAULT_VOICE, type VoiceLang, type VoiceModelId, type VoicePrefs, type VoiceStatus } from "../shared/voice-types.js";
import { MAX_SECONDS, SAMPLE_RATE, VOICE_LANGS, VOICE_MODELS, voiceModelReady } from "./whisper.js";
import type { VoiceReply, VoiceRequest } from "./voice-worker.js";

export interface VoiceDeps {
	/** <appData>\Projektesana (the models folder is inside it, shared with the search index) */
	appDir: string;
	/** the saved choice (settings.json → voice) */
	prefs: () => VoicePrefs | undefined;
	savePrefs: (p: VoicePrefs) => void;
	/** every state change and download step, for the window */
	emit: (s: VoiceStatus) => void;
	log: (line: string) => void;
	/** how long the worker (and the loaded model) lives without use */
	idleMs?: number;
}

const workerUrl = () => new URL(import.meta.url.endsWith(".ts") ? "./voice-worker.ts" : "./voice-worker.js", import.meta.url);
/** a transcription is waited for: most cores, one left for the window */
const threads = () => Math.max(1, Math.min(8, cpus().length - 1));

export function cleanPrefs(p: Partial<VoicePrefs> | undefined, base: VoicePrefs = DEFAULT_VOICE): VoicePrefs {
	return {
		model: p?.model && p.model in VOICE_MODELS ? p.model : base.model,
		lang: p?.lang && VOICE_LANGS.includes(p.lang) ? p.lang : base.lang,
	};
}

interface Pending {
	resolve: (text: string) => void;
	reject: (e: Error) => void;
	onProgress?: (loaded: number, total: number) => void;
}

export class VoiceService {
	private worker: Worker | null = null;
	private idle: NodeJS.Timeout | null = null;
	private pending = new Map<number, Pending>();
	private nextId = 1;
	/** requests go one after another: the worker holds one model and the CPU is better spent on one transcription at a time */
	private chain: Promise<unknown> = Promise.resolve();
	private dl: VoiceStatus["download"] = null;
	private lastError: string | undefined;
	private disposed = false;

	constructor(private readonly d: VoiceDeps) {}

	get modelsDir(): string {
		return join(this.d.appDir, "models");
	}

	prefs(): VoicePrefs {
		return cleanPrefs(this.d.prefs());
	}

	status(): VoiceStatus {
		return {
			prefs: this.prefs(),
			models: Object.values(VOICE_MODELS).map((m) => ({ id: m.id, label: m.label, approxMB: m.approxMB, license: m.license, downloaded: voiceModelReady(this.modelsDir, m) })),
			download: this.dl,
			...(this.lastError ? { error: this.lastError } : {}),
			sampleRate: SAMPLE_RATE,
			maxSeconds: MAX_SECONDS,
		};
	}

	setPrefs(patch: Partial<VoicePrefs>): VoiceStatus {
		this.d.savePrefs(cleanPrefs(patch, this.prefs()));
		const s = this.status();
		this.d.emit(s);
		return s;
	}

	/** Fetches the model once (≈250–980 MB) and leaves it loaded. The window follows `voice.progress`; a second call while one runs is refused. */
	async download(model: VoiceModelId): Promise<void> {
		if (!(model in VOICE_MODELS)) throw new Error(`Nezināms balss modelis: ${model}`);
		if (this.dl) throw new Error("Balss modelis jau tiek lejupielādēts.");
		this.dl = { model, loaded: 0, total: VOICE_MODELS[model].approxMB * 1e6 };
		this.lastError = undefined;
		this.d.emit(this.status());
		let last = 0;
		try {
			await this.send({ type: "load", model, modelsDir: this.modelsDir, download: true, threads: threads() }, (loaded, total) => {
				this.dl = { model, loaded, total };
				// a step every half second is enough for a progress bar; the library reports every chunk
				if (Date.now() - last > 500) {
					last = Date.now();
					this.d.emit(this.status());
				}
			});
			this.d.log(`voice: ${VOICE_MODELS[model].label} downloaded`);
		} catch (e) {
			this.lastError = (e as Error).message;
			this.d.log(`voice: download of ${model} failed: ${this.lastError}`);
			throw e;
		} finally {
			this.dl = null;
			this.d.emit(this.status());
		}
	}

	/** Mono PCM at 16 kHz from the window's microphone → the text, in the chosen (or given) language with the chosen model. */
	async transcribe(pcm: Float32Array, lang?: VoiceLang): Promise<string> {
		if (!(pcm instanceof Float32Array)) throw new Error("Balss ieraksts nav nolasāms.");
		if (pcm.length < SAMPLE_RATE / 4) return "";
		if (pcm.length > SAMPLE_RATE * (MAX_SECONDS + 5)) throw new Error(`Ieraksts ir garāks par ${MAX_SECONDS / 60} minūtēm.`);
		const p = this.prefs();
		const spec = VOICE_MODELS[p.model];
		if (!voiceModelReady(this.modelsDir, spec)) throw new Error(`Balss modelis ${spec.label} nav lejupielādēts.`);
		const t0 = Date.now();
		const text = await this.send({ type: "transcribe", model: p.model, modelsDir: this.modelsDir, lang: lang && VOICE_LANGS.includes(lang) ? lang : p.lang, pcm, threads: threads() });
		this.d.log(`voice: ${(pcm.length / SAMPLE_RATE).toFixed(1)} s → ${text.length} chars in ${((Date.now() - t0) / 1000).toFixed(1)} s (${p.model}, ${lang ?? p.lang})`);
		return text;
	}

	private send(req: Omit<Extract<VoiceRequest, { type: "load" }>, "id"> | Omit<Extract<VoiceRequest, { type: "transcribe" }>, "id">, onProgress?: Pending["onProgress"]): Promise<string> {
		if (this.disposed) return Promise.reject(new Error("Balss ievade ir izslēgta."));
		const run = () =>
			new Promise<string>((resolve, reject) => {
				const w = (this.worker ??= this.spawn());
				clearTimeout(this.idle ?? undefined);
				const id = this.nextId++;
				this.pending.set(id, { resolve, reject, onProgress });
				w.postMessage({ ...req, id } as VoiceRequest);
			}).finally(() => {
				clearTimeout(this.idle ?? undefined);
				this.idle = setTimeout(() => this.endWorker(), this.d.idleMs ?? 10 * 60_000);
			});
		const p = this.chain.then(run, run);
		this.chain = p.catch(() => undefined);
		return p;
	}

	private spawn(): Worker {
		const w = new Worker(workerUrl());
		w.on("message", (r: VoiceReply) => {
			const q = this.pending.get(r.id);
			if (!q) return;
			if (r.type === "progress") return q.onProgress?.(r.loaded, r.total);
			this.pending.delete(r.id);
			if (r.type === "error") q.reject(new Error(r.error));
			else q.resolve(r.text ?? "");
		});
		const gone = (e?: Error) => {
			for (const q of this.pending.values()) q.reject(e ?? new Error("Balss process beidzās."));
			this.pending.clear();
			if (this.worker === w) this.worker = null;
		};
		w.on("error", gone);
		w.on("exit", () => gone());
		return w;
	}

	private endWorker(): void {
		const w = this.worker;
		this.worker = null;
		if (w && this.pending.size === 0) void w.terminate();
		else if (w) this.worker = w;
	}

	async dispose(): Promise<void> {
		this.disposed = true;
		clearTimeout(this.idle ?? undefined);
		const w = this.worker;
		this.worker = null;
		if (w) await w.terminate();
	}
}
