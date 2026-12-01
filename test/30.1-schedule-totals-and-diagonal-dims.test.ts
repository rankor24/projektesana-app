// 30.1 Schedule formatting & totals ("Kopā") + diagonal-wall room dimensions (2.28.0).
// Covers:
//  1. Issue ai_mx4m8v1a6qplh: send_code_to_revit allows ScheduleDefinition.GetField(...) while still refusing typeof(...).GetField(...) / x.GetType().GetField(...).
//  2. revit_set_schedule_formatting and enriched revit_get_schedule (grand totals, Calculate totals, sorting/grouping, column headings).
//  3. revit_dimension_rooms (orthogonal + diagonal walls, vertical corner edges, 3+ wall segments, SubTransaction validation).
//  4. Fleet defaults, migration markers (.fleet-setup-13, .fleet-setup-14), activity labels, REVIT_RULES, and REVIT_INSTEAD.
import assert from "node:assert/strict";
import { test } from "node:test";
import { allTools, appLevels } from "../src/agent/tools/defs.ts";
import { neverByArgs, revitCodeBlock, REVIT_INSTEAD } from "../src/agent/tools/levels.ts";
import { EDIT_SNIPPETS, revitEditTools } from "../src/agent/tools/revit-edit.ts";
import { MODEL_SNIPPETS, revitModelTools } from "../src/agent/tools/revit-model.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { TOOLS as ACTIVITY } from "../src/shared/activity.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS, withFleetAddition } from "../src/shared/fleet-defaults.ts";

test("1. send_code_to_revit allows ScheduleDefinition.GetField while still blocking reflection GetField", () => {
	const allowed = [
		"var vs = document.GetElement(new ElementId(1L)) as ViewSchedule; var d = vs.Definition; var f = d.GetField(d.GetFieldOrder()[0]); f.DisplayType = ScheduleFieldDisplayType.Totals; d.ShowGrandTotal = true; d.GrandTotalTitle = \"Kopā\"; return f.GetName();",
		"var d = (document.GetElement(new ElementId(1L)) as ViewSchedule).Definition; for (int i = 0; i < d.GetFieldCount(); i++) { var f = d.GetField(i); } return null;",
	];
	for (const code of allowed) {
		assert.equal(revitCodeBlock({ code }), null, `should allow: ${code}`);
		assert.equal(neverByArgs("send_code_to_revit", { code }), null, `gate should allow: ${code}`);
	}

	const refused = [
		'return typeof(string).GetField("Empty");',
		'return typeof(System.IO.File).GetFields();',
		'return document.GetType().GetField("x");',
		'return document.GetType().GetFields();',
	];
	for (const code of refused) {
		assert.ok(revitCodeBlock({ code }), `should refuse: ${code}`);
		assert.ok(neverByArgs("send_code_to_revit", { code }), `gate should refuse: ${code}`);
	}
});

test("2. revit_set_schedule_formatting and revit_dimension_rooms are registered, worded, and in rules", () => {
	const levels = appLevels();
	assert.equal(levels.revit_set_schedule_formatting, "confirm");
	assert.equal(levels.revit_dimension_rooms, "confirm");

	assert.ok(revitModelTools.some((t) => t.name === "revit_set_schedule_formatting"));
	assert.ok(revitEditTools.some((t) => t.name === "revit_dimension_rooms"));
	assert.ok(MODEL_SNIPPETS.setScheduleFormatting.includes("ShowGrandTotal"));
	assert.ok(MODEL_SNIPPETS.setScheduleFormatting.includes("ScheduleFieldDisplayType"));
	assert.ok(MODEL_SNIPPETS.getSchedule.includes("showGrandTotal"));
	assert.ok(EDIT_SNIPPETS.dimensionRooms.includes("diagonal-aligned"));
	assert.ok(EDIT_SNIPPETS.dimensionRooms.includes("segs.Count < 3"));

	assert.ok(ACTIVITY.revit_set_schedule_formatting?.words);
	assert.ok(ACTIVITY.revit_dimension_rooms?.words);
	assert.ok(REVIT_INSTEAD.includes("revit_set_schedule_formatting"));
	assert.ok(REVIT_INSTEAD.includes("revit_dimension_rooms"));
	assert.ok(REVIT_RULES.includes("revit_set_schedule_formatting"));
	assert.ok(REVIT_RULES.includes("revit_dimension_rooms"));
});

