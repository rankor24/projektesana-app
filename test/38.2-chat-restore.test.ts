// 38.2 the chat shows the same thing before and after a thread switch, a return to the thread, a reload or a restart: the lines are composed from the saved transcript,
// the runs this window has seen and the messages it sent (never from what one component happened to hold), a message is never drawn twice, a finished run keeps its card,
// an answered approval stays answered, and the feed drops whole finished runs only.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { Activity } from "../src/shared/activity.ts";
import { ACTIVITY_KEEP, addActivity, confirmState, evictRuns, groupRuns, isRunning, runAgent, runEnd, runThread } from "../src/shared/activity.ts";
import type { ChatEntry, RunRecord } from "../src/shared/api.ts";
import type { QueueView } from "../src/shared/thread-types.ts";
import type { LogEntry } from "../src/shared/agent-log.ts";
import { apply, composeChat, hasCard, historyLines, isCovered, lateLines, runSpans, splitNotices, stamp, stepsFromLog, trailingUsers, type Line, type LiveRun, type PendingSend } from "../src/renderer/shell/chat-lines.ts";
import { __test, addSend, bindConv, convKey, dropSend, isKnownLead, noteLead, patchExtras, resetChatStore } from "../src/renderer/shell/chat-store.ts";
import { keptGet, keptSet } from "../src/renderer/shell/kept.ts";
import { tr } from "../src/renderer/i18n/index.ts";

const at = (min: number) => new Date(Date.UTC(2026, 11, 4, 10, min, 0)).toISOString();
const rec = (runId: string, more: Partial<RunRecord> = {}): RunRecord => ({ runId, ms: 4000, steps: 0, ok: true, lanes: [], ...more });
const user = (text: string, min: number): ChatEntry => ({ role: "user", text, at: at(min) });
const answer = (text: string, min: number, run?: RunRecord): ChatEntry => ({ role: "assistant", text, at: at(min), ...(run ? { run } : {}) });
const kinds = (ls: Line[]) => ls.map((l) => l.kind);
const live = (id: string, more: Partial<LiveRun> = {}): LiveRun => ({ id, threadId: "T1", projectId: "P", lines: [], lateText: "", lateErrors: [], startedAt: at(1), startedMs: Date.parse(at(1)), ended: false, settledSeq: null, ...more });

// ---- the saved lines ------------------------------------------------------------------------------------------------------------------------

test("38.2 a saved answer brings back its card with the steps, the helpers, the answered approvals, the notices and the notes in order", () => {
	const run = rec("r1", {
		steps: 2,
		stepList: [
			{ label: "Lasa avotu", tool: "read_source", status: "ok", ms: 800 },
			{ label: "Raksta atmiņā", tool: "memory_write", status: "failed", detail: "nav atļauts" },
		],
		lanes: [{ id: "l1", label: "palīgs", ok: true, tools: ["Lasa avotu"] }],
		confirms: [{ id: "c1", tool: "revit_set_parameter", batch: "[]", allow: true }, { id: "c2", tool: "x", batch: "[]" }],
		notices: ["Savienojums pārtrūka (503). Atkārto 1/3 pēc 2 s…"],
		notes: ["Vispirms izlasīšu avotu.", "  "],
		after: ["Fiksē revīziju…"],
	});
	const ls = historyLines(answer("Gatavs.", 3, run));
	assert.deepEqual(kinds(ls), ["pastRun", "confirm", "confirm", "notice", "assistant", "notice"]);
	const confirms = ls.filter((l) => l.kind === "confirm");
	assert.deepEqual(confirms.map((c) => [c.kind === "confirm" && c.answered, c.kind === "confirm" && c.allow]), [[true, true], [true, undefined]]);
	const a = ls.find((l) => l.kind === "assistant");
	assert.deepEqual(a?.kind === "assistant" && a.notes, ["Vispirms izlasīšu avotu."]);
	assert.equal(a?.kind === "assistant" && a.text, "Gatavs.");
});

