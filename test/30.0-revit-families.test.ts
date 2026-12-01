// 2.27.0, Option A "sandboxed family workspace": agents inspect, change and create any Revit family (in the working copy, from the office library on B:, an open
// .rfa, a template) through the app's revit_family_inspect / revit_family_edit, which fix the save folder to <project>\work\families. The Revit MCP server's own
// family_code_sandboxed takes any folder, so it is never an agent's. The Revit MCP server is started with the project's work folders (REVIT_MCP_WORK_DIR,
// REVIT_MCP_FAMILIES_DIR) so create_family, create_column_family, find_family_files and open_document work in the project folder too.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ProjectStore } from "../src/core/store.ts";
import { allTools, appLevels } from "../src/agent/tools/defs.ts";
import { ALWAYS_NEVER, FAMILY_CODE_TOOLS, makeLevelOf, neverByArgs, offered, REVIT_INSTEAD, revitCodeBlock } from "../src/agent/tools/levels.ts";
import { FAMILY_SERVER_TOOLS, REVIT_LEVELS, REVIT_TOOLS, revitLevelsFor } from "../src/agent/tools/revit-levels.ts";
import { FAMILY_SERVER_TOOL, FAMILY_SERVER_TOO_OLD, familyCallArgs, familyOutDir, revitFamilyTools, safeOutputName } from "../src/agent/tools/revit-families.ts";
import { toolsRevitEnv } from "../src/agent/tools/revit-commands.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { familiesDir, familyCopyName, makeWorkCopy, revitWorkEnv, revitWorkEnvFor, workDir } from "../src/revit/revision.ts";
import { TOOLS as ACTIVITY } from "../src/shared/activity.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS, REVIT_READ, withFleetAddition } from "../src/shared/fleet-defaults.ts";
import { tmp } from "./helpers.ts";

const src = (...p: string[]) => readFileSync(join(import.meta.dirname, "..", "src", ...p), "utf8");
const MODELLERS = ["ar", "bk", "uk", "avk", "ga", "el", "ess"];

function project() {
	const projectsDir = tmp();
	const store = ProjectStore.open(projectsDir, { id: "BD777", name: "BD777", root: tmp(), createdAt: "2026-12-01T00:00:00Z" });
	const ctx = { projectsDir, projectId: "BD777", dataDir: tmp(), appDir: tmp(), runDir: null };
	return { projectsDir, store, ctx };
}

const legit = `var fm = document.FamilyManager;
var w = fm.AddParameter("BD_Platums", GroupTypeId.Geometry, SpecTypeId.Length, false);
fm.NewType("600"); fm.Set(w, 600 / 304.8);
return fm.Types.Size;`;

// ---------- the server's family tool is never an agent's ----------

test("family_code_sandboxed / run_family_code: always never, never offered, in no Revit level table", () => {
	for (const t of ["family_code_sandboxed", "run_family_code"]) {
		assert.ok(ALWAYS_NEVER.has(t), `${t} in ALWAYS_NEVER`);
		// even a table that would allow it cannot: ALWAYS_NEVER wins
		const levelOf = makeLevelOf({ [t]: "confirm" }, appLevels(), REVIT_LEVELS);
		assert.equal(levelOf(t), "never", t);
		assert.deepEqual(offered([t, "get_current_view_info"], levelOf), ["get_current_view_info"], `${t} is not offered`);
		assert.ok(!Object.hasOwn(REVIT_LEVELS, t) && !REVIT_TOOLS.includes(t), `${t} not in REVIT_LEVELS`);
		assert.ok((FAMILY_SERVER_TOOLS as readonly string[]).includes(t));
	}
	assert.equal(FAMILY_SERVER_TOOL, "family_code_sandboxed");
	// whichever server the app starts (with or without the sandbox), the run's Revit levels never carry it
	const has = (paths: string[]) => (p: string) => paths.includes(p);
	const js = "C:/App/resources/revit-mcp/node-server/build/index.js";
	for (const levels of [revitLevelsFor(js, has(["C:/App/resources/revit-mcp/node-server/build/tools/run_app_snippet.js"])), revitLevelsFor(js, has([])), revitLevelsFor(null, has([]))])
		for (const t of FAMILY_SERVER_TOOLS) assert.ok(!Object.hasOwn(levels, t), t);
	assert.equal(revitLevelsFor(js, has(["C:/App/resources/revit-mcp/node-server/build/tools/run_app_snippet.js"])).send_code_to_revit, "confirm", "nothing else changes");
	// no role list or one-time addition hands it out
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) for (const t of FAMILY_SERVER_TOOLS) assert.ok(!d.tools.includes(t), `${id}: ${t}`);
	for (const a of FLEET_ADDITIONS) for (const list of Object.values(a.tools)) for (const t of FAMILY_SERVER_TOOLS) assert.ok(!list.includes(t), `${a.marker}: ${t}`);
});

