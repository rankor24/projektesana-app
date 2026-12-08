// Role-based set-up of the agent fleet (2026-11-25): every BD role has tools that fit it, they are valid for the settings page and within the context limit, the Revit
// document tools are `confirm`, delete and send_code stay `never`, and BPV can change another agent's settings through agent_configure.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PROCESS_OWN_TOOLS } from "../src/core/process-def.ts";
import { fixedTokens, processReserve, revitReserve, validateSpec } from "../src/agent/agents.ts";
import { declarationTokens } from "../src/agent/declarations.ts";
import { MAIN_TOOLS, MAIN_TOOL_LEVELS, SPECIALIST_CAP, LEVEL_RANK, ownTools, specialistTools } from "../src/agent/subagents.ts";
import { applyPatch } from "../src/agent/tools/fleet.ts";
import { allTools, appLevels } from "../src/agent/tools/defs.ts";
import { makeLevelOf, offered } from "../src/agent/tools/levels.ts";
import { REVIT_LEVELS, REVIT_TOOLS } from "../src/agent/tools/revit-levels.ts";
import { LEAD_FIXED_MAX, ROLE_MAX, SPECIALIST_FIXED_MAX, type AgentSpec } from "../src/shared/agent-types.ts";
import { TEAM_IDS } from "../src/shared/departments.ts";
import { FLEET_DEFAULTS, REVIT_READ, withFleetDefaults } from "../src/shared/fleet-defaults.ts";
import { listSkills } from "../src/agent/skills.ts";
import { tmp } from "./helpers.ts";

const levelOf = makeLevelOf(MAIN_TOOL_LEVELS, appLevels(allTools()), REVIT_LEVELS);
const known = [...allTools().map((t) => t.name), ...Object.keys(REVIT_LEVELS)];
const have = { tools: new Set(known), skills: new Set(["revit-room-dimension-chains", "revit-demolition-plan", "revit-shared-coordinates-z", "revit-ifc-export-classes", "ifc-property-set-txt", "revit-api"]) };
const spec = (id: string, extra: Partial<AgentSpec> = {}): AgentSpec => ({ id, name: id.toUpperCase(), description: "", prompt: "", tools: [], ...extra });

test("every BD role has a default, none of them empty", () => {
	for (const id of Object.values(TEAM_IDS)) {
		const d = FLEET_DEFAULTS[id];
		assert.ok(d, `${id} has defaults`);
		assert.ok(d.tools.length >= 10, `${id} is not left with an empty tool list`);
	}
});

test("default tools exist, are none of the always-never or the process / main tools, and match the level cap the role is given", () => {
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) {
		let hasConfirm = false;
		for (const t of d.tools) {
			assert.ok(known.includes(t), `${id}: ${t} exists`);
			assert.ok(!PROCESS_OWN_TOOLS.has(t) && !MAIN_TOOLS.has(t), `${id}: ${t} is given automatically or not at all`);
			const lv = levelOf(t);
			assert.notEqual(lv, "never", `${id}: ${t}`);
			assert.ok(LEVEL_RANK[lv] <= LEVEL_RANK.confirm, `${id}: ${t}`);
			if (lv === "confirm") hasConfirm = true;
		}
		assert.equal(hasConfirm, d.confirm, `${id}: the confirm flag says whether a confirm tool is listed`);
		assert.equal(new Set(d.tools).size, d.tools.length, `${id}: no repeats`);
		assert.equal(d.tools.includes("send_code_to_revit"), ["ar", "bk", "uk", "avk", "ga", "el", "ess"].includes(id), `${id}: code only for the roles that model (2.23.0)`);
		assert.equal(d.tools.includes("delete_element"), ["ar", "bk", "uk", "avk", "ga", "el", "ess"].includes(id), `${id}: delete_element only for the roles that model`);
	}
});

