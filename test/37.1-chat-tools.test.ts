// 37.1 Chat tools (2.37.0): follow-up chips from the hidden `<!-- next: … -->` line, the time a message was written, live lines stamped,
// drafts kept per conversation, the desktop notice (only when the app is not in front, once per card), and a branch of a conversation (Atzarot)
// that keeps the transcript up to a message while the original stays. Invented data only.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { createPiRuntime } from "../src/agent/pi/models.ts";
import { AgentSession } from "../src/agent/session.ts";
import { Notifier, firstLine, type Notice } from "../src/main/notify.ts";
import { AppSettings } from "../src/main/settings.ts";
import { DRAFT_MAX, loadDraft, saveDraft } from "../src/renderer/drafts.ts";
import { stamp, type Line } from "../src/renderer/shell/chat-lines.ts";
import { fmtAt, splitNext } from "../src/shared/chat-extras.ts";
import type { ChatEntry } from "../src/shared/api.ts";
import type { WaitingItem } from "../src/shared/thread-types.ts";
import { tmp } from "./helpers.ts";

test("37.1 splitNext: the hidden line is cut from the answer and its items become chips (deduplicated, at most 4); a half-streamed line is hidden too", () => {
	assert.deepEqual(splitNext("Gatavs.\n\n<!-- next: Pārbaudi telpas | pārbaudi telpas |  Eksportē IFC  | | A | B | C -->"), { text: "Gatavs.", next: ["Pārbaudi telpas", "Eksportē IFC", "A", "B"] });
	assert.deepEqual(splitNext("Bez ieteikumiem."), { text: "Bez ieteikumiem.", next: [] });
	assert.deepEqual(splitNext("Teksts\n<!-- next: Sāc"), { text: "Teksts", next: [] });
	assert.deepEqual(splitNext("<!-- next: a --> vidū <!-- next: b -->").next, ["b"]);
});

test("37.1 fmtAt: time today, day and month this year, the full date before; nothing for a bad stamp", () => {
	const now = new Date(2026, 11, 4, 18, 0);
	assert.equal(fmtAt(new Date(2026, 11, 4, 9, 5).toISOString(), now), "09:05");
	assert.equal(fmtAt(new Date(2026, 2, 3, 14, 30).toISOString(), now), "3. marts 14:30");
	assert.equal(fmtAt(new Date(2025, 11, 3, 7, 0).toISOString(), now), "3.12.2025 07:00");
	assert.equal(fmtAt("nav datums", now), "");
	assert.equal(fmtAt(undefined, now), "");
});

test("37.1 stamp: streamed messages get the moment they showed, saved ones keep theirs, the same list comes back when nothing is new", () => {
	const ls: Line[] = [{ kind: "user", text: "a", at: "2026-12-01T10:00:00.000Z" }, { kind: "run", runId: "r1" }, { kind: "assistant", text: "b" }];
	const out = stamp(ls, "2026-12-04T10:00:00.000Z");
	assert.deepEqual(out, [{ kind: "user", text: "a", at: "2026-12-01T10:00:00.000Z" }, { kind: "run", runId: "r1" }, { kind: "assistant", text: "b", at: "2026-12-04T10:00:00.000Z" }]);
	assert.equal(stamp(out), out);
});

test("37.1 drafts: each conversation keeps its own unsent text, an emptied box forgets it, the oldest go past the limit", () => {
	const mem = new Map<string, string>();
	const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
	saveDraft("P1|a", "puse teikuma", s, 1);
	saveDraft("P1|b", "cits", s, 2);
	assert.equal(loadDraft("P1|a", s), "puse teikuma");
	assert.equal(loadDraft("P1|b", s), "cits");
	saveDraft("P1|a", "  ", s, 3);
	assert.equal(loadDraft("P1|a", s), "");
	for (let i = 0; i < DRAFT_MAX + 5; i++) saveDraft(`P2|${i}`, `t${i}`, s, 10 + i);
	assert.equal(loadDraft("P1|b", s), "", "the oldest draft went");
	assert.equal(loadDraft(`P2|${DRAFT_MAX + 4}`, s), `t${DRAFT_MAX + 4}`);
	assert.equal(loadDraft("x", null), "");
});

