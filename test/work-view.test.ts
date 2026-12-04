// Tests for src/shared/work-view.ts (describeAction, classifyError, buildWorkItems, describeBatch, splitOpenModelNotices)
// and optional `intent` schema handling on app-owned family tools.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { z } from "zod";
import { connectMcpTools } from "../src/agent/pi/mcp.ts";
import { familyCallArgs, revitFamilyTools } from "../src/agent/tools/revit-families.ts";
import type { Activity } from "../src/shared/activity.ts";
import type { LogEntry } from "../src/shared/agent-log.ts";
import { activityToWorkItems, buildWorkItems, classifyError, describeAction, describeBatch, splitOpenModelNotices } from "../src/shared/work-view.ts";
import { tmp } from "./helpers.ts";

// ---- describeAction ----

test("describeAction: send_code_to_revit priority (intent > summary > Transaction > comment > mode fallback) without dumping C#", () => {
	const rawCode = 'var walls = new FilteredElementCollector(doc);\nusing (var tx = new Transaction(doc, "Izveidot ārsienas")) { tx.Start(); }';
	assert.deepEqual(
		describeAction("send_code_to_revit", JSON.stringify({ code: rawCode, intent: "Saskaita sienas pēc līmeņa", summary: "Ignorēt", transactionMode: "none" })),
		{ category: "read", label: "Saskaita sienas pēc līmeņa", where: "Revit", isChange: false },
	);
	assert.deepEqual(
		describeAction("send_code_to_revit", JSON.stringify({ code: rawCode, summary: "Pievieno sienas parametru", transactionMode: "auto" })),
		{ category: "change", label: "Pievieno sienas parametru", where: "Revit", isChange: true },
	);
	const fromTx = describeAction("mcp__revit__send_code_to_revit", JSON.stringify({ code: rawCode, transactionMode: "auto" }));
	assert.equal(fromTx.label, "Izveidot ārsienas");
	assert.equal(fromTx.category, "change");
	assert.equal(fromTx.isChange, true);
	assert.equal(fromTx.where, "Revit");

	const fromComment = describeAction("send_code_to_revit", JSON.stringify({ code: "// ---\n// Pārbauda telpu augstumus\nvar x = 1;", transactionMode: "none" }));
	assert.equal(fromComment.label, "Pārbauda telpu augstumus");
	assert.equal(fromComment.category, "read");
	assert.equal(fromComment.isChange, false);

	const fallbackRead = describeAction("send_code_to_revit", JSON.stringify({ code: "return doc.Title;", transactionMode: "none" }));
	assert.equal(fallbackRead.label, "Revit vaicājums");
	assert.equal(fallbackRead.category, "read");

	const fallbackWrite = describeAction("send_code_to_revit", JSON.stringify({ code: "var a = 1;" }));
	assert.equal(fallbackWrite.label, "Revit izmaiņa");
	assert.equal(fallbackWrite.category, "change");
	assert.equal(fallbackWrite.isChange, true);
	assert.equal(fallbackWrite.label.includes("var a = 1"), false);
});

test("describeAction: Revit geometry & modeling tools", () => {
	const wall = describeAction(
		"create_line_based_element",
		JSON.stringify({
			data: [{ category: "OST_Walls", locationLine: { p0: { x: 0, y: 0, z: 0 }, p1: { x: 4500, y: 0, z: 0 } }, thickness: 250 }],
		}),
	);
	assert.equal(wall.category, "change");
	assert.equal(wall.where, "Revit");
	assert.equal(wall.isChange, true);
	assert.match(wall.label, /Zīmē sienu.*4\.5 m/);

	const win = describeAction(
		"create_point_based_element",
		JSON.stringify({ data: [{ name: "window", width: 1200, height: 1500 }] }),
	);
	assert.equal(win.category, "change");
	assert.equal(win.where, "Revit");
	assert.equal(win.isChange, true);
	assert.match(win.label, /window/);
	assert.match(win.label, /1200 × 1500/);

	const room = describeAction("create_room", JSON.stringify({ data: [{ number: "101", name: "Birojs" }] }));
	assert.equal(room.label, "Veido telpu 101 Birojs");
	assert.equal(room.category, "change");
	assert.equal(room.isChange, true);

	const chType = describeAction(
		"change_element_type",
		JSON.stringify({ elementIds: ["1", "2", "3"], typeId: "99" }),
		JSON.stringify({ type: "Siena 300mm" }),
	);
	assert.match(chType.label, /3 elementiem/);
	assert.match(chType.label, /Siena 300mm/);
	assert.equal(chType.isChange, true);

	const setParam = describeAction(
		"revit_set_parameter",
		JSON.stringify({ parameter: "Mark", items: [{ elementId: "1", value: "A" }, { elementId: "2", value: "B" }] }),
	);
	assert.match(setParam.label, /Mark/);
	assert.match(setParam.label, /2/);
	assert.equal(setParam.isChange, true);

	const del = describeAction("delete_element", JSON.stringify({ elementIds: ["10", "11", "12", "13"] }));
	assert.match(del.label, /Dzēš 4 elementus/);
	assert.equal(del.isChange, true);

	const dup = describeAction("duplicate_type", JSON.stringify({ items: [{ typeName: "W1", newName: "W1_300" }] }));
	assert.match(dup.label, /Dublē tipu: W1_300/);
	assert.equal(dup.isChange, true);
});

