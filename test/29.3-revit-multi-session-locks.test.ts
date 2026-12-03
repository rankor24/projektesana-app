// 29.3 Multi-Revit per-PID locking and self-blocking prevention (2026-12-01).
// Covers two root causes seen on the office PC:
//   1. Global 1-seat Revit lock stripped Revit tools from every second chat even when multiple Revit sessions were open.
//   2. Stopping a run whose afterBatch() hung on a blocked Revit left the old run holding the lock past STOP_GRACE_MS,
//      causing the next run on the SAME thread to mistake its own stopped run for "another chat".
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { Coordinator } from "../src/agent/coordinator.ts";
import { LockRegistry } from "../src/agent/locks.ts";
import { createPiRuntime } from "../src/agent/pi/index.ts";
import { ThreadRunner } from "../src/agent/thread-runner.ts";
import { AgentLog } from "../src/core/agent-log.ts";
import { Holds } from "../src/core/holds.ts";
import { IncidentStore } from "../src/core/incidents.ts";
import { ProjectStore } from "../src/core/store.ts";
import { ThreadStore } from "../src/core/threads.ts";
import { RevitClientPool } from "../src/revit/client.ts";
import { pickSession } from "../src/revit/target.ts";
import { DEFAULT_DEPARTMENTS } from "../src/shared/departments.ts";
import { DEFAULT_SETTINGS, type RunEvent } from "../src/shared/types.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmp } from "./helpers.ts";

test("29.3 LockRegistry: different Revit PIDs run in parallel with zero blocking", async () => {
	const locks = new LockRegistry({ waitMs: 80 });
	locks.beginBatch("run:r1", "AR · BD436 (saruna «A» 10:00)", 1001, { threadId: "th_a", agentId: "ar", projectId: "BD436", revitPid: 1001 });
	const got1 = await locks.acquire("BD436", "revit", "run:r1", "c1", undefined, "AR · BD436", 1001, { threadId: "th_a", revitPid: 1001 });
	assert.equal(got1.ok, true);

	// Second project/chat targeting a different Revit PID succeeds immediately
	locks.beginBatch("run:r2", "AR · BD424 (saruna «B» 10:01)", 2002, { threadId: "th_b", agentId: "ar", projectId: "BD424", revitPid: 2002 });
	const got2 = await locks.acquire("BD424", "revit", "run:r2", "c2", undefined, "AR · BD424", 2002, { threadId: "th_b", revitPid: 2002 });
	assert.equal(got2.ok, true, "second Revit PID must not wait on first Revit PID");

	locks.releaseOwner("run:r1");
	locks.releaseOwner("run:r2");
	assert.equal(locks.revitHeldBy(1001), null);
	assert.equal(locks.revitHeldBy(2002), null);
});

test("29.3 LockRegistry: two different threads on the same Revit PID serialize and name the PID + holder on timeout", async () => {
	const locks = new LockRegistry({ waitMs: 50 });
	locks.beginBatch("run:r1", "galvenais aģents · BD436 (saruna «Saruna» 11:16)", 4242, { threadId: "th_1", agentId: "lead", projectId: "BD436", revitPid: 4242 });

	// Another thread on the same PID times out cleanly with PID + holder + select_revit_instance hint
	const blocked = await locks.acquire("BD436", "revit", "run:r2", "c2", undefined, "galvenais aģents · BD436 (saruna «Otra»)", 4242, { threadId: "th_2", revitPid: 4242 });
	assert.equal(blocked.ok, false);
	if (!blocked.ok) {
		assert.match(blocked.reason, /Revit \(pid 4242\)/);
		assert.match(blocked.reason, /BD436/);
		assert.match(blocked.reason, /select_revit_instance/);
	}

	// Releasing r1 unblocks a waiter on the same PID
	const waiting = locks.acquire("BD436", "revit", "run:r3", "c3", undefined, "Otra", 4242, { threadId: "th_2", revitPid: 4242 });
	locks.endBatch("run:r1", 4242);
	const granted = await waiting;
	assert.equal(granted.ok, true);
	locks.release("c3");
});

