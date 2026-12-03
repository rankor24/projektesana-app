// The microphone of the agent chat: press, speak, press again, and the words land in the message box (they are not sent: the
// user reads them first and sends with Ctrl+Enter as always). Whisper runs on this PC (src/voice, in a worker thread of main);
// the sound never leaves the computer and is not kept.
//
// How the sound gets there: MediaRecorder records the microphone (Opus in WebM, what Chromium records natively); on stop the
// recording is decoded by an AudioContext made at 16 kHz, which also resamples it, and its mono samples go to main over IPC.
// No AudioWorklet or ScriptProcessor is needed for that.
//
// The language chip next to the microphone (LV / EN / RU) opens the voice settings: the language spoken and the Whisper model,
// with the one-time download. Whisper in transformers.js cannot detect the language itself (src/voice/whisper.ts), so it is chosen.
// The popover is drawn into <body>: the composer clips what sticks out and its button bar is a CSS container, which would trap it.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { VoiceLang, VoiceModelId, VoiceStatus } from "../../shared/voice-types";
import { call, errText, on } from "../bridge";
import { Icon } from "../icons";
import { tr } from "../i18n";

const LANG_LABEL: Record<VoiceLang, string> = { lv: "LV", en: "EN", ru: "RU" };
const LANG_NAME: Record<VoiceLang, () => string> = { lv: () => tr("latviski"), en: () => tr("angliski"), ru: () => tr("krieviski") };
// measured 2026-12-03 on an 8-core office PC, an 11 s clip: Small 8.4 s, Turbo 21 s (src/voice/whisper.ts)
const MODEL_NOTE: Record<VoiceModelId, () => string> = { turbo: () => tr("labāk saprot latviski · ≈20 s uz ziņu"), small: () => tr("ātrāks, ≈8 s uz ziņu · latviski kļūdās biežāk") };

type Phase = { kind: "idle" } | { kind: "recording"; since: number } | { kind: "working" };

interface Rec {
	stream: MediaStream;
	rec: MediaRecorder;
	chunks: Blob[];
	cancelled: boolean;
	timer: number;
}

/** what getUserMedia's refusal means for the person at the PC */
function micError(e: unknown): string {
	const name = (e as { name?: string })?.name;
	if (name === "NotAllowedError" || name === "SecurityError") return tr("Mikrofons nav atļauts: Windows Iestatījumi → Privātums → Mikrofons → atļauj darbvirsmas lietotnēm.");
	if (name === "NotFoundError" || name === "OverconstrainedError") return tr("Nav atrasts mikrofons.");
	if (name === "NotReadableError") return tr("Mikrofonu aizņem cita programma.");
	return errText(e);
}