test("38.2 a stopped or failed run shows its end as an error line with the reason, and a plain answer gets no empty card", () => {
	const stopped = historyLines(answer("Apturēts.", 3, rec("r1", { ok: false, end: "stopped" })));
	assert.deepEqual(kinds(stopped), ["pastRun", "assistant", "error"]);
	assert.equal(stopped[2]?.kind === "error" && stopped[2].text, tr("Gājiens apturēts."));
	const failed = historyLines(answer("", 3, rec("r2", { ok: false, end: "failed", error: "503 provider down" })));
	assert.deepEqual(kinds(failed), ["pastRun", "error"]);
	assert.equal(failed[1]?.kind === "error" && failed[1].text, "503 provider down");
	assert.equal(hasCard(rec("r3")), false);
	assert.deepEqual(kinds(historyLines(answer("Sveiki.", 3, rec("r3")))), ["assistant"]);
});

test("38.2 an old record (counts only) still draws, and the app's own brief is a notice, not a user line", () => {
	const old = historyLines(answer("Gatavs.", 3, rec("r1", { steps: 5 })));
	assert.deepEqual(kinds(old), ["pastRun", "assistant"]);
	const brief = historyLines({ role: "user", text: "Pārbaudi izmaiņas.", at: at(2), from: "app" });
	assert.deepEqual(brief, [{ kind: "notice", text: "Pārbaudi izmaiņas.", app: true, at: at(2) }]);
	assert.deepEqual(kinds(historyLines(user("Sveiki", 1))), ["user"]);
});

// ---- the chat from the transcript and the runs ----------------------------------------------------------------------------------------------

test("38.2 a run the transcript has answered adds nothing of its own; the same chat comes out before and after", () => {
	const entries = [user("Sveiki", 1), answer("Gatavs.", 3, rec("r1", { steps: 1, stepList: [{ label: "Lasa", status: "ok" }] }))];
	const without = composeChat({ entries, historySeq: 5, runs: [], sends: [] });
	const withRun = composeChat({ entries, historySeq: 5, runs: [live("r1", { ended: true, settledSeq: 2, lines: [{ kind: "assistant", text: "Gatavs." }] })], sends: [{ runId: "r1", text: "Sveiki", at: at(1), queued: false }] });
	assert.deepEqual(withRun.lines, without.lines);
	assert.equal(withRun.following, null);
	assert.deepEqual(withRun.uncovered, []);
});

test("38.2 a run still going is drawn after its message once: the message is in the transcript and in the send, and counts once", () => {
	const entries = [user("Sveiki", 1)];
	const sends: PendingSend[] = [{ runId: "r1", text: "Sveiki", at: at(1), queued: false }];
	const c = composeChat({ entries, historySeq: 5, runs: [live("r1", { lines: [{ kind: "assistant", text: "Domāju" }] })], sends });
	assert.deepEqual(kinds(c.lines), ["user", "run", "assistant"]);
	assert.equal(c.following, "r1");
	// the window was reloaded: no send, no lines of the run before now: the transcript's message and the card
	const reloaded = composeChat({ entries, historySeq: 5, runs: [live("r1")], sends: [] });
	assert.deepEqual(kinds(reloaded.lines), ["user", "run"]);
});

test("38.2 the same words sent twice are two messages (matched by order, not by text)", () => {
	const entries = [user("jā", 1), answer("ok", 2, rec("r1")), user("jā", 3)];
	const sends: PendingSend[] = [{ runId: "r2", text: "jā", at: at(3), queued: false }];
	const c = composeChat({ entries, historySeq: 9, runs: [live("r2", { startedMs: Date.parse(at(3)) })], sends });
	assert.deepEqual(kinds(c.lines), ["user", "assistant", "user", "run"]);
});

