// 38.0 what the live chat showed of a run is saved on its answer line, so the chat rebuilt from the transcript shows the same: every run has a record (also one that only talked,
// was stopped or failed), the record carries the steps, the text between tool calls, the notices, the approvals and what the app said after the answer; none of it ever reaches a model;
// the activity feed keeps whole runs, finds a run under its thread from its first line, and never shows a finished run as running again.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Coordinator } from "../src/agent/coordinator.ts";
import { LockRegistry } from "../src/agent/locks.ts";
import { createPiRuntime } from "../src/agent/pi/index.ts";
import { ownUserLines } from "../src/agent/session.ts";
import { entriesAsMessages, seedFromTranscript } from "../src/agent/session-compact.ts";
import { answerWords, newTrace, noteRun, runRecordOf, ThreadRunner } from "../src/agent/thread-runner.ts";
import { ANTIGRAVITY } from "../src/agent/antigravity/provider.ts";
import type { AntigravityRunOptions } from "../src/agent/antigravity/run.ts";
import { Holds } from "../src/core/holds.ts";
import { IncidentStore } from "../src/core/incidents.ts";
import { ThreadStore } from "../src/core/threads.ts";
import { ActivityLog } from "../src/main/activity.ts";
import type { AgentSpec } from "../src/shared/agent-types.ts";
import { groupRuns, isRunning, type Activity } from "../src/shared/activity.ts";
import { STEP_DETAIL_KEEP, STEP_RECORD_KEEP, type ChatEntry, type ConfirmRecord } from "../src/shared/api.ts";
import { DEFAULT_DEPARTMENTS } from "../src/shared/departments.ts";
import { DEFAULT_SETTINGS, type RunEvent } from "../src/shared/types.ts";
import { tmp } from "./helpers.ts";

const feed = (t: ReturnType<typeof newTrace>, events: RunEvent[]) => events.forEach((e) => noteRun(t, e));
const KEY = "sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWX";

// ---- the record -----------------------------------------------------------------------------------------------------

test("38.0 a run that only talked has a record too; a stopped or failed one says how it ended", () => {
	const talked = runRecordOf("r1", newTrace(), true);
	assert.deepEqual([talked.runId, talked.steps, talked.ok, talked.lanes], ["r1", 0, true, []]);
	assert.equal(talked.stepList, undefined);
	assert.equal(talked.end, undefined);
	const stopped = runRecordOf("r2", newTrace(), false, { end: "stopped" });
	assert.deepEqual([stopped.ok, stopped.end], [false, "stopped"]);
	const t = newTrace();
	feed(t, [{ type: "error", engine: "pi", message: "503 provider down" }]);
	const failed = runRecordOf("r3", t, false, { end: "failed" });
	assert.deepEqual([failed.end, failed.error], ["failed", "503 provider down"]);
});

test("38.0 a stopped run keeps no error text (the engine's 'aborted' is not a failure); the end word says it", () => {
	const t = newTrace();
	feed(t, [{ type: "error", engine: "pi", message: "aborted" }]);
	assert.equal(runRecordOf("r", t, false, { end: "stopped" }).error, undefined);
});

test("38.0 the steps in order: each with its words, its result and its time; a call with no result is a stopped one; a failure keeps its cut, masked reason", () => {
	const t = newTrace();
	feed(t, [
		{ type: "tool", name: "read_source", id: "a", detail: JSON.stringify({ source: "s1", pages: "3" }) },
		{ type: "tool_result", name: "read_source", id: "a", ok: true, output: "teksts" },
		{ type: "tool", name: "set_fact", id: "b", detail: "{}" },
		{ type: "tool_result", name: "set_fact", id: "b", ok: false, detail: `${"x".repeat(STEP_DETAIL_KEEP + 200)} ${KEY}` },
		{ type: "tool", name: "list_sources", id: "c" },
	]);
	const r = runRecordOf("r", t, false, { end: "stopped" });
	assert.equal(r.steps, 3);
	const list = r.stepList!;
	assert.deepEqual(list.map((s) => [s.tool, s.status]), [["read_source", "ok"], ["set_fact", "failed"], ["list_sources", "stopped"]]);
	assert.equal(typeof list[0]!.ms, "number");
	assert.equal(list[0]!.detail, undefined, "a good result is not kept");
	assert.ok(list[1]!.detail!.length <= STEP_DETAIL_KEEP + 1);
	assert.ok(!list[1]!.detail!.includes("sk-ant"), "no key in the transcript");
	// the record is a copy: later events do not change a line already written
	feed(t, [{ type: "tool_result", name: "list_sources", id: "c", ok: true }]);
	assert.equal(list[2]!.status, "stopped");
});

