// Tests for src/shared/work-view.ts (describeAction, classifyError, buildWorkItems, describeBatch, splitOpenModelNotices),
// English purity (zero Latvian leaking when lang === "en"), and optional `intent` schema handling on code tools.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import ts from "typescript";
import { connectMcpTools } from "../src/agent/pi/mcp.ts";
import { familyCallArgs, revitFamilyTools } from "../src/agent/tools/revit-families.ts";
import { TOOLS, type Activity } from "../src/shared/activity.ts";
import type { LogEntry } from "../src/shared/agent-log.ts";
import { getLang, registerEn, setLang } from "../src/shared/i18n.ts";
import { core } from "../src/renderer/i18n/en/core.ts";
import { log } from "../src/renderer/i18n/en/log.ts";
import { part1 } from "../src/renderer/i18n/en/part1.ts";
import { part2 } from "../src/renderer/i18n/en/part2.ts";
import { part3 } from "../src/renderer/i18n/en/part3.ts";
import { part4 } from "../src/renderer/i18n/en/part4.ts";
import { part5 } from "../src/renderer/i18n/en/part5.ts";
import { part6 } from "../src/renderer/i18n/en/part6.ts";
import { part7 } from "../src/renderer/i18n/en/part7.ts";
import { settings } from "../src/renderer/i18n/en/settings.ts";
import type { RunRecord } from "../src/shared/api.ts";
import {
	activityToWorkItems,
	buildWorkItems,
	buildWorkView,
	classifyError,
	clip,
	describeAction,
	describeBatch,
	logEndOf,
	logIsFinal,
	logSize,
	recordToWorkItems,
	sourcesFromLog,
	splitBatch,
	splitOpenModelNotices,
	touchBounded,
	trimToTotal,
	usageFromLog,
	workStats,
	type WorkItem,
} from "../src/shared/work-view.ts";
import { tmp } from "./helpers.ts";

const EN_DICT: Record<string, string> = { ...core, ...settings, ...part1, ...part2, ...part3, ...part4, ...part5, ...part6, ...part7, ...log };
for (const d of [core, settings, part1, part2, part3, part4, part5, part6, part7, log]) registerEn(d);

const LV_DIACRITICS = /[āčēģīķļņšūžĀČĒĢĪĶĻŅŠŪŽ]/;

function withLang(lang: "lv" | "en", fn: () => void): void {
	const prev = getLang();
	setLang(lang);
	try {
		fn();
	} finally {
		setLang(prev);
	}
}

// ---- i18n completeness for src/shared/work-view.ts ----

test("every tr() key in src/shared/work-view.ts has an English translation with matching placeholders", () => {
	const file = "src/shared/work-view.ts";
	const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
	const keys: string[] = [];
	const visit = (n: ts.Node) => {
		if (ts.isCallExpression(n) && n.expression.getText(sf) === "tr" && n.arguments[0]) {
			const a = n.arguments[0];
			if (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) keys.push(a.text);
			else if (ts.isTemplateExpression(a)) assert.fail(`${file}: tr() must use plain string + {placeholders}`);
		}
		ts.forEachChild(n, visit);
	};
	visit(sf);
	const missing = keys.filter((k) => !(k in EN_DICT));
	assert.deepEqual(missing, [], "add missing keys from src/shared/work-view.ts to src/renderer/i18n/en/log.ts");
});

// ---- English purity test across all tools & error cases ----