test("describeAction: Revit read, view, export, family, and session tools", () => {
	const rp = describeAction("read_parameters", JSON.stringify({ category: "Rooms", parameters: ["Name", "Number", "Area"] }));
	assert.equal(rp.category, "read");
	assert.equal(rp.where, "Revit");
	assert.match(rp.label, /Rooms/);
	assert.match(rp.label, /Name, Number, Area/);

	const ft = describeAction("get_available_family_types", JSON.stringify({ categoryList: ["OST_Walls", "OST_Doors"] }));
	assert.equal(ft.category, "read");
	assert.match(ft.label, /Walls, Doors/);

	const lv = describeAction("revit_list_views", JSON.stringify({ kind: "plan", nameContains: "1. stāvs" }));
	assert.equal(lv.where, "Revit");
	assert.match(lv.label, /plan/);

	const ov = describeAction("open_view", JSON.stringify({ name: "1. stāva plāns" }));
	assert.equal(ov.where, "Revit");
	assert.match(ov.label, /1\. stāva plāns/);

	const pdf = describeAction(
		"revit_export_pdf",
		JSON.stringify({ viewIds: ["1", "2"], name: "AR-Plani" }),
		JSON.stringify({ files: ["D:\\Exports\\AR-Plani_01.pdf", "D:\\Exports\\AR-Plani_02.pdf"] }),
	);
	assert.equal(pdf.category, "change");
	assert.equal(pdf.isChange, true);
	assert.match(pdf.label, /2 skati/);
	assert.match(pdf.label, /AR-Plani_01\.pdf/);

	const loadFamFromResult = describeAction(
		"load_family",
		JSON.stringify({ path: "B:\\Families\\Durvis.rfa" }),
		JSON.stringify({ familyName: "BD_Durvis", category: "Doors", types: ["800x2100", "900x2100"] }),
	);
	assert.equal(loadFamFromResult.category, "change");
	assert.equal(loadFamFromResult.isChange, true);
	assert.match(loadFamFromResult.label, /BD_Durvis/);
	assert.match(loadFamFromResult.label, /Doors/);
	assert.match(loadFamFromResult.label, /2 tipi/);

	const loadFamFallback = describeAction("load_family", JSON.stringify({ path: "B:\\Families\\Logs_PVC.rfa" }));
	assert.match(loadFamFallback.label, /Logs_PVC\.rfa/);

	const findFam = describeAction("find_family_files", JSON.stringify({ query: "door single" }));
	assert.equal(findFam.category, "search");
	assert.equal(findFam.where, "Bibliotēka");
	assert.match(findFam.label, /door single/);

	const famInspect = describeAction("revit_family_inspect", JSON.stringify({ source: "file", path: "B:\\Lib\\Kolonna.rfa", intent: "Pārbauda kolonnas parametrus" }));
	assert.equal(famInspect.category, "read");
	assert.equal(famInspect.label, "Pārbauda kolonnas parametrus");
	assert.equal(famInspect.isChange, false);

	const famEdit = describeAction("revit_family_edit", JSON.stringify({ source: "model", familyName: "BD_Logs", code: "return 1;" }));
	assert.equal(famEdit.category, "change");
	assert.equal(famEdit.isChange, true);
	assert.match(famEdit.label, /BD_Logs/);
	assert.match(famEdit.label, /model/);

	for (const sTool of ["list_revit_instances", "select_revit_instance", "open_document", "save_document", "revit_save_copy", "revit_list_models"]) {
		const d = describeAction(sTool, JSON.stringify({ pid: 1234, path: "C:\\M\\Test_WORK.rvt" }));
		assert.equal(d.category, "session", sTool);
		assert.equal(d.where, "Revit", sTool);
	}
});