test("38.0 a masked secret never reaches the record: error, step, notes, notices, approvals", () => {
	const t = newTrace();
	feed(t, [
		{ type: "text", text: `piezīme ${KEY} ` },
		{ type: "tool", name: "x", id: "1" },
		{ type: "text", text: `\n\n[lietotne] Bearer abcdefghijklmnopqrstu ir iekšā\n\n` },
		{ type: "error", engine: "pi", message: `token=${KEY}` },
	]);
	const r = runRecordOf("r", t, false, { end: "failed", confirms: [{ id: "c", tool: "t", batch: `{"api_key":"${KEY}"}` }] });
	const all = JSON.stringify(r);
	assert.ok(!all.includes("sk-ant"), all);
	assert.ok(!all.includes("abcdefghijklmnopqrstu"), all);
});

test("38.0 only the first STEP_RECORD_KEEP steps are listed, all are counted", () => {
	const t = newTrace();
	for (let i = 0; i < STEP_RECORD_KEEP + 25; i++) feed(t, [{ type: "tool", name: "list_sources", id: `i${i}` }, { type: "tool_result", name: "list_sources", id: `i${i}`, ok: true }]);
	const r = runRecordOf("r", t, true);
	assert.equal(r.steps, STEP_RECORD_KEEP + 25);
	assert.equal(r.stepList!.length, STEP_RECORD_KEEP);
});

test("38.0 the text between tool calls becomes notes in order; the answer is the line's own text and is not a note; with no answer, what had streamed is kept", () => {
	const t = newTrace();
	feed(t, [
		{ type: "turn", n: 1 },
		{ type: "text", text: "Pirms rīka." },
		{ type: "tool", name: "list_sources", id: "1" },
		{ type: "tool_result", name: "list_sources", id: "1", ok: true },
		{ type: "turn", n: 2 },
		{ type: "text", text: "Pēc " },
		{ type: "text", text: "rīka." },
		{ type: "tool", name: "list_sources", id: "2" },
		{ type: "turn", n: 3 },
		{ type: "text", text: "Gala atbilde." },
	]);
	assert.deepEqual(runRecordOf("r", t, true, { answer: "Gala atbilde." }).notes, ["Pirms rīka.", "Pēc rīka."]);
	assert.deepEqual(runRecordOf("r", t, false, { end: "stopped", answer: "" }).notes, ["Pirms rīka.", "Pēc rīka.", "Gala atbilde."], "a stopped run's last words are not lost");
	assert.equal(runRecordOf("r", newTrace(), true, { answer: "x" }).notes, undefined);
});

test("38.0 an answer the agent wrote before one more tool call and then repeated as the run's answer is a note once less: the bubble shows it once", () => {
	const t = newTrace();
	feed(t, [
		{ type: "turn", n: 1 },
		{ type: "text", text: "Gatavs." },
		{ type: "tool", name: "list_sources", id: "1" },
		{ type: "tool_result", name: "list_sources", id: "1", ok: true },
	]);
	// the last message ended with the tool call, so "Gatavs." is a note; the run's answer is the same words
	assert.equal(runRecordOf("r", t, true, { answer: "Gatavs." }).notes, undefined);
	assert.deepEqual(runRecordOf("r", t, true, { answer: "Cita atbilde." }).notes, ["Gatavs."]);
});

