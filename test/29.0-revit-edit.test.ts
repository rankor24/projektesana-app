// 29.0 Free modelling and the snippets that broke (2.23.0). Seen 2026-11-30 in 2.22.0: revit_set_view_settings and revit_set_parameter failed for every input with
// "Line 32 / Line 38: Syntax error, ',' expected": a `\"` inside a JS template literal reached C# as a bare `"`. Every C# snippet the app sends is now checked here
// for that class (two string literals side by side), and, where this PC has the .NET SDK and Revit 2026, compiled the way the add-in does (scripts/check-revit-snippets.ts).
// Then the new tools: grids and levels (create, rename, renumber, edit), move / copy / rotate / mirror / array / copy to levels, align, join and cut, openings, stairs and
// railings, tags, views and sheets, boundaries, materials, worksets, links, groups — their levels, who gets them, and the agent's rule.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CREATE_SNIPPETS } from "../src/agent/tools/revit-commands.ts";
import { EDIT_SNIPPETS, records, REVIT_EDIT_READ, REVIT_EDIT_WORK, revitEditTools } from "../src/agent/tools/revit-edit.ts";
import { MODEL_SNIPPETS } from "../src/agent/tools/revit-model.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { REVIT_INSTEAD } from "../src/agent/tools/levels.ts";
import { appLevels, allTools } from "../src/agent/tools/defs.ts";
import { SNIPPETS } from "../src/revit/commands.ts";
import { EXPORT_SNIPPETS } from "../src/revit/exports.ts";
import { OWNERSHIP_SNIPPET } from "../src/revit/open-model.ts";
import { TOOLS as ACTIVITY } from "../src/shared/activity.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS, REVIT_READ, withFleetAddition } from "../src/shared/fleet-defaults.ts";

const ALL: Record<string, string> = Object.fromEntries(
	Object.entries({ CREATE_SNIPPETS, EDIT_SNIPPETS, MODEL_SNIPPETS, SNIPPETS, EXPORT_SNIPPETS, OPEN_MODEL: { ownership: OWNERSHIP_SNIPPET } }).flatMap(([g, m]) => Object.entries(m as Record<string, string>).map(([k, v]) => [`${g}.${k}`, v])),
);

/** C# string and char literals of `code`, and where two string literals stand side by side (only whitespace between): that never compiles. */
function adjacentLiterals(code: string): string[] {
	const bad: string[] = [];
	let i = 0;
	let lastStringEnd = -1;
	while (i < code.length) {
		const c = code[i]!;
		if (c === "/" && code[i + 1] === "/") { i = code.indexOf("\n", i); if (i < 0) break; continue; }
		if (c === "/" && code[i + 1] === "*") { i = code.indexOf("*/", i + 2) + 2; continue; }
		if (c === "'") { i++; while (i < code.length && code[i] !== "'") i += code[i] === "\\" ? 2 : 1; i++; lastStringEnd = -1; continue; }
		if (c === '"' || (c === "@" && code[i + 1] === '"') || (c === "$" && code[i + 1] === '"')) {
			if (lastStringEnd >= 0 && /^\s*$/.test(code.slice(lastStringEnd, i))) bad.push(code.slice(Math.max(0, lastStringEnd - 30), i + 30).replace(/\s+/g, " "));
			const verbatim = c === "@";
			i += c === '"' ? 1 : 2;
			while (i < code.length) {
				if (verbatim && code[i] === '"' && code[i + 1] === '"') { i += 2; continue; }
				if (!verbatim && code[i] === "\\") { i += 2; continue; }
				if (code[i] === '"') break;
				i++;
			}
			i++;
			lastStringEnd = i;
			continue;
		}
		if (!/\s/.test(c)) lastStringEnd = -1;
		i++;
	}
	return bad;
}

