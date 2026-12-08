// Group rooms: who speaks, and a real session where two agents share one conversation (fake model, real runner, coordinator and store).
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createPiRuntime } from "../src/agent/pi/models.ts";
import { AgentSession } from "../src/agent/session.ts";
import type { AgentSpec } from "../src/shared/agent-types.ts";
import { GOAL_DONE, handOvers, speakersFor } from "../src/shared/room.ts";
import { DEFAULT_SETTINGS } from "../src/shared/types.ts";
import { tmp } from "./helpers.ts";

const spec = (id: string, name: string): AgentSpec => ({ id, name, description: name, prompt: "Atbildi īsi un lietišķi.", tools: [] });
const TEAM = [spec("ar", "Arhitekts"), spec("bk", "Būvkonstruktors"), spec("uk", "Ūdensvads")];
const ROOM = ["ar", "bk", "uk"];

test("room rules: tags pick who answers, no tag means the lead, an answer hands over by tagging, a met goal ends it", () => {
	assert.deepEqual(speakersFor("kā ar kolonnām?", ROOM, TEAM), ["ar"]);
	assert.deepEqual(speakersFor("@uk un @bk, skatieties", ROOM, TEAM), ["uk", "bk"]);
	assert.deepEqual(speakersFor("@visi sveiki", ROOM, TEAM), ROOM);
	assert.deepEqual(handOvers("Tas ir @bk jautājums, @ar jau atbildēja", "ar", ROOM, TEAM), ["bk"]);
	assert.deepEqual(handOvers("> @bk teica\nPiekrītu", "ar", ROOM, TEAM), []);
	assert.deepEqual(handOvers(`@bk ${GOAL_DONE}`, "ar", ROOM, TEAM), []);
});

test("room: one conversation, two speakers; the second sees what the first said; each answer is named; the user is quoted once", async () => {
	const dir = tmp("room-");
	mkdirSync(join(dir, "chat"), { recursive: true });
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const seen: { system: string; prompt: string }[] = [];
	const s = new AgentSession({
		runtime: async () => rt,
		settings: () => ({ ...DEFAULT_SETTINGS }),
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => null,
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => TEAM,
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => {},
		runAgent: (async (o: { systemPrompt: string; prompt: string; onEvent: (e: unknown) => void }) => {
			seen.push({ system: o.systemPrompt, prompt: o.prompt });
			o.onEvent({ type: "done", text: seen.length === 1 ? "Kolonnas ir 400×400. @bk, pārbaudi slodzi." : "Slodze iztur." });
		}) as never,
	});
	const room = s.openThread(null, "ar", undefined, ["ar", "bk"]);
	assert.deepEqual(room.members, ["ar", "bk"]);
	assert.throws(() => s.openThread(null, "ar", undefined, ["ar"]), /Grupā/);
	await s.sendToThread(room.id, null, "kā ar kolonnām?", []);
	for (let i = 0; i < 100 && s.threadHistory(room.id, null).length < 3; i++) await new Promise((r) => setTimeout(r, 30));
	const lines = s.threadHistory(room.id, null);
	assert.deepEqual(lines.map((l) => [l.role, l.by]), [["user", undefined], ["assistant", "ar"], ["assistant", "bk"]]);
	assert.equal(seen.length, 2);
	assert.match(seen[0].prompt, /Tu runā kā Arhitekts[\s\S]*kā ar kolonnām/);
	assert.match(seen[1].prompt, /Tu runā kā Būvkonstruktors[\s\S]*\[Arhitekts\]: Kolonnas ir 400×400/);
	assert.equal(s.findThread(room.id, null)?.agent, "ar", "the room keeps its lead");
	await s.shutdown?.();
});

test("/burst gives a specialist the read-only helpers for that one message, and the gate lets them run", async () => {
	const dir = tmp("burst-");
	mkdirSync(join(dir, "chat"), { recursive: true });
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const seen: { tools: string[]; allowed: boolean }[] = [];
	const s = new AgentSession({
		runtime: async () => rt,
		settings: () => ({ ...DEFAULT_SETTINGS }),
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => null,
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => TEAM,
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => {},
		runAgent: (async (o: { extraTools?: { name: string }[]; beforeToolCall: (c: unknown) => Promise<unknown>; onEvent: (e: unknown) => void }) => {
			const call = { toolCall: { name: "run_subagent", arguments: {} }, args: {}, assistantMessage: { content: [] } };
			seen.push({ tools: (o.extraTools ?? []).map((t) => t.name), allowed: (await o.beforeToolCall(call)) === undefined });
			o.onEvent({ type: "done", text: "Labi." });
		}) as never,
	});
	const thread = s.openThread(null, "ar");
	for (const [n, words] of ["/burst pārbaudi visas daļas", "pārbaudi visas daļas"].entries()) {
		await s.sendToThread(thread.id, null, words, []);
		for (let i = 0; i < 100 && s.threadHistory(thread.id, null).length < 2 * (n + 1); i++) await new Promise((r) => setTimeout(r, 30));
	}
	assert.deepEqual(seen.map((x) => [x.tools.includes("run_subagent"), x.tools.includes("delegate"), x.allowed]), [[true, false, true], [false, false, false]]);
	await s.shutdown?.();
});