test("38.0 notices: a retry line replaces the last retry line, a compaction start goes away when it is done (its summary is a line of the transcript), a failure stays, [lietotne] notes are notices", () => {
	const t = newTrace();
	feed(t, [
		{ type: "text", text: "Sāku. " },
		{ type: "retry", attempt: 1, of: 3, delayMs: 2000, message: "fetch failed" },
		{ type: "retry", attempt: 2, of: 3, delayMs: 4000, message: "fetch failed" },
		{ type: "compact", phase: "start", before: 150_000 },
		{ type: "compact", phase: "done", before: 150_000, after: 20_000 },
		{ type: "text", text: "\n\n[lietotne] Atkārto ar OpenAI (rezerve).\n\n" },
		{ type: "compact", phase: "start", before: 160_000 },
		{ type: "compact", phase: "failed", before: 160_000, message: "nav ko saspiest" },
	]);
	const r = runRecordOf("r", t, true);
	assert.equal(r.notices!.length, 3, JSON.stringify(r.notices));
	assert.match(r.notices![0]!, /Atkārto 2\/3 pēc 4 s/);
	assert.equal(r.notices![1], "Atkārto ar OpenAI (rezerve).");
	assert.match(r.notices![2]!, /Saspiešana neizdevās.*nav ko saspiest/);
	assert.deepEqual(r.notes, ["Sāku."], "what streamed before the retry stays above its line");
});

test("38.0 what the app said after the run's work (the revision capture, a failure of it) is `after`, not part of the answer", () => {
	const t = newTrace();
	feed(t, [{ type: "text", text: "Atbilde." }, { type: "done", text: "Atbilde." }]);
	t.sealedAt = Date.now();
	feed(t, [
		{ type: "text", text: "\n\n[lietotne] Fiksē revīziju un pārbauda telpas…" },
		{ type: "text", text: "\n[lietotne] Revīzija 4 fiksēta." },
		{ type: "error", engine: "pi", message: "Revīzija netika fiksēta: Revit nav pieejams" },
	]);
	const r = runRecordOf("r", t, true, { answer: "Atbilde." });
	assert.deepEqual(r.after, ["Fiksē revīziju un pārbauda telpas…", "Revīzija 4 fiksēta.", "Revīzija netika fiksēta: Revit nav pieejams"]);
	assert.equal(r.error, undefined, "an error after the work is the app's report, not the run's failure");
	assert.equal(r.notices, undefined);
});

test("38.0 approvals keep their answer; one closed with no answer keeps none", () => {
	const confirms: ConfirmRecord[] = [
		{ id: "r:c1", tool: "revit_a", batch: "[]", allow: true },
		{ id: "r:c2", tool: "revit_b", batch: "[]", allow: false },
		{ id: "r:c3", tool: "revit_c", batch: "[]" },
	];
	const r = runRecordOf("r", newTrace(), true, { confirms });
	assert.deepEqual(r.confirms!.map((c) => [c.id, c.allow]), [["r:c1", true], ["r:c2", false], ["r:c3", undefined]]);
	assert.ok(!("allow" in r.confirms![2]!));
});

test("38.0 a run that worked, was stopped or failed with no answer says how it ended; a plain run with nothing to say writes no line (as before)", () => {
	assert.equal(answerWords("Atbilde", { did: true, aborted: true, failed: true }), "Atbilde");
	assert.equal(answerWords("  ", { did: false, aborted: true, failed: false }), "(Apturēts pirms atbildes.)");
	assert.equal(answerWords("", { did: false, aborted: false, failed: true }), "(Gājiens beidzās ar kļūdu pirms atbildes.)");
	assert.equal(answerWords("", { did: true, aborted: false, failed: false }), "(Darbs pabeigts bez teksta atbildes.)");
	assert.equal(answerWords("", { did: false, aborted: false, failed: false }), "", "no invented sentence the Asana worker or a routine could take for the agent's answer");
});