test("who models and who only reads: AR / BK / the engineers write the model, the others never do; BPV and EKS never create elements", () => {
	const writes = (id: string) => FLEET_DEFAULTS[id]!.tools.filter((t) => /^create_(?!task)|^tag_all|^operate_element$/.test(t));
	assert.ok(writes("ar").includes("create_room") && writes("ar").includes("create_level"));
	assert.ok(writes("bk").includes("create_structural_framing_system") && writes("bk").includes("create_grid"));
	for (const id of ["uk", "avk", "ga", "el", "ess"]) {
		assert.ok(writes(id).includes("create_line_based_element"), id);
		assert.ok(!writes(id).includes("create_level") && !writes(id).includes("create_room"), `${id} models its own discipline, not levels, grids or rooms`);
	}
	for (const id of ["bpv", "eks", "aa", "cd", "ea", "ak", "mel", "tam", "ud"]) assert.deepEqual(writes(id).filter((t) => t !== "operate_element"), [], `${id} creates no model elements`);
	assert.equal(FLEET_DEFAULTS.eks!.confirm, false, "the independent expert holds no confirm tool at all");
	for (const id of Object.keys(FLEET_DEFAULTS).filter((x) => x !== "eks")) assert.ok(["write_file", "edit_file", "copy_file", "move_file", "run_command", "convert_file", "archive_extract", "write_spreadsheet"].every((t) => FLEET_DEFAULTS[id]!.tools.includes(t)), id + " has the file tools");
	assert.ok(!FLEET_DEFAULTS.eks!.tools.some((t) => ["write_file", "edit_file", "move_file", "copy_file", "run_command"].includes(t)), "the expert writes no files and runs no commands");
	assert.ok(FLEET_DEFAULTS.eks!.tools.every((t) => levelOf(t) !== "confirm"));
	assert.ok(!FLEET_DEFAULTS.mel!.tools.some((t) => REVIT_LEVELS[t] !== undefined || t.startsWith("revit_")), "land improvement has no Revit");
	assert.ok(["open_document", "save_document", "reload_links"].every((t) => FLEET_DEFAULTS.ar!.tools.includes(t)));
	assert.ok(!FLEET_DEFAULTS.bpv!.tools.includes("save_document"), "BPV coordinates: it opens and refreshes models, it does not save the disciplines' models");
});

test("Revit: the three document tools, delete and send_code (2.23.0) are confirm, the reading tools of the page are the Revit MCP's reads", () => {
	for (const t of ["open_document", "save_document", "reload_links"]) assert.equal(REVIT_LEVELS[t], "confirm", t);
	assert.ok(REVIT_TOOLS.includes("open_document"));
	assert.equal(levelOf("delete_element"), "confirm", "deleting waits for the user's click (2.14.4)");
	assert.equal(levelOf("send_code_to_revit"), "confirm");
	for (const t of REVIT_READ) assert.ok(known.includes(t), t);
});

test("each default spec is accepted by the settings page's own check, and its fixed context (plus the lead with all 16) fits even with a role text of the longest allowed size", () => {
	const dir = tmp();
	// an invented role of the most characters a role may have (docs/BD is the user's own and is not in the repository)
	const text = "Tu esi izdomāts aģents, kas raksta garu lomas tekstu. ".repeat(Math.ceil(ROLE_MAX / 54)).slice(0, ROLE_MAX);
	const roles: AgentSpec[] = Object.values(TEAM_IDS).map((id) => spec(id, { name: id.toUpperCase(), description: "d".repeat(140), roleFile: true }));
	// the skills the app ships (the repository's skills/ folder), so their descriptions count against the limit (the 2026-12-01 review)
	const repoSkills = listSkills(join(import.meta.dirname, "..", "skills"), join(dir, "skills"));
	assert.ok(repoSkills.length >= 15, "the repository carries its skills");
	const allHave = { tools: have.tools, skills: new Set(repoSkills.map((s) => s.name)) };
	const leadTokens = fixedTokens(null, { appDir: dir, userName: "Test", specs: roles, skills: repoSkills, knowledge: "" }, 0);
	assert.ok(leadTokens <= LEAD_FIXED_MAX, `lead: ${leadTokens} tokens of ${LEAD_FIXED_MAX}`);
	for (const id of Object.values(TEAM_IDS)) {
		const base = spec(id, { name: id.toUpperCase(), roleFile: true, description: "d".repeat(140) });
		const s = withFleetDefaults(base, allHave);
		const v = validateSpec({ ...s, prompt: "" }, levelOf, known, roles.map((r) => r.id), () => true);
		assert.ok(v.ok, `${id}: ${v.ok ? "" : v.error}`);
		const out = (v as { spec: AgentSpec }).spec;
		const n = fixedTokens(out, { appDir: dir, userName: "Test", specs: roles, skills: repoSkills, knowledge: "", roleText: { id, text }, chief: id === "bpv", ...processReserve(out) }, declarationTokens(out) + revitReserve(out));
		assert.ok(n <= SPECIALIST_FIXED_MAX, `${id}: ${n} tokens of ${SPECIALIST_FIXED_MAX}`);
	}
});