// ---------- the app's two family tools ----------

test("revit_family_inspect (run, no click, never a lane's) and revit_family_edit (confirm, working copy only): registered, worded, named in the rules", () => {
	const levels = appLevels();
	assert.equal(levels.revit_family_inspect, "run");
	assert.equal(levels.revit_family_edit, "confirm");
	const names = allTools().map((t) => t.name);
	for (const n of ["revit_family_inspect", "revit_family_edit"]) {
		assert.equal(names.filter((x) => x === n).length, 1, `${n} once`);
		assert.ok(!Object.hasOwn(REVIT_LEVELS, n), `${n}: no clash with a Revit MCP name`);
		assert.ok(ACTIVITY[n], `${n}: activity words`);
		assert.ok(REVIT_INSTEAD.includes(n), `${n}: shell refusal names it`);
		assert.ok(REVIT_RULES.includes(n), `${n}: rule`);
		assert.ok(FAMILY_CODE_TOOLS.has(n), `${n}: code pre-checked`);
	}
	// the agent cannot name a folder: neither tool has an outputDir input
	for (const t of revitFamilyTools) assert.ok(!Object.hasOwn(t.input, "outputDir"), `${t.name}: no outputDir input`);
	assert.match(REVIT_RULES, /13\. Tipus taisi pats/);
	assert.match(REVIT_RULES, /work\\families/);
	assert.match(REVIT_RULES, /B: failu nekad nemaina/);
	assert.match(REVIT_RULES, /overwriteInModel: true/);
	assert.match(REVIT_RULES, /load_family overwrite: true/);
	// the old order of rule 13 stays: load first, Autodesk online next, build only last
	const at = (w: string) => REVIT_RULES.indexOf(w);
	assert.ok(at("find_family_files") < at("Load Autodesk Family") && at("Load Autodesk Family") < at("create_family"));
});

test("the save folder is always the project's work\\families, whatever the agent sends; outputName is a file name only", () => {
	const dir = "C:\\Data\\projects\\BD777\\work\\families";
	const a = familyCallArgs("revit_family_edit", { source: "file", code: legit, path: "B:\\03_Veidlapas\\Durvis.rfa", outputName: "Durvis 900.rfa", outputDir: "B:\\03_Veidlapas" } as never, dir);
	assert.equal(a.outputDir, dir);
	assert.equal(a.mode, "edit");
	assert.equal(a.outputName, "Durvis 900");
	assert.equal(a.path, "B:\\03_Veidlapas\\Durvis.rfa");
	assert.equal(a.transactionMode, "auto");
	for (const bad of ["..\\..\\B\\x", "..", "sub\\x", "sub/x", "B:x", "a*b", "a|b"])
		assert.throws(() => familyCallArgs("revit_family_edit", { source: "model", code: legit, familyName: "Durvis", outputName: bad }, dir), /outputName/, bad);
	assert.equal(safeOutputName(undefined), undefined);
	assert.equal(safeOutputName("  "), undefined);
	// inspect: never edit, never an output name or load flags
	const i = familyCallArgs("revit_family_inspect", { source: "model", code: legit, familyName: "Durvis", outputName: "x", loadIntoModel: true } as never, dir);
	assert.equal(i.mode, "inspect");
	assert.equal(i.outputDir, dir);
	assert.ok(!("outputName" in i) && !("loadIntoModel" in i));
	const e = familyCallArgs("revit_family_edit", { source: "model", code: legit, familyName: "Durvis", overwriteInModel: true, overwriteParameterValues: false, loadIntoModel: false }, dir);
	assert.equal(e.overwriteInModel, true);
	assert.equal(e.overwriteParameterValues, false);
	assert.equal(e.loadIntoModel, false);
});

