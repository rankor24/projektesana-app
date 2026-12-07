// 29.2 The fixes of the 2026-11-30 review of 2.20.1 to 2.23.1. Each test below fails on 2.23.1:
//  1. send_code_to_revit could write and delete files on B:, save another open model, sync to central, save to the cloud and start programs (the app's text check
//     caught only Save As). The add-in now has a sandbox of its own (revit-mcp tests/pure); here: the app's check and the app's own snippets on their own path.
//  2. Auto-mode helpers (run_subagent, delegate) ran revit_* changes without the working-copy check.
//  3. Renaming grids, levels and elements used a temporary name with "~", which Revit refuses.
//  Also: "Method not found" after an update made while Revit was open; text notes, detail lines and view filters; a phase for openings, stairs and railings.
// Invented data only.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { subagentTools, changesRevit, LANE_REVIT_UNCHECKED, type LaneDeps } from "../src/agent/subagents.ts";
import { makeLevelOf, neverByArgs, revitCodeBlock, REVIT_INSTEAD, type Level } from "../src/agent/tools/levels.ts";
import { WriteLocks } from "../src/agent/locks.ts";
import { EDIT_SNIPPETS, REVIT_EDIT_READ, REVIT_EDIT_WORK, revitEditTools } from "../src/agent/tools/revit-edit.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { revitLevelsFor } from "../src/agent/tools/revit-levels.ts";
import { appLevels } from "../src/agent/tools/defs.ts";
import { addinTooOld, ADDIN_TOO_OLD, launchSpec } from "../src/revit/client.ts";
import { APP_SNIPPET_TOOL, EXPORT_SNIPPETS, runSnippet, unknownTool, writeInvArea } from "../src/revit/exports.ts";
import { onWorkCopy, workDir } from "../src/revit/revision.ts";
import { ProjectStore } from "../src/core/store.ts";
import { MODEL_SNIPPETS } from "../src/agent/tools/revit-model.ts";
import { CREATE_SNIPPETS } from "../src/agent/tools/revit-commands.ts";
import { tmp } from "./helpers.ts";
import { TOOLS as ACTIVITY } from "../src/shared/activity.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS, REVIT_READ, withFleetAddition } from "../src/shared/fleet-defaults.ts";

// ---------- 1. send_code_to_revit: what the review let through ----------