test("describeAction: sources, files, shell, team, knowledge, internal, and fallback tools", () => {
	const resolve = (id: string) => (id === "s1" ? "Kadastrālā lieta" : null);

	const vp = describeAction("view_page", JSON.stringify({ sourceId: "s1", page: 4 }), undefined, resolve);
	assert.equal(vp.category, "read");
	assert.match(vp.label, /Kadastrālā lieta/);
	assert.match(vp.label, /lpp\. 4/);

	const vi = describeAction("view_image", JSON.stringify({ path: "C:\\work\\scan.png", page: 2 }));
	assert.equal(vi.category, "read");
	assert.match(vi.label, /scan\.png/);

	const cf = describeAction("convert_file", JSON.stringify({ path: "C:\\docs\\plan.dwg", to: "pdf" }));
	assert.equal(cf.category, "change");
	assert.equal(cf.isChange, true);
	assert.match(cf.label, /plan\.dwg → pdf/);

	const rs = describeAction("read_source", JSON.stringify({ id: "s1", pages: "1-3" }), undefined, resolve);
	assert.match(rs.label, /Kadastrālā lieta/);
	assert.match(rs.label, /1-3/);

	const ss = describeAction("search_sources", JSON.stringify({ q: "ugunsdrošība" }));
	assert.equal(ss.category, "search");
	assert.match(ss.label, /ugunsdrošība/);

	const bashDesc = describeAction("Bash", JSON.stringify({ command: "python check.py --all", description: "Aprēķina telpu summu" }));
	assert.equal(bashDesc.category, "analyze");
	assert.equal(bashDesc.label, "Aprēķina telpu summu");

	const psNoDesc = describeAction("run_command", JSON.stringify({ command: "Get-ChildItem -Recurse C:\\secret" }));
	assert.equal(psNoDesc.category, "analyze");
	assert.equal(psNoDesc.label, "Palaiž skriptu");
	assert.equal(psNoDesc.label.includes("Get-ChildItem"), false);

	const readNormal = describeAction("read_file", JSON.stringify({ path: "D:\\Project\\notes.md" }));
	assert.equal(readNormal.category, "read");
	assert.equal(readNormal.isInternal, undefined);
	assert.equal(readNormal.label, "Lasa failu: notes.md");

	const readInternal = describeAction("Read", JSON.stringify({ file_path: "C:\\Users\\B\\.claude\\tool-results\\call_99.txt" }));
	assert.equal(readInternal.isInternal, true);
	assert.equal(readInternal.category, "internal");

	const writeF = describeAction("Write", JSON.stringify({ file_path: "D:\\work\\summary.md" }));
	assert.equal(writeF.category, "change");
	assert.equal(writeF.isChange, true);
	assert.equal(writeF.label, "Raksta failu: summary.md");

	const editF = describeAction("edit_file", JSON.stringify({ path: "D:\\work\\summary.md" }));
	assert.equal(editF.category, "change");
	assert.equal(editF.isChange, true);
	assert.equal(editF.label, "Labo failu: summary.md");

	for (const internal of ["ToolSearch", "app_calls", "app_read", "list_skills", "dialog_notices", "get_dialog_state", "memory_read"]) {
		const d = describeAction(internal, "{}");
		assert.equal(d.isInternal, true, internal);
		assert.equal(d.category, "internal", internal);
	}

	assert.equal(describeAction("set_fact", JSON.stringify({ label: "Adrese", value: "Brīvības 1" })).category, "change");
	assert.equal(describeAction("add_requirement", JSON.stringify({ text: "Ugunsnoturība REI 60" })).category, "change");
	assert.equal(describeAction("expert_add", JSON.stringify({ dala: "AR", quote: "Trūkst evakuācijas" })).category, "change");
	assert.equal(describeAction("write_note", JSON.stringify({ title: "Lēmums par sienām" })).category, "change");
	assert.equal(describeAction("create_task", JSON.stringify({ title: "Saskaņot BVK" })).category, "change");
	assert.equal(describeAction("run_check", JSON.stringify({ checkId: "rooms" })).category, "check");

	for (const team of ["send_message", "assign_task", "report_answer", "close_topic", "escalate"]) {
		assert.equal(describeAction(team, JSON.stringify({ to: "ar", title: "Pārbaude" })).category, "team", team);
	}

	// Fallback to TOOLS[baseName] from src/shared/activity.ts
	const fb = describeAction("list_deliveries", "{}");
	assert.equal(fb.category, "read");
	assert.equal(fb.label, "Skatās nodevumus");
});