test("38.0 the Claude SDK's own compaction (a done with no start, no transcript line) is a notice; the app's own (start, then done) is not; a text between two retries starts a new retry line", () => {
	const sdk = newTrace();
	feed(sdk, [{ type: "compact", phase: "done", before: 150_000, after: 20_000 }]);
	assert.equal(runRecordOf("r", sdk, true).notices!.length, 1);
	assert.match(runRecordOf("r", sdk, true).notices![0]!, /^Saruna saspiesta: .* → ≈/);

	const own = newTrace();
	feed(own, [{ type: "compact", phase: "start", before: 150_000 }, { type: "text", text: "\n\n[lietotne] kaut kas\n\n" }, { type: "compact", phase: "done", before: 150_000, after: 20_000 }]);
	assert.equal(runRecordOf("r", own, true).notices!.length, 2, "the start line stays when another notice came between, but no second 'saspiesta' line is made");
	assert.ok(!runRecordOf("r", own, true).notices!.some((n) => /^Saruna saspiesta/.test(n)));
	// the next SDK compaction after an own one is a notice again
	feed(own, [{ type: "compact", phase: "done", before: 160_000, after: 30_000 }]);
	assert.ok(runRecordOf("r", own, true).notices!.some((n) => /^Saruna saspiesta/.test(n)));

	const retries = newTrace();
	feed(retries, [
		{ type: "retry", attempt: 1, of: 3, delayMs: 1000, message: "a" },
		{ type: "retry", attempt: 2, of: 3, delayMs: 1000, message: "a" },
		{ type: "tool", name: "list_sources", id: "1" },
		{ type: "turn", n: 2 },
		{ type: "retry", attempt: 3, of: 3, delayMs: 1000, message: "a" },
		{ type: "text", text: "Nu jau runāju." },
		{ type: "retry", attempt: 1, of: 3, delayMs: 1000, message: "b" },
	]);
	const n = runRecordOf("r", retries, true).notices!;
	assert.equal(n.length, 2, JSON.stringify(n));
	assert.match(n[0]!, /Atkārto 3\/3/, "a tool call and a turn draw no line in the chat, so the retries around them are one line");
	assert.match(n[1]!, /Atkārto 1\/3/);
});

// ---- what a model reads ---------------------------------------------------------------------------------------------

test("38.0 the display-only fields change nothing a model is given: seed, summarizer messages, redo and branch counting", () => {
	const at = (n: number) => new Date(Date.UTC(2026, 10, 25, 8, n)).toISOString();
	const plain: ChatEntry[] = [
		{ role: "user", text: "jautājums", at: at(0) },
		{ role: "assistant", text: "atbilde", at: at(1) },
		{ role: "user", text: "otrais", at: at(2) },
	];
	const rich: ChatEntry[] = [
		plain[0]!,
		{ ...plain[1]!, run: { runId: "r", ms: 5, steps: 1, ok: false, lanes: [], stepList: [{ label: "x", status: "failed", detail: "d" }], end: "failed", error: "kļūda", notes: ["piezīme"], confirms: [{ id: "c", tool: "t", batch: "b" }], notices: ["n"], after: ["a"] } },
		plain[2]!,
	];
	assert.deepEqual(seedFromTranscript(rich), seedFromTranscript(plain));
	assert.deepEqual(entriesAsMessages(rich), entriesAsMessages(plain));
	assert.ok(!JSON.stringify(entriesAsMessages(rich)).includes("piezīme"));
});

test("38.0 the app's own brief to a checked agent is not a message of the user: redo and a branch count only the user's lines", () => {
	const at = (n: number) => new Date(Date.UTC(2026, 10, 25, 8, n)).toISOString();
	const entries: ChatEntry[] = [
		{ role: "user", text: "uzdevums", at: at(0) },
		{ role: "assistant", text: "pirmā atbilde", at: at(1) },
		{ role: "user", text: "Pārbaude atrada problēmas…", at: at(2), from: "app" },
		{ role: "assistant", text: "labotā atbilde", at: at(3) },
		{ role: "assistant", kind: "compaction", text: "kopsavilkums", at: at(4) },
		{ role: "user", text: "otrais jautājums", at: at(5) },
	];
	assert.deepEqual(ownUserLines(entries).map((e) => e.text), ["uzdevums", "otrais jautājums"]);
});

