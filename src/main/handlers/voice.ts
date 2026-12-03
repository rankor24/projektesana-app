// Voice input of the agent chat as the window sees it: the state, the model / language choice, the one-time model download and a
// transcription. The work is the VoiceService's (src/voice/manager.ts); the model runs in its worker thread, on this PC.
import type { VoiceService } from "../../voice/manager.js";
import type { Handlers } from "../../shared/api.js";

export interface VoiceHandlerDeps {
	/** absent in tests and when the app was started without it */
	voice?: VoiceService;
}

type K = "voice.status" | "voice.setPrefs" | "voice.download" | "voice.transcribe";

export function voiceHandlers(d: VoiceHandlerDeps): Pick<Handlers, K> {
	const need = (): VoiceService => {
		if (!d.voice) throw new Error("Balss ievade nav ieslēgta.");
		return d.voice;
	};
	return {
		"voice.status": () => need().status(),
		"voice.setPrefs": (patch) => need().setPrefs(patch ?? {}),
		// minutes for the big model: the call returns at once, the window follows voice.progress (and its error)
		"voice.download": (model) => {
			void need().download(model).catch(() => undefined);
		},
		"voice.transcribe": (pcm, lang) => need().transcribe(pcm, lang),
	};
}