test("English purity: zero Latvian diacritics or untranslated verbs leak in EN mode across all covered tools and errors", () => {
	withLang("en", () => {
		const samples: [string, string, string?][] = [
			["send_code_to_revit", JSON.stringify({ code: "var a=1;", transactionMode: "none" })],
			["send_code_to_revit", JSON.stringify({ code: "var a=1;", transactionMode: "auto" })],
			["create_line_based_element", JSON.stringify({ data: [{ category: "OST_Walls", locationLine: { p0: { x: 0, y: 0, z: 0 }, p1: { x: 3000, y: 0, z: 0 } } }] }), JSON.stringify({ Response: [1] })],
			["create_point_based_element", JSON.stringify({ data: [{ name: "door", width: 900, height: 2100 }] }), JSON.stringify({ Response: [1] })],
			["create_room", JSON.stringify({ data: [{ number: "101", name: "Office" }] })],
			["create_surface_based_element", JSON.stringify({ data: [{ category: "OST_Floors" }] })],
			["change_element_type", JSON.stringify({ elementIds: ["1", "2"] }), JSON.stringify({ type: "Wall 300", written: 2 })],
			["revit_set_parameter", JSON.stringify({ parameter: "Mark", items: [{ elementId: "1", value: "A" }] }), JSON.stringify({ written: 1 })],
			["delete_element", JSON.stringify({ elementIds: ["1", "2"] }), JSON.stringify({ count: 2 })],
			["duplicate_type", JSON.stringify({ items: [{ newName: "Type 2" }] })],
			["revit_read_parameters", JSON.stringify({ category: "Walls", parameters: ["Length"] }), JSON.stringify({ total: 5 })],
			["get_available_family_types", JSON.stringify({ categoryList: ["OST_Walls"] })],
			["revit_list_views", JSON.stringify({ kind: "plan" }), JSON.stringify({ views: [1, 2] })],
			["revit_open_view", JSON.stringify({ name: "Level 1" })],
			["revit_export_pdf", JSON.stringify({ viewIds: ["1"], name: "Export" }), JSON.stringify({ file: "C:\\Out\\A.pdf" })],
			["load_family", JSON.stringify({ path: "C:\\F\\Door.rfa" }), JSON.stringify({ familyName: "Door", category: "Doors", types: ["900"] })],
			["find_family_files", JSON.stringify({ query: "beam" })],
			["revit_family_inspect", JSON.stringify({ source: "model", familyName: "Beam", code: "return 1;" })],
			["revit_family_edit", JSON.stringify({ source: "model", familyName: "Beam", code: "return 1;" })],
			["list_revit_instances", "{}"],
			["select_revit_instance", JSON.stringify({ pid: 100 }), "Selected: pid 100 port 8080 ModelA / {3D}"],
			["open_document", JSON.stringify({ path: "C:\\Model.rvt" })],
			["save_document", JSON.stringify({ target: "Model_WORK" }), JSON.stringify({ results: [{ title: "Model_WORK" }] })],
			["revit_save_copy", "{}"],
			["revit_list_models", "{}"],
			["view_page", JSON.stringify({ sourceId: "s1", page: 2 })],
			["view_image", JSON.stringify({ path: "C:\\img.png", page: 1 })],
			["convert_file", JSON.stringify({ path: "C:\\a.dwg", to: "pdf" })],
			["read_source", JSON.stringify({ id: "s1", pages: "1-2" })],
			["search_sources", JSON.stringify({ q: "fire" })],
			["search_conversations", JSON.stringify({ query: "beams" }), "4 atbilstības"],
			["list_outputs", JSON.stringify({}), "31 sērijas (rādītas 20), jaunākās vispirms:\n- a"],
			["file_output", JSON.stringify({ name: "report.csv" })],
			["find_files", JSON.stringify({ name: "*.csv" }), "a.csv\nb.csv"],
			["list_dir", JSON.stringify({ path: "C:\\work" })],
			["Read", JSON.stringify({ file_path: "C:\\work\\notes.md" })],
			["Write", JSON.stringify({ file_path: "C:\\work\\out.md" })],
			["Edit", JSON.stringify({ file_path: "C:\\work\\out.md" })],
			["Bash", JSON.stringify({ command: "ls" })],
			["set_fact", JSON.stringify({ key: "address", value: "Main St 1" })],
			["add_requirement", JSON.stringify({ text: "EI60" })],
			["expert_add", JSON.stringify({ code: "5.1" })],
			["write_note", JSON.stringify({ title: "Note" })],
			["create_task", JSON.stringify({ title: "Task" })],
			["run_check", JSON.stringify({ checkId: "rooms" })],
			["send_message", JSON.stringify({ to: "ar", title: "Check" })],
			["WebSearch", JSON.stringify({ query: "revit api" })],
		];
		for (const [tool, inp, res] of samples) {
			const d = describeAction(tool, inp, res, () => "Source PDF");
			assert.equal(LV_DIACRITICS.test(d.label), false, `Latvian leaked into label for ${tool}: ${d.label}`);
			if (d.where) assert.equal(LV_DIACRITICS.test(d.where), false, `Latvian leaked into where for ${tool}: ${d.where}`);
			if (d.resultSummary) assert.equal(LV_DIACRITICS.test(d.resultSummary), false, `Latvian leaked into resultSummary for ${tool}: ${d.resultSummary}`);
		}
		// Every fallback in TOOLS must also translate cleanly without Latvian diacritics
		for (const tool of Object.keys(TOOLS)) {
			const d = describeAction(tool, "{}", undefined);
			assert.equal(LV_DIACRITICS.test(d.label), false, `Latvian leaked into TOOLS fallback for ${tool}: ${d.label}`);
		}
		// Error messages must also be clean English
		const errSamples: [string, string][] = [
			["send_code_to_revit", "CS0117: 'Round' does not exist in the namespace 'Math'"],
			["send_code_to_revit", "send_code_to_revit nedrīkst pārslēgt vai saglabāt dokumentu"],
			["run_command", "run_command nedrīkst vadīt Revit"],
			["delete_element", "Delete nav atļauts"],
			["create_level", "Lietotājs šo partiju noraidīja."],
			["create_level", "Aktīvais dokuments nav šī projekta darba kopija."],
			["read_file", "ENOENT: missing"],
			["revit_read_parameters", "2 Revit sessions are running. Call select_revit_instance first"],
			["revit_list_models", "Revit (pid 1) šobrīd maina Arhitekts"],
			["send_code_to_revit", "Code execution failed: 操作超时"],
			["send_code_to_revit", "代码编译错误: CS1002"],
			["Bash", "Exit code 1\nModuleNotFoundError: No module named 'PIL'"],
			["send_code_to_revit", "AbortError: Stream closed"],
		];
		for (const [tool, msg] of errSamples) {
			const c = classifyError(tool, msg, false);
			assert.ok(c, `Expected classified error for ${msg}`);
			assert.equal(LV_DIACRITICS.test(c.title), false, `Latvian leaked into error title for ${tool}: ${c.title}`);
		}
	});
});

// ---- describeAction (LV & EN) ----

