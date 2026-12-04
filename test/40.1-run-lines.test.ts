// The run lines saved per thread (after OpenMausBot's per-step chat rows): a chat drawn again (thread switch, moved chat, restart) shows the run card it had.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import type { Activity } from "../src/shared/activity.ts";
import { ThreadsDb } from "../src/core/threads-db.ts";
import { ActivityLog } from "../src/main/activity.ts";
import { DETAIL_MAX, RunLineSaver } from "../src/main/run-lines.ts";
import { tmp } from "./helpers.ts";

const line = (more: Partial<Activity>): Activity => ({ run: "r1", project: "P", who: "agent", thread: "t1", agent: "lead", at: "2026-12-04T10:00:00.000Z", kind: "tool", text: "x", ...more });

test("a saved line with the same item replaces the old one in its place; lines read back oldest first", () => {
	const db = ThreadsDb.open(join(tmp(), "threads.db"));
	db.putRunLine("t1", "start", line({ kind: "start", text: "Uzdevums", at: "2026-12-04T10:00:00.000Z" }));
	db.putRunLine("t1", "c1", line({ step: "c1", status: "running", at: "2026-12-04T10:00:01.000Z" }));
	db.putRunLine("t1", "n1", line({ kind: "done", text: "Pabeigts", at: "2026-12-04T10:00:03.000Z" }));
	db.putRunLine("t1", "c1", line({ step: "c1", status: "ok", at: "2026-12-04T10:00:02.000Z" }));
	db.putRunLine("t2", "start", line({ thread: "t2", kind: "start" }));
	const got = db.runLines("t1");
	assert.deepEqual(got.map((l) => [l.kind, l.status ?? ""]), [["start", ""], ["tool", "ok"], ["done", ""]]);
	assert.equal(db.runLines("t2").length, 1);
	db.close();
});

test("the saver keeps an agent's thread lines, not answers, app lines or lines without a thread; stepless lines never overwrite each other", () => {
	const saved: { thread: string; item: string; a: Activity }[] = [];
	const sent: Activity[] = [];
	const s = new RunLineSaver({ save: (_p, thread, item, a) => (saved.push({ thread, item, a }), true), saved: (_p, _t, a) => sent.push(a) });
	s.line(line({ kind: "answer", step: "b1" }));
	s.line(line({ who: "app", step: "scan" }));
	s.line(line({ thread: undefined, kind: "start" }));
	s.line(line({ kind: "note", text: "a" }));
	s.line(line({ kind: "note", text: "b" }));
	s.line(line({ step: "c1", detail: "y".repeat(DETAIL_MAX + 50) }));
	assert.equal(saved.length, 3);
	assert.notEqual(saved[0]!.item, saved[1]!.item);
	assert.equal(saved[2]!.item, "c1");
	assert.equal(saved[2]!.a.detail!.length, DETAIL_MAX);
	assert.equal(sent.length, 3);
	// a failing save never reaches the activity feed
	assert.doesNotThrow(() => new RunLineSaver({ save: () => { throw new Error("db"); }, saved: () => undefined }).line(line({})));
});

test("a run started before its thread was known gets the thread on its start line, in its place", () => {
	const sent: Activity[] = [];
	const log = new ActivityLog({ send: (a) => sent.push(a), sources: () => [], levelOf: () => "read", templates: [] });
	log.begin("P", "Pārbaudi sienas", "r1");
	log.bind("r1");
	assert.equal(sent[0]!.kind, "start");
	assert.equal(sent[0]!.thread, undefined);
	log.event("r1", { type: "tool", name: "list_sources", id: "c1" }, { threadId: "t1", agent: "lead", projectId: "P", wave: "w" });
	const restamped = sent.find((a) => a.kind === "start" && a.thread === "t1");
	assert.ok(restamped, "the start line is sent again with its thread");
	assert.equal(restamped.step, "start");
	assert.equal(restamped.at, sent[0]!.at);
	assert.equal(log.recent().filter((a) => a.kind === "start").length, 1);
});
