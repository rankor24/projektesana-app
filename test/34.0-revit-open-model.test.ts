// 34.0 Working in the model the user has open (2.34.0). Boris, 2026-12-03: an agent detached his central to make a _WORK copy and changed that instead;
// "sometimes I need to work in the central model, just don't save and don't sync, or ask". The gate now asks once for the open model (the card's first line
// revit_open_model), keeps the allow for that document in that Revit session, never saves or syncs it, and names elements another user holds before Revit
// rolls the change back.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { LockRegistry } from "../src/agent/locks.ts";
import { createPiRuntime } from "../src/agent/pi/index.ts";
import type { OpenModelOffer, RevitWorkState } from "../src/agent/session.ts";
import { ThreadRunner } from "../src/agent/thread-runner.ts";
import { autoMayApprove } from "../src/agent/tools/levels.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { ProjectStore } from "../src/core/store.ts";
import { ThreadStore } from "../src/core/threads.ts";
import { elementIdsOf, OpenModelLeases, openModelCardLine, openModelCopyBlock, openModelFile, openModelSaveBlock, ownershipNotice, ownershipRefusal, ownershipUserLine, parseOwnership, readOpenModelFile, revitArgsBlock } from "../src/revit/open-model.ts";
import { toolsSessionRules } from "../src/agent/tools/revit-commands.ts";
import { readFileSync } from "node:fs";
import { makeWorkCopy } from "../src/revit/revision.ts";
import { confirmNotes } from "../src/shared/confirm-text.ts";
import { DEFAULT_SETTINGS, type RunEvent } from "../src/shared/types.ts";
import { tmp } from "./helpers.ts";

const toolCtx = (calls: { name: string; args?: unknown }[]) =>
	({ toolCall: { name: calls[0]!.name, id: "t0", arguments: calls[0]!.args ?? {} }, args: calls[0]!.args ?? {}, assistantMessage: { content: calls.map((c, i) => ({ type: "toolCall", id: `t${i}`, name: c.name, arguments: c.args ?? {} })) } }) as never;

/** A run whose model makes one batch of Revit calls; `work` answers the working-copy check, `allow` is the user's click. */
async function run(work: (ids: string[] | undefined) => RevitWorkState, allow: boolean, calls: { name: string; args?: unknown }[], grant?: { notice: string | null; refusal: string | null }, openModelOn = false) {
	const dir = tmp("open-model-");
	const store = new ThreadStore(join(dir, "th"));
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const spec = { id: "lead", name: "Lead", description: "", prompt: "", tools: [] };
	let result: { block?: boolean; reason?: string } | undefined;
	const asked: { batch: { tool: string; args: unknown }[] }[] = [];
	const granted: { offer: OpenModelOffer; ids: string[] }[] = [];
	const seenIds: (string[] | undefined)[] = [];
	const levels = { create_level: "confirm", operate_element: "confirm", save_document: "confirm", open_document: "confirm", revit_save_copy: "run" } as const;
	const runner = new ThreadRunner({
		runtime: async () => rt,
		settings: () => DEFAULT_SETTINGS,
		toolsServer: () => ({ command: "node", args: [], env: {} }),
		revit: () => ({ command: "node", args: [], env: {}, tools: Object.keys(levels), levels }),
		revitWork: async (_p, _c, ids) => (seenIds.push(ids), work(ids)),
		grantOpenModel: async (_p, offer, ids) => (granted.push({ offer, ids }), grant ?? { notice: null, refusal: null }),
		openModelOn: () => openModelOn,
		ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
		agents: () => [spec],
		runsDir: join(dir, "runs"),
		chatDir: join(dir, "chat"),
		emit: () => undefined,
		threads: () => store,
		locks: new LockRegistry(),
		runAgent: async (o) => {
			result = (await o.beforeToolCall?.(toolCtx(calls), new AbortController().signal)) as typeof result;
			o.onEvent({ type: "done", text: "." });
		},
	});
	const thread = store.create({ projectId: "BD424", agent: "lead", title: "t", startedBy: "user" });
	const events: RunEvent[] = [];
	await runner.run({ runId: "r1", thread, spec: null, text: "pārdēvē telpas", focus: [], files: { images: [], text: "", refs: [] }, wave: "w", signal: new AbortController().signal, emit: (e) => void events.push(e), ask: async (q) => (asked.push(q as never), allow) });
	return { result, asked, granted, events, seenIds };
}

const central: RevitWorkState = { ok: false, title: "DUN8_M3_AR_00002", path: "C:\\Revit\\DUN8_M3_AR_00002_B30.rvt", pid: 4242, workshared: true, canOpen: true };