/** The recording as Whisper takes it: mono samples at the given rate. */
async function toPcm(chunks: Blob[], type: string, rate: number): Promise<Float32Array> {
	const ctx = new AudioContext({ sampleRate: rate });
	try {
		const audio = await ctx.decodeAudioData(await new Blob(chunks, { type }).arrayBuffer());
		if (audio.numberOfChannels === 1) return audio.getChannelData(0);
		const out = new Float32Array(audio.length);
		for (let c = 0; c < audio.numberOfChannels; c++) {
			const ch = audio.getChannelData(c);
			for (let i = 0; i < out.length; i++) out[i] += ch[i] / audio.numberOfChannels;
		}
		return out;
	} finally {
		void ctx.close();
	}
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function VoiceButton({ onText, onError, disabled }: { onText: (text: string) => void; onError: (msg: string | null) => void; disabled?: boolean }) {
	const [st, setSt] = useState<VoiceStatus | null>(null);
	const [phase, setPhase] = useState<Phase>({ kind: "idle" });
	const [now, setNow] = useState(0);
	const [open, setOpen] = useState(false);
	const rec = useRef<Rec | null>(null);
	const chipRef = useRef<HTMLButtonElement>(null);
	const popRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let live = true;
		call("voice.status").then((s) => live && setSt(s), () => undefined);
		const off = on("voice.progress", (s) => setSt(s));
		return () => {
			live = false;
			off();
		};
	}, []);

	// a recording still going when the dock closes is dropped, and the microphone released
	useEffect(() => () => cancel(), []);

	// Esc while recording throws the recording away; outside click / Esc closes the popover
	useEffect(() => {
		if (phase.kind !== "recording" && !open) return;
		const key = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			if (phase.kind === "recording") cancel();
			setOpen(false);
		};
		const down = (e: MouseEvent) => {
			const t = e.target as Node;
			if (open && !popRef.current?.contains(t) && !chipRef.current?.contains(t)) setOpen(false);
		};
		window.addEventListener("keydown", key);
		window.addEventListener("mousedown", down);
		return () => {
			window.removeEventListener("keydown", key);
			window.removeEventListener("mousedown", down);
		};
	}, [phase.kind, open]);

	const model = st?.models.find((m) => m.id === st.prefs.model);
	const ready = !!model?.downloaded;

	async function start() {
		if (!st) return;
		if (!ready) return setOpen(true);
		onError(null);
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
		} catch (e) {
			return onError(micError(e));
		}
		const type = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
		const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
		const since = Date.now();
		const cur: Rec = { stream, rec: r, chunks: [], cancelled: false, timer: 0 };
		r.ondataavailable = (e) => e.data.size > 0 && cur.chunks.push(e.data);
		r.onstop = () => void finish(cur, r.mimeType || type);
		// the clock on the button, and the stop at the longest recording main takes
		cur.timer = window.setInterval(() => {
			setNow(Date.now());
			if (Date.now() - since >= st.maxSeconds * 1000) stop();
		}, 250);
		rec.current = cur;
		r.start(1000);
		setNow(since);
		setPhase({ kind: "recording", since });
	}

	function release(cur: Rec) {
		window.clearInterval(cur.timer);
		cur.stream.getTracks().forEach((t) => t.stop());
		if (rec.current === cur) rec.current = null;
	}

	function stop() {
		const cur = rec.current;
		if (cur && cur.rec.state !== "inactive") cur.rec.stop();
	}

	function cancel() {
		const cur = rec.current;
		if (!cur) return;
		cur.cancelled = true;
		if (cur.rec.state !== "inactive") cur.rec.stop();
		release(cur);
		setPhase({ kind: "idle" });
	}

	async function finish(cur: Rec, type: string) {
		release(cur);
		if (cur.cancelled || !st) return;
		setPhase({ kind: "working" });
		try {
			const pcm = await toPcm(cur.chunks, type, st.sampleRate);
			const text = await call("voice.transcribe", pcm, st.prefs.lang);
			if (text) onText(text);
			else onError(tr("Nekas nav sadzirdēts — runā tuvāk mikrofonam vai ilgāk."));
		} catch (e) {
			onError(errText(e));
		} finally {
			setPhase({ kind: "idle" });
		}
	}

	const setPrefs = (patch: Partial<VoiceStatus["prefs"]>) =>
		call("voice.setPrefs", patch).then(setSt, (e) => onError(errText(e)));

	const recording = phase.kind === "recording";
	const working = phase.kind === "working";
	const lang = st?.prefs.lang ?? "lv";
	const micTitle = !st
		? tr("Balss ievade")
		: recording
			? tr("Klausos… Spied vēlreiz, lai pārvērstu tekstā (Esc: atmest)")
			: working
				? tr("Pārvērš runu tekstā…")
				: ready
					? tr("Runāt ({lang}, {model}): spied, runā, spied vēlreiz. Teksts nonāks ziņas laukā, neko nesūta.", { lang: LANG_NAME[lang](), model: model!.label })
					: tr("Balss ievade: vispirms lejupielādē runas modeli (vienreiz)");

	// the popover sits above the chip, inside the window
	const rect = open ? chipRef.current?.getBoundingClientRect() : undefined;
	const pop =
		open && st && rect
			? createPortal(
					<div ref={popRef} className="voice-pop" role="dialog" aria-label={tr("Balss ievade")} style={{ left: Math.max(8, Math.min(rect.left, window.innerWidth - 328)), bottom: window.innerHeight - rect.top + 6 }}>
						<div className="voice-pop-h">{tr("Balss ievade")}</div>
						<div className="small dim">{tr("Runa tiek pārvērsta tekstā šajā datorā; skaņa netiek sūtīta nekur un netiek saglabāta.")}</div>
						<div className="voice-pop-row">
							<span className="small">{tr("Valoda")}</span>
							<div className="voice-seg" role="radiogroup" aria-label={tr("Valoda")}>
								{(Object.keys(LANG_LABEL) as VoiceLang[]).map((l) => (
									<button key={l} role="radio" aria-checked={lang === l} className={lang === l ? "on" : ""} title={LANG_NAME[l]()} onClick={() => void setPrefs({ lang: l })}>
										{LANG_LABEL[l]}
									</button>
								))}
							</div>
						</div>
						<div className="small">{tr("Runas modelis")}</div>
						{st.models.map((m) => {
							const dl = st.download?.model === m.id ? st.download : null;
							return (
								<label key={m.id} className={`voice-model ${st.prefs.model === m.id ? "on" : ""}`}>
									<input type="radio" name="voice-model" checked={st.prefs.model === m.id} onChange={() => void setPrefs({ model: m.id })} />
									<span className="voice-model-txt">
										<b>{m.label}</b>
										<span className="small dim">
											{MODEL_NOTE[m.id]()} · ≈{m.approxMB} MB · {m.license}
										</span>
										{dl && (
											<span className="voice-bar" title={`${Math.round(dl.loaded / 1e6)} / ${Math.round(dl.total / 1e6)} MB`}>
												<span style={{ width: `${dl.total ? Math.min(100, (dl.loaded / dl.total) * 100) : 0}%` }} />
											</span>
										)}
									</span>
									{m.downloaded ? (
										<span className="small ok-text">{tr("lejupielādēts")}</span>
									) : dl ? (
										<span className="small dim">{dl.total ? `${Math.round((dl.loaded / dl.total) * 100)}%` : "…"}</span>
									) : (
										<button className="run-btn" disabled={!!st.download} onClick={(e) => (e.preventDefault(), void call("voice.download", m.id).catch((x) => onError(errText(x))))}>
											<Icon name="download" size={13} />
											<span className="lbl">{tr("Lejupielādēt")}</span>
										</button>
									)}
								</label>
							);
						})}
						{st.error && <div className="small err">{tr("Lejupielāde neizdevās: {error}", { error: st.error })}</div>}
					</div>,
					document.body,
				)
			: null;

	return (
		<>
			<button
				className={`icon-btn voice-btn ${recording ? "rec" : ""} ${working ? "busy" : ""}`}
				title={micTitle}
				aria-label={micTitle}
				aria-pressed={recording}
				disabled={disabled || !st || working || (!!st.download && !ready)}
				onClick={() => (recording ? stop() : void start())}
			>
				<Icon name={working ? "loader" : "mic"} />
				{phase.kind === "recording" && <span className="voice-time">{mmss((now - phase.since) / 1000)}</span>}
			</button>
			<button ref={chipRef} className={`voice-lang ${ready ? "" : "warn"}`} title={tr("Balss ievades valoda un modelis")} aria-label={tr("Balss ievades valoda un modelis")} aria-expanded={open} disabled={!st} onClick={() => setOpen((o) => !o)}>
				{LANG_LABEL[lang]}
			</button>
			{pop}
		</>
	);
}
