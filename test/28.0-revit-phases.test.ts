// 28.0 Phases and types (2.22.0). Seen 2026-11-30: the agent modelled interior walls on floors 2–5 of a reconstruction model; the create tool put every wall in Revit's default phase
// ("New Construction"), so the walls were missing on the "Existing" plans, and no tool could move an element to another phase. Now the create tools take `phase`,
// `list_phases` shows the phases (and, per category, where the elements are), `set_element_phase` moves existing elements in one batch.
// The same day the agent asked the user to duplicate wall type AS-01 into 300/400/500/750 mm and to load a concrete column family: no tool could make a type. Now duplicate_type,
// get_type_info, set_type_layers, find_family_files, load_family and change_element_type do. A third report: walls stayed at the type's thickness whatever was given, plans stuck
// on phase Existing, no column family on the PC (Revit 2026 keeps its standard families online): walls now honour thickness and Location Line, a view's phase is set with
// revit_set_view_settings (and revit_set_parameter takes id-type values by name), create_column_family builds a column from Revit's own template.
// The levels, who gets the tools (new fleets and, once, a fleet already saved), the agent's rule, and the REAL Revit MCP server the app ships (resources/revit-mcp): its tool list
// and argument schemas. No Revit is touched: the registry is an empty temp folder, so the server neither scans the PC's Revit processes nor connects.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { REVIT_LEVELS, REVIT_TOOLS } from "../src/agent/tools/revit-levels.ts";
import { REVIT_INSTEAD } from "../src/agent/tools/levels.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS, REVIT_READ, withFleetAddition } from "../src/shared/fleet-defaults.ts";
import { MODEL_SNIPPETS, revitModelTools } from "../src/agent/tools/revit-model.ts";
import { tmp } from "./helpers.ts";

const MODELLERS = ["ar", "bk", "uk", "avk", "ga", "el", "ess"];
const READS = ["list_phases", "get_type_info", "find_family_files", "list_family_templates"];
const CHANGES = ["set_element_phase", "duplicate_type", "set_type_layers", "load_family", "change_element_type", "create_column_family", "create_family"];

test("the app's own view and parameter tools: a view's Phase / Phase Filter, and element-id values by name", () => {
	assert.match(MODEL_SNIPPETS.setViewSettings, /VIEW_PHASE/);
	assert.match(MODEL_SNIPPETS.setViewSettings, /VIEW_PHASE_FILTER/);
	assert.match(MODEL_SNIPPETS.setParameter, /StorageType\.ElementId/);
	const set = revitModelTools.find((t) => t.name === "revit_set_view_settings")!;
	assert.ok(/phase/.test(set.description));
});

test("levels: the phase and type reads are reads, the changes are changes (working copy only, like every create); all offered as Revit tools", () => {
	for (const t of READS) assert.equal(REVIT_LEVELS[t], "read", t);
	for (const t of CHANGES) assert.equal(REVIT_LEVELS[t], "confirm", t);
	for (const t of [...READS, ...CHANGES]) assert.ok(REVIT_TOOLS.includes(t), t);
	assert.equal(REVIT_LEVELS.send_code_to_revit, "confirm", "code is a change like the others since 2.23.0");
	for (const t of READS) assert.ok(REVIT_READ.includes(t), t);
});

test("new fleets: every role that reads Revit lists phases; only the roles that model move elements to another phase", () => {
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) {
		const readsRevit = d.tools.includes("get_current_view_info");
		for (const t of READS) assert.equal(d.tools.includes(t), readsRevit, `${id}: ${t} with the Revit reads`);
		for (const t of CHANGES) assert.equal(d.tools.includes(t), MODELLERS.includes(id), `${id}: ${t} only for the modellers`);
		if (d.tools.includes("duplicate_type")) assert.equal(d.confirm, true, id);
	}
});

test("a fleet saved before 2.22.0 gets the phase tools once: readers list_phases, modellers with the confirm cap also set_element_phase, land improvement nothing", () => {
	const have = { tools: new Set(Object.keys(REVIT_LEVELS)) };
	const steps = FLEET_ADDITIONS.filter((a) => Object.values(a.tools).some((l) => l.includes("list_phases") || l.includes("duplicate_type")));
	assert.equal(steps.length, 2, "one step per tool, each with its own marker");
	assert.equal(new Set(FLEET_ADDITIONS.map((a) => a.marker)).size, FLEET_ADDITIONS.length, "markers differ");
	const apply = <T extends { id: string; tools: string[]; maxLevel?: "run" | "confirm" }>(s: T) => steps.reduce((x, a) => withFleetAddition(x, a.tools, have, a), s);

	const ar = apply({ id: "ar", tools: ["get_current_view_info", "operate_element", "create_line_based_element"], maxLevel: "confirm" as const });
	assert.deepEqual(ar.tools.slice(3), [...READS, ...CHANGES]);
	const arRun = apply({ id: "ar", tools: ["get_current_view_info", "operate_element"], maxLevel: "run" as const });
	assert.deepEqual(arRun.tools.slice(2), READS, "without the confirm cap no change tool is added");
	const aa = apply({ id: "aa", tools: ["get_current_view_info"], maxLevel: "confirm" as const });
	assert.deepEqual(aa.tools, ["get_current_view_info", ...READS], "a reader gets the reads only");
	const mel = apply({ id: "mel", tools: ["write_note"], maxLevel: "confirm" as const });
	assert.deepEqual(mel.tools, ["write_note"], "no Revit, nothing added");
	assert.deepEqual(apply(ar).tools, ar.tools, "no repeats");
});