test("38.2 a queued message and its card 'Gaida rindā' show before the transcript has it, and are not doubled once it has", () => {
	const sends: PendingSend[] = [{ runId: "q1", text: "Vēlāk", at: at(5), queued: true }];
	const waiting = composeChat({ entries: [answer("ok", 2, rec("r0"))], historySeq: 1, runs: [], sends });
	assert.deepEqual(kinds(waiting.lines), ["assistant", "user", "run"]);
	assert.equal(waiting.queued, true);
	assert.deepEqual(waiting.lines[2], { kind: "run", runId: "q1", queued: true });
	// its run started: the transcript holds the message, a live run (no events yet) is the card
	const started = composeChat({ entries: [answer("ok", 2, rec("r0")), user("Vēlāk", 6)], historySeq: 2, runs: [live("q1", { startedMs: Date.parse(at(6)) })], sends });
	assert.deepEqual(kinds(started.lines), ["assistant", "user", "run"]);
	assert.equal(started.queued, false);
	assert.deepEqual(started.lines[2], { kind: "run", runId: "q1" });
});

test("38.2 an ended run whose answer is not saved yet stays with its text and its late note; when saved, the transcript's answer replaces it", () => {
	const r = live("r1", { ended: true, settledSeq: 4, lines: [{ kind: "assistant", text: "Pilna atbilde" }], lateText: "\n\n[lietotne] Fiksē revīziju…" });
	const before = composeChat({ entries: [user("Sveiki", 1)], historySeq: 3, runs: [r], sends: [] });
	assert.deepEqual(kinds(before.lines), ["user", "run", "assistant", "notice"]);
	assert.deepEqual(before.uncovered, ["r1"]);
	assert.equal(before.following, null);
	// read after it settled, with an answer written since it began: covered without a record id (older transcript)
	const after = composeChat({ entries: [user("Sveiki", 1), answer("Pilna atbilde", 2)], historySeq: 9, runs: [r], sends: [] });
	assert.deepEqual(kinds(after.lines), ["user", "assistant"]);
	// read before it settled: the answer there (if any) is another run's
	assert.equal(isCovered(r, [user("Sveiki", 1), answer("cits", 2)], 3), false);
	assert.equal(isCovered(r, [answer("x", 2, rec("r1"))], 1), true);
});

test("38.2 a late note the record does not hold is added under the answer; one it holds is not doubled", () => {
	const r = live("r1", { ended: true, settledSeq: 1, lateText: "\n[lietotne] Revīzija fiksēta.", lateErrors: ["Revīzija netika fiksēta: x"] });
	const held = composeChat({ entries: [answer("ok", 2, rec("r1", { after: ["Revīzija fiksēta."] }))], historySeq: 2, runs: [r], sends: [] });
	assert.deepEqual(held.lines.map((l) => (l.kind === "notice" ? l.text : l.kind)), ["assistant", "Revīzija fiksēta.", "Revīzija netika fiksēta: x"]);
	assert.deepEqual(lateLines(r).map((l) => l.kind === "notice" && !!l.bad), [false, true]);
	assert.deepEqual(splitNotices("[lietotne] A\n[lietotne] B"), ["A", "B"]);
});

test("38.2 the window's own compaction line stays until the transcript's own line replaces it", () => {
	const local = { line: { kind: "compact", phase: "done", text: "Saruna saspiesta" } as Line, at: at(4) };
	const one = composeChat({ entries: [user("a", 1)], historySeq: 1, runs: [], sends: [], locals: [local] });
	assert.deepEqual(kinds(one.lines), ["user", "compact"]);
	const two = composeChat({ entries: [user("a", 1), { role: "assistant", kind: "compaction", text: "kopsavilkums", at: at(4), tokens: { before: 9000, after: 900 } }], historySeq: 2, runs: [], sends: [], locals: [local] });
	assert.deepEqual(kinds(two.lines), ["user", "compact"]);
	assert.equal(two.lines[1]?.kind === "compact" && two.lines[1].phase, "past");
});

test("38.2 trailing user lines are counted by kind, from the last answer back", () => {
	const entries: ChatEntry[] = [user("a", 1), answer("b", 2), user("c", 3), { role: "user", text: "mail", at: at(4), mail: [{ from: "x", to: "y", text: "z" } as never] }, { role: "user", text: "app", at: at(5), from: "app" }];
	assert.deepEqual(trailingUsers(entries, Date.parse(at(3))), { user: 1, mail: 1, app: 1 });
	assert.deepEqual(trailingUsers(entries, Date.parse(at(5))), { user: 0, mail: 0, app: 1 });
});

