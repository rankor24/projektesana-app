// What the chat's microphone button and main say to each other (src/voice). Types only: the renderer imports this through shared/api.ts.

/** turbo = Whisper Large v3 Turbo (better Latvian, ≈980 MB), small = Whisper Small (quicker, ≈250 MB) */
export type VoiceModelId = "turbo" | "small";
/** the language spoken: Whisper in transformers.js cannot detect it, so it is chosen */
export type VoiceLang = "lv" | "en" | "ru";

export interface VoicePrefs {
	model: VoiceModelId;
	lang: VoiceLang;
}

export const DEFAULT_VOICE: VoicePrefs = { model: "turbo", lang: "lv" };

export interface VoiceModelInfo {
	id: VoiceModelId;
	label: string;
	approxMB: number;
	license: string;
	downloaded: boolean;
}

export interface VoiceStatus {
	prefs: VoicePrefs;
	models: VoiceModelInfo[];
	/** a download going on now (one at a time), with bytes so far; null = none */
	download: { model: VoiceModelId; loaded: number; total: number } | null;
	/** the last download that failed, with the reason; cleared by the next try */
	error?: string;
	sampleRate: number;
	maxSeconds: number;
}