test("no C# snippet has two string literals side by side (the 2.22.0 break), and the check would have caught it", () => {
	assert.ok(adjacentLiterals('x.Add(a + " "" + b + "" end");').length > 0, "the 2.22.0 text is caught");
	assert.equal(adjacentLiterals('x.Add(a + " \\"" + b + "\\" end");').length, 0, "the fixed text passes");
	for (const [name, code] of Object.entries(ALL)) assert.deepEqual(adjacentLiterals(code), [], name);
	assert.match(MODEL_SNIPPETS.setViewSettings, / \\"" \+ want \+ "\\" modelī/);
	assert.match(MODEL_SNIPPETS.setParameter, /tipa \\"" \+ w \+ "\\""/);
});

const revitApi = "C:\\Program Files\\Autodesk\\Revit 2026\\RevitAPI.dll";
const dotnet = (() => {
	try {
		return /8\.\d+\.\d+/.test(execFileSync("dotnet", ["--list-sdks"], { encoding: "utf8" }));
	} catch {
		return false;
	}
})();
const skip = process.platform === "win32" && existsSync(revitApi) && dotnet ? false : "needs Revit 2026 and the .NET 8 SDK on this PC";

test("every snippet compiles against Revit 2026's API the way the add-in compiles it", { skip, timeout: 600_000 }, () => {
	const out = execFileSync(process.execPath, ["--import", "tsx", join(import.meta.dirname, "..", "scripts", "check-revit-snippets.ts")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
	assert.match(out, new RegExp(`${Object.keys(ALL).length} of ${Object.keys(ALL).length} compile`), out.split("\n").filter((l) => l.startsWith("FAIL") || l.startsWith("      ")).join("\n"));
});

test("records: rows by RS, fields by US, empty for undefined", () => {
	assert.equal(records([["line", 0, 0, 1000.5, 0, "A"], ["arc", 1, 2, 3, 0, 90, undefined]]), "line\u001f0\u001f0\u001f1000.5\u001f0\u001fA\u001earc\u001f1\u001f2\u001f3\u001f0\u001f90\u001f");
});

test("the tools: reads are run, changes confirm (no click, working copy only); every one is an app tool with activity words and is named in the shell refusal and the rule", () => {
	const levels = appLevels();
	const names = new Set(allTools().map((t) => t.name));
	for (const t of revitEditTools) {
		assert.ok(names.has(t.name), t.name);
		assert.equal(levels[t.name], t.level, t.name);
		assert.ok(["run", "confirm"].includes(t.level), t.name);
		assert.ok(ACTIVITY[t.name], `${t.name}: activity words`);
		if (t.level === "confirm") assert.match(t.description, /only on the working copy/, t.name);
	}
	assert.deepEqual(REVIT_EDIT_READ.sort(), ["revit_list_grids_levels", "revit_list_materials", "revit_list_view_filters", "revit_list_worksets"]);
	for (const t of REVIT_EDIT_WORK) assert.ok(REVIT_INSTEAD.includes(t), `${t} in the shell refusal`);
	for (const t of [...REVIT_EDIT_READ, ...REVIT_EDIT_WORK]) assert.ok(REVIT_RULES.includes(t), `${t} in the rule`);
	assert.match(REVIT_RULES, /14\. Asis un līmeņi/);
	assert.match(REVIT_RULES, /15\. Modelēšana bez lietotāja rokām/);
	const stairs = revitEditTools.find((t) => t.name === "revit_create_stairs")!;
	assert.ok(stairs.description.includes("landings"));
	assert.match(EDIT_SNIPPETS.createStairs, /StairsEditScope/);
	assert.match(EDIT_SNIPPETS.renumberGrids, /IndexOf\('I'\)/, "I and O are skipped");
	assert.match(EDIT_SNIPPETS.renameElements, /tempTag/, "two passes, so swaps work");
});

test("who gets them: every Revit reader the lists; every modeller the edits; AR and BK the frame (grids, levels, stairs); BPV views, sheets and links; nobody else changes the model", () => {
	const modellers = ["ar", "bk", "uk", "avk", "ga", "el", "ess"];
	for (const t of REVIT_EDIT_READ) assert.ok(REVIT_READ.includes(t), t);
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) {
		const readsRevit = d.tools.includes("get_current_view_info");
		for (const t of REVIT_EDIT_READ) assert.equal(d.tools.includes(t), readsRevit, `${id}: ${t}`);
		assert.equal(d.tools.includes("revit_transform_elements"), modellers.includes(id), `${id}: transform`);
		assert.equal(d.tools.includes("revit_renumber_grids"), ["ar", "bk"].includes(id), `${id}: grids`);
		assert.equal(d.tools.includes("revit_draw_boundaries"), id === "ar", `${id}: boundaries`);
	}
	for (const t of ["revit_create_view", "revit_place_views", "revit_link_model"]) assert.ok(FLEET_DEFAULTS.bpv!.tools.includes(t), t);
	assert.ok(!FLEET_DEFAULTS.bpv!.tools.includes("revit_transform_elements"), "BPV coordinates, it does not model");
	const have = { tools: new Set([...REVIT_EDIT_READ, ...REVIT_EDIT_WORK]) };
	const steps = FLEET_ADDITIONS.filter((a) => [".fleet-setup-6", ".fleet-setup-7", ".fleet-setup-8"].includes(a.marker));
	assert.equal(steps.length, 3);
	const apply = <T extends { id: string; tools: string[]; maxLevel?: "run" | "confirm" }>(s: T) => steps.reduce((x, a) => withFleetAddition(x, a.tools, have, a), s);
	const ar = apply({ id: "ar", tools: ["get_current_view_info", "operate_element"], maxLevel: "confirm" as const });
	assert.ok(ar.tools.includes("revit_renumber_grids") && ar.tools.includes("revit_list_grids_levels") && ar.tools.includes("revit_create_stairs"));
	const uk = apply({ id: "uk", tools: ["get_current_view_info", "operate_element"], maxLevel: "confirm" as const });
	assert.ok(uk.tools.includes("revit_join_geometry") && !uk.tools.includes("revit_renumber_grids"));
	const aa = apply({ id: "aa", tools: ["get_current_view_info"], maxLevel: "confirm" as const });
	assert.deepEqual(aa.tools, ["get_current_view_info", ...REVIT_EDIT_READ.filter((t) => FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-6")!.tools.aa!.includes(t))]);
	const arRun = apply({ id: "ar", tools: ["get_current_view_info", "operate_element"], maxLevel: "run" as const });
	assert.ok(!arRun.tools.includes("revit_transform_elements"), "without the confirm cap no change tool is added");
});