test("37.1 notice: the end of the user's own run and each new question or approval card, only while the app is not in front", () => {
	const shown: Notice[] = [];
	let focused = false;
	const n = new Notifier({ focused: () => focused, show: (x) => shown.push(x), name: (a) => (a === "ar" ? "Arhitekts" : a) });
	const meta = { threadId: "t1", agent: "ar", projectId: "P1", wave: "w1", byUser: true };
	n.runEvent({ type: "done", text: "## Gatavs\n\n**Telpas** pārbaudītas.\n<!-- next: a -->" }, meta);
	assert.deepEqual(shown.pop(), { title: "Arhitekts pabeidza", body: "Gatavs", threadId: "t1", projectId: "P1" });
	n.runEvent({ type: "done", text: "x" }, { ...meta, byUser: undefined });
	n.runEvent({ type: "text", text: "x" }, meta);
	assert.equal(shown.length, 0, "a run the app or another agent started, and a mid-run event, say nothing");
	focused = true;
	n.runEvent({ type: "error", engine: "pi", message: "429" }, meta);
	assert.equal(shown.length, 0, "the user is looking at the app");
	focused = false;
	n.runEvent({ type: "error", engine: "pi", message: "429 rate limit" }, meta);
	assert.equal(shown.pop()?.title, "Arhitekts: kļūda");

	const ask: WaitingItem = { kind: "ask", id: "r1:q1", threadId: "t1", agent: "ar", projectId: "P1", questions: [{ question: "Kuras platības?", options: [] }] };
	const confirm: WaitingItem = { kind: "confirm", id: "c1", threadId: "t2", agent: "lead", projectId: "P1", tool: "revit_write", batch: "Mainīt 3 sienas" };
	n.waiting([ask]);
	assert.deepEqual(shown.pop(), { title: "Arhitekts jautā", body: "Kuras platības?", threadId: "t1", projectId: "P1" });
	n.waiting([ask, confirm, { kind: "start-eks", projectId: "P1" }]);
	assert.deepEqual(shown.pop(), { title: "lead gaida apstiprinājumu", body: "Mainīt 3 sienas", threadId: "t2", projectId: "P1" });
	n.waiting([ask, confirm]);
	assert.equal(shown.length, 0, "a card already told is not told again");
	n.waiting([]);
	n.waiting([ask]);
	assert.equal(shown.length, 1, "a card that left and came back is new");
	assert.equal(firstLine("\n\n> - *pirmā* rinda\notrā"), "pirmā rinda");
});

const plainCrypto = { available: () => true, encrypt: (s: string) => Buffer.from(s), decrypt: (b: Buffer) => b.toString() };

function session() {
	const dir = tmp("fork-");
	const settings = new AppSettings(dir, plainCrypto);
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	return new AgentSession({ runtime: async () => rt, settings: () => settings.get(), toolsServer: () => ({ command: "node", args: [], env: {} }), revit: () => null, ctx: { projectsDir: dir, dataDir: dir, appDir: dir }, runsDir: dir, chatDir: dir, emit: () => {} });
}

test("37.1 Atzarot: a branch keeps the transcript before the chosen message of the user, the original stays open and whole", () => {
	const s = session();
	const t = s.openThread(null, "lead", "Telpas");
	const store = (s as unknown as { threads: (p: string | null) => { append: (id: string, e: ChatEntry) => void } }).threads(null);
	const at = (m: number) => new Date(Date.UTC(2026, 11, 4, 10, m)).toISOString();
	const lines: ChatEntry[] = [
		{ role: "user", text: "Pārbaudi telpas", at: at(1) },
		{ role: "assistant", text: "Pārbaudīju: 3 piezīmes", at: at(2) },
		{ role: "user", text: "Izlabo pirmo", at: at(3) },
		{ role: "assistant", text: "Izlaboju", at: at(4) },
	];
	for (const e of lines) store.append(t.id, e);
	const b = s.forkThread(t.id, null, 2);
	assert.notEqual(b.id, t.id);
	assert.equal(b.title, "Telpas · zars");
	assert.deepEqual(s.threadHistory(b.id, null).map((e) => e.text), ["Pārbaudi telpas", "Pārbaudīju: 3 piezīmes"]);
	assert.equal(s.threadHistory(t.id, null).length, 4, "the original is untouched");
	assert.notEqual(s.listThreads(null).find((x) => x.id === t.id)?.state, "closed");
	assert.equal(s.threadHistory(s.forkThread(t.id, null, 99).id, null).length, 4, "past the last message the branch keeps it all");
});

test("37.1 redo refuses what it cannot resend: no message of the user yet, or the last one is other agents' mail", async () => {
	const s = session();
	const empty = s.openThread(null, "lead", "Tukša");
	await assert.rejects(s.redoLast(empty.id, null, null, []), /vēl nav tavas ziņas/);
	const store = (s as unknown as { threads: (p: string | null) => { append: (id: string, e: ChatEntry) => void } }).threads(null);
	store.append(empty.id, { role: "user", text: "pasts", at: new Date().toISOString(), mail: [{ id: "m1", from: "ar", kind: "task", topic: "x" } as never] });
	await assert.rejects(s.redoLast(empty.id, null, "jauns", []), /citu aģentu pasts/);
	assert.equal(s.listThreads(null).filter((x) => x.state !== "closed").length, 1, "nothing was branched or closed");
});