test("29.3 LockRegistry: releaseThread clears stale locks/batches/seats from a stopped previous run of the same thread", async () => {
	const locks = new LockRegistry({ waitMs: 50 });
	locks.takeSeat("run:old", "galvenais aģents · BD436 (saruna «Saruna» 11:16)", 7777, { threadId: "th_same", revitPid: 7777 });
	locks.beginBatch("run:old", "galvenais aģents · BD436 (saruna «Saruna» 11:16)", 7777, { threadId: "th_same", revitPid: 7777 });
	await locks.acquire("BD436", "revit", "run:old", "old_call", undefined, "old", 7777, { threadId: "th_same", revitPid: 7777 });

	locks.releaseThread("th_same");
	assert.equal(locks.revitHeldBy(7777), null);
	assert.equal(locks.seatHeldBy(7777), null);

	const got = await locks.acquire("BD436", "revit", "run:new", "new_call", undefined, "new", 7777, { threadId: "th_same", revitPid: 7777 });
	assert.equal(got.ok, true);
	locks.release("new_call");
});

test("29.3 ThreadRunner: two parallel chats BOTH keep Revit tools and run simultaneously (no global seat stripping)", async () => {
	const dir = tmp("multi-revit-");
	const store = new ThreadStore(join(dir, "th"));
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const locks = new LockRegistry();
	const levels = { get_current_view_info: "read", create_level: "confirm" } as const;

	let releaseFirst!: () => void;
	const firstEntered = new Promise<void>((res) => {
		releaseFirst = res;
	});
	let unblockFirst!: () => void;
	const firstGate = new Promise<void>((res) => {
		unblockFirst = res;
	});

	const seen: { hasRevit: boolean; prompt: string }[] = [];
	const runner = new ThreadRunner({
		runtime: async () => rt,
		settings: () => DEFAULT_SETTINGS,
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => ({ command: "node", args: [], env: {}, tools: Object.keys(levels), levels }),
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => [],
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => undefined,
		threads: () => store,
		locks,
		runAgent: async (o) => {
			const idx = seen.length;
			seen.push({ hasRevit: Boolean(o.mcp?.["revit"]), prompt: o.prompt });
			if (idx === 0) {
				releaseFirst();
				await firstGate;
			}
			o.onEvent({ type: "done", text: "ok" });
		},
	});

	const t1 = store.create({ projectId: "P1", agent: "lead", title: "Saruna A", startedBy: "user" });
	const t2 = store.create({ projectId: "P2", agent: "lead", title: "Saruna B", startedBy: "user" });
	const p1 = runner.run({ runId: "r1", thread: t1, spec: null, text: "darbs A", focus: [], files: { images: [], text: "", refs: [] }, wave: "w1", signal: new AbortController().signal, emit: () => undefined, ask: async () => true });
	await firstEntered;
	const p2 = runner.run({ runId: "r2", thread: t2, spec: null, text: "darbs B", focus: [], files: { images: [], text: "", refs: [] }, wave: "w2", signal: new AbortController().signal, emit: () => undefined, ask: async () => true });
	await p2;
	unblockFirst();
	await p1;

	assert.equal(seen.length, 2);
	assert.equal(seen[0]!.hasRevit, true, "chat A has Revit tools");
	assert.equal(seen[1]!.hasRevit, true, "chat B ALSO keeps Revit tools while chat A runs");
	assert.doesNotMatch(seen[1]!.prompt, /Revit šobrīd lieto/, "no false single-seat blocker prompt");
});

