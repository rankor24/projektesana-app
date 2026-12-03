// 17.4 voice input of the agent chat: Whisper's text made fit for the message box (spaces, a looped phrase kept once, silence phrases
// dropped), the model / language choice kept valid, and what the service refuses before any model is loaded. No model is loaded here;
// the real download and transcription were checked by hand against Whisper Small and Turbo (see src/voice/whisper.ts).
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { cleanText, collapseRepeats } from "../src/voice/whisper.ts";
import { VoiceService, cleanPrefs } from "../src/voice/manager.ts";
import type { VoicePrefs, VoiceStatus } from "../src/shared/voice-types.ts";

test("cleanText: one line, no edge spaces; Whisper's silence phrases give nothing", () => {
	assert.equal(cleanText("  Sveiki,\n  lūdzu   pārbaudi  sienas. "), "Sveiki, lūdzu pārbaudi sienas.");
	for (const s of ["", " [MŪZIKA] ", "(smiekli)", "...", "Paldies par uzmanību!", "Thank you.", "Продолжение следует..."]) assert.equal(cleanText(s), "", s);
	// a real sentence that starts like one of them stays
	assert.equal(cleanText("Paldies, tagad pārbaudi durvis."), "Paldies, tagad pārbaudi durvis.");
});

test("collapseRepeats: a phrase looped three or more times is kept once; twice is real speech", () => {
	assert.equal(collapseRepeats("of the house of the house of the house of the house"), "of the house");
	assert.equal(collapseRepeats("Atver plānu. Atver plānu. Atver plānu. Un griezumu."), "Atver plānu. Un griezumu.");
	assert.equal(collapseRepeats("ļoti ļoti labi"), "ļoti ļoti labi");
	assert.equal(collapseRepeats("nē, nē, nē, nē"), "nē,");
	assert.equal(collapseRepeats("siena 1 siena 2 siena 3"), "siena 1 siena 2 siena 3");
});

test("cleanPrefs: unknown model or language falls back to what was there (default turbo, Latvian)", () => {
	assert.deepEqual(cleanPrefs(undefined), { model: "turbo", lang: "lv" });
	assert.deepEqual(cleanPrefs({ model: "small", lang: "ru" }), { model: "small", lang: "ru" });
	assert.deepEqual(cleanPrefs({ model: "huge" as never, lang: "de" as never }, { model: "small", lang: "en" }), { model: "small", lang: "en" });
});

test("VoiceService: status lists both models as not downloaded; prefs saved and announced; a transcription without the model is refused", async () => {
	const dir = mkdtempSync(join(tmpdir(), "voice-"));
	let saved: VoicePrefs | undefined;
	const seen: VoiceStatus[] = [];
	const svc = new VoiceService({ appDir: dir, prefs: () => saved, savePrefs: (p) => (saved = p), emit: (s) => seen.push(s), log: () => undefined });
	const s = svc.status();
	assert.deepEqual(s.models.map((m) => [m.id, m.downloaded]), [["turbo", false], ["small", false]]);
	assert.equal(s.sampleRate, 16000);
	svc.setPrefs({ lang: "en" });
	assert.deepEqual(saved, { model: "turbo", lang: "en" });
	assert.equal(seen.at(-1)?.prefs.lang, "en");
	// a click or a breath (under a quarter second) is no speech: empty, nothing loaded
	assert.equal(await svc.transcribe(new Float32Array(1000)), "");
	await assert.rejects(svc.transcribe(new Float32Array(16000)), /nav lejupielādēts/);
	await assert.rejects(svc.transcribe(new Float32Array(16000 * 400)), /garāks/);
	await assert.rejects(svc.download("huge" as never), /Nezināms/);
	await svc.dispose();
});
