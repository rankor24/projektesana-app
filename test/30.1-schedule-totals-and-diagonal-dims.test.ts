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
