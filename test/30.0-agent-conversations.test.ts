// 30.0 Agents talking to each other, as the user sees it (2.30): agent mail is a mail card, not the user's words; a handoff note is a chip that follows its message;
// helpers are nested cards with every step; a run's card survives a restart; the log keeps a helper's story in one block and jumps from a mail call to the run it set off;
// the sidebar says who opened a thread and whom it waits on; Auto mode does not widen the ekspertīze agent. Invented data only.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { chatMailOf, hopOf, mailTag, splitHandoffs, topicRows, waitingOn } from "../src/shared/a2a.ts";
import { lanesOf, type Activity } from "../src/shared/activity.ts";
import { AUTO_EXEMPT_AGENTS, autoPowers } from "../src/shared/auto-mode.ts";
import { buildLogItems, mailIdOf } from "../src/shared/log-view.ts";
import type { LogEntry } from "../src/shared/agent-log.ts";
import type { Message, Topic } from "../src/shared/message-types.ts";
import type { RunEvent } from "../src/shared/types.ts";
import type { Thread } from "../src/shared/thread-types.ts";
import { EKS } from "../src/core/process-def.ts";
import { Mailbox, pendingOf } from "../src/core/messages.ts";
import { ActivityLog } from "../src/main/activity.ts";
import { newTrace, noteRun, runRecordOf } from "../src/agent/thread-runner.ts";
import { subagentTools, type LaneDeps } from "../src/agent/subagents.ts";
import { makeLevelOf } from "../src/agent/tools/levels.ts";
import { WriteLocks } from "../src/agent/locks.ts";
import { apply, historyLines, placeSteered, startsRun, type Line } from "../src/renderer/shell/chat-lines.ts";
import { byOrigin, fromAgent } from "../src/renderer/shell/ThreadList.tsx";
import { tmp } from "./helpers.ts";

const at = (n: number) => new Date(Date.UTC(2026, 11, 2, 8, 0, n)).toISOString();
const msg = (id: string, n: number, m: Partial<Message>): Message => ({ id, at: at(n), wave: "w1", topic: "tp1", from: "bpv", to: "ar", kind: "ask", text: "x", refs: [], fromThread: "thBpv", toThread: "thAr", depth: 1, state: "delivered", ...m });
const topic = (m: Partial<Topic> = {}): Topic => ({ id: "tp1", title: "Demontāžas ailes", parties: ["bpv", "ar"], parent: null, state: "open", openedAt: at(0), ...m });

test("30.0 mail that started a run is kept as agent mail: sender, kind, UZDEVUMS id and round, the sender's thread", () => {
	const ms = [msg("m1", 1, { kind: "task", task: { id: "U-1", stage: "S3", goal: "Plāns", context: [], expects: "PDF", iteration: 1 } }), msg("m2", 2, { topic: "tp2", from: "bk", kind: "reply", fromThread: "thBk", reply: { id: "U-1", status: "daļēji", results: [], questions: [], decisions: [] } })];
	const got = chatMailOf(["m2", "m1"], ms, [topic(), topic({ id: "tp2", title: "Pārsegumi" })], 3);
	assert.deepEqual(got[0], { id: "m1", from: "bpv", kind: "task", topic: "tp1", topicTitle: "Demontāžas ailes", fromThread: "thBpv", taskId: "U-1", iteration: 1, of: 3, stage: "S3" });
	assert.deepEqual(got[1], { id: "m2", from: "bk", kind: "reply", topic: "tp2", topicTitle: "Pārsegumi", fromThread: "thBk", taskId: "U-1", status: "daļēji" });
	assert.deepEqual(chatMailOf(["nav"], ms, [], 3), []);
});

test("30.0 a handoff note becomes a chip in place; an older note without the tag is still a chip with nothing to follow", () => {
	const answer = `Saskaņoju ar BK.\n[lietotne] Ziņa → bk: Demontāžas ailes${mailTag("m_abc12")}\nTurpinu.\n[lietotne] UZDEVUMS U-2 → ar (S3, 1/3)`;
	const parts = splitHandoffs(answer);
	assert.deepEqual(parts, [
		{ kind: "text", text: "Saskaņoju ar BK." },
		{ kind: "handoff", what: "Ziņa", text: "→ bk: Demontāžas ailes", msg: "m_abc12" },
		{ kind: "text", text: "Turpinu." },
		{ kind: "handoff", what: "UZDEVUMS", text: "U-2 → ar (S3, 1/3)", msg: null },
	]);
	assert.deepEqual(splitHandoffs("tikai teksts"), [{ kind: "text", text: "tikai teksts" }]);
	// other app notes are left as text
	assert.equal(splitHandoffs("[lietotne] Revit izmaiņa nav izpildīta").length, 1);
});