test("1. send_code_to_revit: the app refuses files, programs, every save, sync, cloud save, reflection, dynamic, UI and events (the review's sample code passed 2.23.1)", () => {
	const refused = [
		'System.IO.File.Delete(@"B:\\Projekts\\AR.rvt"); return null;',
		'File.WriteAllText(@"B:\\Projekts\\x.txt", "x"); return null;',
		'var f = new FileInfo(@"B:\\a.rvt"); f.Delete(); return null;',
		'System.Diagnostics.Process.Start("cmd.exe"); return null;',
		"document.Save(); return null;",
		"foreach (Document o in document.Application.Documents) if (!o.Equals(document)) o.Save(); return null;",
		"document.SynchronizeWithCentral(new TransactWithCentralOptions(), new SynchronizeWithCentralOptions()); return null;",
		"document.SaveCloudModel(); return null;",
		'document.Export(@"B:\\", "x", new IFCExportOptions()); return null;',
		"WorksharingUtils.RelinquishOwnership(document, new RelinquishOptions(true), new TransactWithCentralOptions()); return null;",
		'Type.GetType("System.IO.File").GetMethod("Delete").Invoke(null, new object[] { "B:\\\\a" }); return null;',
		"return typeof(string).Assembly.Location;",
		"return Activator.CreateInstance(typeof(object));",
		"dynamic d = document; d.Save(); return null;",
		"new UIApplication(document.Application).PostCommand(id); return null;",
		"document.Application.DocumentChanged += (s, e) => { }; return null;",
		'document.Application.SharedParametersFilename = @"B:\\sp.txt"; return null;',
		"Environment.Exit(0); return null;",
		// the re-review (A, B): part atoms, global registrations, library paths, macros, other documents, declared types, closing the wrapper
		'Family f = null; f.ExtractPartAtom(@"B:\\x.xml"); return null;',
		"UpdaterRegistry.RegisterUpdater(null); return null;",
		"document.Application.RegisterFailuresProcessor(null); return null;",
		"document.Application.SetLibraryPaths(null); return null;",
		"var m = document.Application.MacroManager; return null;",
		"return document.Application.Documents.Size;",
		"foreach (RevitLinkInstance li in new FilteredElementCollector(document).OfClass(typeof(RevitLinkInstance))) li.GetLinkDocument().Delete(new ElementId(1L)); return null;",
		"var fd = document.EditFamily(null); return null;",
		"return null; } static CodeExecutor() { } public static void Y() {",
		"return null; } } public class Esc : IUpdater { } public static class Pad { public static void X() {",
		"#if DEBUG\n#endif\nreturn null;",
	];
	for (const code of refused) {
		assert.ok(revitCodeBlock({ code }), code);
		assert.ok(neverByArgs("send_code_to_revit", { code }), `gate: ${code}`);
	}
	const allowed = [
		"var w = document.GetElement(new ElementId(1L)); return w.Name;",
		'var p = document.GetElement(new ElementId(long.Parse((string)parameters[0]))).LookupParameter("Comments"); p.Set("x"); return null;',
		"int n = 0; foreach (var e in new FilteredElementCollector(document).OfClass(typeof(Wall))) n += 1; return n;",
		'return System.IO.Path.Combine("a", "b") + e.GetType().Name;',
		"var dl = document.Create.NewDetailCurve(document.ActiveView, Line.CreateBound(XYZ.Zero, XYZ.BasisX)); return dl.Id.ToString();",
		'var x = "}}} class A {"; /* } */ return x; // }',
		"int n = 0; foreach (var e in new FilteredElementCollector(document).OfClass(typeof(Wall))) { n += 1; } return n;",
	];
	for (const code of allowed) assert.equal(revitCodeBlock({ code }), null, code);
});

test("1. the app's own snippets go by run_app_snippet (no sandbox), which is never offered to a model; an older server falls back to send_code_to_revit", async () => {
	assert.equal(APP_SNIPPET_TOOL, "run_app_snippet");
	const levelOf = makeLevelOf({ run_app_snippet: "confirm", send_code_to_revit: "confirm" });
	assert.equal(levelOf("run_app_snippet"), "never", "fixed at never whatever a table says");
	assert.equal(levelOf("send_code_to_revit"), "confirm");

	const envelope = (nonce: string, value: unknown) => `Code execution successful!\nResult: ${JSON.stringify({ success: true, result: JSON.stringify({ nonce, value }), errorMessage: "" })}`;
	const seen: string[] = [];
	const caller = (fail: ((tool: string) => Error | null) | null) => ({
		call: async (tool: string, a: Record<string, unknown> = {}) => {
			seen.push(tool);
			const err = fail?.(tool);
			if (err) throw err;
			const ps = a.parameters as string[];
			return envelope(ps[ps.length - 1]!, 42);
		},
	});
	assert.equal(await runSnippet(caller(null), "return 42;"), 42);
	assert.deepEqual(seen, ["run_app_snippet"]);

	seen.length = 0;
	assert.equal(await runSnippet(caller((t) => (t === "run_app_snippet" ? new Error("MCP error -32602: Tool run_app_snippet not found") : null)), "return 42;"), 42);
	assert.deepEqual(seen, ["run_app_snippet", "send_code_to_revit"], "an older server: the old tool");

	seen.length = 0;
	await assert.rejects(runSnippet(caller((t) => (t === "run_app_snippet" ? new Error("connect to revit client failed") : null)), "return 42;"), /connect to revit client failed/);
	assert.deepEqual(seen, ["run_app_snippet"], "any other error is not retried through the sandboxed tool");

	assert.ok(unknownTool(new Error("Tool run_app_snippet not found")));
	assert.ok(!unknownTool(new Error("Code execution failed: Nav līmeņa: 3. stāvs")));
});

