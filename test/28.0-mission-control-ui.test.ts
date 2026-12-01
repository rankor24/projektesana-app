// 28.0 Mission Control UI helpers & IPC: paired log rows, subagent lane grouping, heartbeat status, and read-only mailbox.list.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { createPiRuntime } from "../src/agent/pi/models.ts";
import { AgentSession } from "../src/agent/session.ts";
import { Mailbox, mailDir } from "../src/core/messages.ts";
import { Registry } from "../src/core/registry.ts";
import { createHandlers } from "../src/main/api.ts";
import { ProjectEngine } from "../src/main/engine.ts";
import { AppSettings } from "../src/main/settings.ts";
import { RevitClient } from "../src/revit/client.ts";
import type { LogEntry } from "../src/shared/agent-log.ts";
import { buildLogItems, defaultEntryOpen, extractTargetAgent, heartbeatState, summarizeArgs } from "../src/shared/log-view.ts";
import { tmp } from "./helpers.ts";

const plainCrypto = { available: () => true, encrypt: (s: string) => Buffer.from(s), decrypt: (b: Buffer) => b.toString() };

test("buildLogItems pairs tool calls with results, groups contiguous lanes, and detects mail/delegate targets", () => {
	const entries: LogEntry[] = [
		{ n: 1, at: 1000, kind: "tool", id: "c1", name: "revit_get_walls", title: "revit_get_walls", text: '{"level":"3F","minThickness":300}' },
		{ n: 2, at: 2400, kind: "result", id: "c1", name: "revit_get_walls", title: "revit_get_walls", ok: true, ms: 1400, chars: 420, text: "18 walls" },
		{ n: 3, at: 3000, kind: "tool", id: "c2", name: "send_message", title: "send_message", text: '{"to":"bpv","kind":"ask","title":"Stair conflict","text":"Check 3F"}' },
		{ n: 4, at: 3100, kind: "result", id: "c2", name: "send_message", title: "send_message", ok: true, ms: 100, text: "queued" },
		{ n: 5, at: 4000, kind: "tool", id: "s1", name: "read_source", title: "read_source", lane: { id: "l1", label: "Verify BIS", agent: "ar" }, text: '{"sourceId":"src_1","page":14}' },
		{ n: 6, at: 4800, kind: "result", id: "s1", name: "read_source", title: "read_source", lane: { id: "l1", label: "Verify BIS", agent: "ar" }, ok: false, ms: 800, text: "page missing" },
		{ n: 7, at: 5000, kind: "tool", id: "c3", name: "delegate", title: "delegate", text: '{"agent":"eks","task":"Review"}' },
		{ n: 8, at: 6000, kind: "text", title: "Atbilde", text: "First line\nSecond line" },
	];

	const items = buildLogItems(entries);
	assert.equal(items.length, 5);

	assert.equal(items[0].kind, "paired-tool");
	if (items[0].kind === "paired-tool") {
		assert.equal(items[0].result?.n, 2);
		assert.equal(items[0].running, false);
		assert.equal(items[0].failed, false);
		assert.equal(items[0].summary, "level=3F, minThickness=300");
	}

	assert.equal(items[1].kind, "paired-tool");
	if (items[1].kind === "paired-tool") {
		assert.equal(items[1].isMail, true);
		assert.equal(items[1].target, "bpv");
	}

	assert.equal(items[2].kind, "lane-group");
	if (items[2].kind === "lane-group") {
		assert.equal(items[2].lane.agent, "ar");
		assert.equal(items[2].tools, 1);
		assert.equal(items[2].errors, 1);
		assert.equal(items[2].running, false);
		assert.equal(items[2].items.length, 1);
	}

	assert.equal(items[3].kind, "paired-tool");
	if (items[3].kind === "paired-tool") {
		assert.equal(items[3].isDelegate, true);
		assert.equal(items[3].target, "eks");
		assert.equal(items[3].running, true, "unpaired tool call counts as running");
	}

	assert.equal(items[4].kind, "entry");
});

test("defaultEntryOpen collapses answers and thinking while keeping errors and failed results open", () => {
	assert.equal(defaultEntryOpen({ n: 1, at: 0, kind: "text", title: "Atbilde", text: "Hello" }), false);
	assert.equal(defaultEntryOpen({ n: 2, at: 0, kind: "thinking", title: "Domā", text: "Hmm" }), false);
	assert.equal(defaultEntryOpen({ n: 3, at: 0, kind: "error", title: "Error", text: "Boom" }), true);
	assert.equal(defaultEntryOpen({ n: 4, at: 0, kind: "retry", title: "Retry", text: "Retrying" }), true);
	assert.equal(defaultEntryOpen({ n: 5, at: 0, kind: "result", title: "res", ok: false, text: "Denied" }), true);
});

test("extractTargetAgent and summarizeArgs handle non-JSON safely", () => {
	assert.equal(extractTargetAgent("read_source", '{"to":"ar"}'), null);
	assert.equal(extractTargetAgent("run_subagent", '{"specialist":"parbaude"}'), "parbaude");
	assert.equal(extractTargetAgent("send_message", "not-json"), null);
	assert.equal(summarizeArgs("first line\nsecond line"), "first line");
});

test("heartbeatState classifies silence thresholds and remaining time until watchdog retry", () => {
	assert.deepEqual(heartbeatState(10_000, 25_000), { quietMs: 15_000, level: "ok", untilRetryMs: 285_000 });
	assert.deepEqual(heartbeatState(10_000, 40_000), { quietMs: 30_000, level: "warn", untilRetryMs: 270_000 });
	assert.deepEqual(heartbeatState(10_000, 140_000), { quietMs: 130_000, level: "bad", untilRetryMs: 170_000 });
});

test("mailbox.list handler returns project topics and messages", () => {
	const dir = tmp();
	const settings = new AppSettings(dir, plainCrypto);
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const session = new AgentSession({
		runtime: async () => rt,
		settings: () => settings.get(),
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => null,
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		runsDir: dir,
		chatDir: dir,
		emit: () => {},
	});
	const h = createHandlers({
		bimcraftApp: dir,
		revit: new RevitClient(() => null, process.execPath),
		engine: new ProjectEngine({ dataDir: join(import.meta.dirname, "..", "data"), officeStandardPdf: () => null }),
		registry: new Registry(join(dir, "projects.json"), join(dir, "projects")),
		hooks: () => ({}),
		version: "test",
		settings,
		dataDir: join(import.meta.dirname, "..", "data"),
		session,
		pi: async () => rt,
		emit: () => {},
		pickFolder: async () => null,
		pickFile: async () => null,
		capture: async () => new Uint8Array(),
		openPath: async () => "",
		openUrl: () => {},
	});

	const mb = new Mailbox(mailDir(dir, dir, "P1"));
	const topic = mb.openTopic({ title: "Wall thickness check", parties: ["lead", "ar"], parent: null });
	mb.add({ wave: "w1", topic: topic.id, from: "lead", to: "ar", kind: "task", text: "Verify 3F outer walls", refs: [], fromThread: "t1", toThread: "t2", depth: 1 });

	const snap = h["mailbox.list"]("P1");
	assert.equal(snap.topics.length, 1);
	assert.equal(snap.topics[0].title, "Wall thickness check");
	assert.equal(snap.messages.length, 1);
	assert.equal(snap.messages[0].from, "lead");
	assert.equal(snap.messages[0].to, "ar");
	assert.equal(snap.messages[0].text, "Verify 3F outer walls");
});