test("withFleetDefaults: fills an empty list and raises the cap; keeps a list the user made; adds only synced skills the library has", () => {
	const empty = withFleetDefaults(spec("ar", { maxLevel: "run", skills: ["own-skill"] }), have);
	assert.equal(empty.maxLevel, "confirm");
	assert.ok(empty.tools.includes("create_room"));
	assert.deepEqual(empty.skills?.slice(0, 1), ["own-skill"]);
	assert.ok(empty.skills?.includes("revit-room-dimension-chains"));
	assert.ok(empty.skills?.includes("revit-demolition-plan"), "AR makes the demolition plans (2026-12-01)");
	assert.ok(withFleetDefaults(spec("tam"), have).skills?.includes("revit-demolition-plan"), "the cost estimator checks the demolition volumes");
	assert.ok(!withFleetDefaults(spec("bk"), have).skills?.includes("revit-demolition-plan"));
	// 2026-12-01: the work PC's skills by role (the library must hold them for the defaults to add them)
	const all = { tools: have.tools, skills: new Set([...have.skills, "revit-grids", "revit-inventory-plan", "revit-create-windows", "revit-facade-detail", "revit-family-cleanup", "revit-door-height-point-cloud", "foto-fiksacija-plan", "bis-project-upload", "bim-aec-documentation-writer", "revit-modeling", "revit-drafting", "revit-dimensioning"]) };
	const sk = (id: string) => withFleetDefaults(spec(id), all).skills ?? [];
	for (const n of ["revit-modeling", "revit-drafting", "revit-dimensioning", "revit-grids", "revit-inventory-plan", "revit-create-windows", "revit-family-cleanup", "foto-fiksacija-plan"]) assert.ok(sk("ar").includes(n), "ar: " + n);
	assert.ok(!sk("ar").includes("revit-facade-detail"), "facade detail waits for an in-app procedure (the 2026-12-01 review)");
	assert.ok(sk("bk").includes("revit-grids") && sk("bk").includes("revit-modeling") && !sk("bk").includes("revit-demolition-plan"));
	for (const id of ["uk", "avk", "ga", "el", "ess"]) assert.deepEqual(sk(id).filter((n) => !n.includes("ifc")), ["revit-modeling", "revit-drafting", "revit-dimensioning", "revit-family-cleanup", "revit-shared-coordinates-z"], id);
	assert.ok(sk("bpv").includes("bis-project-upload") && sk("bpv").includes("revit-drafting") && !sk("bpv").includes("revit-modeling"), "BPV lays out sheets, it does not model");
	for (const id of ["eks", "mel", "ud"]) assert.deepEqual(sk(id), [], id + " gets no skill");
	assert.ok(!empty.skills?.includes("revit-api"), "revit-api is Claude Code's MCP manual (deferred tools, other documents, saves); agents read their task skills and the app's tools instead");
	const own = withFleetDefaults(spec("ar", { tools: ["write_note"] }), have);
	assert.deepEqual(own.tools, ["write_note"], "a list the user made is theirs");
	assert.equal(own.maxLevel, undefined);
	const lack = withFleetDefaults(spec("ar"), { tools: new Set(["write_note"]), skills: new Set() });
	assert.deepEqual(lack.tools, ["write_note"], "a tool that does not exist is not listed");
	const other = spec("zzz");
	assert.equal(withFleetDefaults(other, have), other, "no default: untouched");
});