test("30.0 a chip's state: queued, working, answered, agreed / passed up, failed; the exchanges count is the sender's on the topic", () => {
	const t = [topic()];
	const q = [msg("m1", 1, { state: "queued" })];
	assert.equal(hopOf("m1", q, t, 3, () => false)?.state, "queued");
	const w = [msg("m1", 1)];
	assert.equal(hopOf("m1", w, t, 3, (id) => id === "thAr")?.state, "working");
	assert.equal(hopOf("m1", w, t, 3, () => false)?.state, "sent");
	const a = [msg("m1", 1), msg("m2", 2, { from: "ar", to: "bpv", kind: "reply", fromThread: "thAr", toThread: "thBpv" }), msg("m3", 3)];
	const h = hopOf("m1", a, t, 3, () => false)!;
	assert.equal(h.state, "answered");
	assert.equal(h.sent, 2, "bpv put two messages on the topic");
	assert.equal(hopOf("m1", a, [topic({ state: "agreed" })], 3, () => false)?.state, "agreed");
	assert.equal(hopOf("m1", [msg("m1", 1, { state: "failed" })], t, 3, () => false)?.state, "failed");
	assert.equal(hopOf("nav", a, t, 3, () => false), null);
});

test("30.0 whom a thread waits on agrees with the coordinator's pending rule", () => {
	const ms = [
		msg("m1", 1, { kind: "task" }),
		msg("m2", 2, { to: "bk", toThread: "thBk", topic: "tp2" }),
		msg("m3", 3, { from: "bk", to: "bpv", kind: "reply", topic: "tp2", fromThread: "thBk", toThread: "thBpv" }),
		msg("m4", 4, { to: "ud", toThread: "thUd", topic: "tp3", state: "failed" }),
	];
	assert.deepEqual(waitingOn("thBpv", ms), ["ar"]);
	assert.deepEqual(waitingOn("thBpv", ms), pendingOf("thBpv", ms).map((m) => m.to));
	assert.deepEqual(waitingOn("thAr", ms), []);
});

test("30.0 the overview groups the mailbox by topic, the one that moved last first, with each party's count", () => {
	const ms = [msg("m1", 1), msg("m2", 5, { topic: "tp2", from: "ar", to: "bk" }), msg("m3", 3, { from: "ar", to: "bpv" })];
	const rows = topicRows([topic(), topic({ id: "tp2", title: "Pārsegumi", parties: ["ar", "bk"] })], ms);
	assert.deepEqual(rows.map((r) => r.topic.id), ["tp2", "tp1"]);
	assert.deepEqual(rows[1]!.byParty, { bpv: 1, ar: 1 });
	assert.equal(topicRows([], [msg("m9", 1, { topic: "lost" })])[0]!.topic.title, "lost", "a topic missing from the file gets a stand-in");
});

test("30.0 a delivered message keeps the run that read it", () => {
	const mb = new Mailbox(join(tmp("mail-run-"), "mail"));
	const m = mb.add({ wave: "w", topic: "tp1", from: "bpv", to: "ar", kind: "ask", text: "?", refs: [], fromThread: "a", toThread: "b", depth: 1 });
	mb.setState(m.id, "delivered", "r-42");
	assert.equal(mb.messages()[0]!.run, "r-42");
	assert.equal(mailIdOf(`Ziņa nosūtīta (${m.id}). Atbilde pienāks vēlāk`), m.id);
	assert.equal(mailIdOf("UZDEVUMS U-1 nodots (m_x1y2): ar"), "m_x1y2");
	assert.equal(mailIdOf("nekas"), null);
});

function laneRig() {
	const events: RunEvent[] = [];
	const levelOf = makeLevelOf({ read_file: "read" }, {});
	const deps: LaneDeps = {
		run: async (o) => {
			o.onEvent({ type: "tool", name: "read_file", id: "c1" } as never);
			o.onEvent({ type: "tool_result", name: "read_file", id: "c1", ok: true } as never);
			o.onEvent({ type: "tool", name: "read_file", id: "c2" } as never);
			o.onEvent({ type: "tool_result", name: "read_file", id: "c2", ok: false } as never);
			o.onEvent({ type: "done", text: "Atskaite: 2 ailes" } as never);
		},
		base: { runtime: null as never },
		mcpFor: (allowed) => ({ "projektesana-tools": { command: "x", args: [], allow: allowed } as never }),
		levelOf,
		listed: ["read_file"],
		revitTools: new Set(),
		locks: new WriteLocks(),
		emit: (e) => events.push(e),
		maxParallel: () => 2,
		specs: () => [],
	};
	return { events, runSub: subagentTools(deps)[0]! };
}