// ---- events ---------------------------------------------------------------------------------------------------------------------------------

test("38.2 a window that joined late gets the whole last message from done; text already shown is not doubled", () => {
	let ls: Line[] = [{ kind: "assistant", text: "galu" }];
	ls = apply(ls, { type: "done", text: "Šī ir pilna atbilde, ar galu" });
	assert.deepEqual(ls, [{ kind: "assistant", text: "Šī ir pilna atbilde, ar galu" }]);
	assert.deepEqual(apply(ls, { type: "done", text: "Šī ir pilna atbilde, ar galu" }), ls);
	assert.deepEqual(apply([], { type: "done", text: "viss" }), [{ kind: "assistant", text: "viss" }]);
	const stamped = stamp([{ kind: "user", text: "a" }, { kind: "assistant", text: "b", at: at(1) }], at(2));
	assert.deepEqual(stamped.map((l) => ("at" in l ? l.at : undefined)), [at(2), at(1)]);
});

test("38.2 stepsFromLog gives the run's own calls with their results; a call with no result is a stopped step; helpers' calls are left out", () => {
	const log = [
		{ n: 1, at: 1, kind: "tool", title: "read_source", name: "read_source", id: "a", text: "{}" },
		{ n: 2, at: 2, kind: "result", title: "ok", id: "a", ok: true, ms: 120 },
		{ n: 3, at: 3, kind: "tool", title: "set_fact", name: "set_fact", id: "b", text: "{}" },
		{ n: 4, at: 4, kind: "result", title: "failed", id: "b", ok: false, text: "nav atļauts", ms: 5 },
		{ n: 5, at: 5, kind: "tool", title: "list_sources", name: "list_sources", id: "c" },
		{ n: 6, at: 6, kind: "tool", title: "read_source", name: "read_source", id: "d", lane: { id: "l1", label: "palīgs" } },
	] as unknown as LogEntry[];
	const steps = stepsFromLog(log);
	assert.deepEqual(steps.map((s) => [s.tool, s.status]), [["read_source", "ok"], ["set_fact", "failed"], ["list_sources", "stopped"]]);
	assert.equal(steps[1]?.detail, "nav atļauts");
	assert.equal(steps[0]?.ms, 120);
});

// ---- the activity feed and the approval card --------------------------------------------------------------------------------------------------

const line = (run: string, kind: Activity["kind"], more: Partial<Activity> = {}): Activity => ({ run, project: "P", who: "agent", at: at(1), kind, text: kind, ...more });

test("38.2 the feed drops whole finished runs when it is full, never a running run and never single lines of a run", () => {
	let list: Activity[] = [];
	for (let r = 0; r < 5; r++) {
		list = addActivity(list, line(`old${r}`, "start"), 12);
		for (let i = 0; i < 2; i++) list = addActivity(list, line(`old${r}`, "tool", { step: `s${i}` }), 12);
		list = addActivity(list, line(`old${r}`, "done"), 12);
	}
	list = addActivity(list, line("going", "start"), 12);
	for (let i = 0; i < 6; i++) list = addActivity(list, line("going", "tool", { step: `g${i}` }), 12);
	const groups = groupRuns(list);
	assert.ok(groups.some((g) => g.run === "going" && g.lines.length === 7), "the running run is whole");
	for (const g of groups.filter((g) => g.run.startsWith("old"))) assert.equal(g.lines.length, 4, `${g.run} is whole or gone`);
	assert.ok(list.length <= 12 + 4);
	assert.ok(ACTIVITY_KEEP > 600);
	// a step line replaces its earlier self
	const a = addActivity([line("r", "tool", { step: "s", status: "running" })], line("r", "tool", { step: "s", status: "ok" }));
	assert.deepEqual(a.map((x) => x.status), ["ok"]);
	assert.equal(evictRuns([line("x", "start")], 5).length, 1);
});