test("a run: AR with the defaults has Revit reading and modelling in its own thread; an agent with no list has no Revit tool; BPV has agent_configure only with the confirm cap", () => {
	const revitTools = new Set(REVIT_TOOLS);
	const listed = [...offered(allTools().map((t) => t.name), levelOf), ...offered(REVIT_TOOLS, levelOf)];
	const ar = withFleetDefaults(spec("ar"), have);
	const mine = ownTools(listed, levelOf, revitTools, ar, "confirm");
	assert.ok(mine.includes("get_current_view_elements") && mine.includes("create_room") && mine.includes("open_document"));
	assert.ok(mine.includes("delete_element") && mine.includes("send_code_to_revit"));
	const bare = ownTools(listed, levelOf, revitTools, spec("ar"), "confirm");
	assert.ok(!bare.some((n) => revitTools.has(n)), "no Revit by itself: reading Revit has to be given");
	// at the run cap the confirm tools wait for the user's cap
	assert.ok(!ownTools(listed, levelOf, revitTools, ar, SPECIALIST_CAP).includes("create_room"));
	const bpv = withFleetDefaults(spec("bpv"), have);
	assert.ok(ownTools(listed, levelOf, revitTools, bpv, "confirm").includes("agent_configure"));
	assert.ok(!ownTools(listed, levelOf, revitTools, bpv, SPECIALIST_CAP).includes("agent_configure"));
	assert.ok(!ownTools(listed, levelOf, revitTools, ar, "confirm").includes("agent_configure"), "only BPV");
	assert.equal(levelOf("agent_configure"), "confirm", "every change of the fleet waits for the user's click");
	assert.deepEqual(specialistTools(listed, levelOf, revitTools, ar, "confirm").filter((n) => n === "agent_configure"), []);
});

test("agent_configure: applyPatch changes only what it names", () => {
	const s = spec("bk", { tools: ["write_note", "highlight"], skills: ["a"], model: "m1", maxLevel: "run" });
	const t = applyPatch(s, { tools_add: ["create_level", "write_note"], tools_remove: ["highlight"], skills_add: ["b"], model: "", maxLevel: "confirm", mayMessage: [] });
	assert.deepEqual(t.tools, ["write_note", "create_level"]);
	assert.deepEqual(t.skills, ["a", "b"]);
	assert.equal(t.model, undefined);
	assert.equal(t.maxLevel, "confirm");
	assert.deepEqual(t.mayMessage, []);
	assert.equal(t.name, s.name, "untouched");
	assert.deepEqual(applyPatch(s, {}), s);
	// the page's own check still decides: a confirm tool on a run-cap agent is refused
	const refused = validateSpec({ ...applyPatch(s, { tools_add: ["create_level"], maxLevel: "run" }), prompt: "0123456789" }, levelOf, known);
	assert.equal(refused.ok, false);
});

