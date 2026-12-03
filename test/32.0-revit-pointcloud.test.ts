// 32.0 Point clouds (2.32.0). The BD Point Cloud add-in (pointcloud-tools) is a ribbon for a person: picks, dialogs, PostCommand. An agent reaches none of it (the Revit MCP
// sandbox refuses other add-ins, the app refuses PostCommand). So the same code now also runs as Revit MCP commands with arguments: pointcloud_list, _plane_fit (reads),
// _link, _color_mode, _align (two steps), _deviation, _clips (changes, working copy only).
// The levels, who gets the tools (new fleets and, once, a fleet already saved), the agent's rule and the shell refusal, and the REAL Revit MCP server the app ships
// (resources/revit-mcp): its tool list and argument schemas. No Revit is touched: the registry is an empty temp folder.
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
import { tmp } from "./helpers.ts";

const MODELLERS = ["ar", "bk", "uk", "avk", "ga", "el", "ess"];
const NEW_READS = [
	"pointcloud_detect_levels",
	"pointcloud_fit_wall",
	"pointcloud_find_openings",
	"pointcloud_fit_pipe",
	"pointcloud_diff_clouds",
	"pointcloud_clash_check",
];
const READS = ["pointcloud_list", "pointcloud_plane_fit", ...NEW_READS];
const CHANGES = ["pointcloud_link", "pointcloud_color_mode", "pointcloud_align", "pointcloud_deviation", "pointcloud_clips"];

test("levels: list, plane fit, and Scan-to-BIM & QA tools read, the rest change (working copy only); all offered as Revit tools", () => {
	for (const t of READS) assert.equal(REVIT_LEVELS[t], "read", t);
	for (const t of CHANGES) assert.equal(REVIT_LEVELS[t], "confirm", t);
	for (const t of [...READS, ...CHANGES]) assert.ok(REVIT_TOOLS.includes(t), t);
	for (const t of READS) assert.ok(REVIT_READ.includes(t), t);
});

test("new fleets: every Revit reader gets all point-cloud read tools; only the modellers change", () => {
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) {
		const readsRevit = d.tools.includes("get_current_view_info");
		for (const t of READS) assert.equal(d.tools.includes(t), readsRevit, `${id}: ${t}`);
		for (const t of CHANGES) assert.equal(d.tools.includes(t), MODELLERS.includes(id), `${id}: ${t}`);
		if (d.tools.includes("pointcloud_align")) assert.equal(d.confirm, true, id);
	}
});

test("a fleet saved before 2.32.0 or after .fleet-setup-18 gets the point-cloud tools once: readers the reads, modellers with the confirm cap the changes", () => {
	const have = { tools: new Set(Object.keys(REVIT_LEVELS)) };
	const steps = FLEET_ADDITIONS.filter((a) => Object.values(a.tools).some((l) => l.some((n) => n.startsWith("pointcloud_"))));
	assert.deepEqual(steps.map((a) => a.marker), [".fleet-setup-18", ".fleet-setup-19", ".fleet-setup-20"]);
	assert.equal(new Set(FLEET_ADDITIONS.map((a) => a.marker)).size, FLEET_ADDITIONS.length, "markers differ");
	const apply = <T extends { id: string; tools: string[]; maxLevel?: "run" | "confirm" }>(s: T) => steps.reduce((x, a) => withFleetAddition(x, a.tools, have, a), s);

	const ar = apply({ id: "ar", tools: ["get_current_view_info", "operate_element"], maxLevel: "confirm" as const });
	assert.deepEqual(ar.tools.slice(2), [...READS, ...CHANGES]);
	const arRun = apply({ id: "ar", tools: ["get_current_view_info", "operate_element"], maxLevel: "run" as const });
	assert.deepEqual(arRun.tools.slice(2), READS, "without the confirm cap no change tool");
	const eks = apply({ id: "eks", tools: ["get_current_view_info"], maxLevel: "run" as const });
	assert.deepEqual(eks.tools.slice(1), READS, "the expert reads the scan too");
	const mel = apply({ id: "mel", tools: ["write_note"], maxLevel: "confirm" as const });
	assert.deepEqual(mel.tools, ["write_note"], "no Revit, nothing added");
	assert.deepEqual(apply(ar).tools, ar.tools, "no repeats");

	// An existing fleet that already applied .fleet-setup-18 and .fleet-setup-19 gets the 6 new read tools from .fleet-setup-20 cleanly
	const step20 = steps.find((a) => a.marker === ".fleet-setup-20")!;
	const existingAr = withFleetAddition(
		{ id: "ar", tools: ["get_current_view_info", "operate_element", "pointcloud_list", "pointcloud_plane_fit", ...CHANGES], maxLevel: "confirm" as const },
		step20.tools,
		have,
		step20,
	);
	for (const t of [...READS, ...CHANGES]) assert.ok(existingAr.tools.includes(t), `step20 ar: ${t}`);
	assert.equal(new Set(existingAr.tools).size, existingAr.tools.length, "step20 no duplicates");
	const existingEks = withFleetAddition(
		{ id: "eks", tools: ["get_current_view_info", "pointcloud_list", "pointcloud_plane_fit"], maxLevel: "run" as const },
		step20.tools,
		have,
		step20,
	);
	assert.deepEqual(existingEks.tools.slice(1), READS, "step20 eks gets all 6 new reads");
	assert.deepEqual(withFleetAddition(existingAr, step20.tools, have, step20).tools, existingAr.tools, "step20 idempotent");
});