test("an open model that is not a working copy: the card asks for it first (revit_open_model), and an allow is granted for that document and Revit session", async () => {
	const r = await run(() => central, true, [{ name: "operate_element", args: { elementIds: [101, "102"] } }]);
	assert.equal(r.result, undefined, "the batch runs after the allow");
	assert.equal(r.asked.length, 1);
	assert.equal(r.asked[0]!.batch[0]!.tool, "revit_open_model");
	assert.equal(r.asked[0]!.batch[1]!.tool, "operate_element", "the batch itself is on the same card");
	assert.deepEqual(r.granted, [{ offer: { title: "DUN8_M3_AR_00002", path: central.path, pid: 4242, workshared: true }, ids: ["101", "102"] }]);
	assert.deepEqual(r.seenIds[0], ["101", "102"], "the check is given the batch's element ids");
	assert.ok(r.events.some((e) => e.type === "notice" && e.topic === "open-model" && /atvērtajā modelī «DUN8_M3_AR_00002».*nesaglabā un nesinhronizē/.test(e.text)), "the chat says where the agent works and that nothing is saved");
});

test("the user says no on the card: the user's refusal, nothing granted", async () => {
	const r = await run(() => central, false, [{ name: "operate_element", args: { elementId: 7 } }]);
	assert.match(r.result?.reason ?? "", /^Lietotājs šo partiju noraidīja/);
	assert.equal(r.granted.length, 0);
});

test("the allow comes back with elements another user holds: the batch is refused with the names, not run into Revit's rollback", async () => {
	const r = await run(() => central, true, [{ name: "operate_element", args: { elementIds: [101] } }], { notice: "B30 — 34 (Rooms 34)", refusal: "Revit izmaiņa NAV izpildīta ... B30" });
	assert.equal(r.result?.block, true);
	assert.match(r.result?.reason ?? "", /B30/);
	assert.ok(r.events.some((e) => e.type === "notice" && /B30 — 34/.test(e.text)), "what others hold is said in the chat");
});

test("on the allowed open model: no card for a change, save_document refused whatever the click, ownership refused before the batch", async () => {
	const open: RevitWorkState = { ok: true, open: true, title: "DUN8", path: "C:\\x.rvt", pid: 1, workshared: true };
	const change = await run(() => open, false, [{ name: "operate_element", args: { elementIds: [5] } }]);
	assert.equal(change.result, undefined, "runs with no click, like the working copy");
	assert.equal(change.asked.length, 0);
	const save = await run(() => open, true, [{ name: "save_document" }]);
	assert.equal(save.result?.block, true);
	assert.match(save.result?.reason ?? "", /NENORAIDĪJA.*save_document/);
	assert.equal(save.asked.length, 0);
	const owned = await run(() => ({ ...open, ownership: parseOwnership({ workshared: true, blocked: [{ id: "5", owner: "B30", category: "Rooms", name: "Kabinets", reason: "owned" }], others: [] }) }), true, [{ name: "operate_element", args: { elementIds: [5] } }]);
	assert.equal(owned.result?.block, true);
	assert.match(owned.result?.reason ?? "", /B30.*5 Rooms «Kabinets»/);
	assert.match(owned.result?.reason ?? "", /Relinquish/);
	assert.ok(owned.events.some((e) => e.type === "notice" && /B30: 1.*Relinquish All Mine/.test(e.text)), "the user is told whose elements and how to free them, not only the agent");
});

test("revit_save_copy (a run tool, never in the card) is refused while the open-model permission is on, and runs as before when it is off", async () => {
	const open: RevitWorkState = { ok: true, open: true, title: "DUN8", path: "C:/x.rvt", pid: 1, workshared: false };
	const on = await run(() => open, true, [{ name: "revit_save_copy" }], undefined, true);
	assert.equal(on.result?.block, true);
	assert.match(on.result?.reason ?? "", /revit_save_copy nav atļauts/);
	const off = await run(() => open, true, [{ name: "revit_save_copy" }], undefined, false);
	assert.equal(off.result, undefined);
	assert.equal(openModelCopyBlock("revit__revit_save_copy", true)?.startsWith("revit_save_copy"), true);
	assert.equal(openModelCopyBlock("save_document", true), null);
});