test("30.0 a lane says what it was asked, numbers every step (and marks it when it returns), and ends with its tool count and time", async () => {
	const r = laneRig();
	await r.runSub.execute("x", { tasks: [{ task: "Nolasi BK-1.pdf ailes", label: "BK-1" }] } as never, new AbortController().signal);
	const lane = r.events.filter((e): e is Extract<RunEvent, { type: "lane" }> => e.type === "lane");
	assert.equal(lane[0]!.phase, "start");
	assert.equal(lane[0]!.brief, "Nolasi BK-1.pdf ailes");
	assert.deepEqual(lane.filter((e) => e.phase === "step").map((e) => [e.n, e.tool, e.ok]), [[1, "read_file", undefined], [1, "read_file", true], [2, "read_file", undefined], [2, "read_file", false]]);
	const end = lane.at(-1)!;
	assert.equal(end.phase, "end");
	assert.equal(end.tools, 2);
	assert.equal(typeof end.ms, "number");

	// the run card nests it: brief, both steps with their marks, the report
	const sent: Activity[] = [];
	const log = new ActivityLog({ send: (a) => sent.push(a), sources: () => [], levelOf: () => "read", templates: [] });
	for (const e of r.events) log.event("run1", e);
	const views = lanesOf(log.recent());
	assert.equal(views.length, 1);
	assert.equal(views[0]!.brief, "Nolasi BK-1.pdf ailes");
	assert.deepEqual(views[0]!.steps.map((s) => s.status), ["ok", "failed"]);
	assert.equal(views[0]!.status, "ok");
	assert.equal(views[0]!.report, "Atskaite: 2 ailes");
	assert.match(views[0]!.stats ?? "", /2 rīki/);

	// the transcript keeps it on the answer line
	const rec = newTrace();
	noteRun(rec, { type: "tool", name: "run_subagent" });
	for (const e of r.events) noteRun(rec, e);
	const kept = runRecordOf("run1", rec, true)!;
	assert.equal(kept.steps, 1);
	assert.deepEqual(kept.lanes[0]!.tools.length, 2, "a step's result is not a second step");
	assert.equal(kept.lanes[0]!.ok, true);
	// a run that only talked has a record too (nothing in it but its id and its time): every run is findable by its id, so the chat can tell which answer is whose
	const talked = runRecordOf("run2", newTrace(), true);
	assert.equal(talked.runId, "run2");
	assert.equal(talked.steps, 0);
	assert.deepEqual(talked.lanes, []);
});

const entry = (n: number, e: Partial<LogEntry>): LogEntry => ({ n, at: n * 1000, kind: "note", title: `e${n}`, ...e }) as LogEntry;

test("30.0 the log keeps each parallel helper in one block where it began; chronological order splinters them as before", () => {
	const A = { id: "lA", label: "A" };
	const B = { id: "lB", label: "B" };
	const list = [
		entry(1, { kind: "tool", name: "run_subagent", id: "p1", text: "{}" }),
		entry(2, { kind: "tool", name: "read_file", id: "a1", lane: A }),
		entry(3, { kind: "tool", name: "read_file", id: "b1", lane: B }),
		entry(4, { kind: "result", name: "read_file", id: "a1", ok: true, lane: A }),
		entry(5, { kind: "result", name: "read_file", id: "b1", ok: true, lane: B }),
		entry(6, { kind: "result", name: "run_subagent", id: "p1", ok: true }),
	];
	const grouped = buildLogItems(list);
	assert.deepEqual(grouped.map((x) => x.kind), ["paired-tool", "lane-group", "lane-group"]);
	const first = grouped[0] as Extract<(typeof grouped)[number], { kind: "paired-tool" }>;
	assert.equal(first.result?.n, 6, "the run's own call is paired with its answer across the helpers' entries");
	assert.deepEqual(grouped.slice(1).map((g) => (g.kind === "lane-group" ? [g.lane.id, g.tools] : null)), [["lA", 1], ["lB", 1]]);
	assert.equal(buildLogItems(list, "chronological").filter((x) => x.kind === "lane-group").length, 4);
});

test("30.0 the chat: agent mail is a mail line above the run's card, an answer brings its run's card back from the transcript", () => {
	const mail = [{ id: "m1", from: "bpv", kind: "task" as const, topic: "tp1", topicTitle: "T", fromThread: "thBpv" }];
	const e: RunEvent = { type: "mail", text: "[no bpv · T · task]\nUZDEVUMS", mail };
	assert.equal(startsRun(e), true);
	assert.equal(startsRun({ type: "steered", text: "x" }), false);
	const ls: Line[] = [{ kind: "run", runId: "r1" }];
	assert.deepEqual(placeSteered(ls, "r1", e as Extract<RunEvent, { type: "mail" }>)[0], { kind: "user", text: e.text, mail });
	assert.deepEqual(apply([], e), [{ kind: "user", text: e.text, mail }]);
	const run = { runId: "r1", ms: 1000, steps: 2, ok: true, lanes: [] };
	// 2.37.0: the line keeps when it was written, for the hover
	assert.deepEqual(historyLines({ role: "assistant", text: "Gatavs", at: at(1), run }), [{ kind: "pastRun", run }, { kind: "assistant", text: "Gatavs", at: at(1) }]);
	assert.deepEqual(historyLines({ role: "user", text: "x", at: at(1), mail }), [{ kind: "user", text: "x", mail, at: at(1) }]);
	assert.deepEqual(historyLines({ role: "user", text: "x", at: at(1) }), [{ kind: "user", text: "x", at: at(1) }]);
});