test("3. fleet defaults and migration markers (.fleet-setup-13, -14) grant the new tools to the right roles", () => {
	const have = { tools: new Set(allTools().map((t) => t.name)) };
	for (const id of ["ar", "bk", "uk", "avk", "ga", "el", "ess", "ud", "tam"]) {
		assert.ok(FLEET_DEFAULTS[id]!.tools.includes("revit_set_schedule_formatting"), `${id} default has revit_set_schedule_formatting`);
	}
	for (const id of ["ar", "bk", "uk", "avk", "ga", "el", "ess"]) {
		assert.ok(FLEET_DEFAULTS[id]!.tools.includes("revit_dimension_rooms"), `${id} default has revit_dimension_rooms`);
	}
	assert.ok(!FLEET_DEFAULTS.eks!.tools.includes("revit_set_schedule_formatting"));
	assert.ok(!FLEET_DEFAULTS.eks!.tools.includes("revit_dimension_rooms"));

	const add13 = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-13");
	const add14 = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-14");
	assert.ok(add13 && add14);

	const ar = withFleetAddition(
		withFleetAddition({ id: "ar", tools: ["operate_element", "revit_set_schedule_filter"], maxLevel: "confirm" as const }, add13!.tools, have, add13),
		add14!.tools,
		have,
		add14,
	);
	assert.ok(ar.tools.includes("revit_set_schedule_formatting"));
	assert.ok(ar.tools.includes("revit_dimension_rooms"));

	const tam = withFleetAddition(
		withFleetAddition({ id: "tam", tools: ["revit_set_schedule_filter"], maxLevel: "confirm" as const }, add13!.tools, have, add13),
		add14!.tools,
		have,
		add14,
	);
	assert.ok(tam.tools.includes("revit_set_schedule_formatting"));
	assert.ok(!tam.tools.includes("revit_dimension_rooms"));
});

test("2.28.0 review: GetFields( is refused even on a stored Type; the Revit API's GetField(i) stays allowed; the room tool reports per room", async () => {
	const { revitCodeBlock } = await import("../src/agent/tools/levels.ts");
	assert.ok(revitCodeBlock({ code: 'Type t = typeof(string); var f = t.GetFields();\nreturn f.Length;' }), "plural GetFields on a variable: refused by the app (the add-in's CodeSandbox refuses System.Type.GetField too)");
	assert.ok(revitCodeBlock({ code: "return typeof(string).GetField(\"Empty\");" }), "GetField on typeof: refused");
	assert.equal(revitCodeBlock({ code: "var def = vs.Definition; var f = def.GetField(0); return f.GetName();" }), null, "ScheduleDefinition.GetField(i) stays allowed");
	const code = EDIT_SNIPPETS.dimensionRooms;
	assert.ok(!code.includes("existingPairs"), "no view-wide wall-pair memory: two rooms between the same walls both get their span");
	assert.ok(code.includes('placedPairs.Contains(room.Id.Value + "|" + pairKey)'), "the pair memory is per room");
	assert.ok(code.includes("diagonal-parallel: no valid face pair") && code.includes("diagonal-aligned: no vertical corner edge"), "a diagonal that got nothing is reported");
	assert.ok(code.includes("nextSkip") && code.includes("skipped = skippedRooms"));
});

test("2026-12-01 review F1: a re-run skips a wall pair already dimensioned inside the room; created dims are remembered by their real origin", () => {
	const code = EDIT_SNIPPETS.dimensionRooms;
	assert.ok(code.includes("pairAt.Any(x => x.Item1 == pairKey") && code.includes("room.IsPointInRoom(new XYZ(x.Item2.X, x.Item2.Y"), "existing pair counts only when its dimension lies in this room");
	assert.ok(code.includes("d.Segments.get_Item(i).Origin"), "multi-segment chains register each segment's pair at that segment");
	assert.ok(code.includes("pairAt.Add(Tuple.Create(pairKey, dim.Origin))") && code.includes("existingDims.Add(Tuple.Create(dim.Origin ?? linePt"));
	const tool = revitEditTools.find((t) => t.name === "revit_dimension_rooms")!;
	assert.match(tool.description, /nextSkip/);
	assert.match(tool.description, /skipped/);
});
