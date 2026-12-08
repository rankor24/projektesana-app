// Agents' waits (check_back): the record, what makes it fire, and the timer that wakes the conversation once.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { createWait, readWaits, waitsFile, type WaitProbes } from "../src/core/waits.ts";
import { WaitService } from "../src/main/waits-scheduler.ts";
import { secondOpinionTool } from "../src/agent/second-opinion.ts";
import type { LaneDeps } from "../src/agent/subagents.ts";
import type { QueueView, Thread } from "../src/shared/thread-types.ts";
import { tmp } from "./helpers.ts";

const NOW = Date.parse("2026-12-08T09:00:00Z");

test("waits: a time or an event wakes the conversation once; a busy one is looked at again; an archived one is dropped", async () => {
	const appDir = tmp("waits-");
	const file = waitsFile(appDir);
	let now = NOW;
	const files = new Map<string, { size: number; mtimeMs: number }>();
	const probes: Partial<WaitProbes> = { stamp: async (p) => files.get(p) ?? null, processes: async () => ["revit.exe"] };
	const all: WaitProbes = { ...(probes as WaitProbes), agentBusy: () => false };
	const sent: { thread: string; text: string; level?: string }[] = [];
	const dropped: string[] = [];
	const threads = new Map<string, Thread>();
	for (const id of ["a", "b", "c"]) threads.set(id, { id, projectId: "P1", state: "idle" } as Thread);
	let running: string[] = [];
	const service = new WaitService({
		appDir,
		now: () => now,
		probes,
		changed: () => undefined,
		session: {
			findThread: (id) => threads.get(id) ?? null,
			reopenThread: (id) => threads.get(id)!,
			sendToThread: async (thread, _p, text, _f, _a, _r, _by, level) => (sent.push({ thread, text, level }), { runId: "r", queued: false }),
			queueView: () => ({ running: running.map((threadId) => ({ threadId, agent: "ar", projectId: "P1" })), queued: [] }) as unknown as QueueView,
			waitDropped: (_p, id) => void dropped.push(id),
		},
	});
	const base = { projectId: "P1", agent: "ar", note: "pārbaudi eksportu" };
	await createWait(file, { ...base, threadId: "a", when: "pēc 2 stundām", level: "confirm" }, all, now);
	await createWait(file, { ...base, threadId: "b", until: "file_exists", target: "E:/x/model.ifc" }, all, now);
	await createWait(file, { ...base, threadId: "c", until: "process_gone", target: "Revit" }, all, now);
	assert.ok("already" in (await createWait(file, { ...base, threadId: "a", until: "process_running", target: "revit.exe" }, all, now)), "met already: nothing stored");
	await assert.rejects(createWait(file, { ...base, threadId: "a", when: "katru pirmdienu 9:00" }, all, now), /vienreizēja/);
	assert.equal(readWaits(file).waits.length, 3);

	threads.set("c", { id: "c", projectId: "P1", state: "closed" } as Thread);
	await service.tick();
	assert.equal(sent.length, 0);
	assert.deepEqual(dropped, ["c"], "the user archived it");

	files.set("E:/x/model.ifc", { size: 1, mtimeMs: 1 });
	running = ["b"];
	await service.tick();
	assert.equal(sent.length, 0, "the conversation is busy");
	files.clear();
	running = [];
	await service.tick();
	assert.equal(sent.length, 1, "what happened is not forgotten");
	assert.match(sent[0].text, /Notika, ko gaidīji/);

	now += 2 * 3_600_000;
	await service.tick();
	await service.tick();
	assert.deepEqual(sent.map((s) => s.thread), ["b", "a"], "each starts once");
	assert.equal(sent[1].level, "confirm", "the ceiling of the run that set it holds");
	assert.equal(readWaits(join(appDir, "waits.json")).waits.length, 0);
});

test("second opinion: a read-only helper on the other provider, its report back to the agent; no other provider says what to do", async () => {
	const ran: { provider: string; prompt: string }[] = [];
	const deps = {
		run: async (o: any) => {
			ran.push({ provider: o.provider, prompt: o.prompt });
			o.onEvent({ type: "done", text: "Nepiekrītu: sienas biezums." });
		},
		base: { runtime: {}, provider: "anthropic", modelId: "m", model: { id: "m" }, effort: "" },
		mcpFor: () => ({}),
		levelOf: () => "read",
		listed: [],
		revitTools: new Set(),
		locks: { releaseOwner: () => undefined, release: () => undefined },
		emit: () => undefined,
		maxParallel: () => 1,
		specs: () => [],
	} as unknown as LaneDeps;
	const none = await secondOpinionTool(() => deps, async () => null, (p) => p).execute("1", { question: "Vai pareizi?" });
	assert.match((none.content[0] as { text: string }).text, /Cita AI pakalpojuma nav/);
	assert.equal(ran.length, 0);
	const r = await secondOpinionTool(() => deps, async () => ({ provider: "openai-codex", model: "", effort: "" }), (p) => p).execute("2", { question: "Vai pareizi?", context: "A-101" });
	assert.match((r.content[0] as { text: string }).text, /openai-codex[\s\S]*Nepiekrītu/);
	assert.equal(ran[0].provider, "openai-codex");
	assert.match(ran[0].prompt, /A-101/);
});