test("the family code is pre-checked like send_code_to_revit (revitCodeBlock), in the gate and in the tool, and named after the tool", () => {
	const dir = "C:\\x\\work\\families";
	for (const [name, code] of [
		["save as onto B:", `document.SaveAs(@"B:\\Lib\\Durvis.rfa", new SaveAsOptions()); return null;`],
		["save", `document.Save(); return null;`],
		["a file", `System.IO.File.Delete(@"B:\\Lib\\x.rfa"); return null;`],
		["another document", `foreach (Document d in document.Application.Documents) d.Close(false); return null;`],
		["a nested family opened", `var fd = document.EditFamily(null); return null;`],
		["a new family document", `var d2 = document.Application.NewFamilyDocument("x.rft"); return null;`],
	]) {
		for (const tool of ["revit_family_inspect", "revit_family_edit"] as const) {
			const why = neverByArgs(tool, { source: "model", code, familyName: "Durvis" });
			assert.ok(why, `${tool}: ${name} refused by the gate`);
			assert.ok(why!.startsWith(tool), `${tool}: the refusal names the tool`);
			assert.throws(() => familyCallArgs(tool, { source: "model", code, familyName: "Durvis" }, dir), new RegExp(tool), `${tool}: ${name} refused by the tool itself`);
		}
	}
	assert.equal(neverByArgs("revit_family_edit", { source: "template", code: legit, outputName: "BD Plaukts" }), null, "family authoring passes");
	assert.equal(revitCodeBlock({ code: legit }, "revit_family_inspect"), null);
	assert.ok(revitCodeBlock({ code: "document.Save(); return null;" })!.startsWith("send_code_to_revit"), "send_code_to_revit keeps its own wording");
});

test("familyOutDir: <project>\\work\\families, made when missing, inside the project's data folder", () => {
	const { store, ctx } = project();
	const dir = familyOutDir(ctx);
	assert.equal(dir, join(store.dir, "work", "families"));
	assert.equal(dir, familiesDir(store));
	assert.ok(existsSync(dir));
	assert.throws(() => familyOutDir({ ...ctx, projectId: null }), /nav projekta/);
});

test("an older Revit MCP server without the family tool: the agent is told to update, not to work round it", () => {
	assert.match(FAMILY_SERVER_TOO_OLD, /family_code_sandboxed/);
	assert.match(FAMILY_SERVER_TOO_OLD, /Neapej/);
	assert.match(src("agent", "tools", "revit-families.ts"), /if \(unknownTool\(e\)\) throw new Error\(FAMILY_SERVER_TOO_OLD\)/);
});

// ---------- the Revit MCP server works in the project folder ----------

test("REVIT_MCP_WORK_DIR and REVIT_MCP_FAMILIES_DIR for an active project; nothing without one", () => {
	const { projectsDir, store } = project();
	assert.deepEqual(revitWorkEnv(store), { REVIT_MCP_WORK_DIR: workDir(store), REVIT_MCP_FAMILIES_DIR: join(workDir(store), "families") });
	assert.deepEqual(revitWorkEnvFor(projectsDir, "BD777", (d, id) => ProjectStore.load(d, id)), revitWorkEnv(store));
	assert.deepEqual(revitWorkEnvFor(projectsDir, null, (d, id) => ProjectStore.load(d, id)), {});
	assert.deepEqual(revitWorkEnvFor(null, "BD777", (d, id) => ProjectStore.load(d, id)), {});
	assert.deepEqual(revitWorkEnvFor(projectsDir, "NAV", (d, id) => ProjectStore.load(d, id)), {}, "a project that cannot be loaded");
	// the tools server's own Revit client: from its environment
	assert.deepEqual(toolsRevitEnv({ PROJEKTESANA_PROJECTS: projectsDir, PROJEKTESANA_PROJECT: "BD777" }), revitWorkEnv(store));
	assert.deepEqual(toolsRevitEnv({ PROJEKTESANA_PROJECTS: projectsDir, PROJEKTESANA_PROJECT: "" }), {});
});