const revitMcp = join(import.meta.dirname, "..", "..", "revit-mcp");
const dotnet8 = (() => {
	try {
		return /8\.\d+\.\d+/.test(execFileSync("dotnet", ["--list-sdks"], { encoding: "utf8" }));
	} catch {
		return false;
	}
})();
test("1, 4. the add-in's own sandbox and wall arithmetic (revit-mcp tests/pure)", { skip: existsSync(join(revitMcp, "tests", "pure")) && dotnet8 ? false : "needs D:\\Code\\BIM\\revit-mcp and the .NET 8 SDK", timeout: 600_000 }, () => {
	const out = execFileSync("dotnet", ["run", "--project", join(revitMcp, "tests", "pure")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
	assert.match(out, / passed, 0 failed/, out.split("\n").filter((l) => l.startsWith("FAIL")).join("\n"));
	assert.match(out, /ok {4}refused: save another open model/);
	assert.match(out, /ok {4}shift: finish face exterior moves the wall inwards by half its width/);
	assert.match(out, /ok {4}refused: a class declared after closing the wrapper/);
	assert.match(out, /ok {4}across: a move along the wall is dropped/);
});

test("1. the add-in sources: code is sandboxed unless the server says trusted; send_code_to_revit is sandboxed when the launcher sets REVIT_MCP_SANDBOX (the app always does)", { skip: existsSync(revitMcp) ? false : "needs D:\\Code\\BIM\\revit-mcp" }, () => {
	const read = (p: string) => readFileSync(join(revitMcp, p), "utf8");
	const send = read("server/src/tools/send_code_to_revit.ts");
	// since 2026-12-07: trusted only when the launcher did not ask for the sandbox (revit/client.ts launchSpec sets REVIT_MCP_SANDBOX=1 for the app's agents)
	assert.match(send, /sendCode\(args, !sandboxed\)/);
	assert.match(send, /env\.REVIT_MCP_SANDBOX/);
	assert.equal(launchSpec({ serverJs: "x.js", node: "node.exe", source: "iekļauts" }, "e.exe").env.REVIT_MCP_SANDBOX, "1");
	assert.match(read("server/src/tools/run_app_snippet.ts"), /sendCode\(args, true\)/);
	const handler = read("commandset/Commands/ExecuteDynamicCode/ExecuteCodeEventHandler.cs");
	assert.match(handler, /Compile\(_generatedCode, !_trusted\)/);
	assert.match(handler, /new CodeCallGuard\(app, doc\)/);
	assert.match(read("commandset/Commands/ExecuteDynamicCode/ExecuteCodeCommand.cs"), /JTokenType\.Boolean && parameters\["trusted"\]/, "missing = sandboxed");
});

// ---------- 2. helpers: the working-copy check ----------

const LEVELS: Record<string, Level> = { read_file: "read", run_command: "confirm", revit_set_parameter: "confirm", revit_list_materials: "run", create_level: "confirm" };
const levelOf = makeLevelOf(LEVELS);

function laneRig(tool: string, revitWork: LaneDeps["revitWork"] | "none") {
	const asked: string[][] = [];
	const results: unknown[] = [];
	let checks = 0;
	const deps: LaneDeps = {
		run: async (o) => {
			const call = { type: "toolCall", id: "t1", name: tool, arguments: { parameter: "Comments", items: [] } };
			results.push(await o.beforeToolCall?.({ toolCall: call, args: call.arguments, assistantMessage: { content: [call] } } as never));
			o.onEvent({ type: "done", text: "gatavs" } as never);
		},
		base: { runtime: null as never },
		mcpFor: (allowed) => ({ "projektesana-tools": { command: "x", args: [], allow: allowed } as never }),
		levelOf,
		listed: Object.keys(LEVELS),
		revitTools: new Set(["create_level"]),
		locks: new WriteLocks(),
		emit: () => undefined,
		maxParallel: () => 2,
		specs: () => [],
		full: true,
		ask: async (req) => (asked.push(req.batch.map((b) => b.tool)), true),
		...(revitWork === "none" ? {} : { revitWork: async () => (checks++, revitWork ? await revitWork() : null) }),
	};
	const [runSub] = subagentTools(deps);
	return { asked, results, runSub, checks: () => checks };
}

test("2. an Auto-mode helper's revit_* change runs only on the working copy (2.23.1 let it change whatever model was active)", async () => {
	const office = laneRig("revit_set_parameter", async () => "Revit izmaiņa NAV izpildīta: «AR_birojs.rvt» nav darba kopija");
	await office.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	assert.equal(office.checks(), 1, "the check ran");
	assert.deepEqual(office.results[0], { block: true, reason: "Revit izmaiņa NAV izpildīta: «AR_birojs.rvt» nav darba kopija" }, "the app's reason, not 'the user refused'");
	assert.deepEqual(office.asked, [], "never reached the card");

	const work = laneRig("revit_set_parameter", async () => null);
	await work.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	assert.equal(work.results[0], undefined, "the working copy: it runs");
	assert.deepEqual(work.asked, [["revit_set_parameter"]]);

	const none = laneRig("revit_set_parameter", "none");
	await none.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	assert.deepEqual(none.results[0], { block: true, reason: LANE_REVIT_UNCHECKED }, "no check at all: refused");

	const shell = laneRig("run_command", async () => "nekad");
	await shell.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	assert.equal(shell.checks(), 0, "a call that is not a Revit change is not held to the working copy");
	assert.equal(shell.results[0], undefined);

	for (const t of ["revit_set_parameter", "create_level", "send_code_to_revit"]) assert.ok(changesRevit(t, new Set(["create_level"])), t);
	assert.ok(!changesRevit("write_file", new Set(["create_level"])));
});

test("2. the run hands its own working-copy check to its lanes", () => {
	const src = readFileSync(join(import.meta.dirname, "..", "src", "agent", "thread-runner.ts"), "utf8");
	assert.match(src, /revitWork: revitWorkRefusal/);
	assert.match(src, /if \(hasRevit && !onlyOpens\) \{\s*const checked = await revitWorkCheck\(req\.batch\);/, "the run's own gate uses the same check");
	assert.match(src, /const c = await revitWorkCheck\(batch\);/, "the lanes' refusal is made from the same check");
});

// ---------- 3. no "~" in a temporary name ----------

/** Revit's own rule for names (NamingUtils.IsValidName): none of \ : { } [ ] | ; < > ? ` ~ */
const revitName = (n: string) => n.length > 0 && !/[\\:{}[\]|;<>?`~]/.test(n);

test("3. the temporary names of rename, renumber and edit levels are names Revit accepts (2.23.1 began them with ~)", () => {
	const m = /tempTag = t => "([^"]*)" \+ Guid\.NewGuid\(\)\.ToString\("N"\)\.Substring\(0, 6\) \+ t;/.exec(EDIT_SNIPPETS.renameElements);
	assert.ok(m, "tempTag found");
	const sample = `${m[1]}a1b2c3-0`;
	assert.ok(revitName(sample), sample);
	assert.ok(!revitName("~pja1b2c3-0"), "the rule catches the 2.23.1 name");
	for (const [name, code] of Object.entries(EDIT_SNIPPETS)) assert.doesNotMatch(code, /"~/, name);
	for (const k of ["renameElements", "renumberGrids", "editLevels"] as const) assert.match(EDIT_SNIPPETS[k], /tempTag\("-" \+ i\)/, k);
});

// ---------- "Method not found" after an update ----------

test("an add-in older than the app: the agent is told to ask for a Revit restart, not left with 'Method not found'", () => {
	for (const text of ["Method 'revit_text_notes' not found", "未找到方法: 'list_phases'\nMethod not found: 'list_phases'", 'Code execution failed: Revit add-in is older than this tool: the Revit add-in loaded in this Revit session does not know the command "set_type_layers". Revit was open'])
		assert.ok(addinTooOld(text)?.startsWith(ADDIN_TOO_OLD), text);
	assert.match(addinTooOld("Method 'list_phases' not found")!, /«list_phases»/);
	assert.equal(addinTooOld("Code execution failed: Nav līmeņa: 3. stāvs"), null);
	const server = join(revitMcp, "server", "src", "utils", "SocketClient.ts");
	if (existsSync(server)) assert.match(readFileSync(server, "utf8"), /addinTooOld\(command, response\.error\)/, "the server words it too, for the agent's own calls");
});

// ---------- new tools; phases on openings, stairs, railings ----------

test("text notes, detail lines and view filters: app tools with levels, activity words, the rule, the shell refusal and the fleet", () => {
	const levels = appLevels();
	const want: Record<string, Level> = { revit_text_notes: "confirm", revit_detail_lines: "confirm", revit_list_view_filters: "run", revit_view_filters: "confirm" };
	for (const [n, l] of Object.entries(want)) {
		const t = revitEditTools.find((x) => x.name === n);
		assert.ok(t, n);
		assert.equal(levels[n], l, n);
		assert.ok(ACTIVITY[n], `${n}: activity words`);
		assert.ok(REVIT_INSTEAD.includes(n), `${n}: shell refusal`);
		assert.ok(REVIT_RULES.includes(n), `${n}: rule`);
		if (l === "confirm") assert.match(t.description, /only on the working copy/, n);
	}
	assert.ok(REVIT_EDIT_READ.includes("revit_list_view_filters") && REVIT_READ.includes("revit_list_view_filters"));
	for (const n of ["revit_text_notes", "revit_detail_lines", "revit_view_filters"]) assert.ok(REVIT_EDIT_WORK.includes(n), n);
	assert.match(EDIT_SNIPPETS.textNotes, /TextNote\.Create\(document, v\.Id, onView\(v/);
	assert.match(EDIT_SNIPPETS.detailLines, /NewDetailCurve\(v, Line\.CreateBound/);
	assert.match(EDIT_SNIPPETS.viewFilters, /ParameterFilterElement\.Create\(document, name, catIds, ef\)/);
	assert.match(EDIT_SNIPPETS.viewFilters, /SetFilterVisibility/);

	const modellers = ["ar", "bk", "uk", "avk", "ga", "el", "ess"];
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) {
		const annotates = modellers.includes(id) || id === "bpv";
		for (const n of ["revit_text_notes", "revit_detail_lines", "revit_view_filters"]) assert.equal(d.tools.includes(n), annotates, `${id}: ${n}`);
		assert.equal(d.tools.includes("revit_list_view_filters"), d.tools.includes("get_current_view_info"), `${id}: list filters`);
	}
	// an agent set up before 2.23.2 gets them once
	const have = { tools: new Set(Object.keys(want)) };
	const steps = FLEET_ADDITIONS.filter((a) => [".fleet-setup-9", ".fleet-setup-10"].includes(a.marker));
	assert.equal(steps.length, 2);
	const apply = <T extends { id: string; tools: string[]; maxLevel?: "run" | "confirm" }>(s: T) => steps.reduce((x, a) => withFleetAddition(x, a.tools, have, a), s);
	const bpv = apply({ id: "bpv", tools: ["get_current_view_info"], maxLevel: "confirm" as const });
	assert.deepEqual(bpv.tools.sort(), ["get_current_view_info", "revit_detail_lines", "revit_list_view_filters", "revit_text_notes", "revit_view_filters"]);
	const reader = apply({ id: "aa", tools: ["get_current_view_info"], maxLevel: "confirm" as const });
	assert.deepEqual(reader.tools, ["get_current_view_info", "revit_list_view_filters"]);
	const arRun = apply({ id: "ar", tools: ["get_current_view_info"], maxLevel: "run" as const });
	assert.ok(!arRun.tools.includes("revit_text_notes"), "without the confirm cap no change tool is added");
});

test("openings, stairs and railings take phase / phaseDemolished like the add-in's create tools", () => {
	for (const n of ["revit_create_opening", "revit_create_stairs", "revit_create_railing"]) {
		const t = revitEditTools.find((x) => x.name === n)!;
		const shape = (t as unknown as { input: Record<string, unknown> }).input ?? {};
		assert.ok("phase" in shape && "phaseDemolished" in shape, `${n}: input`);
		assert.match(t.description, /phase/, n);
	}
	assert.match(EDIT_SNIPPETS.createOpening, /setPhase\(o, \(string\)parameters\[9\], \(string\)parameters\[10\]\)/);
	assert.match(EDIT_SNIPPETS.createRailing, /setPhase\(rail, \(string\)parameters\[4\], \(string\)parameters\[5\]\)/);
	assert.match(EDIT_SNIPPETS.createStairs, /phaseId\(\(string\)parameters\[8\]\); phaseId\(\(string\)parameters\[9\]\);/, "a wrong phase stops the call before the stair is made");
	assert.match(EDIT_SNIPPETS.createStairs, /GetStairsRuns\(\)\); parts\.AddRange\(made\.GetStairsLandings\(\)\)/);
});

// ---------- the re-review (C, D) ----------

test("C. the app's own room-area write runs only on the working copy (2.23.1 wrote into whatever model was active; Auto mode may approve it alone)", async () => {
	const s = ProjectStore.open(tmp(), { id: "BD999", name: "BD999", root: tmp(), createdAt: "2026-11-06T00:00:00Z" });
	const envelope = (nonce: string, value: unknown) => `Code execution successful!\nResult: ${JSON.stringify({ success: true, result: JSON.stringify({ nonce, value }), errorMessage: "" })}`;
	const rig = (path: string) => {
		const writes: string[] = [];
		const r = {
			call: async (_t: string, a: Record<string, unknown> = {}) => {
				const ps = a.parameters as string[];
				if (String(a.code).includes("INV Area")) {
					writes.push(ps[0]!);
					return envelope(ps.at(-1)!, "ok");
				}
				return envelope(ps.at(-1)!, { title: "BD999-AR", path, version: "2026", view: "{3D}", viewId: "1" });
			},
		};
		return { r, writes };
	};
	const items = [{ elementId: 11, number: "101", name: "Telpa", areaM2: 12.5 }];
	const office = rig("B:\\Projekti\\BD999-AR.rvt");
	await assert.rejects(onWorkCopy(s, office.r, (w) => writeInvArea(w, items)), /nav šī projekta darba kopija/);
	assert.deepEqual(office.writes, [], "nothing written into the office model");
	const work = rig(join(workDir(s), "BD999-AR_WORK.rvt"));
	assert.deepEqual(await onWorkCopy(s, work.r, (w) => writeInvArea(w, items)), { written: 1, noParam: [] });
	assert.deepEqual(work.writes, ["11"]);
	assert.match(readFileSync(join(import.meta.dirname, "..", "src", "main", "handlers", "revit.ts"), "utf8"), /onWorkCopy\(store, revit, \(w\) => writeInvArea\(w, items\)\)/, "the handler uses it");
});

test("D. every transaction of the app's snippets is named \"MCP…\", so the add-in's failure handler answers its warnings (a stair error window blocked Revit on 2026-11-30)", () => {
	const all = { ...EDIT_SNIPPETS, ...MODEL_SNIPPETS, ...CREATE_SNIPPETS, ...EXPORT_SNIPPETS };
	for (const [name, code] of Object.entries(all))
		for (const m of code.matchAll(/new (?:Transaction|SubTransaction|TransactionGroup|StairsEditScope)\(document, "([^"]*)"/g)) assert.match(m[1]!, /^MCP/, `${name}: ${m[1]}`);
	assert.match(EDIT_SNIPPETS.createStairs, /new StairsEditScope\(document, "MCP: kāpnes"\)/);
});

// ---------- the third review ----------

test("third review 3. agent code only through a server that sends it to the add-in's sandboxed command; an old add-in answers 'restart Revit' and runs nothing", () => {
	const bundled = "C:\\App\\resources\\revit-mcp\\node-server\\build\\index.js";
	const has = (files: string[]) => (p: string) => files.includes(p.replace(/\\/g, "/"));
	assert.equal(revitLevelsFor(bundled, has(["C:/App/resources/revit-mcp/node-server/build/tools/run_app_snippet.js"])).send_code_to_revit, "confirm", "a server built with the sandbox");
	assert.equal(revitLevelsFor(bundled, has([])).send_code_to_revit, "never", "an older server: the tool is not offered");
	assert.equal(revitLevelsFor(null, has([])).send_code_to_revit, "never");
	assert.equal(revitLevelsFor(bundled, has([])).create_level, "confirm", "nothing else changes");
	assert.match(readFileSync(join(import.meta.dirname, "..", "src", "main", "main.ts"), "utf8"), /levels: revitLevelsFor\(l\.serverJs, existsSync\)/, "the run gets these levels");
	if (existsSync(revitMcp)) {
		const read = (p: string) => readFileSync(join(revitMcp, p), "utf8");
		assert.match(read("server/src/tools/send_code_to_revit.ts"), /sendCommand\(trusted \? "send_code_to_revit" : "send_code_sandboxed", params\)/);
		assert.match(read("command.json"), /"commandName": "send_code_sandboxed"/);
		assert.match(read("commandset/Commands/ExecuteDynamicCode/ExecuteSandboxedCodeCommand.cs"), /SetExecutionParameters\(code, executionParameters, transactionMode, trusted: false\)/);
	}
	// what the old add-in answers for the new command, as the server and the app word it
	assert.match(addinTooOld("Method 'send_code_sandboxed' not found")!, /restartēt Revit/);
});

test("third review 1, 3. the app's text check: PublishCoordinates and RequestSystemsAnalysis refused; comments do not hide a save; a counter named …Closed is not an event", () => {
	for (const code of ["document.PublishCoordinates(new LinkElementId(new ElementId(1L))); return null;", "r.RequestSystemsAnalysis(null); return null;", "document.Save/* x */(); return null;", "document.Application.DocumentClosed += (s, e) => { }; return null;"])
		assert.ok(revitCodeBlock({ code }), code);
	assert.equal(revitCodeBlock({ code: "int wallsClosed = 0; wallsClosed += 1; return wallsClosed;" }), null);
	assert.equal(revitCodeBlock({ code: 'return "SaveAs( is only text";' }), null, "text in a string is not code");
});

test("third review 2. the stair tool checks that Revit did not roll back its runs, its railings or its phase, and says so", () => {
	const st = EDIT_SNIPPETS.createStairs;
	assert.match(st, /var runStatus = tr\.Commit\(\);\s*if \(runStatus != TransactionStatus\.Committed\) throw new Exception\("Revit atcēla kāpņu gaitas/);
	assert.match(st, /if \(madeCheck == null\) throw new Exception\("Revit atcēla kāpnes/);
	assert.match(st, /if \(lostRuns\.Count > 0\) throw new Exception/);
	assert.match(st, /if \(railStatus != TransactionStatus\.Committed\)/);
	assert.match(st, /if \(phaseStatus != TransactionStatus\.Committed\)/);
});