test("38.2 a run is found under its thread and agent from any of its lines, and is finished once an end line is there", () => {
	const lines = [line("r", "start", { agent: undefined }), line("r", "tool", { agent: "bpv", thread: "T9" }), line("r", "done")];
	assert.equal(runThread(lines), "T9");
	assert.equal(runAgent(lines), "bpv");
	assert.equal(isRunning(lines), false);
	assert.equal(runEnd(lines)?.kind, "done");
	assert.equal(runThread([line("r", "start")]), undefined);
	assert.equal(isRunning([line("r", "start")]), true);
});

test("38.2 an approval stays answered: by the run's own line, by what was clicked, by the run's end, or by main's list once read; open only while it can still be answered", () => {
	const base = { runEnded: false, waitingLoaded: true, listed: false, seen: false, age: 10_000 };
	assert.deepEqual(confirmState({ ...base, verdict: "ok" }), { answered: true, allow: true, pending: false });
	assert.deepEqual(confirmState({ ...base, verdict: "failed" }), { answered: true, allow: false, pending: false });
	assert.deepEqual(confirmState({ ...base, answered: true, allow: false }), { answered: true, allow: false, pending: false });
	assert.deepEqual(confirmState({ ...base, listed: true }), { answered: false, pending: true });
	assert.equal(confirmState({ ...base, runEnded: true }).answered, true);
	assert.equal(confirmState({ ...base, seen: true }).answered, true);
	// not read yet, or a card seconds old that the list has not caught up with: not "answered"
	assert.equal(confirmState({ ...base, waitingLoaded: false }).answered, false);
	assert.equal(confirmState({ ...base, age: 500 }).answered, false);
});

// ---- the window's store -----------------------------------------------------------------------------------------------------------------------

const quiet: QueueView = { running: [], queued: [], why: {}, paused: false, waves: [], held: { agents: [], departments: [], all: false }, steering: [] };
const going = (runId: string): QueueView => ({ ...quiet, running: [{ runId, threadId: "T1", agent: "lead", projectId: "P", wave: "w", waitingConfirm: false }] });
const event = (runId: string, e: Parameters<typeof __test.onAgentEvent>[0]["event"]) => __test.onAgentEvent({ runId, event: e, threadId: "T1", projectId: "P", ...({ agent: "lead", wave: "w" } as object) } as Parameters<typeof __test.onAgentEvent>[0]);

// no bridge in the test: a read of the transcript fails quietly and leaves the lines as they were
(globalThis as { window?: unknown }).window = { bv: { invoke: () => Promise.reject(new Error("no bridge")), on: () => undefined } };
afterEach(() => resetChatStore());

test("38.2 the same conversation is the same key however the lead's thread was named", () => {
	assert.equal(convKey("P", null, "L1"), "P|null");
	assert.equal(convKey("P", "L1", "L1"), "P|null");
	assert.equal(convKey("P", "T2", "L1"), "P|T2");
	assert.equal(convKey(null, null), "null|null");
	// a click from outside (status strip, dashboard) that names the lead by id, before the list is read in this hook: the window knows the lead from an earlier read
	assert.equal(convKey("P", "L1"), "P|L1");
	noteLead("P", "L1");
	assert.equal(isKnownLead("P", "L1"), true);
	assert.equal(convKey("P", "L1"), "P|null");
	assert.equal(convKey("Q", "L1"), "Q|L1");
});

test("38.2 a run keeps its text and its card when the thread is left and opened again; a message queued meanwhile and the composer's files stay too", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	__test.onQueue(going("r1"));
	event("r1", { type: "text", text: "Pirmā daļa. " });
	event("r1", { type: "text", text: "Otrā daļa." });
	const first = __test.viewOf("P|T1");
	assert.deepEqual(kinds(first.lines), ["run", "assistant"]);
	assert.equal(first.following, "r1");
	// the user goes to another thread; the run goes on there unseen
	bindConv("P|T2", { projectId: "P", selId: "T2", threadId: "T2" });
	event("r1", { type: "tool", name: "read_source", id: "a" });
	event("r1", { type: "text", text: " Trešā." });
	addSend("P|T2", { runId: "q9", text: "gaida", at: new Date().toISOString(), queued: true });
	patchExtras("P|T2", (e) => ({ ...e, pending: [{ name: "a.pdf" } as never], edit: { prev: "x", text: null } }));
	assert.equal(__test.viewOf("P|T2").queued, true);
	// and back
	const back = __test.viewOf("P|T1");
	const a = back.lines.find((l) => l.kind === "assistant");
	assert.equal(a?.kind === "assistant" && a.text, "Pirmā daļa. Otrā daļa. Trešā.");
	assert.equal(back.following, "r1");
	const other = __test.viewOf("P|T2");
	assert.deepEqual([other.extras.pending.length, other.extras.edit?.prev], [1, "x"]);
	assert.deepEqual(kinds(other.lines), ["user", "run"]);
	dropSend("P|T2", "q9");
	assert.equal(__test.viewOf("P|T2").queued, false);
});