// ---- classifyError ----

test("classifyError: returns null on clean ok results, catches silent timeouts and translates Chinese MCP errors", () => {
	assert.equal(classifyError("read_source", '{"ok":true,"pages":3}', true), null);
	assert.equal(classifyError("read_source", "Normal output with timeoutSec: 120 config", true), null);

	const silentZh = classifyError("send_code_to_revit", "Code execution failed: 操作超时", true);
	assert.ok(silentZh);
	assert.equal(silentZh.severity, "warn");
	assert.match(silentZh.title, /taimauts/i);

	const silentCodeTimeout = classifyError("send_code_to_revit", "代码执行超时", undefined);
	assert.ok(silentCodeTimeout);
	assert.equal(silentCodeTimeout.severity, "warn");

	const silentEnTimeout = classifyError("run_command", "Operation timed out after 120000 ms", true);
	assert.ok(silentEnTimeout);
	assert.equal(silentEnTimeout.severity, "warn");

	const zhCompile = classifyError("send_code_to_revit", "Code execution failed: 执行失败: 代码编译错误: CS1002 ; expected", true);
	assert.ok(zhCompile);
	assert.equal(zhCompile.severity, "warn");
	assert.equal(zhCompile.title, "C# koda kompilācijas kļūda");
	assert.match(zhCompile.detail ?? "", /Koda kompilācijas kļūda/);

	const zhFail = classifyError("send_code_to_revit", "执行失败: NullReferenceException", true);
	assert.ok(zhFail);
	assert.equal(zhFail.severity, "warn");
	assert.match(zhFail.detail ?? "", /Izpilde neizdevās/);
});

test("classifyError: classifies bug, rule, error, warn, and info severities accurately", () => {
	// bug (blue)
	const bug1 = classifyError("send_code_to_revit", "CS0117: 'Round' does not exist in the namespace 'Math'", false);
	assert.equal(bug1?.severity, "bug");
	const bug2 = classifyError("revit_family_edit", "Code execution failed: Math.Round(x) does not exist", true);
	assert.equal(bug2?.severity, "bug");
	// System.Math.Round failing for a different compile reason should NOT be misclassified as Math.Round bug
	const notBug = classifyError("send_code_to_revit", "代码编译错误: error CS1002: System.Math.Round(x) missing ;", false);
	assert.equal(notBug?.severity, "warn");

	// rule (grey)
	assert.equal(classifyError("send_code_to_revit", "send_code_to_revit nedrīkst pārslēgt vai saglabāt dokumentu", false)?.severity, "rule");
	assert.equal(classifyError("run_command", "run_command nedrīkst vadīt Revit", false)?.severity, "rule");
	assert.equal(classifyError("delete_element", "Delete nav atļauts šim aģentam", false)?.severity, "rule");
	assert.equal(classifyError("revit_save_copy", "revit_save_copy nav atļauts atvērtajā modelī", false)?.severity, "rule");
	assert.equal(classifyError("send_code_to_revit", "send_code_to_revit nedrīkst strādāt ar failiem", false)?.severity, "rule");

	// error (red)
	assert.equal(classifyError("create_level", "Revit izmaiņa NAV izpildīta: aktīvais dokuments «A» nav šī projekta darba kopija.", false)?.severity, "error");
	assert.equal(classifyError("revit_export_ifc", "Šo drīkst darīt tikai darba kopijā.", false)?.severity, "error");
	assert.equal(classifyError("read_file", "ENOENT: no such file or directory, open 'C:\\missing.txt'", false)?.severity, "error");
	assert.equal(classifyError("read_file", "Faila nav: C:\\x.pdf", false)?.severity, "error");
	assert.equal(classifyError("view_image", "nezināms ceļš", false)?.severity, "error");
	assert.equal(classifyError("create_room", "Lietotājs šo partiju noraidīja. Neatkārto to.", false)?.severity, "error");

	// warn (amber)
	assert.equal(classifyError("send_code_to_revit", "2 Revit sessions are running. Call select_revit_instance first", true)?.severity, "warn");
	assert.equal(classifyError("create_room", "Revit sesiju šobrīd maina ar; gaidīts 30 s.", false)?.severity, "warn");
	const pyErr = classifyError("Bash", "Traceback (most recent call last):\n  File \"a.py\", line 3\nZeroDivisionError: division by zero\nExit code 1", false);
	assert.equal(pyErr?.severity, "warn");
	assert.match(pyErr?.title ?? "", /ZeroDivisionError: division by zero/);

	// info (muted)
	assert.equal(classifyError("custom_tool", "No such tool available: custom_tool", false)?.severity, "info");
	assert.equal(classifyError("read_source", "AbortError: Stream closed", false)?.severity, "info");
	assert.equal(classifyError("get_current_view_info", "MCP connection closed", false)?.severity, "info");
	assert.equal(classifyError("read_file", "Fails apgriezts pie 60000 zīmēm", false)?.severity, "info");
});