test("the agent's rule: list phases first, give phase on create, move built elements with set_element_phase (dry run first); the shell refusal names the phase tools", () => {
	for (const s of ["list_phases", "set_element_phase", "phase", "phaseDemolished", "dryRun", "create_room"]) assert.ok(REVIT_RULES.includes(s), s);
	assert.match(REVIT_RULES, /12\. Stadijas/);
	assert.match(REVIT_RULES, /13\. Tipus taisi pats/);
	for (const s of ["duplicate_type", "thicknessMm", "set_type_layers", "find_family_files", "load_family", "change_element_type", "create_column_family", "create_family", "list_family_templates", "Load Autodesk Family", "wallLocationLine", "revit_set_view_settings phase"]) assert.ok(REVIT_RULES.includes(s), s);
	const at = (w: string) => REVIT_RULES.indexOf(w);
	assert.ok(at("find_family_files") < at("Load Autodesk Family") && at("Load Autodesk Family") < at("create_family"), "load first, Autodesk online next, build only last");
	for (const s of ["set_element_phase", "duplicate_type", "load_family", "change_element_type"]) assert.ok(REVIT_INSTEAD.includes(s), s);
});

const serverJs = join(import.meta.dirname, "..", "resources", "revit-mcp", "node-server", "build", "index.js");
const skip = existsSync(serverJs) ? false : "resources/revit-mcp is not there (npm run dist copies it)";

test("the bundled Revit MCP server: the phase and type tools exist, and the create tools take phase", { skip }, async () => {
	const transport = new StdioClientTransport({
		command: process.execPath,
		args: [serverJs],
		env: { ...(process.env as Record<string, string>), REVIT_MCP_REGISTRY_DIR: join(tmp("revit-phases-"), "registry") },
		stderr: "pipe",
	});
	const client = new Client({ name: "test", version: "1" });
	await client.connect(transport);
	try {
		const { tools } = await client.listTools();
		const byName = new Map(tools.map((t) => [t.name, t]));
		const props = (name: string) => (byName.get(name)?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties ?? {};
		const itemProps = (name: string, key = "data") => ((props(name)[key] as { items?: { properties?: Record<string, unknown> } } | undefined)?.items?.properties ?? {});
		assert.ok(byName.has("list_phases"), "list_phases");
		assert.ok(byName.has("set_element_phase"), "set_element_phase");
		for (const k of ["elementIds", "category", "levels", "currentPhase", "phaseCreated", "phaseDemolished", "dryRun"]) assert.ok(k in props("set_element_phase"), k);
		for (const t of ["create_line_based_element", "create_point_based_element", "create_surface_based_element"]) {
			assert.ok("phase" in itemProps(t), `${t}: phase`);
			assert.ok("phaseDemolished" in itemProps(t), `${t}: phaseDemolished`);
		}
		assert.ok("phase" in itemProps("create_room"), "create_room: phase");
		for (const k of ["typeId", "typeName", "category", "newName", "thicknessMm", "parameters"]) assert.ok(k in itemProps("duplicate_type", "items"), `duplicate_type: ${k}`);
		assert.ok("path" in props("load_family") && "query" in props("find_family_files"));
		assert.ok("layers" in props("set_type_layers") && "elementIds" in props("change_element_type"));
		assert.ok("types" in props("create_column_family") && "structural" in props("create_column_family"));
		for (const k of ["template", "parameters", "referencePlanes", "solids", "types"]) assert.ok(k in props("create_family"), `create_family: ${k}`);
		assert.match(String(byName.get("create_family")?.description), /LAST RESORT/);
		assert.match(String(byName.get("find_family_files")?.description), /office family library/);
		assert.ok("wallLocationLine" in itemProps("create_line_based_element"), "walls: location line");
		assert.match(String((itemProps("create_line_based_element").thickness as { description?: string }).description), /honoured/);
		for (const name of Object.keys(REVIT_LEVELS)) assert.ok(byName.has(name), `the app's Revit tool ${name} is served`);
	} finally {
		await client.close();
	}
});