test("38.2 a run is followed after done until main settles it; late text and errors become notices without making a new run", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	__test.onQueue(going("r1"));
	event("r1", { type: "text", text: "Atbilde." });
	event("r1", { type: "done", text: "Atbilde." });
	let v = __test.viewOf("P|T1");
	assert.equal(v.following, null);
	assert.deepEqual(v.uncovered, ["r1"]);
	// the app's note after the end, a stream tail that is not a note, and a late error
	event("r1", { type: "text", text: "\n\n[lietotne] Fiksē revīziju…" });
	event("r1", { type: "error", engine: "pi", message: "Revīzija netika fiksēta: x" } as never);
	v = __test.viewOf("P|T1");
	assert.deepEqual(v.lines.map((l) => (l.kind === "notice" ? l.text : l.kind)), ["run", "assistant", "Fiksē revīziju…", "Revīzija netika fiksēta: x"]);
	assert.equal(__test.runs.size, 1);
	// main drops the run from its table: settled, and (no record yet) still shown
	__test.onQueue(quiet);
	assert.notEqual(__test.runs.get("r1")?.settledSeq, null);
	assert.deepEqual(__test.viewOf("P|T1").uncovered, ["r1"]);
});

test("38.2 a run the window did not see begin is adopted from the run table, and a run that left the table is over (never 'working' for good)", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	__test.onQueue(going("r7"));
	assert.equal(__test.viewOf("P|T1").following, "r7");
	assert.deepEqual(kinds(__test.viewOf("P|T1").lines), ["run"]);
	__test.onQueue(quiet);
	const v = __test.viewOf("P|T1");
	assert.equal(v.following, null);
	assert.deepEqual(v.uncovered, ["r7"]);
});

// the queue's item id is the queue's own ("q…"); the run id the send carries ("r…") is known to main only, so the two are matched by thread, cause and time
const item = (id: string, state: "queued" | "stopped", atMs: number, more: { threadId?: string; by?: "user" | "message" } = {}) => ({
	id,
	threadId: more.threadId ?? "T1",
	agent: "lead",
	projectId: "P",
	wave: "w",
	at: new Date(atMs).toISOString(),
	state,
	input: { text: "a", focus: [], cause: more.by === "message" ? { by: "message" as const, ids: ["m1"], hops: 1 } : { by: "user" as const } },
});

test("38.2 a queued message stays in the chat for as long as the queue holds it (minutes, not seconds), and goes when it is stopped", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	const sent = Date.now() - 120_000;
	addSend("P|T1", { runId: "r1", text: "a", at: new Date(sent).toISOString(), queued: true });
	// the queue's id is "q1", the run id "r1": two minutes on, a queue change must not drop the message
	__test.onQueue({ ...quiet, queued: [item("q1", "queued", sent + 300)] });
	__test.onQueue({ ...quiet, queued: [item("q1", "queued", sent + 300)] });
	assert.equal(__test.viewOf("P|T1").queued, true);
	assert.equal(__test.viewOf("P|T1").sends.length, 1);
	// the user stops it: main keeps the item as stopped
	__test.onQueue({ ...quiet, queued: [item("q1", "stopped", sent + 300)] });
	assert.equal(__test.viewOf("P|T1").queued, false);
	assert.equal(__test.viewOf("P|T1").sends.length, 0);
});