// ---- the activity feed ----------------------------------------------------------------------------------------------

const log = (max?: number) => {
	const sent: Activity[] = [];
	const l = new ActivityLog({ send: (a) => sent.push(a), sources: () => [], levelOf: () => "read", templates: [], ...(max ? { max } : {}) });
	return { l, sent };
};
const finish = (l: ActivityLog, id: string) => {
	l.event(id, { type: "text", text: "x" });
	l.event(id, { type: "done", text: "x" });
};

test("38.0 a run the window started is found under its thread and agent from its first line, before any event", () => {
	const { l, sent } = log();
	l.begin("P1", "Ko dara šis fails?", "run1", { threadId: "t9", agent: "lead" });
	l.bind("run1");
	assert.equal(sent.length, 1);
	assert.deepEqual([sent[0]!.kind, sent[0]!.thread, sent[0]!.agent], ["start", "t9", "lead"]);
	// the events that follow stamp the same
	l.event("run1", { type: "tool", name: "list_sources", id: "1" }, { threadId: "t9", agent: "lead", projectId: "P1", wave: "w" });
	assert.ok(sent.every((a) => a.thread === "t9"));
	// a run begun with no meta (the held message path) still opens, with its first event's own
	l.begin("P1", "cits", "run2");
	l.event("run2", { type: "text", text: "a" }, { threadId: "t2", agent: "eks", projectId: "P1", wave: "w" });
	assert.equal(l.recent().find((a) => a.run === "run2" && a.kind === "start")!.thread, "t2");
});

test("38.0 past the cap whole finished runs leave, oldest first; a running run is never cut", () => {
	const { l } = log(30);
	l.begin("P1", "ilgais darbs", "going");
	l.bind("going");
	for (let i = 0; i < 6; i++) l.event("going", { type: "tool", name: "list_sources", id: `g${i}` });
	for (let n = 0; n < 12; n++) {
		const id = `done${n}`;
		l.begin("P1", `darbs ${n}`, id);
		l.bind(id);
		l.event(id, { type: "tool", name: "list_sources", id: "t" });
		l.event(id, { type: "tool_result", name: "list_sources", id: "t", ok: true });
		finish(l, id);
	}
	const runs = groupRuns(l.recent());
	assert.ok(runs.some((g) => g.run === "going"), "the running run stays");
	const going = runs.find((g) => g.run === "going")!;
	assert.equal(going.lines[0]!.kind, "start", "with its first line");
	assert.ok(going.lines.filter((x) => x.kind === "tool").length >= 6);
	assert.equal(isRunning(going.lines), true);
	// every other run on the list is whole: its start and its end
	for (const g of runs.filter((x) => x.run !== "going")) assert.deepEqual([g.lines[0]!.kind, g.lines.at(-1)!.kind], ["start", "done"], g.run);
	assert.ok(!runs.some((g) => g.run === "done0"), "the oldest finished run went first");
	assert.ok(runs.some((g) => g.run === "done11"), "the newest stays");
});

test("38.0 a finished run never looks running again: a late line of a run whose lines are gone is dropped", () => {
	const { l, sent } = log(12);
	l.begin("P1", "pirmais", "old");
	l.bind("old");
	finish(l, "old");
	for (let n = 0; n < 8; n++) {
		const id = `n${n}`;
		l.begin("P1", `darbs ${n}`, id);
		l.bind(id);
		finish(l, id);
	}
	assert.equal(l.recent().some((a) => a.run === "old"), false, "its lines were pushed out");
	const before = sent.length;
	// the usage count and the app's revision note arrive after the run ended and its lines are gone
	l.event("old", { type: "usage", input: 1, output: 1, cacheRead: 0, cacheWrite: 0, cost: null });
	l.event("old", { type: "text", text: "\n[lietotne] Revīzija fiksēta." });
	assert.equal(sent.length, before, "nothing was sent for it");
	assert.equal(l.recent().some((a) => a.run === "old"), false);
	for (const g of groupRuns(l.recent())) assert.equal(isRunning(g.lines), false, g.run);
});