test("the permission reaches the tools server (another process) through open-models.json: its revit_* tools pick the open model's Revit session", () => {
	const appDir = tmp("om-app-");
	const file = openModelFile(appDir);
	const l = new OpenModelLeases(() => undefined, file);
	assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), [], "written empty at the start: nothing outlives the app");
	l.grant({ projectId: "BD424", path: "C:/M/A_B30.rvt", title: "A", pid: 10, workshared: true });
	assert.ok(readOpenModelFile(file, "BD424", "c:/m/a_b30.rvt"));
	assert.ok(!readOpenModelFile(file, "BD999", "C:/M/A_B30.rvt"));
	const rules = toolsSessionRules({ PROJEKTESANA_APP: appDir, PROJEKTESANA_PROJECT: "BD424", PROJEKTESANA_PROJECTS: tmp() });
	assert.ok(rules.isWork("C:/M/A_B30.rvt"));
	l.revoke("BD424");
	assert.ok(!rules.isWork("C:/M/A_B30.rvt"), "✕ reaches it too");
	assert.ok(!readOpenModelFile(join(appDir, "nav.json"), "BD424", "C:/x.rvt"), "no file: no");
});

test("an agent's app_confirm revit.workCopy (Save As of the open model) is never answered by Auto mode", () => {
	assert.equal(autoMayApprove([{ tool: "app_confirm", args: { call: "revit.workCopy", args: ["BD424"] } }]), false);
	const n = confirmNotes(JSON.stringify([{ tool: "app_confirm", args: { call: "revit.workCopy" } }]));
	assert.match(n[0]?.text ?? "", /atdala no centrālā/);
});

test("a save in the batch on a model not yet allowed: refused at once, no card for something that cannot run", async () => {
	const r = await run(() => central, true, [{ name: "save_document" }, { name: "operate_element" }]);
	assert.equal(r.result?.block, true);
	assert.equal(r.asked.length, 0);
});

test("a check with no offer (an older main, a family document) still refuses as before", async () => {
	const r = await run(() => ({ ok: false, title: "XY_AR" }), true, [{ name: "create_level" }]);
	assert.match(r.result?.reason ?? "", /NENORAIDĪJA/);
	assert.equal(r.asked.length, 0);
});

test("hard refusals by arguments, on every model: detach, the central itself, sync, Save As, other documents; a plain save passes", () => {
	assert.match(revitArgsBlock("open_document", { path: "C:\\c.rvt", detach: "preserve_worksets" }) ?? "", /detach/);
	assert.match(revitArgsBlock("revit__open_document", { path: "C:\\c.rvt", detach: "discard_worksets" }) ?? "", /detach/, "with the server's prefix");
	assert.match(revitArgsBlock("open_document", { path: "C:\\c.rvt", openCentralDirectly: true }) ?? "", /centrālajam/);
	assert.equal(revitArgsBlock("open_document", { path: "C:\\c.rvt", detach: "none" }), null);
	assert.match(revitArgsBlock("save_document", { syncWithCentral: true }) ?? "", /Synchronize/);
	assert.match(revitArgsBlock("save_document", { saveAsPath: "C:\\a.rvt" }) ?? "", /Save As/);
	assert.match(revitArgsBlock("save_document", { target: "all_modified" }) ?? "", /aktīvo/);
	assert.equal(revitArgsBlock("save_document", {}), null);
	assert.equal(revitArgsBlock("save_document", { target: "active" }), null);
	assert.equal(revitArgsBlock("operate_element", { syncWithCentral: true }), null, "only the document tools");
	assert.equal(openModelSaveBlock([{ tool: "operate_element" }]), null);
	assert.match(openModelSaveBlock([{ tool: "revit__save_document" }]) ?? "", /save_document/);
});

test("element ids from the keys that name changed elements, numbers or digit strings, nested", () => {
	assert.deepEqual(elementIdsOf([{ args: { elementIds: [1, "2", "x", 0] } }, { args: { data: { roomId: 33, name: "12" }, id: "44" } }]).sort(), ["1", "2", "33", "44"]);
	assert.deepEqual(elementIdsOf([{ args: { levelId: 5, typeId: 6, viewId: 7, tagTypeId: 8, familyId: 9 } }]), [], "references a call places by, not elements it changes (2.34.0 review)");
	assert.deepEqual(elementIdsOf([{ args: { code: "var x = 1;" } }]), []);
});