test("both Revit MCP servers get the project folders: the run's own (thread-runner) and the tools server's client", () => {
	const runner = src("agent", "thread-runner.ts");
	assert.match(runner, /const revitEnv = revitWorkEnvFor\(this\.d\.ctx\.projectsDir, projectId/);
	assert.equal((runner.match(/mcp\["revit"\] = \{ \.\.\.withWorkEnv\(revit\)/g) ?? []).length, 2, "both places that give a run its Revit server");
	assert.match(src("agent", "tools", "revit-commands.ts"), /new RevitClient\([^\n]*\(\) => toolsRevitEnv\(process\.env\)\)/);
	assert.match(src("revit", "client.ts"), /\.\.\.spec\.env, \.\.\.this\.extraEnv\(\)/);
});

// ---------- revit_save_copy of a family document ----------

test("revit_save_copy with a family active: saved as <project>\\work\\families\\<name>.rfa, never a _WORK.rvt, never over B:", async () => {
	const { store } = project();
	const envelope = (nonce: string, value: unknown) => `Code execution successful!\nResult: ${JSON.stringify({ success: true, result: JSON.stringify({ nonce, value }), errorMessage: "" })}`;
	const saved: string[] = [];
	const r = {
		call: async (_t: string, a: Record<string, unknown> = {}) => {
			const p = a.parameters as string[];
			const nonce = p.at(-1)!;
			if (String(a.code).includes("document.SaveAs")) {
				saved.push(p[0]!);
				return envelope(nonce, p[0]);
			}
			return envelope(nonce, { title: "Durvis 900.rfa", path: "B:\\03_Veidlapas\\Durvis 900.rfa", version: "2026", view: "Ref. Level", viewId: "1", isFamily: true });
		},
	};
	const path = await makeWorkCopy(store, r);
	assert.equal(path, join(familiesDir(store), "Durvis 900.rfa"));
	assert.deepEqual(saved, [path]);
	assert.equal(familyCopyName("a/b:c.rfa"), "a_b_c.rfa");
	assert.match(src("agent", "tools", "revit-commands.ts"), /When the active document is a family \(\.rfa\)/);
});

// ---------- the fleet ----------

test("fleet: every role that reads Revit can inspect families, the modellers edit them; existing installs get both once (.fleet-setup-11, -12)", () => {
	assert.ok(REVIT_READ.includes("revit_family_inspect"));
	for (const id of MODELLERS) assert.ok(FLEET_DEFAULTS[id]!.tools.includes("revit_family_edit"), `${id}: edit`);
	for (const id of ["eks", "aa", "cd", "ea", "ak", "tam", "ud", "bpv"]) assert.ok(!FLEET_DEFAULTS[id]!.tools.includes("revit_family_edit"), `${id}: no edit`);
	const markers = FLEET_ADDITIONS.map((a) => a.marker);
	assert.equal(new Set(markers).size, markers.length, "markers unique");
	const inspect = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-11");
	const edit = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-12");
	assert.ok(inspect && edit);
	for (const id of Object.keys(inspect.tools)) assert.deepEqual(inspect.tools[id], ["revit_family_inspect"]);
	assert.ok(inspect.tools.eks && inspect.tools.ar && !inspect.tools.mel, "readers of Revit only");
	assert.deepEqual(Object.keys(edit.tools).sort(), [...MODELLERS].sort());
	assert.equal(edit.confirm, true);
	const have = { tools: new Set(allTools().map((t) => t.name)) };
	const spec = (id: string, tools: string[], maxLevel?: "run" | "confirm") => ({ id, name: id, description: "", prompt: "", tools, maxLevel });
	assert.deepEqual(withFleetAddition(spec("eks", ["get_current_view_info"]), inspect.tools, have, inspect).tools, ["get_current_view_info", "revit_family_inspect"]);
	assert.deepEqual(withFleetAddition(spec("mel", ["write_note"]), inspect.tools, have, inspect).tools, ["write_note"], "no Revit, no family tools");
	assert.deepEqual(withFleetAddition(spec("ar", ["operate_element"], "confirm"), edit.tools, have, edit).tools, ["operate_element", "revit_family_edit"]);
	assert.deepEqual(withFleetAddition(spec("ar", ["operate_element"], "run"), edit.tools, have, edit).tools, ["operate_element"], "edit needs the confirm cap");
});