test("38.0 a forgotten run (past the run limit) is not opened again by a late event", () => {
	const { l } = log(100_000);
	for (let n = 0; n < 230; n++) {
		const id = `f${n}`;
		l.begin("P1", `darbs ${n}`, id);
		l.bind(id);
		finish(l, id);
	}
	const count = l.recent().filter((a) => a.run === "f0" && a.kind === "start").length;
	l.event("f0", { type: "text", text: "\n[lietotne] vēla piezīme" });
	l.bind("f0");
	assert.equal(l.recent().filter((a) => a.run === "f0" && a.kind === "start").length, count, "no second start line");
	assert.equal(isRunning(l.recent().filter((a) => a.run === "f0")), false);
});

// ---- the coordinator: approvals and the end of a run ------------------------------------------------------------------

function coordRig() {
	const dir = tmp("rec-coord-");
	const stores = new Map<string | null, ThreadStore>();
	const threads = (p: string | null) => stores.get(p) ?? (stores.set(p, new ThreadStore(join(dir, `th-${p ?? "_"}`))), stores.get(p)!);
	const events: { runId: string; e: RunEvent }[] = [];
	const seen: { confirms?: readonly ConfirmRecord[]; ask?: (r: never) => Promise<boolean>; emit?: (e: RunEvent) => void; signal?: AbortSignal; end?: (r: { ok: boolean; answer: string }) => void }[] = [];
	const runner = {
		run: (i: { confirms?: readonly ConfirmRecord[]; ask: (r: never) => Promise<boolean>; emit: (e: RunEvent) => void; signal: AbortSignal }) =>
			new Promise<{ ok: boolean; answer: string; confirmedBatches: number }>((resolve) => {
				seen.push({ confirms: i.confirms, ask: i.ask, emit: i.emit, signal: i.signal, end: (r) => resolve({ ...r, confirmedBatches: 0 }) });
			}),
	};
	const c = new Coordinator({
		runner: runner as never,
		threads,
		settings: () => ({ ...DEFAULT_SETTINGS, maxParallelAgents: 3 }),
		emit: (runId, e) => void events.push({ runId, e }),
		queueFile: join(dir, "queue.json"),
		specs: () => [],
		holds: new Holds(),
		incidents: new IncidentStore(),
		departments: () => DEFAULT_DEPARTMENTS,
	});
	const thread = threads("P1").create({ projectId: "P1", agent: "lead", title: "A", startedBy: "user" });
	const send = () => c.start({ threadId: thread.id, projectId: "P1", text: "darbs", focus: [], cause: { by: "user" } });
	const settle = () => new Promise((r) => setTimeout(r, 20));
	return { c, send, seen, events, settle, thread };
}

test("38.0 each approval the run asked for is handed to the runner with its answer; a card closed by the run's end keeps none", async () => {
	const r = coordRig();
	const { runId } = await r.send();
	await r.settle();
	const s = r.seen[0]!;
	const first = s.ask!({ id: "c1", batch: [{ tool: "revit_set", args: { a: 1 } }] } as never);
	const second = s.ask!({ id: "c2", batch: [{ tool: "revit_set", args: { a: 2 } }] } as never);
	await r.settle();
	assert.deepEqual(s.confirms!.map((x) => x.id), [`${runId}:c1`, `${runId}:c2`]);
	r.c.confirm(`${runId}:c1`, true);
	assert.equal(await first, true);
	s.end!({ ok: true, answer: "gatavs" });
	assert.equal(await second, false, "the run's end closes the other card");
	await r.settle();
	assert.deepEqual(s.confirms!.map((x) => x.allow), [true, undefined]);
	assert.match(s.confirms![0]!.batch, /revit_set/);
});