// ---- buildWorkItems ----

test("buildWorkItems: drops bookkeeping, builds plan items, groups batches, and folds retries", () => {
	const entries: LogEntry[] = [
		{ n: 1, at: 1000, kind: "run", title: "anthropic/claude-x", text: "engine: pi" },
		{ n: 2, at: 1010, kind: "system", title: "100 chars", text: "sys" },
		{ n: 3, at: 1020, kind: "prompt", title: "Read", text: "Read" },
		{ n: 4, at: 1030, kind: "usage", title: "in 10", usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, cost: 0 } },
		{ n: 5, at: 1040, kind: "note", title: "turn 1" },
		{ n: 6, at: 1050, kind: "thinking", title: "Domā", text: "First line\nSecond line" },
		{
			n: 7,
			at: 1060,
			kind: "tool",
			id: "p1",
			name: "update_plan",
			title: "update_plan",
			text: JSON.stringify({
				steps: [
					{ text: "Lasīt avotus", state: "done" },
					{ text: "Zīmēt sienas", state: "doing" },
					{ text: "Veidot telpas", state: "todo" },
				],
			}),
		},
		{ n: 8, at: 1070, kind: "result", id: "p1", name: "update_plan", title: "update_plan", ok: true, text: '{"ok":true}' },
		// Internal tool hidden by default
		{ n: 9, at: 1080, kind: "tool", id: "ts1", name: "ToolSearch", title: "ToolSearch", text: '{"query":"revit"}' },
		{ n: 10, at: 1090, kind: "result", id: "ts1", name: "ToolSearch", title: "ToolSearch", ok: true, text: "found" },
		// Failed wall followed by successful wall -> folds retry
		{
			n: 11,
			at: 1100,
			kind: "tool",
			id: "w0",
			name: "create_line_based_element",
			title: "create_line_based_element",
			text: JSON.stringify({ data: [{ category: "OST_Walls", locationLine: { p0: { x: 0, y: 0, z: 0 }, p1: { x: 2000, y: 0, z: 0 } } }] }),
		},
		{ n: 12, at: 1150, kind: "result", id: "w0", name: "create_line_based_element", title: "create_line_based_element", ok: false, text: "Invalid level" },
		{
			n: 13,
			at: 1200,
			kind: "tool",
			id: "w1",
			name: "create_line_based_element",
			title: "create_line_based_element",
			text: JSON.stringify({ data: [{ category: "OST_Walls", locationLine: { p0: { x: 0, y: 0, z: 0 }, p1: { x: 3000, y: 0, z: 0 } } }] }),
		},
		{ n: 14, at: 1250, kind: "result", id: "w1", name: "create_line_based_element", title: "create_line_based_element", ok: true, ms: 50, text: '{"id":1}' },
		{
			n: 15,
			at: 1300,
			kind: "tool",
			id: "w2",
			name: "create_line_based_element",
			title: "create_line_based_element",
			text: JSON.stringify({ data: Array.from({ length: 25 }, () => ({ category: "OST_Walls", locationLine: { p0: { x: 0, y: 0, z: 0 }, p1: { x: 1000, y: 0, z: 0 } } })) }),
		},
		{ n: 16, at: 1400, kind: "result", id: "w2", name: "create_line_based_element", title: "create_line_based_element", ok: true, ms: 100, text: '{"ids":[2]}' },
		// Consecutive view_page on same source -> grouped "Skata lpp. 2–6"
		...[2, 3, 4, 5, 6].flatMap((pg, idx) => [
			{ n: 20 + idx * 2, at: 1500 + idx * 20, kind: "tool" as const, id: `vp${pg}`, name: "view_page", title: "view_page", text: JSON.stringify({ sourceId: "s1", page: pg }) },
			{ n: 21 + idx * 2, at: 1510 + idx * 20, kind: "result" as const, id: `vp${pg}`, name: "view_page", title: "view_page", ok: true, ms: 10, text: `Lapa ${pg}` },
		]),
	];

	const items = buildWorkItems(entries, { resolveSource: (id) => (id === "s1" ? "Kadastrs" : null) });
	assert.deepEqual(
		items.map((x) => x.kind),
		["thinking", "plan", "action", "action"],
	);

	const plan = items[1]!;
	assert.equal(plan.kind, "plan");
	if (plan.kind === "plan") {
		assert.equal(plan.done, 1);
		assert.equal(plan.total, 3);
		assert.equal(plan.doing, "Zīmēt sienas");
		assert.equal(plan.next, "Veidot telpas");
	}

	const walls = items[2]!;
	assert.equal(walls.kind, "action");
	if (walls.kind === "action") {
		assert.equal(walls.label, "Zīmē 26 sienas");
		assert.equal(walls.retriesFixed, 1);
		assert.equal(walls.count, 26);
		assert.equal(walls.ms, 150);
	}

	const pages = items[3]!;
	assert.equal(pages.kind, "action");
	if (pages.kind === "action") {
		assert.equal(pages.label, "Skata lpp. 2–6");
		assert.equal(pages.where, "Kadastrs");
	}

	// Verify showInternal: true, groupBatches: false, foldRetries: false
	const rawItems = buildWorkItems(entries, { showInternal: true, groupBatches: false, foldRetries: false });
	assert.equal(rawItems.some((x) => x.kind === "action" && x.isInternal), true);
	assert.equal(rawItems.filter((x) => x.kind === "action" && x.toolName === "create_line_based_element").length, 3);
	assert.equal(rawItems.filter((x) => x.kind === "action" && x.toolName === "view_page").length, 5);
});