test("29.3 Stop while afterBatch hangs on Revit: aborts promptly, frees locks, and next run on same thread keeps Revit tools", async () => {
	const dir = tmp("stop-afterbatch-");
	const store = new ThreadStore(join(dir, "th"));
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const locks = new LockRegistry({ waitMs: 50 });
	const levels = { create_level: "confirm" } as const;

	let enteredAfterBatch!: () => void;
	const afterBatchStarted = new Promise<void>((res) => {
		enteredAfterBatch = res;
	});
	let runCount = 0;
	const prompts: string[] = [];
	const hasRevitList: boolean[] = [];

	const runner = new ThreadRunner({
		runtime: async () => rt,
		settings: () => DEFAULT_SETTINGS,
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => ({ command: "node", args: [], env: {}, tools: Object.keys(levels), levels }),
		revitWork: async () => ({ ok: true, title: "BD436_AR_WORK", pid: 8888 }),
		afterBatch: () => {
			enteredAfterBatch();
			// simulates Revit hung on a modal error popup (never resolves on its own)
			return new Promise<string>(() => {});
		},
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => [],
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => undefined,
		threads: () => store,
		locks,
		runAgent: async (o) => {
			runCount++;
			prompts.push(o.prompt);
			hasRevitList.push(Boolean(o.mcp?.["revit"]));
			if (runCount === 1) {
				const content = [{ type: "toolCall", id: "c1", name: "create_level", arguments: {} }];
				const res = await o.beforeToolCall?.({ toolCall: content[0], args: {}, assistantMessage: { content } } as never, new AbortController().signal);
				assert.equal(res, undefined);
				await o.afterToolCall?.({ toolCall: { id: "c1" } } as never);
			}
			o.onEvent({ type: "done", text: "gatavs" });
		},
	});

	const coord = new Coordinator({
		runner,
		threads: () => store,
		settings: () => ({ ...DEFAULT_SETTINGS, maxParallelAgents: 3 }),
		emit: () => undefined,
		onRunEnded: (runId) => locks.releaseOwner(`run:${runId}`),
		queueFile: join(dir, "queue.json"),
		specs: () => [],
		holds: new Holds(),
		incidents: new IncidentStore(),
		departments: () => DEFAULT_DEPARTMENTS,
	});

	const thread = store.create({ projectId: "BD436", agent: "lead", title: "Saruna", startedBy: "user" });
	await coord.start({ threadId: thread.id, projectId: "BD436", text: "izveido līmeni", focus: [], cause: { by: "user" } });
	await afterBatchStarted;

	// Batch lock was ALREADY released before afterBatch began
	assert.equal(locks.revitHeldBy(8888), null, "batch hold ends before afterBatch starts");

	const stoppedAt = Date.now();
	coord.stopThread(thread.id);
	// Wait briefly for aborted run to settle (must be far under STOP_GRACE_MS because afterBatch raced signal)
	for (let i = 0; i < 40 && coord.threadBusy(thread.id); i++) await new Promise((r) => setTimeout(r, 25));
	assert.equal(coord.threadBusy(thread.id), false, "thread becomes free promptly after Stop");
	assert.ok(Date.now() - stoppedAt < 1000, "afterBatch aborted immediately instead of hanging");

	// Second message on the SAME thread runs immediately with Revit tools and no self-blocker message
	const events: RunEvent[] = [];
	const origEmit = coord;
	void origEmit;
	await coord.start({ threadId: thread.id, projectId: "BD436", text: "why you not pressing buttons?", focus: [], cause: { by: "user" } });
	for (let i = 0; i < 40 && coord.threadBusy(thread.id); i++) await new Promise((r) => setTimeout(r, 25));

	assert.equal(runCount, 2);
	assert.deepEqual(hasRevitList, [true, true]);
	assert.doesNotMatch(prompts[1]!, /Revit šobrīd lieto/, "same thread must never mistake its own stopped run for another chat");
	void events;
});

test("29.3 RevitClientPool routes different PIDs to independent client queues without cross-PID blocking", async () => {
	const dir = tmp("pool-pids-");
	const regDir = join(dir, "reg");
	mkdirSync(regDir, { recursive: true });
	const p1 = process.pid;
	// Use our own PID for both entries (both alive), distinct ports and paths
	const docA = join(dir, "A_WORK.rvt");
	const docB = join(dir, "B_WORK.rvt");
	writeFileSync(join(regDir, "1001.json"), JSON.stringify({ schema: 1, pid: p1, host: "127.0.0.1", port: 8080, revitVersion: "2026", activeDocument: { title: "A_WORK", path: docA }, updatedAt: new Date().toISOString() }), "utf8");

	const pool = new RevitClientPool(() => ({ serverJs: "fake", node: null }), process.execPath);
	// Different PIDs get distinct RevitClient instances
	assert.notEqual(pool.forPid(1111), pool.forPid(2222));
	assert.equal(pool.forPid(1111), pool.forPid(1111));

	// Patch internal sessions on two PIDs so we can prove PID 2222 finishes while PID 1111 is still blocked
	let unblock1!: () => void;
	const hold1 = new Promise<void>((r) => (unblock1 = r));
	const origForPid = pool.forPid.bind(pool);
	const c1 = origForPid(1111);
	const c2 = origForPid(2222);
	c1.session = (async (fn) => {
		await hold1;
		return fn({ call: async () => "pid1" });
	}) as typeof c1.session;
	c2.session = (async (fn) => fn({ call: async () => "pid2" })) as typeof c2.session;

	const first = pool.session((r) => r.call("slow"), null, 1111);
	const second = await pool.session((r) => r.call("fast"), null, 2222);
	assert.equal(second, "pid2", "second PID finished while first PID was still blocked");
	unblock1();
	assert.equal(await first, "pid1");
	// Prevent unused variable warning
	void docB;
	void pickSession;
});