test("38.0 a run that ends with no done or error is told it ended (the activity feed would show it running for good); one that sent its own is not told twice", async () => {
	const r = coordRig();
	const a = await r.send();
	await r.settle();
	r.seen[0]!.end!({ ok: true, answer: "ok" });
	await r.settle();
	const ended = r.events.filter((x) => x.runId === a.runId && (x.e.type === "done" || x.e.type === "error"));
	assert.deepEqual(ended.map((x) => x.e.type), ["done"]);
	assert.equal((ended[0]!.e as { text: string }).text, "", "no second copy of the answer for the chat");

	const b = await r.send();
	await r.settle();
	r.seen[1]!.emit!({ type: "done", text: "gatavs" });
	r.seen[1]!.end!({ ok: true, answer: "gatavs" });
	await r.settle();
	assert.equal(r.events.filter((x) => x.runId === b.runId && x.e.type === "done").length, 1);
});

test("38.0 a run that failed with no error event says why", async () => {
	const r = coordRig();
	const a = await r.send();
	await r.settle();
	r.seen[0]!.end!({ ok: false, answer: "" });
	await r.settle();
	const errs = r.events.filter((x) => x.runId === a.runId && x.e.type === "error");
	assert.equal(errs.length, 1);
	assert.match((errs[0]!.e as { message: string }).message, /bez rezultāta/);
});

// ---- the runner: what is written, and when ---------------------------------------------------------------------------

type Script = (o: AntigravityRunOptions) => Promise<void> | void;

function runnerRig(script: Script, runsDirIsAFile = false) {
	const dir = tmp("rec-run-");
	// the folder of the run cannot be made (a file stands where it should be): the run falls over before it writes the user's line
	if (runsDirIsAFile) writeFileSync(join(dir, "runs"), "x");
	const stores = new Map<string | null, ThreadStore>();
	const threads = (p: string | null) => stores.get(p) ?? (stores.set(p, new ThreadStore(join(dir, `th-${p ?? "_"}`))), stores.get(p)!);
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const spec: AgentSpec = { id: "lead", name: "Lead", description: "", prompt: "", tools: [] };
	const changed: number[] = [];
	const runner = new ThreadRunner({
		runtime: async () => rt,
		settings: () => ({ ...DEFAULT_SETTINGS, provider: ANTIGRAVITY, model: "gemini-3.8-flash" }),
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => null,
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => [spec],
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => undefined,
		antigravityRun: ((o: AntigravityRunOptions) => script(o)) as never,
		threads,
		locks: new LockRegistry(),
		onThread: () => void changed.push(threads(null).transcript(thread.id).length),
	});
	const thread = threads(null).create({ projectId: null, agent: "lead", title: "t", startedBy: "user" });
	const go = (text: string, signal = new AbortController().signal, confirms?: ConfirmRecord[]) => {
		const events: RunEvent[] = [];
		const done = runner.run({ runId: `r${Math.random().toString(36).slice(2, 8)}`, thread, spec, text, focus: [], files: { images: [], text: "", refs: [] }, wave: "w", signal, emit: (e) => void events.push(e), ask: async () => false, ...(confirms ? { confirms } : {}) });
		return { events, done };
	};
	const lines = () => threads(null).transcript(thread.id);
	return { go, lines, changed };
}