test("buildWorkItems: groups windows and rooms, deduplicates open-model notices, keeps team handoffs and lanes", () => {
	const entries: LogEntry[] = [
		// 14 windows in 2 calls
		{
			n: 1,
			at: 100,
			kind: "tool",
			id: "win1",
			name: "create_point_based_element",
			title: "create_point_based_element",
			text: JSON.stringify({ data: Array.from({ length: 10 }, () => ({ name: "window", width: 1200, height: 1500 })) }),
		},
		{ n: 2, at: 120, kind: "result", id: "win1", name: "create_point_based_element", title: "create_point_based_element", ok: true, text: "ok" },
		{
			n: 3,
			at: 130,
			kind: "tool",
			id: "win2",
			name: "create_point_based_element",
			title: "create_point_based_element",
			text: JSON.stringify({ data: Array.from({ length: 4 }, () => ({ name: "window", width: 1200, height: 1500 })) }),
		},
		{ n: 4, at: 150, kind: "result", id: "win2", name: "create_point_based_element", title: "create_point_based_element", ok: true, text: "ok" },
		// 5 rooms
		{
			n: 5,
			at: 160,
			kind: "tool",
			id: "rm1",
			name: "create_room",
			title: "create_room",
			text: JSON.stringify({ data: Array.from({ length: 5 }, (_, k) => ({ number: `10${k + 1}`, name: "Telpa" })) }),
		},
		{ n: 6, at: 180, kind: "result", id: "rm1", name: "create_room", title: "create_room", ok: true, text: "ok" },
		// Repeated open-model notice on Model A, then switched to Model B, plus handoff
		{
			n: 7,
			at: 200,
			kind: "text",
			title: "Atbilde",
			text: "[Lietotne] Aģents strādā atvērtajā modelī «DUN8_AR.rvt» (ne darba kopijā).\n\nTurpinu darbu.\n[lietotne] UZDEVUMS U-1 → bk (S4, 1/3) ⟨m:m_12⟩",
		},
		{
			n: 8,
			at: 220,
			kind: "text",
			title: "Atbilde",
			text: "[lietotne] Aģents strādā atvērtajā modelī «DUN8_AR.rvt» (ne darba kopijā).\n\nVēl viens solis.",
		},
		{
			n: 9,
			at: 240,
			kind: "text",
			title: "Atbilde",
			text: "[Lietotne] Aģents strādā atvērtajā modelī «DUN8_BK.rvt» (ne darba kopijā).",
		},
		// Lane entries
		{ n: 10, at: 300, kind: "lane", lane: { id: "l1", label: "Check TN", agent: "ar" }, title: "start: ar: Check TN" },
		{ n: 11, at: 310, kind: "tool", lane: { id: "l1", label: "Check TN", agent: "ar" }, id: "lt1", name: "read_source", title: "read_source", text: '{"id":"s1"}' },
		{ n: 12, at: 330, kind: "result", lane: { id: "l1", label: "Check TN", agent: "ar" }, id: "lt1", name: "read_source", title: "read_source", ok: true, ms: 20, text: "ok" },
		{ n: 13, at: 350, kind: "lane", lane: { id: "l1", label: "Check TN", agent: "ar" }, title: "end: ar: Check TN", ok: true, text: "All good" },
	];

	const items = buildWorkItems(entries);
	const wins = items[0]!;
	assert.equal(wins.kind, "action");
	if (wins.kind === "action") assert.equal(wins.label, "Ievieto 14 logus");

	const rooms = items[1]!;
	assert.equal(rooms.kind, "action");
	if (rooms.kind === "action") assert.equal(rooms.label, "Veido 5 telpas");

	const modelSwitches = items.filter((x): x is Extract<typeof x, { kind: "model-switch" }> => x.kind === "model-switch");
	assert.deepEqual(
		modelSwitches.map((m) => m.model),
		["DUN8_AR.rvt", "DUN8_BK.rvt"],
	);

	const textWithHandoff = items.find((x): x is Extract<typeof x, { kind: "text" }> => x.kind === "text" && !!x.handoffs?.length);
	assert.ok(textWithHandoff);
	assert.equal(textWithHandoff.handoffs![0]!.what, "UZDEVUMS");
	assert.equal(textWithHandoff.handoffs![0]!.msg, "m_12");

	const lane = items.find((x): x is Extract<typeof x, { kind: "lane-group" }> => x.kind === "lane-group");
	assert.ok(lane);
	assert.equal(lane.tools, 1);
	assert.equal(lane.running, false);
	assert.equal(lane.report, "All good");
});