test("describeAction: send_code_to_revit priority (intent > summary > Transaction > comment > mode fallback) without dumping C#", () => {
	withLang("lv", () => {
		const rawCode = 'var walls = new FilteredElementCollector(doc);\nusing (var tx = new Transaction(doc, "Izveidot ārsienas")) { tx.Start(); }';
		assert.deepEqual(
			describeAction("send_code_to_revit", JSON.stringify({ code: rawCode, intent: "Saskaita sienas pēc līmeņa", summary: "Ignorēt", transactionMode: "none" })),
			{ category: "read", label: "Saskaita sienas pēc līmeņa", where: "Revit", isChange: false, resultSummary: undefined },
		);
		assert.deepEqual(
			describeAction("send_code_to_revit", JSON.stringify({ code: rawCode, summary: "Pievieno sienas parametru", transactionMode: "auto" })),
			{ category: "change", label: "Pievieno sienas parametru", where: "Revit", isChange: true, resultSummary: undefined },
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
});

test("describeAction: Revit modeling, Bash, list_outputs, search_conversations, internal plumbing", () => {
	withLang("lv", () => {
		const wall = describeAction(
			"create_line_based_element",
			JSON.stringify({ data: [{ category: "OST_Walls", locationLine: { p0: { x: 0, y: 0, z: 0 }, p1: { x: 4500, y: 0, z: 0 } } }] }),
		);
		assert.equal(wall.category, "change");
		assert.equal(wall.isChange, true);
		assert.match(wall.label, /Zīmē sienu.*4\.5 m/);

		const outputs = describeAction("list_outputs", "{}", "31 sērijas (rādītas 20), jaunākās vispirms:\n- s1");
		assert.equal(outputs.label, "Skatās rezultātu failus");
		assert.equal(outputs.resultSummary, "Atrastas 31 sērijas");

		const conv = describeAction("search_conversations", JSON.stringify({ query: "sijas" }), "4 atbilstības");
		assert.equal(conv.label, "Meklē sarunās: «sijas»");
		assert.equal(conv.resultSummary, "Atrastas 4 atbilstības");

		const bash = describeAction("Bash", JSON.stringify({ command: "python x.py", description: "Compare beams" }));
		assert.equal(bash.label, "Compare beams");
		assert.equal(bash.category, "analyze");

		const noDesc = describeAction("run_command", JSON.stringify({ command: "dir C:\\secret" }));
		assert.equal(noDesc.label, "Palaiž skriptu");
		assert.equal(noDesc.label.includes("dir"), false);

		for (const internal of ["ToolSearch", "app_calls", "app_read", "list_skills", "dialog_notices", "get_dialog_state", "memory_read"]) {
			assert.equal(describeAction(internal, "{}").isInternal, true, internal);
		}
		assert.equal(describeAction("Read", JSON.stringify({ file_path: "C:\\app\\tool-results\\c1.txt" })).isInternal, true);
	});
});

// ---- classifyError ----

test("classifyError: catches silent timeouts, translates Chinese errors, classifies bug/rule/error/warn/info", () => {
	withLang("lv", () => {
		assert.equal(classifyError("read_source", '{"ok":true,"pages":3}', true), null);
		assert.equal(classifyError("read_source", "Normal output with timeoutSec: 120 config", true), null);

		const silentZh = classifyError("send_code_to_revit", "Code execution failed: 操作超时", true);
		assert.equal(silentZh?.severity, "warn");
		assert.match(silentZh?.title ?? "", /taimauts/i);

		const zhCompile = classifyError("send_code_to_revit", "执行失败: 代码编译错误: CS1002 ; expected", true);
		assert.equal(zhCompile?.severity, "warn");
		assert.equal(zhCompile?.title, "C# koda kompilācijas kļūda");
		assert.match(zhCompile?.detail ?? "", /Koda kompilācijas kļūda/);

		const bug = classifyError("revit_edit_material", "'Round' does not exist in the namespace 'Math'", false);
		assert.equal(bug?.severity, "bug");

		const rule = classifyError("send_code_to_revit", "send_code_to_revit nedrīkst pārslēgt dokumentu", false);
		assert.equal(rule?.severity, "rule");

		const notWork = classifyError("create_level", "Aktīvais dokuments nav šī projekta darba kopija.", false);
		assert.equal(notWork?.severity, "error");

		const largeOffload = classifyError("send_code_to_revit", "Error: result (93,958 characters across 6 lines) exceeds maximum allowed tokens.", false);
		assert.equal(largeOffload?.severity, "info");
	});
});

// ---- buildWorkItems ----

test("buildWorkItems: preserves all items (no truncation), folds retries, groups batches, deduplicates model switches", () => {
	withLang("en", () => {
		const t0 = 1_700_000_000_000;
		const entries: LogEntry[] = [
			{ n: 1, at: t0, kind: "system", title: "sys", text: "huge system prompt" },
			{ n: 2, at: t0 + 10, kind: "prompt", title: "prompt", text: "user prompt" },
			{ n: 3, at: t0 + 20, kind: "note", title: "turn 1" },
			{ n: 4, at: t0 + 30, kind: "thinking", title: "thinking", text: "Checking beam families first." },
			{ n: 5, at: t0 + 40, kind: "tool", id: "t1", name: "ToolSearch", title: "ToolSearch", text: "{}" },
			{ n: 6, at: t0 + 45, kind: "result", id: "t1", name: "ToolSearch", title: "ToolSearch", text: "ok", ok: true, ms: 5 },
			{
				n: 7,
				at: t0 + 50,
				kind: "tool",
				id: "p1",
				name: "update_plan",
				title: "update_plan",
				text: JSON.stringify({ steps: [{ state: "done", text: "Inspect UR" }, { state: "doing", text: "Load into AR" }] }),
			},
			{ n: 8, at: t0 + 55, kind: "result", id: "p1", name: "update_plan", title: "update_plan", text: "ok", ok: true, ms: 4 },
			{ n: 9, at: t0 + 60, kind: "tool", id: "r1", name: "revit_read_parameters", title: "revit_read_parameters", text: "{}" },
			{ n: 10, at: t0 + 70, kind: "result", id: "r1", name: "revit_read_parameters", title: "revit_read_parameters", text: "2 Revit sessions are running", ok: false, ms: 10 },
			{ n: 11, at: t0 + 80, kind: "tool", id: "r2", name: "revit_read_parameters", title: "revit_read_parameters", text: "{}" },
			{ n: 12, at: t0 + 90, kind: "result", id: "r2", name: "revit_read_parameters", title: "revit_read_parameters", text: '{"total":5}', ok: true, ms: 120 },
			// 7 consecutive distinct items (to prove nothing gets clipped at 3)
			{ n: 13, at: t0 + 100, kind: "tool", id: "c1", name: "search_conversations", title: "search_conversations", text: '{"query":"beams"}' },
			{ n: 14, at: t0 + 110, kind: "result", id: "c1", name: "search_conversations", title: "search_conversations", text: "4 atbilstības", ok: true, ms: 90 },
			{ n: 15, at: t0 + 120, kind: "tool", id: "c2", name: "list_outputs", title: "list_outputs", text: "{}" },
			{ n: 16, at: t0 + 130, kind: "result", id: "c2", name: "list_outputs", title: "list_outputs", text: "31 sērijas (rādītas 20)", ok: true, ms: 30 },
			{ n: 17, at: t0 + 140, kind: "tool", id: "c3", name: "find_files", title: "find_files", text: '{"name":"*.csv"}' },
			{ n: 18, at: t0 + 150, kind: "result", id: "c3", name: "find_files", title: "find_files", text: "a.csv", ok: true, ms: 173 },
			{ n: 19, at: t0 + 160, kind: "tool", id: "c4", name: "Bash", title: "Bash", text: '{"command":"ls","description":"List files"}' },
			{ n: 20, at: t0 + 170, kind: "result", id: "c4", name: "Bash", title: "Bash", text: "done", ok: true, ms: 1500 },
			{ n: 21, at: t0 + 180, kind: "tool", id: "c5", name: "create_room", title: "create_room", text: '{"data":[{"number":"1","name":"Hall"}]}' },
			{ n: 22, at: t0 + 190, kind: "result", id: "c5", name: "create_room", title: "create_room", text: "ok", ok: true, ms: 300 },
			{ n: 23, at: t0 + 200, kind: "tool", id: "c6", name: "create_room", title: "create_room", text: '{"data":[{"number":"2","name":"Office"}]}' },
			{ n: 24, at: t0 + 210, kind: "result", id: "c6", name: "create_room", title: "create_room", text: "ok", ok: true, ms: 300 },
			{ n: 25, at: t0 + 220, kind: "text", title: "text", text: "[Lietotne] Aģents strādā atvērtajā modelī <M1>.\n\n[Lietotne] Aģents strādā atvērtajā modelī <M1>.\n\nDone." },
			{ n: 26, at: t0 + 230, kind: "error", title: "aborted", text: "aborted" },
			{ n: 27, at: t0 + 240, kind: "usage", title: "usage", text: "in 100" },
		];

		const items = buildWorkItems(entries);
		assert.equal(items.some((x) => x.kind === "action" && x.toolName === "ToolSearch"), false);
		assert.ok(items.find((x) => x.kind === "thinking"));
		assert.ok(items.find((x) => x.kind === "plan" && x.done === 1 && x.total === 2));

		const actions = items.filter((x): x is Extract<WorkItem, { kind: "action" }> => x.kind === "action");
		// 1 folded read_parameters + 4 distinct actions + 1 grouped create_room(2) = 6 action rows
		assert.equal(actions.length, 6);
		assert.equal(actions[0]!.retriesFixed, 1);
		assert.equal(actions[5]!.label, "Create 2 rooms");

		// Model-switch deduplicated to 1
		assert.equal(items.filter((x) => x.kind === "model-switch").length, 1);
		// Trailing error preserved
		assert.ok(items.find((x) => x.kind === "error"));
	});
});

// ---- describeBatch & splitOpenModelNotices ----

// the real batch the coordinator sends: JSON.stringify(batch) with {tool, args} per call (coordinator.ts), cut at 4000 characters
const batchOf = (calls: { tool: string; args: unknown }[]) => JSON.stringify(calls);

test("describeBatch: every call of a batch is described from its own arguments, not the first one's", () => {
	withLang("en", () => {
		const text = batchOf([
			{ tool: "revit_open_model", args: { path: "C:\\m\\AR.rvt" } },
			{ tool: "send_code_to_revit", args: { intent: "Place 4 beams", transactionMode: "auto", code: "x" } },
			{ tool: "send_code_to_revit", args: { intent: "Rename 3 levels", transactionMode: "auto", code: "y" } },
		]);
		const b = describeBatch("revit_open_model, send_code_to_revit, send_code_to_revit", text);
		assert.equal(b.exact, true);
		assert.equal(b.items.length, 3);
		assert.equal(b.items[1]!.desc.label, "Place 4 beams");
		assert.equal(b.items[2]!.desc.label, "Rename 3 levels");
		assert.match(b.summary, /Place 4 beams · Rename 3 levels/);
		// the log keeps the same batch pretty-printed
		const pretty = describeBatch("send_code_to_revit, send_code_to_revit", JSON.stringify(JSON.parse(text).slice(1), null, 2));
		assert.deepEqual(pretty.items.map((x) => x.desc.label), ["Place 4 beams", "Rename 3 levels"]);
		assert.equal(pretty.exact, true);
	});
});

test("describeBatch: a batch cut at the limit still gives each call its own text and says it is not exact", () => {
	withLang("en", () => {
		const whole = batchOf([
			{ tool: "send_code_to_revit", args: { intent: "First change", transactionMode: "auto", code: "a".repeat(50) } },
			{ tool: "send_code_to_revit", args: { intent: "Second change", transactionMode: "auto", code: "b".repeat(5000) } },
		]);
		const cut = whole.slice(0, 4000);
		assert.equal(splitBatch(cut).exact, false);
		const b = describeBatch("send_code_to_revit, send_code_to_revit", cut);
		assert.equal(b.exact, false);
		assert.deepEqual(b.items.map((x) => x.desc.label), ["First change", "Second change"]);
		// several tools and no way to tell whose arguments are whose: none of them gets another call's data
		const lost = describeBatch("revit_open_model, send_code_to_revit", '{"intent":"Place 4 beams"}');
		assert.equal(lost.items.length, 2);
		assert.equal(lost.items.some((x) => x.desc.label === "Place 4 beams"), false);
	});
});

test("splitOpenModelNotices: matches the notice the runner really writes, keeps the rest of its sentence, never turns a text into nothing", () => {
	withLang("en", () => {
		const real =
			"\n\n[lietotne] Aģents strādā atvērtajā modelī «AR_MODEL» (ne darba kopijā). Lietotne to nesaglabā un nesinhronizē; to dari tu. Atļauju izslēdz apakšējā joslā.\n\nStarted working.";
		const parts = splitOpenModelNotices(real);
		assert.equal(parts.length, 3);
		assert.deepEqual(parts[0], { kind: "model-switch", model: "AR_MODEL", text: "[lietotne] Aģents strādā atvērtajā modelī «AR_MODEL»" });
		assert.equal(parts[1]!.kind, "text");
		assert.match((parts[1] as { text: string }).text, /^\(ne darba kopijā\)\. Lietotne to nesaglabā/);
		assert.equal((parts[1] as { notice?: boolean }).notice, true);
		assert.deepEqual(parts[2], { kind: "text", text: "Started working." });
		// a notice with the app's own addition (g.notice) keeps it too
		const withExtra = splitOpenModelNotices("[lietotne] Aģents strādā atvērtajā modelī «M» (ne darba kopijā). Lietotne to nesaglabā. Atļauju izslēdz apakšējā joslā. Papildus: X.");
		assert.match((withExtra[1] as { text: string }).text, /Papildus: X\.$/);
		// the old angle-bracket form still reads
		assert.equal((splitOpenModelNotices("[Lietotne] Aģents strādā atvērtajā modelī <AR_MODEL>.\n\nStarted working.")[0] as { model: string }).model, "AR_MODEL");
		// nothing to lose: a notice alone is a part, plain text is a part, only an empty text is nothing
		assert.equal(splitOpenModelNotices("[lietotne] Aģents strādā atvērtajā modelī «M»").length, 1);
		assert.deepEqual(splitOpenModelNotices("Hello"), [{ kind: "text", text: "Hello" }]);
		assert.deepEqual(splitOpenModelNotices(""), []);
		assert.deepEqual(splitOpenModelNotices("   \n "), []);
	});
});

// ---- buildWorkView: nothing is dropped, nothing spins after the end, the answer is not shown twice ----

const T0 = 1_700_000_000_000;
const ent = (n: number, kind: LogEntry["kind"], title: string, more: Partial<LogEntry> = {}): LogEntry => ({ n, at: T0 + n * 10, kind, title, ...more });
const call = (n: number, id: string, name: string, text = "{}"): LogEntry => ent(n, "tool", name, { id, name, text });
const res = (n: number, id: string, name: string, text: string, ok = true): LogEntry => ent(n, "result", name, { id, name, text, ok, ms: 20 });
const actions = (items: WorkItem[]) => items.filter((x): x is Extract<WorkItem, { kind: "action" }> => x.kind === "action");

test("every log kind has a place: rows, or one of the documented structural kinds that the header, footer and chat cover", () => {
	withLang("en", () => {
		const lane = { id: "L1", label: "Helper" };
		const entries: LogEntry[] = [
			ent(1, "run", "anthropic/model", { text: "engine: pi" }),
			ent(2, "system", "100 chars", { text: "system" }),
			ent(3, "prompt", "do it", { text: "do it" }),
			ent(4, "prompt", "message written during the run: read by the agent after its step", { text: "also check doors" }),
			ent(5, "note", "turn 1"),
			ent(6, "note", "started by agent mail: ar · task", { text: "mail" }),
			ent(7, "thinking", "thinking", { text: "Considering." }),
			ent(8, "text", "text", { text: "Looking." }),
			call(9, "t1", "Read", '{"file_path":"C:\\\\a.md"}'),
			res(10, "t1", "Read", "content"),
			ent(11, "usage", "in 1", { usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, cost: null } }),
			ent(12, "retry", "attempt 1/3, again in 5 s", { text: "fetch failed" }),
			ent(13, "compact", "start: 900 → 300 tokens", { text: "summary" }),
			ent(14, "confirm", "send_code_to_revit", { text: batchOf([{ tool: "send_code_to_revit", args: { intent: "Move wall" } }]) }),
			ent(15, "check", "end 1/2 · checker · issues", { text: "wall missing" }),
			ent(16, "result", "orphan", { name: "orphan", id: "zz", text: "late answer", ok: true }),
			ent(17, "lane", "start: Helper", { lane }),
			ent(18, "prompt", "the task", { text: "find doors", lane }),
			ent(19, "lane", "end: Helper", { lane, text: "found 3", ok: true }),
			ent(20, "error", "boom", { text: "boom" }),
			ent(21, "run", "done"),
		];
		const items = buildWorkView(entries).items;
		const kinds = new Set(items.map((x) => x.kind));
		for (const k of ["thinking", "text", "action", "error", "confirm", "note", "lane-group"] as const) assert.ok(kinds.has(k), `a ${k} row`);
		const notes = items.filter((x): x is Extract<WorkItem, { kind: "note" }> => x.kind === "note");
		assert.deepEqual(notes.map((n) => n.tag).sort(), ["check", "compact", "model", "note", "result", "steer"]);
		// the retry line is a row of its own, and a warning
		assert.ok(items.some((x) => x.kind === "error" && x.severity === "warn"));
		// the helper: its brief and report come from its own prompt and end entries
		const grp = items.find((x): x is Extract<WorkItem, { kind: "lane-group" }> => x.kind === "lane-group")!;
		assert.equal(grp.brief, "find doors");
		assert.equal(grp.report, "found 3");
		assert.equal(grp.running, false);
		// what is deliberately without a row of its own: the system text, the run's own request, a turn marker, usage, the helper's start line, the run's `done`
		const covered = new Set(["system", "usage", "lane"]);
		for (const k of ["run", "system", "prompt", "thinking", "text", "tool", "result", "usage", "retry", "compact", "confirm", "lane", "check", "error", "note"]) {
			assert.ok(covered.has(k) || entries.some((e) => e.kind === k), k);
		}
		assert.equal(usageFromLog(entries)?.turns, 1);
	});
});

test("internal tools: hidden only while they succeed, counted, a failed one is always shown, showInternal shows them all", () => {
	withLang("en", () => {
		const entries: LogEntry[] = [
			call(1, "a", "ToolSearch"),
			res(2, "a", "ToolSearch", "ok"),
			call(3, "b", "memory_read"),
			res(4, "b", "memory_read", "Error: no memory", false),
			call(5, "c", "get_dialog_state"),
			res(6, "c", "get_dialog_state", "{}"),
		];
		const v = buildWorkView(entries);
		assert.equal(v.hiddenInternal, 2);
		const acts = actions(v.items);
		assert.equal(acts.length, 1);
		assert.equal(acts[0]!.toolName, "memory_read");
		assert.equal(acts[0]!.ok, false);
		const all = buildWorkView(entries, { showInternal: true });
		assert.equal(all.hiddenInternal, 0);
		assert.equal(actions(all.items).length, 3);
	});
});

test("retry folding keeps the failed attempt (under the success, counted as a failure), also inside a batch group", () => {
	withLang("en", () => {
		const entries: LogEntry[] = [
			call(1, "r1", "revit_read_parameters"),
			res(2, "r1", "revit_read_parameters", "Error: wrong category", false),
			call(3, "r2", "revit_read_parameters"),
			res(4, "r2", "revit_read_parameters", '{"total":5}'),
		];
		const items = buildWorkView(entries).items;
		const acts = actions(items);
		assert.equal(acts.length, 1);
		assert.equal(acts[0]!.retriesFixed, 1);
		assert.equal(acts[0]!.failedAttempts?.length, 1);
		assert.equal(acts[0]!.failedAttempts![0]!.call.n, 1);
		assert.equal(workStats(items).errors, 1);
		// a failed room followed by two good ones: the group keeps the failed attempt
		const rooms: LogEntry[] = [
			call(1, "a", "create_room", '{"data":[{"number":"1"}]}'),
			res(2, "a", "create_room", "Error: bad", false),
			call(3, "b", "create_room", '{"data":[{"number":"1"}]}'),
			res(4, "b", "create_room", "ok"),
			call(5, "c", "create_room", '{"data":[{"number":"2"}]}'),
			res(6, "c", "create_room", "ok"),
		];
		const g = actions(buildWorkView(rooms).items);
		assert.equal(g.length, 1);
		assert.equal(g[0]!.count, 2);
		assert.equal(g[0]!.failedAttempts?.length, 1);
		// the key of a group is its first call's, so an opened row stays open as the group grows
		assert.equal(g[0]!.key, "act:3");
		const grown = actions(buildWorkView([...rooms, call(7, "d", "create_room", '{"data":[{"number":"3"}]}'), res(8, "d", "create_room", "ok")]).items);
		assert.equal(grown[0]!.key, "act:3");
	});
});

test("a run that ended shows no spinner: open calls, plans, thoughts and helpers are stopped, not running", () => {
	withLang("en", () => {
		const lane = { id: "L1", label: "Helper" };
		const entries: LogEntry[] = [
			ent(1, "thinking", "thinking", { text: "Planning", open: true }),
			ent(2, "tool", "update_plan", { id: "p", name: "update_plan", text: JSON.stringify({ steps: [{ state: "doing", text: "Load" }] }) }),
			call(3, "x", "send_code_to_revit", '{"transactionMode":"auto","intent":"Move wall"}'),
			ent(4, "lane", "start: Helper", { lane }),
			{ ...call(5, "y", "Read", '{"file_path":"C:\\\\a.md"}'), lane },
			ent(6, "error", "aborted", { text: "aborted" }),
		];
		const live = buildWorkView(entries, { runEnded: false }).items;
		assert.equal(actions(live)[0]!.running, true);
		const done = buildWorkView(entries).items;
		const a = actions(done)[0]!;
		assert.equal(a.running, false);
		assert.equal(a.stopped, true);
		assert.equal(workStats(done).errors, 1, "the stopped call is not a failure; only the abort row counts");
		assert.equal(done.find((x) => x.kind === "plan" && x.running), undefined);
		assert.equal(done.find((x): x is Extract<WorkItem, { kind: "thinking" }> => x.kind === "thinking")!.open, false);
		const grp = done.find((x): x is Extract<WorkItem, { kind: "lane-group" }> => x.kind === "lane-group")!;
		assert.equal(grp.running, false);
		assert.equal(grp.stopped, true);
		assert.equal(actions(grp.items)[0]!.stopped, true);
		assert.deepEqual(logEndOf(entries), { status: "stopped", n: 6 });
	});
});

test("logEndOf: the run's own end, the first end wins, helpers' ends do not count", () => {
	const lane = { id: "L", label: "H" };
	assert.equal(logEndOf([ent(1, "text", "x", { text: "x" })]), null);
	assert.deepEqual(logEndOf([ent(1, "run", "done", { lane }), ent(2, "run", "done")]), { status: "ok", n: 2 });
	assert.deepEqual(logEndOf([ent(1, "run", "done"), ent(2, "error", "aborted", { text: "aborted" })]), { status: "ok", n: 1 });
	assert.deepEqual(logEndOf([ent(1, "error", "fetch failed", { text: "fetch failed" })]), { status: "failed", n: 1 });
});

test("the answer is left out of the stream only when it is the answer: structural without the bubble's text, by comparison with it", () => {
	withLang("en", () => {
		const answer = "The beams are placed on level 2 and checked.";
		const entries: LogEntry[] = [
			ent(1, "text", "text", { text: "Let me look at the model first." }),
			call(2, "a", "revit_list_views"),
			res(3, "a", "revit_list_views", "{}"),
			ent(4, "text", "text", { text: answer }),
			ent(5, "run", "done"),
			ent(6, "text", "text", { text: "[lietotne] Fiksē revīziju…\n\nRevīzija fiksēta: R3." }),
		];
		const texts = (items: WorkItem[]) => items.filter((x): x is Extract<WorkItem, { kind: "text" }> => x.kind === "text").map((x) => x.text);
		// no bubble text: the last text before the run's own end goes, text after the end stays (as a note and as text)
		const a = buildWorkView(entries, { suppressAnswer: {} }).items;
		assert.deepEqual(texts(a), ["Let me look at the model first.", "Revīzija fiksēta: R3."]);
		assert.ok(a.some((x) => x.kind === "note" && x.tag === "app"), "the app's notice is a note row");
		// with the bubble's text: only what is really in it goes
		assert.deepEqual(texts(buildWorkView(entries, { suppressAnswer: { text: answer } }).items), ["Let me look at the model first.", "Revīzija fiksēta: R3."]);
		// a bubble that holds something else (the placeholder of a stopped run) takes nothing out
		assert.deepEqual(texts(buildWorkView(entries, { suppressAnswer: { text: "Apturēts" } }).items), ["Let me look at the model first.", answer, "Revīzija fiksēta: R3."]);
		// the live bubble holds every text of the run: all of them are left out, the app's text after the end never
		const live = buildWorkView(entries, { suppressAnswer: { text: `Let me look at the model first.\n\n${answer}` } }).items;
		assert.deepEqual(texts(live), ["Revīzija fiksēta: R3."]);
		// a run that was stopped keeps its last text without a bubble to compare with
		const stopped = buildWorkView([ent(1, "text", "text", { text: "Half an answer" }), ent(2, "error", "aborted", { text: "aborted" })], { suppressAnswer: {} }).items;
		assert.deepEqual(texts(stopped), ["Half an answer"]);
		// the text before a tool call is not the answer: nothing left out when the run ended with a tool call
		const midText = buildWorkView([ent(1, "text", "text", { text: "Checking." }), call(2, "a", "Read"), res(3, "a", "Read", "ok"), ent(4, "run", "done")], { suppressAnswer: {} }).items;
		assert.deepEqual(texts(midText), ["Checking."]);
	});
});

test("the open-model notice inside an answer becomes a divider once per model; its sentence stays as text the first time", () => {
	withLang("en", () => {
		const notice = (m: string) => `[lietotne] Aģents strādā atvērtajā modelī «${m}» (ne darba kopijā). Lietotne to nesaglabā un nesinhronizē; to dari tu.`;
		const items = buildWorkView([ent(1, "text", "t", { text: `${notice("AR")}\n\nGo.` }), ent(2, "text", "t", { text: `${notice("AR")}\n\nAgain.` }), ent(3, "text", "t", { text: notice("SM") })]).items;
		assert.equal(items.filter((x) => x.kind === "model-switch").length, 2);
		const texts = items.filter((x): x is Extract<WorkItem, { kind: "text" }> => x.kind === "text").map((x) => x.text);
		assert.equal(texts.filter((t) => t.startsWith("(ne darba kopijā)")).length, 2, "one sentence for AR, one for SM; the repeat for AR is dropped with its divider");
		assert.ok(texts.includes("Go.") && texts.includes("Again."));
	});
});

test("keys of rows stay the same while a run goes (rows the person opened stay open)", () => {
	withLang("en", () => {
		const base: LogEntry[] = [ent(1, "text", "t", { text: "Hi" }), call(2, "a", "Bash", '{"command":"ls"}'), ent(3, "thinking", "t", { text: "x" })];
		const keys1 = buildWorkView(base).items.map((x) => x.key);
		const grown = [...base, res(4, "a", "Bash", "done"), ent(5, "text", "t", { text: "Next" })];
		const keys2 = buildWorkView(grown).items.map((x) => x.key);
		for (const k of keys1) assert.ok(keys2.includes(k), `${k} survives`);
		// the first text's key does not depend on what comes before it in the list
		assert.equal(keys1[0], "txt:1:0");
	});
});

// ---- the transcript's record, sources, usage, small helpers ----

test("recordToWorkItems: the steps, helpers, approvals, notices, text, end and what came after, from the RunRecord alone", () => {
	withLang("en", () => {
		const run: RunRecord = {
			runId: "r1",
			ms: 5000,
			steps: 3,
			ok: false,
			lanes: [{ id: "L1", label: "Doors", ok: true, brief: "list doors", tools: ["Reads file", "Counts doors"], report: "12 doors", ms: 3000 }],
			stepList: [
				{ label: "Reads file: a.md", tool: "Read", status: "ok", ms: 12 },
				{ label: "Revit change", tool: "send_code_to_revit", status: "failed", detail: "send_code_to_revit nedrīkst pārslēgt dokumentu" },
				{ label: "Reads file: b.md", tool: "Read", status: "stopped" },
			],
			end: "stopped",
			error: "aborted",
			notes: ["First I read the file."],
			confirms: [{ id: "c1", tool: "send_code_to_revit", batch: batchOf([{ tool: "send_code_to_revit", args: { intent: "Move wall" } }]), allow: true }],
			notices: ["[lietotne] Saruna saspiesta."],
			after: ["[lietotne] Revīzija netika fiksēta: x"],
		};
		const items = recordToWorkItems(run);
		const acts = actions(items);
		assert.deepEqual(acts.map((a) => [a.ok, !!a.stopped, !!a.error]), [[true, false, false], [false, false, true], [false, true, false]]);
		assert.equal(acts[1]!.recordDetail?.startsWith("send_code_to_revit"), true);
		assert.equal(acts[1]!.error?.severity, "rule");
		const grp = items.find((x): x is Extract<WorkItem, { kind: "lane-group" }> => x.kind === "lane-group")!;
		assert.equal(grp.brief, "list doors");
		assert.equal(grp.report, "12 doors");
		assert.equal(grp.items.length, 2);
		const cfm = items.find((x): x is Extract<WorkItem, { kind: "confirm" }> => x.kind === "confirm")!;
		assert.equal(cfm.answer, "allow");
		assert.equal(cfm.items[0]!.desc.label, "Move wall");
		assert.ok(items.some((x) => x.kind === "text" && x.text === "First I read the file."));
		assert.ok(items.some((x) => x.kind === "error" && x.detail === "aborted"));
		const notes = items.filter((x): x is Extract<WorkItem, { kind: "note" }> => x.kind === "note");
		assert.equal(notes.length, 2);
		assert.equal(notes[1]!.title, "Revīzija netika fiksēta: x");
		// the record of an older version has only counts and helpers
		assert.equal(recordToWorkItems({ runId: "r0", ms: 1, steps: 2, ok: true, lanes: [] }).length, 0);
	});
});

test("sourcesFromLog and usageFromLog: what the run card showed, from the log", () => {
	const entries: LogEntry[] = [
		call(1, "a", "read_source", '{"id":"s1","pages":"1-2"}'),
		res(2, "a", "read_source", "text"),
		call(3, "b", "set_fact", '{"key":"address","value":"Main St 1","sourceId":"s1"}'),
		res(4, "b", "set_fact", "ok"),
		call(5, "c", "read_source", '{"id":"s2"}'),
		res(6, "c", "read_source", "Error", false),
		call(7, "d", "read_source", '{"id":"s3"}'),
		ent(8, "usage", "u1", { usage: { input: 100, output: 10, cacheRead: 5, cacheWrite: 1, cost: 0.01 } }),
		ent(9, "usage", "u2", { usage: { input: 50, output: 5, cacheRead: 0, cacheWrite: 0, cost: null } }),
	];
	const title = (id: string) => (id === "s1" ? "Nolikums" : null);
	const live = sourcesFromLog(entries, title, false);
	assert.deepEqual(live.map((s) => [s.id, s.title, s.state, s.facts]), [["s1", "Nolikums", "read", 1], ["s2", "s2", "failed", 0], ["s3", "s3", "reading", 0]]);
	assert.equal(sourcesFromLog(entries, title, true).find((s) => s.id === "s3")!.state, "failed");
	assert.deepEqual(usageFromLog(entries), { turns: 2, input: 150, output: 15, cacheRead: 5, cacheWrite: 1, cost: 0.01 });
	assert.equal(usageFromLog([]), null);
});

test("activityToWorkItems: a run that ended shows no spinner, and helpers, notes and approvals have rows", () => {
	withLang("en", () => {
		const at = new Date().toISOString();
		const L = (o: Partial<Activity>): Activity => ({ run: "r1", project: "p1", who: "agent", at, kind: "note", text: "", ...o });
		const lines: Activity[] = [
			L({ kind: "start", text: "go" }),
			L({ kind: "tool", tool: "read", text: "Skatās avotu sarakstu", status: "running", step: "t1" }),
			L({ kind: "note", text: "[lietotne] Ziņa → ar" }),
			L({ kind: "confirm", text: "Apstiprinājums", status: "running", step: "c1" }),
			L({ kind: "thinking", text: "Hm", status: "running", step: "th" }),
			L({ kind: "tool", tool: "other", text: "Helper step", status: "running", step: "lane-L1-1", lane: { id: "L1", label: "Helper" } }),
			L({ kind: "done", text: "done" }),
		];
		const items = activityToWorkItems(lines);
		const act = actions(items)[0]!;
		assert.equal(act.running, false);
		assert.equal(act.stopped, true);
		assert.equal(items.find((x) => x.kind === "thinking" && x.open), undefined);
		assert.equal(items.filter((x) => x.kind === "note").length, 2);
		assert.ok(items.some((x) => x.kind === "lane-group"));
		assert.equal(actions(activityToWorkItems(lines.slice(0, 2), undefined))[0]!.running, true, "a run still going keeps its spinner");
	});
});

test("clip, touchBounded and logSize", () => {
	assert.deepEqual(clip("abc", 10), { text: "abc", cut: false });
	assert.deepEqual(clip("abcdef", 3), { text: "abc", cut: true });
	assert.equal(clip("abc", 10, true).cut, true, "the log cut it");
	assert.equal(clip("abc", 10, false, 500).cut, true, "the answer was longer than what was kept");
	const m = new Map<string, number>();
	for (const k of ["a", "b", "c"]) touchBounded(m, k, 1, 2);
	assert.deepEqual([...m.keys()], ["b", "c"]);
	touchBounded(m, "b", 2, 2);
	touchBounded(m, "d", 3, 2);
	assert.deepEqual([...m.keys()], ["b", "d"], "a touched key is the newest");
	assert.ok(logSize([ent(1, "text", "t", { text: "x".repeat(1000) })]) >= 1000);
});

test("an app paragraph inside the live bubble is left out with it; one written after the run's end stays", () => {
	withLang("en", () => {
		const inRun = "[lietotne] Vārtejas noteikums: izmaiņa atteikta.";
		const entries: LogEntry[] = [
			ent(1, "text", "text", { text: `Starting.

${inRun}` }),
			call(2, "a", "revit_list_views"),
			res(3, "a", "revit_list_views", "{}"),
			ent(4, "text", "text", { text: "All done here." }),
			ent(5, "run", "done"),
			ent(6, "text", "text", { text: "[lietotne] Fiksē revīziju un pārbauda telpas…" }),
		];
		const notes = (items: WorkItem[]) => items.filter((x): x is Extract<WorkItem, { kind: "note" }> => x.kind === "note" && x.tag === "app").map((x) => x.title);
		assert.equal(notes(buildWorkView(entries).items).length, 2, "without a bubble both are shown");
		const live = buildWorkView(entries, { suppressAnswer: { text: `Starting.

${inRun}

All done here.` } }).items;
		assert.deepEqual(notes(live), ["Fiksē revīziju un pārbauda telpas…"]);
	});
});

test("a plan call cut off by the end of the run is stopped, not done", () => {
	const plan = call(1, "p", "update_plan", JSON.stringify({ steps: [{ state: "doing", text: "Place beams" }, { state: "todo", text: "Check" }] }));
	const find = (items: WorkItem[]) => items.find((x): x is Extract<WorkItem, { kind: "plan" }> => x.kind === "plan");
	const ended = find(buildWorkView([plan, ent(2, "error", "aborted", { text: "aborted" })]).items);
	assert.equal(ended?.running, false);
	assert.equal(ended?.stopped, true);
	const live = find(buildWorkView([plan], { runEnded: false }).items);
	assert.equal(live?.running, true);
	assert.equal(live?.stopped, undefined);
});

test("a log that can still grow is not kept; the kept logs are bounded in their total weight", () => {
	assert.equal(logIsFinal([ent(1, "text", "t", { text: "done" })]), true);
	assert.equal(logIsFinal([ent(1, "text", "t", { text: "[lietotne] Fiksē revīziju…", open: true })]), false);
	const m = new Map<string, { size: number }>([["a", { size: 4 }], ["b", { size: 4 }], ["c", { size: 4 }]]);
	trimToTotal(m, 9);
	assert.deepEqual([...m.keys()], ["b", "c"], "the oldest goes first");
	trimToTotal(m, 100);
	assert.equal(m.size, 2);
});

// ---- Optional intent parameter on code tools ----

test("revit_family_inspect and revit_family_edit accept optional intent without forwarding to family_code_sandboxed", () => {
	for (const t of revitFamilyTools) {
		assert.ok("intent" in t.input);
	}
	const args = familyCallArgs(
		"revit_family_edit",
		{ source: "model", familyName: "BD_Door", code: "return 1;", intent: "Add width parameter" } as never,
		"C:\\proj\\work\\families",
	);
	assert.equal("intent" in args, false);
	assert.equal(args.familyName, "BD_Door");
});

test("connectMcpTools adds optional intent to send_code_to_revit schema and strips it before calling external MCP server", async () => {
	const d = tmp("mcp-intent-");
	const serverScript = join(d, "fake-mcp.mjs");
	const callsFile = join(d, "calls.json");
	const mcpUrl = pathToFileURL(join(process.cwd(), "node_modules/@modelcontextprotocol/sdk/dist/esm/server/mcp.js")).href;
	const stdioUrl = pathToFileURL(join(process.cwd(), "node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js")).href;
	const zodUrl = pathToFileURL(join(process.cwd(), "node_modules/zod/index.js")).href;
	writeFileSync(
		serverScript,
		`import { writeFileSync } from "node:fs";
import { McpServer } from ${JSON.stringify(mcpUrl)};
import { StdioServerTransport } from ${JSON.stringify(stdioUrl)};
import { z } from ${JSON.stringify(zodUrl)};
const srv = new McpServer({ name: "fake-revit", version: "1.0.0" });
srv.registerTool("send_code_to_revit", { inputSchema: { code: z.string(), transactionMode: z.enum(["auto","none"]).optional() } }, async (args) => {
  writeFileSync(${JSON.stringify(callsFile)}, JSON.stringify(args));
  return { content: [{ type: "text", text: "ok" }] };
});
await srv.connect(new StdioServerTransport());
`,
		"utf8",
	);
	const mcp = await connectMcpTools({ command: process.execPath, args: [serverScript], env: {} });
	try {
		const sc = mcp.tools.find((t) => t.name === "send_code_to_revit");
		assert.ok(sc);
		const props = (sc.parameters as unknown as { properties: Record<string, unknown> }).properties;
		assert.ok("intent" in props);
		await sc.execute("c1", { code: "return 1;", transactionMode: "none", intent: "Count beams" });
		const sent = JSON.parse(readFileSync(callsFile, "utf8")) as Record<string, unknown>;
		assert.equal("intent" in sent, false);
		assert.equal(sent.code, "return 1;");
	} finally {
		await mcp.close();
	}
});

test("activityToWorkItems fallback handles Activity lines cleanly", () => {
	withLang("en", () => {
		const acts: Activity[] = [
			{ run: "r1", project: "p1", who: "agent", at: new Date().toISOString(), kind: "thinking", text: "Checking", status: "ok" },
			{ run: "r1", project: "p1", who: "agent", at: new Date().toISOString(), kind: "tool", tool: "read", text: "Skatās avotu sarakstu", status: "ok" },
		];
		const items = activityToWorkItems(acts);
		assert.equal(items.length, 2);
		assert.equal(items[0]!.kind, "thinking");
		assert.equal(items[1]!.kind, "action");
		if (items[1]!.kind === "action") {
			assert.equal(items[1]!.label, "List sources");
			assert.equal(LV_DIACRITICS.test(items[1]!.label), false);
		}
	});
});