test("38.2 a queued message that never reached the queue goes after the grace, one of another thread or of another message does not hold it", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	const sent = Date.now() - 60_000;
	addSend("P|T1", { runId: "r1", text: "a", at: new Date(sent).toISOString(), queued: true });
	// an item of another thread, and one that another agent's mail made, are not this message's
	__test.onQueue({ ...quiet, queued: [item("q2", "queued", sent + 100, { threadId: "T9" }), item("q3", "queued", sent + 100, { by: "message" })] });
	assert.equal(__test.viewOf("P|T1").sends.length, 0);
	// a send whose run began (the run table has it) is kept until the transcript holds it
	addSend("P|T1", { runId: "r5", text: "b", at: new Date(sent).toISOString(), queued: true });
	__test.onQueue(going("r5"));
	assert.equal(__test.viewOf("P|T1").sends.length, 1);
});

test("38.2 an older stopped item does not drop a newer message that waits", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	const sent = Date.now() - 30_000;
	addSend("P|T1", { runId: "r2", text: "b", at: new Date(sent).toISOString(), queued: true });
	__test.onQueue({ ...quiet, queued: [item("q0", "stopped", sent - 600_000), item("q1", "queued", sent + 200)] });
	assert.equal(__test.viewOf("P|T1").queued, true);
});

test("38.2 an event of a run the window has forgotten is a late note, not a run to follow", () => {
	bindConv("P|T1", { projectId: "P", selId: "T1", threadId: "T1" });
	__test.gone.add("r1");
	event("r1", { type: "text", text: "\n[lietotne] Revīzija fiksēta." });
	event("r1", { type: "done", text: "visa atbilde" });
	const r = __test.runs.get("r1")!;
	assert.equal(r.ended, true);
	assert.notEqual(r.settledSeq, null);
	assert.equal(__test.viewOf("P|T1").following, null);
	// the full answer of the done event is not drawn again as a new bubble
	assert.equal(r.lines.some((l) => l.kind === "assistant"), false);
	assert.equal(r.lateText.includes("Revīzija fiksēta."), true);
});

test("38.2 a run adopted before the feed was read is completed from the feed: its start and the text so far", () => {
	const r = live("r1", { startedMs: Date.now(), startedAt: new Date().toISOString() });
	const t0 = Date.now() - 40_000;
	const feed: Activity[] = [
		{ at: new Date(t0).toISOString(), run: "r1", kind: "run", text: "Sākas", who: "agent" },
		{ at: new Date(t0 + 5000).toISOString(), run: "r1", kind: "answer", text: "Atbilde", detail: "Sākums. " },
		{ at: new Date(t0 + 6000).toISOString(), run: "r1", kind: "answer", text: "Atbilde", detail: "Turpinājums." },
	] as Activity[];
	__test.seedFromFeed(r, feed);
	assert.equal(r.startedMs, t0);
	const a = r.lines.find((l) => l.kind === "assistant");
	assert.equal(a?.kind === "assistant" && a.text, "Sākums. Turpinājums.");
	// events that came since: the feed's whole text replaces the tail that was streamed
	const tail = live("r2", { lines: [{ kind: "assistant", text: "Turpinājums." }] });
	__test.seedFromFeed(tail, feed.map((l) => ({ ...l, run: "r2" })));
	const b = tail.lines[0];
	assert.equal(b?.kind === "assistant" && b.text, "Sākums. Turpinājums.");
});