test("agent_configure through the bridge: reads the list, saves one agent changed, keeps the old agents.json and logs the change", async () => {
	const { fleetTools } = await import("../src/agent/tools/fleet.ts");
	const t = fleetTools.find((x) => x.name === "agent_configure")!;
	const dir = tmp();
	writeFileSync(join(dir, "agents.json"), JSON.stringify([spec("ar"), spec("bk")]));
	const saved: unknown[] = [];
	const realFetch = globalThis.fetch;
	globalThis.fetch = (async (_url: string, init: { body: string }) => {
		const b = JSON.parse(init.body) as { name: string; args: unknown[] };
		const result = b.name === "agents.list" ? { specs: [{ ...spec("ar"), fixedTokens: 100 }, { ...spec("bk"), fixedTokens: 100 }] } : b.name === "agents.save" ? (saved.push(b.args[0]), b.args[0]) : null;
		return { ok: true, json: async () => ({ result }) };
	}) as unknown as typeof fetch;
	try {
		const ctx = { projectsDir: dir, projectId: null, dataDir: dir, appDir: dir, runDir: null, agent: "bpv", thread: null, bridge: { url: "http://x", token: "t" } };
		const r = (await t.run(ctx, { agent: "bk", changes: { tools_add: ["create_level"], maxLevel: "confirm" }, reason: "structures need levels" })) as { ok: boolean; settings: boolean };
		assert.equal(r.ok, true);
		assert.equal(r.settings, true);
		const list = saved[0] as AgentSpec[];
		assert.deepEqual(list.map((s) => s.id), ["ar", "bk"], "the other agent is sent back as it was");
		assert.deepEqual(list[1]!.tools, ["create_level"]);
		assert.equal((list[1] as unknown as { fixedTokens?: number }).fixedTokens, undefined, "no read-only fields are sent back");
		assert.equal(readdirSync(join(dir, "agents", "versions")).filter((n) => n.startsWith("agents-json.")).length, 1, "the old agents.json is kept");
		assert.match(readFileSync(join(dir, "agents", "fleet-changes.jsonl"), "utf8"), /"agent":"bk".*"by":"bpv"|"by":"bpv".*"agent":"bk"/);
		await assert.rejects(t.run(ctx, { agent: "nav", changes: {}, reason: "no such agent" }), /Nav aģenta/);
		await assert.rejects(t.run(ctx, { agent: "lead", changes: {}, reason: "not the lead" }), /galvenā aģenta/);
		await assert.rejects(t.run(ctx, { agent: "ar", reason: "nothing to change" }), /Nav ko mainīt/);
	} finally {
		globalThis.fetch = realFetch;
	}
	assert.ok(existsSync(join(dir, "agents.json")));
	mkdirSync(dir, { recursive: true });
});