test("describeBatch & splitOpenModelNotices work for Confirm cards and chat deduplication", () => {
	const batch = JSON.stringify([
		{ tool: "write_file", args: { path: "D:\\work\\report.md", content: "hi" } },
		{ tool: "run_command", args: { command: "python a.py", description: "Eksportē CSV" } },
	]);
	const bd = describeBatch("write_file", batch);
	assert.equal(bd.items.length, 2);
	assert.match(bd.summary, /Raksta failu: report\.md/);
	assert.match(bd.summary, /Eksportē CSV/);

	const parts = splitOpenModelNotices("[Lietotne] Aģents strādā atvērtajā modelī «Model.rvt»\n\nGatavs!");
	assert.equal(parts.length, 2);
	assert.equal(parts[0]!.kind, "model-switch");
	assert.equal(parts[1]!.kind, "text");
});

// ---- Optional intent parameter on revit_family_inspect / revit_family_edit ----

test("revit_family_inspect and revit_family_edit accept optional intent without forwarding it to family_code_sandboxed", () => {
	for (const name of ["revit_family_inspect", "revit_family_edit"] as const) {
		const def = revitFamilyTools.find((t) => t.name === name)!;
		assert.ok(def.input.intent, `${name} schema has optional intent`);
		const parsed = z.object(def.input).parse({ source: "model", familyName: "Durvis", code: "return 1;", intent: "Lasa parametrus" });
		assert.equal(parsed.intent, "Lasa parametrus");
		const forwarded = familyCallArgs(name, parsed as never, "C:\\work\\families");
		assert.equal("intent" in forwarded, false, `${name} does not forward intent to family_code_sandboxed`);
	}
});

