// Tests for src/shared/work-view.ts (describeAction, classifyError, buildWorkItems, describeBatch, the app notice pills),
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
import { activityToWorkItems, buildWorkItems, classifyError, describeAction, describeBatch, noticePill, noticeTopic, splitNoticeParts } from "../src/shared/work-view.ts";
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

		// the open model named twice in a row (an old log's "[lietotne]" text): one Revit pill, the agent's words after it a row of their own
		const notices = items.filter((x): x is Extract<WorkItem, { kind: "notice" }> => x.kind === "notice");
		assert.equal(notices.length, 1);
		assert.equal(notices[0]!.tag, "revit");
		assert.equal(notices[0]!.title, "Aģents strādā atvērtajā modelī <M1>.");
		assert.ok(items.find((x) => x.kind === "text" && x.text === "Done."));
		// Trailing error preserved
		assert.ok(items.find((x) => x.kind === "error"));
	});
});

// ---- describeBatch & the app notice pills ----

test("describeBatch and splitNoticeParts work cleanly", () => {
	withLang("en", () => {
		const b = describeBatch("revit_open_model, send_code_to_revit", '{"intent":"Place 4 beams"}');
		assert.equal(b.items.length, 2);
		assert.match(b.summary, /Place 4 beams/);

		const parts = splitNoticeParts("[Lietotne] Aģents strādā atvērtajā modelī <AR_MODEL>.\n\nStarted working.");
		assert.deepEqual(parts, [
			{ kind: "notice", text: "Aģents strādā atvērtajā modelī <AR_MODEL>." },
			{ kind: "text", text: "Started working." },
		]);
		// a notice glued to the words before it (no line break) is still cut out; text with none is one part; empty text none
		assert.deepEqual(splitNoticeParts("Columns moved.[lietotne] Revit rāda logu «A.rvt». Aizvērts.\nCreating ceilings now."), [
			{ kind: "text", text: "Columns moved." },
			{ kind: "notice", text: "Revit rāda logu «A.rvt». Aizvērts." },
			{ kind: "text", text: "Creating ceilings now." },
		]);
		assert.deepEqual(splitNoticeParts("Just words."), [{ kind: "text", text: "Just words." }]);
		assert.deepEqual(splitNoticeParts(""), []);
	});
});

test("noticePill: Revit for Revit and the open model, Lietotne for the rest; one sentence, the whole text when it says more", () => {
	assert.equal(noticeTopic("[lietotne] Revit rāda logu «X»: ok."), "revit");
	assert.equal(noticeTopic("Aģents strādā atvērtajā modelī «M» (ne darba kopijā)."), "open-model");
	assert.equal(noticeTopic("Atkārto ar Codex (rezerve)."), "app");
	// a dot inside «…» (a file name) does not end the sentence
	const p = noticePill("Revit rāda logu «Project Not Saved Recently»: You have not saved your project recently. Aizvērts ar Close.");
	assert.deepEqual(p, {
		tag: "revit",
		title: "Revit rāda logu «Project Not Saved Recently»: You have not saved your project recently.",
		text: "Revit rāda logu «Project Not Saved Recently»: You have not saved your project recently. Aizvērts ar Close.",
	});
	assert.deepEqual(noticePill("Aģents strādā atvērtajā modelī «a.b.rvt». Lietotne to nesaglabā.", "open-model").title, "Aģents strādā atvērtajā modelī «a.b.rvt».");
	assert.deepEqual(noticePill("Atkārto ar Codex (rezerve).", "app"), { tag: "app", title: "Atkārto ar Codex (rezerve)." });
});

test("buildWorkItems: the agent's messages and the app's notices are rows in the order they happened, each with its time", () => {
	const t0 = 1_700_000_000_000;
	const entries: LogEntry[] = [
		{ n: 1, at: t0, kind: "text", title: "text", text: "Columns moved to grid A." },
		{ n: 2, at: t0 + 10, kind: "note", title: "Revit rāda logu «Project Not Saved Recently»", name: "notice:revit", text: "Revit rāda logu «Project Not Saved Recently»: You have not saved your project recently. Aizvērts ar Close." },
		{ n: 3, at: t0 + 20, kind: "tool", id: "c1", name: "create_ceiling", title: "create_ceiling", text: '{"data":[{"level":"L1"}]}' },
		{ n: 4, at: t0 + 30, kind: "result", id: "c1", name: "create_ceiling", title: "create_ceiling", text: "ok", ok: true, ms: 200 },
		{ n: 5, at: t0 + 40, kind: "note", title: "Atkārto ar Codex (rezerve).", name: "notice:app", text: "Atkārto ar Codex (rezerve)." },
		{ n: 6, at: t0 + 50, kind: "text", title: "text", text: "Creating ceilings now." },
		{ n: 7, at: t0 + 60, kind: "note", title: "Aģents strādā atvērtajā modelī «M»", name: "notice:open-model", text: "Aģents strādā atvērtajā modelī «M» (ne darba kopijā). Lietotne to nesaglabā." },
		{ n: 8, at: t0 + 70, kind: "note", title: "Aģents strādā atvērtajā modelī «M»", name: "notice:open-model", text: "Aģents strādā atvērtajā modelī «M» (ne darba kopijā). Lietotne to nesaglabā." },
		{ n: 9, at: t0 + 80, kind: "text", title: "text", text: "Done." },
	];
	const items = buildWorkItems(entries);
	assert.deepEqual(
		items.map((x) => (x.kind === "notice" ? `notice:${x.tag}` : x.kind)),
		["text", "notice:revit", "action", "notice:app", "text", "notice:revit", "text"],
	);
	const revit = items[1] as Extract<WorkItem, { kind: "notice" }>;
	assert.equal(revit.title, "Revit rāda logu «Project Not Saved Recently»: You have not saved your project recently.");
	assert.equal(revit.at, t0 + 10);
	assert.deepEqual(
		items.filter((x) => x.kind === "text").map((x) => x.at),
		[t0, t0 + 50, t0 + 80],
	);
});

test("activityToWorkItems: the app's notice lines are pills (Revit kind → Revit, other → Lietotne)", () => {
	const at = new Date(1_700_000_000_000).toISOString();
	const lines = [
		{ id: "1", at, run: "r", kind: "note", text: "Revit rāda logu «X». Aizvērts.", tool: "revit" },
		{ id: "2", at, run: "r", kind: "note", text: "Atkārto ar Codex (rezerve).", tool: "other" },
		{ id: "3", at, run: "r", kind: "note", text: "Pārbaude 1/2", tool: "check", step: "check-1" },
	] as unknown as Activity[];
	const items = activityToWorkItems(lines);
	assert.deepEqual(
		items.map((x) => (x.kind === "notice" ? `${x.tag}:${x.title}` : x.kind)),
		["revit:Revit rāda logu «X».", "app:Atkārto ar Codex (rezerve)."],
	);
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