test("38.2 a checked agent's first answer and the app's fix brief written in the middle of a run are not drawn twice, and the user's message once", () => {
	const t0 = Date.parse(at(1));
	const entries: ChatEntry[] = [user("Izdari", 1), answer("Pirmā atbilde", 2), { role: "user", text: "Labo to.", at: at(3), from: "app" }];
	const r = live("r1", { startedMs: t0, lines: [{ kind: "assistant", text: "Pirmā atbilde" }] });
	const sends: PendingSend[] = [{ runId: "r1", text: "Izdari", at: at(1), queued: false }];
	const c = composeChat({ entries, historySeq: 1, runs: [r], sends });
	assert.equal(c.lines.filter((l) => l.kind === "user").length, 1);
	assert.equal(c.lines.filter((l) => l.kind === "assistant").length, 1);
	assert.equal(c.lines.filter((l) => l.kind === "notice").length, 0);
	assert.deepEqual(trailingUsers(entries, t0 - 1000), { user: 1, mail: 0, app: 1 });
	// once the run's record is there, the transcript draws it all itself
	const done = composeChat({ entries: [...entries, answer("Pārlabots", 4, rec("r1"))], historySeq: 2, runs: [{ ...r, ended: true, settledSeq: 1 }], sends });
	assert.equal(done.lines.filter((l) => l.kind === "user").length, 1);
	assert.equal(done.uncovered.length, 0);
});

// ---- kept card state --------------------------------------------------------------------------------------------------------------------------

test("38.2 kept card state is found again by its key, and the oldest keys go past the limit", () => {
	assert.equal(keptGet("fold:a", null), null);
	keptSet("fold:a", true);
	assert.equal(keptGet<boolean | null>("fold:a", null), true);
	for (let i = 0; i < 450; i++) keptSet(`fill:${i}`, i);
	assert.equal(keptGet("fold:a", "gone"), "gone");
	assert.equal(keptGet("fill:449", -1), 449);
});

// ---- the Darbs view: what belongs to a run card --------------------------------------------------------------------------------------------

test("38.2 the answer of a rebuilt run is found past its approval and notice lines, and those lines are the ones WorkStream already draws", () => {
	const run = rec("r1", { steps: 1, stepList: [{ label: "Lasa", status: "ok" }], confirms: [{ id: "c1", tool: "x", batch: "[]", allow: true }], notices: ["Atkārto 1/3"], after: ["Fiksē revīziju…"], ok: false, end: "failed", error: "503" });
	const ls = [...historyLines(user("Sveiki", 1)), ...historyLines(answer("Gatavs.", 3, run)), ...historyLines({ role: "user", text: "Pārbaudi.", at: at(4), from: "app" })];
	assert.deepEqual(kinds(ls), ["user", "pastRun", "confirm", "notice", "assistant", "error", "notice", "notice"]);
	const s = runSpans(ls);
	assert.deepEqual([...s.answerAt], [[1, 4]]);
	// the approval, the notice, the error and the app's note after the answer are drawn by the stream; the brief to a checked agent (app) is not part of any run
	assert.deepEqual([...s.hidden].sort(), [2, 3, 5, 6]);
});

test("38.2 a run ends at the next user line, card or answer: a plain answer after it is not its answer, and a card without an answer has none", () => {
	const two = [...historyLines(answer("Pirmā.", 2, rec("r1", { steps: 1 }))), ...historyLines(answer("Otrā bez kartes.", 3, rec("r2"))), ...historyLines(user("Vēl", 4)), ...historyLines(answer("Trešā.", 5, rec("r3", { steps: 1 })))];
	const s = runSpans(two);
	assert.deepEqual(kinds(two), ["pastRun", "assistant", "assistant", "user", "pastRun", "assistant"]);
	assert.deepEqual([...s.answerAt], [[0, 1], [4, 5]]);
	const open: Line[] = [{ kind: "run", runId: "r9" }, { kind: "confirm", id: "c", tool: "t", batch: "[]" }];
	assert.equal(runSpans(open).answerAt.size, 0);
	assert.deepEqual([...runSpans(open).hidden], [1]);
});

test("38.2 a run that wrote nothing says how it ended once: the placeholder answer has no end line under it", () => {
	const stopped = historyLines(answer("(Apturēts pirms atbildes.)", 3, rec("r1", { ok: false, end: "stopped" })));
	assert.deepEqual(kinds(stopped), ["pastRun", "assistant"]);
	const failed = historyLines(answer("(Gājiens beidzās ar kļūdu pirms atbildes.)", 3, rec("r2", { ok: false, end: "failed", error: "503 down" })));
	assert.deepEqual(kinds(failed), ["pastRun", "assistant", "error"]);
});
