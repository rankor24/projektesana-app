// "@" anywhere in a message (OpenMausBot src/lib/mentions.ts): what the list offers at the caret, what is read as a tag, and what the agent is told.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createPiRuntime } from "../src/agent/pi/models.ts";
import { AgentSession } from "../src/agent/session.ts";
import type { AgentSpec } from "../src/shared/agent-types.ts";
import { DEFAULT_DEPARTMENTS } from "../src/shared/departments.ts";
import { mentionChoices, mentionNote, mentionQueryAt, mentionRanges, parseMention } from "../src/shared/mention.ts";
import { DEFAULT_SETTINGS } from "../src/shared/types.ts";
import { tmp } from "./helpers.ts";

const spec = (id: string, name: string): AgentSpec => ({ id, name, description: "", prompt: "", tools: [] });
const specs = [spec("bpv", "Būvprojekta vadītājs"), spec("ar", "Arhitekts"), spec("bk", "Ēku konstrukciju projektētājs"), spec("uk", "Ūdensapgādes projektētājs"), spec("el", "Elektroietaišu projektētājs")];
const D = DEFAULT_DEPARTMENTS;
const ids = (query: string, self = "lead", atStart = false) => mentionChoices(specs, D, query, { self, atStart }).map((c) => c.id);

test("@ opens the list wherever the caret is, not only at the start", () => {
	assert.deepEqual(mentionQueryAt("pajautā @b", 10), { start: 8, query: "b" });
	assert.deepEqual(mentionQueryAt("(@ar) un vēl", 4), { start: 1, query: "ar" });
	assert.equal(mentionQueryAt("info@buvdizains.lv", 18), null); // an address is not a tag
	assert.equal(mentionQueryAt("`@ar", 4), null); // nor is code
	assert.equal(mentionQueryAt("@ar\nteksts", 10), null);
});

test("the list: exact id first, name words and diacritics match, self left out, visi only at the start", () => {
	assert.equal(ids("ar")[0], "ar");
	assert.deepEqual(ids("konstr"), ["bk", "konstrukcijas"]);
	assert.ok(ids("udens").includes("uk"));
	assert.ok(!ids("", "ar").includes("ar"));
	assert.ok(ids("", "ar").includes("lead"));
	assert.ok(!ids("").includes("lead")); // the lead does not tag itself
	assert.ok(ids("", "lead", true).includes("visi"));
	assert.ok(!ids("", "lead", false).includes("visi"));
	assert.deepEqual(ids("ar "), []); // a finished name closes the list
	assert.deepEqual(ids("ar pārbaudi"), []);
});

test("ids, full names and departments are read as tags", () => {
	const read = (t: string) => mentionRanges(t, specs, D).map((r) => `${r.kind}:${r.id}:${t.slice(r.start, r.end)}`);
	assert.deepEqual(read("prasi @bk un @Arhitekts, tad @inzeniertikli"), ["agent:bk:@bk", "agent:ar:@Arhitekts", "department:inzeniertikli:@inzeniertikli"]);
	assert.deepEqual(read("@bkx info@ar.lv"), []);
	assert.deepEqual(read("@visi sveiki"), ["everyone:visi:@visi"]);
	assert.deepEqual(read("saki @visi"), []);
});

test("the agent is told who was tagged; itself and quoted lines do not count", () => {
	const note = mentionNote("lūdzu @bk pārbaudi, @ar jau zina", specs, D, "ar");
	assert.match(note, /send_message/);
	assert.match(note, /bk/);
	assert.doesNotMatch(note, /@ar \(/);
	assert.match(mentionNote("ko saka @inzeniertikli?", specs, D, "lead"), /uk, el/);
	assert.equal(mentionNote("> @bk teica\nlabi", specs, D, "lead"), "");
	assert.equal(mentionNote("bez atzīmēm", specs, D, "lead"), "");
});

test("a sent message: the model is told who was tagged; a leading tag still routes", async () => {
	const dir = tmp();
	mkdirSync(join(dir, "chat"), { recursive: true });
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const prompts: string[] = [];
	const s = new AgentSession({
		runtime: async () => rt,
		settings: () => ({ ...DEFAULT_SETTINGS }),
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => null,
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => specs,
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => undefined,
		runAgent: async (o) => {
			prompts.push(o.prompt);
			o.onEvent({ type: "done", text: "gatavs" });
		},
	});
	const idle = async () => {
		for (let i = 0; i < 400 && s.queueView().running.length; i++) await new Promise((r) => setTimeout(r, 5));
	};
	await s.send(null, "pajautā @bk par pārsegumu", []);
	await idle();
	assert.match(prompts[0]!, /pieminēja: @bk \(Ēku konstrukciju projektētājs\)[\s\S]*send_message[\s\S]*pajautā @bk par pārsegumu/);
	await s.send(null, "@ar saskaņo ar @bk", []);
	await idle();
	assert.match(prompts[1]!, /pieminēja: @bk[\s\S]*saskaņo ar @bk/);
	assert.doesNotMatch(prompts[1]!, /@ar saskaņo/); // routed to ar, without its own tag
});

test("a message that starts with a tag still goes to that agent; @lead is one", () => {
	assert.deepEqual(parseMention("@bk pārbaudi", specs), { agent: "bk", text: "pārbaudi" });
	assert.deepEqual(parseMention("@lead kā iet", specs), { agent: "lead", text: "kā iet" });
	assert.equal(parseMention("@inzeniertikli kā iet", specs), null);
});

test("slash: a command only where it may stand; the named skill's text is what the agent is given", async () => {
	const { parseSlash, slashQueryAt } = await import("../src/shared/slash.ts");
	const { slashNote } = await import("../src/agent/slash-skill.ts");
	const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
	const { tmpdir } = await import("node:os");
	const { join } = await import("node:path");
	assert.deepEqual(parseSlash("/revit-grids 1. stāvam"), { name: "revit-grids", rest: "1. stāvam" });
	assert.deepEqual(parseSlash("@ar /skill revit-grids"), { name: "revit-grids", rest: "" });
	assert.equal(parseSlash("ātrums m/s"), null);
	assert.equal(parseSlash("/mnt/data/x"), null);
	assert.deepEqual(slashQueryAt("/rev", 4), { start: 0, query: "rev" });
	assert.equal(slashQueryAt("skaties /rev", 12), null);

	const synced = mkdtempSync(join(tmpdir(), "skills-"));
	mkdirSync(join(synced, "revit-grids"));
	writeFileSync(join(synced, "revit-grids", "SKILL.md"), "---\nname: revit-grids\ndescription: asis\n---\nSOLIS-VIENS");
	const hit = slashNote("/revit-grids uzliec asis", synced, join(synced, "none"));
	assert.equal(hit?.name, "revit-grids");
	assert.match(hit!.note, /SOLIS-VIENS/);
	assert.equal(slashNote("/nav-tadas", synced, join(synced, "none")), null);
	assert.match(slashNote("/learn par asīm", synced, join(synced, "none"))!.note, /draft_skill/);
	assert.match(slashNote("/setup", synced, join(synced, "none"))!.note, /edit_own_role/);
	assert.match(slashNote("@ar /burst pārbaudi visas daļas", synced, join(synced, "none"))!.note, /run_subagent/);
});