test("38.0 a run that did work and answered: one answer line with the steps, the text between the calls and the answer", async () => {
	const r = runnerRig((o) => {
		o.onEvent({ type: "turn", n: 1 });
		o.onEvent({ type: "text", text: "Paskatīšos." });
		o.onEvent({ type: "tool", name: "list_sources", id: "1" });
		o.onEvent({ type: "tool_result", name: "list_sources", id: "1", ok: true });
		o.onEvent({ type: "turn", n: 2 });
		o.onEvent({ type: "text", text: "Gatavs." });
		o.onEvent({ type: "done", text: "Gatavs." });
	});
	const x = r.go("Pasaki");
	await x.done;
	const last = r.lines().at(-1)!;
	assert.equal(last.role, "assistant");
	assert.equal(last.text, "Gatavs.");
	assert.equal(last.run!.steps, 1);
	assert.deepEqual(last.run!.notes, ["Paskatīšos."]);
	assert.deepEqual(last.run!.stepList!.map((s) => [s.tool, s.status]), [["list_sources", "ok"]]);
	assert.equal(r.lines().filter((e) => e.role === "assistant").length, 1, "written once");
	assert.ok(r.changed.length > 0, "the window is told the line is there");
});

test("38.0 a run that only talked gets its record; a failed one with no answer gets its words and its error; none is empty", async () => {
	const talk = runnerRig((o) => void o.onEvent({ type: "done", text: "Sveiki" }));
	await talk.go("Sveiki").done;
	assert.equal(talk.lines().at(-1)!.run!.steps, 0);
	assert.equal(talk.lines().at(-1)!.text, "Sveiki");

	const bad = runnerRig((o) => void o.onEvent({ type: "error", engine: "pi", message: `401 ${KEY}` }));
	const res = await bad.go("Dari").done;
	assert.equal(res.ok, false);
	const line = bad.lines().at(-1)!;
	assert.equal(line.text, "(Gājiens beidzās ar kļūdu pirms atbildes.)");
	assert.equal(line.run!.end, "failed");
	assert.match(line.run!.error!, /401/);
	assert.ok(!line.run!.error!.includes("sk-ant"), "the key is masked");

	// a plain run that did nothing and said nothing writes no answer line (no invented sentence, no empty line): only the user's own line is there
	const none = runnerRig(() => undefined);
	await none.go("Nekas").done;
	assert.deepEqual(none.lines().map((e) => e.role), ["user"]);
	assert.ok(none.lines().every((e) => e.text.trim().length > 0), "no line is empty");
});

test("38.0 a run that fell over before the user's line was written leaves no answer line without a request above it", async () => {
	const r = runnerRig(() => undefined, true);
	const res = await r.go("Neizdosies").done;
	assert.equal(res.ok, false);
	assert.deepEqual(r.lines(), []);
});

test("38.0 Stop writes the line before the run is over (before the window is told): the partial text, the steps so far and the approval that got no answer", async () => {
	const ac = new AbortController();
	let atAbort = -1;
	const r = runnerRig((o) => {
		o.onEvent({ type: "text", text: "Sāku rakstīt atbildi" });
		o.onEvent({ type: "tool", name: "list_sources", id: "1" });
		o.onEvent({ type: "text", text: "Vēl pusē" });
		return new Promise<void>((resolve) => {
			o.signal?.addEventListener("abort", () => resolve(), { once: true });
		});
	});
	const confirms: ConfirmRecord[] = [{ id: "r:c1", tool: "revit_x", batch: "[]" }];
	const x = r.go("Dari", ac.signal, confirms);
	await new Promise((res) => setTimeout(res, 50));
	ac.abort();
	// synchronously inside the abort: what a window reads right after Stop finds the line
	atAbort = r.lines().filter((e) => e.role === "assistant").length;
	const res = await x.done;
	assert.equal(atAbort, 1, "written at the moment of Stop");
	assert.equal(res.ok, false);
	const line = r.lines().at(-1)!;
	assert.equal(line.text, "(Apturēts pirms atbildes.)");
	assert.equal(line.run!.end, "stopped");
	assert.deepEqual(line.run!.notes, ["Sāku rakstīt atbildi", "Vēl pusē"]);
	assert.deepEqual(line.run!.stepList!.map((s) => s.status), ["stopped"]);
	assert.deepEqual(line.run!.confirms!.map((c) => c.allow), [undefined]);
	assert.equal(r.lines().filter((e) => e.role === "assistant").length, 1, "once, not again when the run unwinds");
});