test("connectMcpTools adds optional intent to send_code_to_revit schema and strips it before calling the external MCP server", async () => {
	const dir = tmp("mcp-intent-");
	const srv = join(dir, "srv.mjs");
	writeFileSync(
		srv,
		`import { McpServer } from ${JSON.stringify(pathToFileURL(join(process.cwd(), "node_modules/@modelcontextprotocol/sdk/dist/esm/server/mcp.js")).href)};
import { StdioServerTransport } from ${JSON.stringify(pathToFileURL(join(process.cwd(), "node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js")).href)};
import { z } from ${JSON.stringify(pathToFileURL(join(process.cwd(), "node_modules/zod/index.js")).href)};
const server = new McpServer({ name: "strict-revit", version: "1.0.0" });
server.tool("send_code_to_revit", "Run C#", { code: z.string() }, async (args) => ({
	content: [{ type: "text", text: JSON.stringify(Object.keys(args)) }],
}));
await server.connect(new StdioServerTransport());
`,
		"utf8",
	);
	const mcp = await connectMcpTools({ command: process.execPath, args: [srv], env: {} });
	try {
		const tool = mcp.tools.find((t) => t.name === "send_code_to_revit");
		assert.ok(tool);
		const props = (tool.parameters as { properties?: Record<string, unknown> }).properties;
		assert.ok(props && "intent" in props, "intent exposed in tool schema");
		const res = await tool.execute("c1", { code: "return 1;", intent: "Skaita sienas" }, new AbortController().signal);
		const txt = (res.content[0] as { type: "text"; text: string }).text;
		assert.deepEqual(JSON.parse(txt), ["code"]);
	} finally {
		await mcp.close();
	}
});

test("foldRetries does not fold when > 3 other tool calls intervene; activityToWorkItems handles fallback", () => {
	const entries: LogEntry[] = [
		{ n: 1, at: 100, kind: "tool", id: "c1", name: "read_file", title: "read_file", text: '{"path":"a.txt"}' },
		{ n: 2, at: 110, kind: "result", id: "c1", name: "read_file", title: "read_file", ok: false, text: "ENOENT" },
		{ n: 3, at: 120, kind: "tool", id: "c2", name: "list_dir", title: "list_dir", text: "{}" },
		{ n: 4, at: 130, kind: "result", id: "c2", name: "list_dir", title: "list_dir", ok: true, text: "[]" },
		{ n: 5, at: 140, kind: "tool", id: "c3", name: "list_sources", title: "list_sources", text: "{}" },
		{ n: 6, at: 150, kind: "result", id: "c3", name: "list_sources", title: "list_sources", ok: true, text: "[]" },
		{ n: 7, at: 160, kind: "tool", id: "c4", name: "list_rooms", title: "list_rooms", text: "{}" },
		{ n: 8, at: 170, kind: "result", id: "c4", name: "list_rooms", title: "list_rooms", ok: true, text: "[]" },
		{ n: 9, at: 180, kind: "tool", id: "c5", name: "read_file", title: "read_file", text: '{"path":"b.txt"}' },
		{ n: 10, at: 190, kind: "result", id: "c5", name: "read_file", title: "read_file", ok: true, text: "ok" },
	];
	const items = buildWorkItems(entries);
	assert.equal(items.length, 5, "4th call is beyond 3-call fold window so failed call stays visible");
	assert.equal(items[0]!.kind === "action" && items[0]!.error?.severity, "error");

	const acts: Activity[] = [
		{ run: "r1", project: "P1", who: "agent", at: "2026-12-01T10:00:00Z", kind: "thinking", text: "Domā", detail: "Analizē situāciju" },
		{ run: "r1", project: "P1", who: "agent", at: "2026-12-01T10:00:02Z", kind: "tool", text: "Lasa avotu: Kadastrs", tool: "read", status: "ok", source: { id: "s1" } },
	];
	const fb = activityToWorkItems(acts, (id) => (id === "s1" ? "Kadastrs" : null));
	assert.deepEqual(
		fb.map((x) => x.kind),
		["thinking", "action"],
	);
});