test("the agent's rule 16: list first, .bdpc and clipName, Scan-to-BIM & QA reads, align in two steps, deviation at most 50; the shell refusal names the tools", () => {
	assert.match(REVIT_RULES, /16\. Punktu mākoņi/);
	for (const s of [...READS, ...CHANGES, "region", "clipName", ".bdpc", "inlierRatio", "reliable", "apply", "clear: true", "50"]) assert.ok(REVIT_RULES.includes(s), s);
	const at = (w: string) => REVIT_RULES.indexOf(w);
	assert.ok(at("bez apply") < at("atgriezto apply"), "compute first, apply second");
	for (const t of [...READS, ...CHANGES]) assert.ok(REVIT_INSTEAD.includes(t), t);
});

const serverJs = join(import.meta.dirname, "..", "resources", "revit-mcp", "node-server", "build", "index.js");
const skip = existsSync(serverJs) ? false : "resources/revit-mcp is not there (npm run dist copies it)";

test("the bundled Revit MCP server serves the point-cloud tools with their arguments", { skip }, async () => {
	const transport = new StdioClientTransport({
		command: process.execPath,
		args: [serverJs],
		env: { ...(process.env as Record<string, string>), REVIT_MCP_REGISTRY_DIR: join(tmp("revit-pc-"), "registry") },
		stderr: "pipe",
	});
	const client = new Client({ name: "test", version: "1" });
	await client.connect(transport);
	try {
		const { tools } = await client.listTools();
		const byName = new Map(tools.map((t) => [t.name, t]));
		const props = (name: string) => (byName.get(name)?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties ?? {};
		const regionProps = (name: string) => ((props(name).region as { properties?: Record<string, unknown> } | undefined)?.properties ?? {});
		for (const t of [...READS, ...CHANGES]) assert.ok(byName.has(t), t);
		assert.match(String(byName.get("pointcloud_link")?.description), /\.bdpc/);
		for (const k of ["region", "thresholdMm", "cloudIds"]) assert.ok(k in props("pointcloud_plane_fit"), `plane_fit ${k}`);
		assert.ok("clipName" in regionProps("pointcloud_plane_fit"), "plane_fit region.clipName");
		for (const k of ["cloudId", "referenceCloudId", "referenceElementIds", "apply", "maxMoveMm", "maxTurnDeg"]) assert.ok(k in props("pointcloud_align"), `align ${k}`);
		for (const k of ["elementIds", "view", "toleranceMm", "clear"]) assert.ok(k in props("pointcloud_deviation"), `deviation ${k}`);
		for (const k of ["action", "kind", "pointsMm", "ids"]) assert.ok(k in props("pointcloud_clips"), `clips ${k}`);
		for (const k of ["region", "cloudIds", "binMm", "minPeakRatio", "minSeparationMm", "spacingMm"]) assert.ok(k in props("pointcloud_detect_levels"), `detect_levels ${k}`);
		for (const k of ["region", "cloudIds", "thresholdMm", "minThicknessMm", "maxThicknessMm", "spacingMm"]) assert.ok(k in props("pointcloud_fit_wall"), `fit_wall ${k}`);
		assert.ok("clipName" in regionProps("pointcloud_fit_wall"), "fit_wall region.clipName");
		for (const k of ["wallId", "region", "cloudIds", "bandHalfMm", "cellMm", "minWidthMm", "minHeightMm", "spacingMm"]) assert.ok(k in props("pointcloud_find_openings"), `find_openings ${k}`);
		for (const k of ["region", "cloudIds", "thresholdMm", "minRadiusMm", "maxRadiusMm", "spacingMm"]) assert.ok(k in props("pointcloud_fit_pipe"), `fit_pipe ${k}`);
		for (const k of ["cloudIdA", "cloudIdB", "region", "thresholdMm", "clusterCellMm", "spacingMm", "maxClusters"]) assert.ok(k in props("pointcloud_diff_clouds"), `diff_clouds ${k}`);
		for (const k of ["elementIds", "cloudIds", "surfaceMarginMm", "clearanceMm", "clusterCellMm", "spacingMm", "maxClusters"]) assert.ok(k in props("pointcloud_clash_check"), `clash_check ${k}`);
		assert.match(String(byName.get("pointcloud_align")?.description), /Two steps/);
	} finally {
		await client.close();
	}
});