test("the permission: one per project, for the document and Revit session it was given in; ✕ and a closed Revit end it", () => {
	let changed = 0;
	const l = new OpenModelLeases(() => changed++);
	l.grant({ projectId: "BD424", path: "C:\\M\\A_B30.rvt", title: "A", pid: 10, workshared: true });
	assert.ok(l.covers("BD424", { path: "c:/m/a_b30.rvt", title: "A" }, 10), "path compare ignores case and slashes");
	assert.ok(l.covers("BD424", { path: "C:\\M\\A_B30.rvt", title: "A" }, null), "an unknown pid does not rule it out");
	assert.ok(!l.covers("BD424", { path: "C:\\M\\A_B30.rvt", title: "A" }, 11), "another Revit session: not covered");
	assert.ok(!l.covers("BD424", { path: "C:\\M\\Other.rvt", title: "Other" }, 10), "another document: not covered");
	assert.ok(!l.covers("BD999", { path: "C:\\M\\A_B30.rvt", title: "A" }, 10), "another project: not covered");
	assert.ok(l.coversPath("BD424", "C:\\M\\A_B30.rvt"));
	l.grant({ projectId: "BD500", path: "", title: "Detached", pid: 20, workshared: false });
	assert.ok(l.covers("BD500", { path: "", title: "Detached" }, 20), "a model never saved is known by its title");
	l.prune((pid) => pid === 10);
	assert.deepEqual(l.list().map((x) => x.projectId), ["BD424"], "Revit 20 closed: its permission is gone");
	assert.ok(l.revoke("BD424"));
	assert.equal(l.list().length, 0);
	assert.equal(changed, 4, "grant, grant, prune, revoke each tell the window");
});

test("Auto mode never answers the open-model card, and the card says in plain words what is allowed", () => {
	const line = openModelCardLine({ title: "DUN8", path: "C:\\x.rvt", pid: 1, workshared: true });
	assert.equal(autoMayApprove([line, { tool: "operate_element", args: {} }]), false);
	assert.equal(autoMayApprove([{ tool: "operate_element", args: {} }]), true);
	const notes = confirmNotes(JSON.stringify([line]));
	assert.equal(notes.length, 2);
	assert.match(notes[0]!.text, /NEsaglabā un NEsinhronizē/);
	assert.equal(notes[0]!.vars.model, "DUN8");
	assert.match(notes[1]!.text, /koplietojams/);
});

test("ownership texts: who holds what, and what the user does about it", () => {
	const o = parseOwnership({ workshared: true, blocked: [{ id: "9", owner: "", category: "Walls", name: "W", reason: "reload" }], others: [{ owner: "B30", count: 34, categories: ["Rooms 30", "Walls 4"] }] });
	assert.match(ownershipRefusal(o) ?? "", /Reload Latest/);
	assert.match(ownershipNotice(o) ?? "", /ir aizņēmušies citi lietotāji: B30 — 34 \(Rooms 30, Walls 4\)/);
	assert.match(ownershipNotice(o) ?? "", /Relinquish All Mine/);
	assert.match(ownershipUserLine(o) ?? "", /Reload Latest/);
	assert.equal(ownershipUserLine(parseOwnership({ workshared: true, blocked: [], others: [] })), null);
	assert.equal(ownershipNotice(parseOwnership({ workshared: false })), null);
	assert.equal(ownershipRefusal(parseOwnership({ workshared: true, blocked: [], others: [] })), null);
});

test("an agent never makes a working copy of a workshared model; the user's click still can", async () => {
	const projectsDir = tmp();
	const store = ProjectStore.open(projectsDir, { id: "BD424", name: "BD424", root: tmp(), createdAt: "2026-12-03T00:00:00Z" });
	const envelope = (nonce: string, value: unknown) => `Code execution successful!\nResult: ${JSON.stringify({ success: true, result: JSON.stringify({ nonce, value }), errorMessage: "" })}`;
	const saved: string[] = [];
	const r = {
		call: async (_t: string, a: Record<string, unknown> = {}) => {
			const p = a.parameters as string[];
			const nonce = p.at(-1)!;
			if (String(a.code).includes("document.SaveAs")) return (saved.push(p[0]!), envelope(nonce, p[0]));
			return envelope(nonce, { title: "DUN8_M3_AR_00002", path: "C:\\Revit\\DUN8_M3_AR_00002_B30.rvt", version: "2026", view: "L1", viewId: "1", isFamily: false, isWorkshared: true });
		},
	};
	await assert.rejects(makeWorkCopy(store, r, "agent"), /koplietojams.*neveido/);
	assert.equal(saved.length, 0);
	await makeWorkCopy(store, r, "user");
	assert.equal(saved.length, 1, "the user's Versijas → Revit → Darba kopija is unchanged");
});

test("the rules tell the agent not to copy or detach a workshared model and that the open model is never saved", () => {
	assert.match(REVIT_RULES, /darba kopiju NEVEIDO un modeli NEATDALI/);
	assert.match(REVIT_RULES, /nekad nesaglabā un nesinhronizē/);
	assert.doesNotMatch(REVIT_RULES, /Rakstīt lietotne ļauj tikai darba kopijā\./);
});