test("setupFleet: once, an empty tool list is set up by role and a list the user made is kept; a second start changes nothing", async () => {
	const { setupFleet } = await import("../src/main/handlers/agents.ts");
	const { AppSettings } = await import("../src/main/settings.ts");
	const dir = tmp("pj-fleet-");
	const settings = new AppSettings(dir, { available: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" });
	assert.equal(setupFleet({ settings }), null, "nothing saved yet: nothing to set up");
	const role = (id: string) => {
		mkdirSync(join(dir, "agents"), { recursive: true });
		writeFileSync(join(dir, "agents", `${id}.md`), `# Agents: ${id}\n\n## Loma\nIzdomāta loma ${id}.\n`);
		return spec(id, { name: id.toUpperCase(), description: "x", roleFile: true, skills: ["own"] });
	};
	settings.saveAgentSpecs([role("bpv"), role("ar"), role("mel"), { ...role("bk"), tools: ["write_note"], maxLevel: "run" }, spec("dokumenti", { prompt: "Raksta Word dokumentus nodevumam.", tools: ["write_document"] })]);
	const r = setupFleet({ settings })!;
	assert.deepEqual(r.skipped, []);
	assert.deepEqual(r.applied.sort(), ["ar", "bpv", "mel"]);
	const after = settings.agentSpecs().specs;
	const get = (id: string) => after.find((s) => s.id === id)!;
	assert.equal(get("bpv").maxLevel, "confirm");
	assert.ok(get("bpv").tools.includes("app_confirm") && get("bpv").tools.includes("open_document") && !get("bpv").tools.includes("create_room"));
	assert.ok(get("ar").tools.includes("create_room") && get("ar").tools.includes("get_current_view_elements"));
	assert.equal(get("mel").maxLevel, "confirm", "every role but the expert holds the coding-agent file tools, which wait for the user");
	assert.ok(get("mel").tools.length >= 10 && !get("mel").tools.some((t) => t in REVIT_LEVELS));
	assert.deepEqual(get("bk").tools, ["write_note"], "the user's own list is kept");
	assert.equal(get("bk").maxLevel, "run");
	assert.deepEqual(get("dokumenti").tools, ["write_document"], "an agent that is not a BD role is untouched");
	assert.ok(existsSync(join(dir, "agents", ".fleet-setup-1")));
	assert.match(readFileSync(join(dir, "agents", "fleet-setup.log"), "utf8"), /"applied"/);
	// the user unticks everything on purpose afterwards: the next start leaves it
	settings.saveAgentSpecs(after.map((s) => (s.id === "mel" ? { ...s, tools: [] } : s)));
	assert.equal(setupFleet({ settings }), null);
	assert.deepEqual(settings.agentSpecs().specs.find((s) => s.id === "mel")!.tools, []);
});

test("2026-12-01: an existing AR and TAM get revit-demolition-plan once (step 15), only when the library has it, without repeats; other roles and tools untouched", async () => {
	const { withFleetSkills, withFleetAddition, FLEET_ADDITIONS } = await import("../src/shared/fleet-defaults.ts");
	const step = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-15")!;
	assert.ok(step, "step 15 exists");
	assert.equal(new Set(FLEET_ADDITIONS.map((a) => a.marker)).size, FLEET_ADDITIONS.length, "markers differ");
	const apply = (s: AgentSpec, h = have) => withFleetSkills(withFleetAddition(s, step.tools, h, step), step.skills, h);
	const ar = spec("ar", { tools: ["operate_element"], maxLevel: "confirm", skills: ["own"] });
	assert.deepEqual(apply(ar).skills, ["own", "revit-demolition-plan"]);
	assert.deepEqual(apply(ar).tools, ["operate_element"], "no tools added");
	assert.deepEqual(apply(spec("tam", { tools: ["revit_set_schedule_filter"] })).skills, ["revit-demolition-plan"], "no tool or level condition for a skill");
	assert.equal(apply(spec("bk", { tools: ["operate_element"], skills: [] })).skills?.length, 0, "BK does not get it");
	assert.deepEqual(apply({ ...ar, skills: ["revit-demolition-plan"] }).skills, ["revit-demolition-plan"], "no repeats");
	assert.deepEqual(apply(ar, { tools: have.tools, skills: new Set() }).skills, ["own"], "a library without the skill adds nothing");
	const { missingFleetSkills } = await import("../src/shared/fleet-defaults.ts");
	assert.deepEqual(missingFleetSkills(step.skills, have), [], "the library has it: the step runs and writes its marker");
	assert.deepEqual(missingFleetSkills(step.skills, { skills: new Set() }), ["revit-demolition-plan"], "not yet: the step waits for the next start");
	assert.deepEqual(missingFleetSkills(undefined, { skills: new Set() }), [], "a tools-only step never waits");
	const s16 = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-16")!;
	for (const [id, list] of Object.entries(s16.skills ?? {})) for (const n of list) assert.ok(FLEET_DEFAULTS[id]!.skills.includes(n), `step 16 gives ${id} only what its defaults give: ${n}`);
	assert.ok(s16.skills!.ar!.includes("revit-modeling") && !s16.skills!.ar!.includes("revit-facade-detail") && s16.skills!.bpv!.includes("bis-project-upload"));
});

test("2.14.4: a fleet set up before gets delete_element once, only the modelling roles with the confirm cap; step 2 runs once", async () => {
	const { withFleetAddition, FLEET_ADDITIONS } = await import("../src/shared/fleet-defaults.ts");
	const add = FLEET_ADDITIONS[0]!.tools;
	const modeller = spec("ar", { tools: ["operate_element", "create_room"], maxLevel: "confirm" });
	assert.deepEqual(withFleetAddition(modeller, add, have).tools, ["operate_element", "create_room", "delete_element"]);
	assert.equal(withFleetAddition(spec("ar", { tools: ["write_note"], maxLevel: "confirm" }), add, have).tools.length, 1, "no model tools: not a modeller");
	assert.equal(withFleetAddition(spec("ar", { tools: ["operate_element"], maxLevel: "run" }), add, have).tools.length, 1, "no confirm cap: the page would refuse it");
	assert.equal(withFleetAddition(spec("bpv", { tools: ["operate_element"], maxLevel: "confirm" }), add, have).tools.length, 1, "BPV coordinates, it does not delete");
	assert.equal(withFleetAddition({ ...modeller, tools: [...modeller.tools, "delete_element"] }, add, have).tools.length, 3, "no repeats");

	const { setupFleet } = await import("../src/main/handlers/agents.ts");
	const { AppSettings } = await import("../src/main/settings.ts");
	const dir = tmp("pj-fleet2-");
	const settings = new AppSettings(dir, { available: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" });
	mkdirSync(join(dir, "agents"), { recursive: true });
	for (const id of ["ar", "bk", "ud"]) writeFileSync(join(dir, "agents", `${id}.md`), `# Agents: ${id}

## Loma
Izdomāta loma.
`);
	// a fleet that the first set-up (2.14.0) made: the marker of step 1 is there, the tools have no delete_element
	const old = (id: string) => withFleetDefaults(spec(id, { name: id.toUpperCase(), description: "x", roleFile: true }), have);
	const strip = (s: AgentSpec): AgentSpec => ({ ...s, tools: s.tools.filter((t) => t !== "delete_element") });
	settings.saveAgentSpecs([strip(old("ar")), strip(old("bk")), strip(old("ud"))]);
	writeFileSync(join(dir, "agents", ".fleet-setup-1"), "x");
	const r = setupFleet({ settings })!;
	assert.deepEqual(r.applied.sort(), ["ar", "bk"]);
	const get = (id: string) => settings.agentSpecs().specs.find((s) => s.id === id)!;
	assert.ok(get("ar").tools.includes("delete_element") && get("bk").tools.includes("delete_element"));
	assert.ok(!get("ud").tools.includes("delete_element"), "UD marks and colours, it does not delete");
	assert.equal(setupFleet({ settings }), null, "once");
});

test("agent_create and agent_delete through the bridge: roles first, then the list; BPV cannot be removed and nothing points at a removed agent", async () => {
	const { fleetTools } = await import("../src/agent/tools/fleet.ts");
	const toolOf = (n: string) => fleetTools.find((x) => x.name === n)!;
	const dir = tmp();
	const have = [{ ...spec("ar"), tools: ["create_level"], mayMessage: ["bk"] }, spec("bk"), spec("bpv")];
	writeFileSync(join(dir, "agents.json"), JSON.stringify(have));
	const calls: { name: string; args: any[] }[] = [];
	const realFetch = globalThis.fetch;
	globalThis.fetch = (async (_url: string, init: { body: string }) => {
		const b = JSON.parse(init.body) as { name: string; args: unknown[] };
		calls.push(b);
		const result = b.name === "agents.list" ? { specs: have } : b.name === "departments.list" ? { departments: [] } : null;
		return { ok: true, json: async () => ({ result }) };
	}) as unknown as typeof fetch;
	try {
		const ctx = { projectsDir: dir, projectId: null, dataDir: dir, appDir: dir, runDir: null, agent: "bpv", thread: null, bridge: { url: "http://x", token: "t" } };
		const role = "Pārbauda ugunsdrošības risinājumus pret LBN un raksta atzinumu ar punktu atsaucēm; modeli nemaina, jautā arhitektam.";
		await toolOf("agent_create").run(ctx, { agents: [{ id: "ud", name: "Ugunsdrošība", description: "UD pārbaudes", role, like: "ar", department: "ud-nodala" }], department: { id: "ud-nodala", name: "Ugunsdrošība" }, reason: "vajag UD" });
		assert.deepEqual(calls.map((c) => c.name), ["agents.list", "departments.list", "departments.save", "agents.role.set", "agents.save"]);
		const saved = calls.at(-1)!.args[0] as AgentSpec[];
		assert.deepEqual(saved.at(-1)!.tools, ["create_level"], "copied from `like`");
		assert.equal(saved.at(-1)!.roleFile, true);
		await assert.rejects(toolOf("agent_create").run(ctx, { agents: [{ id: "ar", name: "x", description: "x", role }], reason: "double" }), /jau ir/);

		await toolOf("agent_delete").run(ctx, { agent: "bk", reason: "not needed" });
		const rest = calls.at(-1)!.args[0] as AgentSpec[];
		assert.deepEqual(rest.map((s) => s.id), ["ar", "bpv"]);
		assert.deepEqual(rest[0]!.mayMessage, []);
		await assert.rejects(toolOf("agent_delete").run(ctx, { agent: "bpv", reason: "never" }), /noņemt nevar/);
	} finally {
		globalThis.fetch = realFetch;
	}
	assert.equal(levelOf("agent_create"), "confirm");
	assert.equal(levelOf("agent_delete"), "confirm");
});