test("29.3 ThreadRunner eagerly resolves revitPid from local registry and records revit metadata in AgentLog and onRevit", async () => {
	const dir = tmp("eager-pid-");
	const projectsDir = join(dir, "projects");
	const regDir = join(dir, "reg");
	mkdirSync(regDir, { recursive: true });
	mkdirSync(join(projectsDir, "BD999"), { recursive: true });
	writeFileSync(join(projectsDir, "BD999", "project.json"), JSON.stringify({ id: "BD999", name: "Test", root: join(dir, "office") }), "utf8");
	const proj = ProjectStore.load(projectsDir, "BD999");
	const workPath = join(proj.dir, "work", "Model_WORK.rvt");
	// Two live sessions: current process PID holds BD999's work copy; spawn/use a fake second entry with same alive PID? No, pick distinct key via single entry or test pid resolution
	writeFileSync(
		join(regDir, `${process.pid}.json`),
		JSON.stringify({ schema: 1, pid: process.pid, host: "127.0.0.1", port: 8091, revitVersion: "2026", activeDocument: { title: "Model_WORK", path: workPath }, updatedAt: new Date().toISOString() }),
		"utf8",
	);
	const prevEnv = process.env.REVIT_MCP_REGISTRY_DIR;
	process.env.REVIT_MCP_REGISTRY_DIR = regDir;
	try {
		const store = new ThreadStore(join(dir, "th"));
		const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
		const locks = new LockRegistry();
		const agentLog = new AgentLog({ runsDir: join(dir, "runs") });
		let seenHeldOnPid: string | null = null;
		const seenRevit: unknown[] = [];

		const runner = new ThreadRunner({
			runtime: async () => rt,
			settings: () => DEFAULT_SETTINGS,
			toolsServer: () => ({ command: "node", args: [], env: {} }),
			revit: () => ({ command: "node", args: [], env: {}, tools: ["create_level"], levels: { create_level: "confirm" } }),
			isWorkCopyPath: (_pid, p) => p === workPath,
			ctx: { projectsDir, dataDir: dir, appDir: dir },
			agents: () => [],
			runsDir: join(dir, "runs"),
			chatDir: join(dir, "chat"),
			agentLog,
			emit: (runId, e, meta) => agentLog.event(runId, e, meta),
			threads: () => store,
			locks,
			runAgent: async (o) => {
				const content = [{ type: "toolCall", id: "c1", name: "create_level", arguments: {} }];
				await o.beforeToolCall?.({ toolCall: content[0], args: {}, assistantMessage: { content } } as never, new AbortController().signal);
				seenHeldOnPid = locks.revitHeldBy(process.pid);
				await o.afterToolCall?.({ toolCall: { id: "c1" } } as never);
				o.onEvent({ type: "done", text: "ok" });
			},
		});

		const thread = store.create({ projectId: "BD999", agent: "lead", title: "Test", startedBy: "user" });
		await runner.run({
			runId: "r_eager",
			thread,
			spec: null,
			text: "run",
			focus: [],
			files: { images: [], text: "", refs: [] },
			wave: "w1",
			signal: new AbortController().signal,
			emit: (e) => agentLog.event("r_eager", e, { threadId: thread.id, agent: "lead", projectId: "BD999", wave: "w1" }),
			ask: async () => true,
			onRevit: (info) => seenRevit.push(info),
		});

		assert.equal(seenHeldOnPid, "run:r_eager", "lock must be acquired on the eagerly resolved Revit PID, never default");
		assert.deepEqual(seenRevit[0], { pid: process.pid, document: "Model_WORK", port: 8091 });
		const logged = agentLog.runs({ projectId: "BD999" });
		assert.deepEqual(logged[0]?.revit, { pid: process.pid, document: "Model_WORK", port: 8091 });
	} finally {
		if (prevEnv === undefined) delete process.env.REVIT_MCP_REGISTRY_DIR;
		else process.env.REVIT_MCP_REGISTRY_DIR = prevEnv;
	}
});