test("30.0 the sidebar: who opened a thread (not the user, not the app), and the Direct / Agents filter", () => {
	const th = (id: string, startedBy: string): Thread => ({ id, projectId: "p", agent: "ar", title: id, topic: null, state: "idle", startedBy, wave: null, createdAt: at(0), lastAt: at(0), runs: 0 });
	const list = [th("a", "user"), th("b", "bpv"), th("c", "app")];
	assert.deepEqual(list.map(fromAgent), [null, "bpv", null]);
	assert.deepEqual(byOrigin(list, "direct").map((t) => t.id), ["a", "c"]);
	assert.deepEqual(byOrigin(list, "a2a").map((t) => t.id), ["b"]);
	assert.equal(byOrigin(list, "all").length, 3);
});

test("30.0 Auto mode does not widen the ekspertīze agent; everyone else gets it", () => {
	assert.ok(AUTO_EXEMPT_AGENTS.has(EKS), "the literal in auto-mode.ts is process-def's EKS");
	assert.equal(autoPowers(EKS, true), false);
	assert.equal(autoPowers("ar", true), true);
	assert.equal(autoPowers("ar", false), false);
});

test("30.0 text that leaves the app (Asana) loses the handoff tags, keeps the line", async () => {
	const { stripMailTags } = await import("../src/shared/a2a.ts");
	assert.equal(stripMailTags(`[lietotne] Ziņa → bk: T${mailTag("m_a1")}`), "[lietotne] Ziņa → bk: T");
});

test("30.0 review: the lead in Auto delegating to eks gets eks's own short list, no Claude Code tools, no auto-yes", async () => {
	const runs: { allow: string[]; builtins?: boolean }[] = [];
	const asked: string[] = [];
	const levelOf = makeLevelOf({ read_file: "read", run_command: "confirm", write_file: "confirm" }, {});
	const eks = { id: EKS, name: "Ekspertīze", description: "", prompt: "p", tools: ["read_file"] } as never;
	const ar = { id: "ar", name: "Arhitekts", description: "", prompt: "p", tools: ["read_file"] } as never;
	const deps: LaneDeps = {
		run: async (o) => {
			runs.push({ allow: [...o.mcp["projektesana-tools"]!.allow], builtins: o.builtins });
			const call = { type: "toolCall", id: "t1", name: "run_command", arguments: { command: "dir" } };
			await o.beforeToolCall?.({ toolCall: call, args: call.arguments, assistantMessage: { content: [call] } } as never);
			o.onEvent({ type: "done", text: "ok" } as never);
		},
		base: { runtime: null as never },
		mcpFor: (allowed) => ({ "projektesana-tools": { command: "x", args: [], allow: allowed } as never }),
		levelOf,
		listed: ["read_file", "run_command", "write_file"],
		revitTools: new Set(),
		locks: new WriteLocks(),
		emit: () => undefined,
		maxParallel: () => 1,
		specs: () => [eks, ar],
		full: true,
		ask: async () => (asked.push("x"), true),
	};
	const delegate = subagentTools(deps)[1]!;
	await delegate.execute("x", { jobs: [{ agent: EKS, task: "t" }, { agent: "ar", task: "t" }] } as never, new AbortController().signal);
	assert.deepEqual(runs[0]!.allow, ["read_file"], "eks: its own list");
	assert.equal(runs[0]!.builtins, undefined, "eks: no Claude Code tools");
	assert.ok(runs[1]!.allow.includes("run_command"), "another specialist keeps Auto's power");
	assert.equal(runs[1]!.builtins, true);
	assert.equal(asked.length, 1, "only the non-walled lane's card went to Auto's yes");
});

test("30.0 review: a delivery of several messages is cut into one text per message", async () => {
	const { mailBlocks } = await import("../src/renderer/shell/A2A.tsx");
	const text = "[no bpv · T1 · task]\nUZDEVUMS: U-1\nMērķis: a\n[Atbildi ar report_answer.]\n\n[no bk · T2 · ask]\nKāds biezums?";
	assert.deepEqual(mailBlocks(text), ["UZDEVUMS: U-1\nMērķis: a", "Kāds biezums?"]);
});
