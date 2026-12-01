// 27.1 Revit popups, 2026-12-01: Revit's error window ("Error - cannot be ignored") is cancelled, and the run's agent has full computer use on Revit's popups
// (popup_look, popup_press, popup_click, popup_key, popup_type, popup_wait) under the same rules as the screen helper: a click is decided on the control really under
// the point, one answer per popup for the whole run, only popups of the run's own Revit session that opened while its call waited, drop-down lists, typing, and the
// user's ruling on missing links when the agent opens its working copy.
// Pure: invented popups and a fake screen. No window is opened, no mouse moved, no key pressed, no PowerShell started, no Revit.
// Not covered here (needs a live Revit on the PC): the add-in's DialogGuard, resources/revit-screen.ps1 itself, and a real click.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { dialogTools, newPopupShared, POPUP_TOOLS, popupAgentTools, type DialogAgentDeps } from "../src/agent/dialog-agent.ts";
import { agentPopupTools, DialogWatch, popupKit, PopupOwners } from "../src/agent/dialog-watch.ts";
import { MAIN_TOOL_LEVELS } from "../src/agent/subagents.ts";
import { opensWorkCopy } from "../src/agent/thread-runner.ts";
import { generalTools } from "../src/agent/tools/general.ts";
import { revitShellBlock } from "../src/agent/tools/levels.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { assess, decide, missingLinksPopup, revitErrorWindow, revitWarningsOnly, type DialogLogLine, type DialogWindow, type PolicyContext, type Probe } from "../src/revit/dialog-policy.ts";
import { normalizePopup, RevitScreen } from "../src/revit/screen.ts";
import { pickSession } from "../src/revit/target.ts";
import { tmp } from "./helpers.ts";

const ctx: PolicyContext = { own: (p) => p.toLowerCase().startsWith("c:\\data\\") };

type B = string | { name: string; enabled: boolean };
function popup(over: Partial<Omit<DialogWindow, "buttons">> & { buttons?: B[] } = {}): DialogWindow {
	const list = over.buttons ?? ["OK"];
	return {
		hwnd: 100,
		pid: 7,
		title: "Revit",
		className: "#32770",
		rect: { left: 400, top: 300, right: 800, bottom: 500 },
		text: "Highlighted elements overlap.",
		checkboxes: [],
		edits: 0,
		...over,
		buttons: list.map((b, i) => {
			const { name, enabled } = typeof b === "string" ? { name: b, enabled: undefined } : b;
			return { name, id: String(i), rect: { left: 420 + i * 70, top: 450, right: 480 + i * 70, bottom: 480 }, ...(enabled === undefined ? {} : { enabled }) };
		}),
	};
}
const centre = (d: DialogWindow, i: number) => ({ x: (d.buttons[i].rect!.left + d.buttons[i].rect!.right) / 2, y: (d.buttons[i].rect!.top + d.buttons[i].rect!.bottom) / 2 });
const at = (controlType: string, name = "", where: Probe["where"] = "popup", enabled = true): Probe => ({ where, controlType, name, enabled });

// The window of 2026-12-01 as the screen read it: the heading "Error - cannot be ignored" was only in the picture, OK greyed out
const stairs = () => popup({ title: "Autodesk Revit 2026", text: "Can't make stairs", buttons: [{ name: "OK", enabled: false }, "Cancel", "Show", "More Info", "Expand >>"] });

// ---- the rules (pure) ------------------------------------------------------------------------------------------------------------

test("Revit's error window is known by its greyed-out OK even when its heading was not read; only Cancel, once", () => {
	const d = stairs();
	assert.equal(revitWarningsOnly(d), false);
	assert.equal(revitErrorWindow(d), true);
	const a = assess(d, ctx);
	assert.equal(a.person, false);
	assert.equal(a.errorWindow, true);
	assert.deepEqual(a.allowed, ["cancel"]);
	assert.equal(decide(d, { type: "press", name: "Cancel" }, ctx).ok, true);
	const ok = decide(d, { type: "press", name: "OK" }, ctx);
	assert.equal(ok.ok, false);
	assert.match(ok.ok ? "" : ok.reason, /greyed out/);
	assert.equal(decide(d, { type: "press", name: "Show" }, ctx).ok, false);
	assert.equal(decide(d, { type: "key", key: "Escape" }, ctx).ok, true);
});

test("the error window from its heading, its counts line or its Delete Element(s) button; the warnings window stays the user's", () => {
	const heading = popup({ title: "Error - cannot be ignored", text: "Can't keep elements joined.", buttons: ["OK", "Cancel", "Show", "Expand >>"] });
	assert.equal(assess(heading, ctx).errorWindow, true);
	const counts = popup({ text: "1 Error, 0 Warnings\nConstraints are not satisfied", buttons: ["OK", "Cancel", "Show", "Expand >>"] });
	assert.equal(assess(counts, ctx).errorWindow, true);
	const del = popup({ text: "Wall is shorter than minimum height", buttons: ["Delete Element(s)", "OK", "Cancel", "Show", "Expand >>"] });
	assert.equal(assess(del, ctx).errorWindow, true);
	assert.equal(decide(del, { type: "press", name: "Delete Element(s)" }, ctx).ok, false);
	assert.equal(decide(del, { type: "press", name: "Cancel" }, ctx).ok, true);
	// warnings only, OK pressable: never pressed from outside (the crash of 2026-11-27)
	const warn = popup({ text: "Room is not in a properly enclosed region", buttons: [{ name: "OK", enabled: true }, "Cancel", "Show", "Expand >>"] });
	assert.equal(assess(warn, ctx).warningsOnly, true);
	assert.equal(assess(warn, ctx).person, true);
	assert.equal(decide(warn, { type: "press", name: "Cancel" }, ctx).ok, false);
	// a plain popup is no failures window at all
	assert.equal(revitErrorWindow(popup({ text: "Error opening the file", buttons: ["OK"] })), false);
});

test("a greyed-out button of any popup is never pressed; the screen script's enabled flag is kept", () => {
	const d = popup({ buttons: [{ name: "Retry", enabled: false }, "Cancel"] });
	assert.equal(decide(d, { type: "press", name: "Retry" }, ctx).ok, false);
	const raw = normalizePopup({ hwnd: 1, pid: 2, rect: { left: 0, top: 0, right: 10, bottom: 10 }, buttons: [{ name: "OK", rect: null, enabled: false }, { name: "Cancel", rect: null }] });
	assert.equal(raw.buttons[0].enabled, false);
	assert.equal("enabled" in raw.buttons[1], false);
});

test("review 3: with no buttons read, a click is decided on the control found under the point; the model's word counts for nothing", () => {
	const d = popup({ text: "Revit could not complete the action.", buttons: [] });
	// no probe and no button read there: refused (no "the model says it is Cancel")
	assert.equal(decide(d, { type: "click", x: 500, y: 460 }, ctx).ok, false);
	const cancel = decide(d, { type: "click", x: 500, y: 460, probe: at("Button", "Cancel") }, ctx);
	assert.equal(cancel.ok && cancel.kind, "cancel");
	assert.equal(decide(d, { type: "click", x: 500, y: 460, probe: at("Button", "Delete") }, ctx).ok, false);
	assert.equal(decide(d, { type: "click", x: 50, y: 60, probe: at("", "", "other") }, ctx).ok, false, "outside the popup");
	// a drawn control that shows as a pane or a custom control: unknown, not clicked
	assert.equal(decide(d, { type: "click", x: 500, y: 460, probe: at("Custom", "Cancel") }, ctx).ok, false);
});

test("review 8: Enter, Space, Alt+letter, editing keys and typing follow the data-loss and originals rules", () => {
	const plain = popup({ text: "New view name", edits: 1, buttons: ["OK", "Cancel"] });
	assert.equal(decide(plain, { type: "type", text: "Stāvs 1" }, ctx).ok, true);
	assert.equal(decide(plain, { type: "key", key: "Backspace" }, ctx).ok, true);
	assert.equal(decide(plain, { type: "key", key: "Enter" }, ctx).ok, true);
	const cases: [string, DialogWindow][] = [
		["data loss", popup({ text: "This will delete 3 elements.", edits: 1, buttons: ["OK", "Cancel"] })],
		["an original model", popup({ text: "B:\\Projects\\House.rvt is read-only. Name a copy:", edits: 1, buttons: ["OK", "Cancel"] })],
		["a save question", popup({ text: "Do you want to save changes to House?", edits: 1, buttons: ["Yes", "No", "Cancel"] })],
		["the error window", stairs()],
	];
	for (const [why, d] of cases) {
		for (const key of ["Enter", "Space", "Alt+O", "Delete", "Backspace"]) assert.equal(decide(d, { type: "key", key }, ctx).ok, false, `${why}: ${key}`);
		assert.equal(decide(d, { type: "type", text: "x" }, ctx).ok, false, `${why}: typing`);
		assert.equal(decide(d, { type: "click", x: 600, y: 350, probe: at("Edit") }, ctx).ok, false, `${why}: a click into a field`);
		assert.equal(decide(d, { type: "click", x: 600, y: 520, probe: at("ListItem", "Level 2", "dropdown") }, ctx).ok, false, `${why}: a list item`);
		// Escape (the popup's own Cancel) stays allowed everywhere but a person's window
		assert.equal(decide(d, { type: "key", key: "Escape" }, ctx).ok, true, `${why}: Escape`);
	}
	// a password or sign-in window: nothing typed, not even Escape
	const pw = popup({ title: "Autodesk sign in", text: "Password", edits: 2, buttons: ["Sign In", "Cancel"] });
	assert.equal(decide(pw, { type: "type", text: "x" }, ctx).ok, false);
	assert.equal(decide(pw, { type: "key", key: "Escape" }, ctx).ok, false);
	// Enter on a plain popup with a button the app does not know, a save button or none read: it could press that one
	assert.equal(decide(popup({ buttons: ["Help", "OK"] }), { type: "key", key: "Enter" }, ctx).ok, false);
	assert.equal(decide(popup({ buttons: ["Save", "Cancel"] }), { type: "key", key: "Enter" }, ctx).ok, false);
	assert.equal(decide(popup({ buttons: [] }), { type: "key", key: "Enter" }, ctx).ok, false);
	// a greyed-out unknown button cannot be pressed by Enter, so it does not count
	assert.equal(decide(popup({ buttons: [{ name: "Help", enabled: false }, "OK"] }), { type: "key", key: "Enter" }, ctx).ok, true);
	// typed text: one line, 1 to 500 characters
	assert.equal(decide(plain, { type: "type", text: "a\nb" }, ctx).ok, false);
	assert.equal(decide(plain, { type: "type", text: "x".repeat(501) }, ctx).ok, false);
});

test("review 1: drop-down lists: open with Alt+Down or F4, pick an item by click or Enter, close with Escape; a click beside an open list is refused", () => {
	const d = popup({ text: "Choose the level", edits: 1, buttons: ["OK", "Cancel"] });
	assert.equal(decide(d, { type: "key", key: "Alt+Down" }, ctx).ok, true);
	assert.equal(decide(d, { type: "key", key: "F4" }, ctx).ok, true);
	assert.equal(decide(d, { type: "key", key: "Down" }, ctx).ok, true);
	// the open list hangs outside the popup: the probe says "dropdown"
	const item = decide(d, { type: "click", x: 600, y: 540, probe: { ...at("ListItem", "Level 2", "dropdown"), listOpen: true }, listOpen: true }, ctx);
	assert.equal(item.ok && item.kind, "unknown", "picking an item answers nothing");
	// with the list open, Enter picks the item and Escape closes the list: neither is the popup's answer
	const enter = decide(d, { type: "key", key: "Enter", listOpen: true }, ctx);
	assert.equal(enter.ok && enter.kind, "unknown");
	const esc = decide(d, { type: "key", key: "Escape", listOpen: true }, ctx);
	assert.equal(esc.ok && esc.kind, "unknown");
	// a click on OK while the list is open would only close the list (and count as the popup's one answer): refused
	assert.equal(decide(d, { type: "click", ...centre(d, 0), probe: at("Button", "OK"), listOpen: true }, ctx).ok, false);
	// list closed: Enter is an answer again
	const answer = decide(d, { type: "key", key: "Enter", listOpen: false }, ctx);
	assert.equal(answer.ok && answer.kind, "ok");
	// on a popup that names an original model, the list's Enter changes the field: refused
	const orig = popup({ text: "Link B:\\Projects\\House.rvt as", edits: 1, buttons: ["OK", "Cancel"] });
	assert.equal(decide(orig, { type: "key", key: "Enter", listOpen: true }, ctx).ok, false);
});

test("a double click on a list item may press the popup's default button: held to Enter's rules and counted as an answer", () => {
	const d = popup({ text: "Select a view", buttons: ["OK", "Cancel"] });
	const dbl = decide(d, { type: "click", x: 600, y: 380, double: true, probe: at("ListItem", "Level 1") }, ctx);
	assert.equal(dbl.ok && dbl.kind, "ok");
	const risky = popup({ text: "Select a view", buttons: ["Delete", "OK", "Cancel"] });
	assert.equal(decide(risky, { type: "click", x: 600, y: 380, double: true, probe: at("ListItem", "Level 1") }, ctx).ok, false);
	// a single click on the item only selects it
	const one = decide(risky, { type: "click", x: 600, y: 380, probe: at("ListItem", "Level 1") }, ctx);
	assert.equal(one.ok && one.kind, "unknown");
});

test("Boris's ruling (2026-12-01): missing links while the agent opens its working copy = «Ignore and continue opening the project», not Cancel", () => {
	const links = popup({
		title: "Unresolved References",
		text: "Revit could not find or read 2 references. What do you want to do?\nB:\\Projects\\House\\AR_Links\\KONS.rvt",
		buttons: ["Open Manage Links to correct the problem", "Ignore and continue opening the project", "Cancel"],
	});
	assert.equal(missingLinksPopup(links), true);
	const work: PolicyContext = { ...ctx, openingWorkCopy: () => true };
	const a = assess(links, work);
	assert.equal(a.missingLinks, true);
	assert.deepEqual(a.allowed, ["ignore", "cancel", "close"]);
	// a link path on B: in the text does not make it an original's question: the links stay as they are
	const ignore = decide(links, { type: "press", name: "Ignore and continue opening the project" }, work);
	assert.equal(ignore.ok && ignore.kind, "ignore");
	assert.equal(decide(links, { type: "click", ...centre(links, 1), probe: at("Button", "Ignore and continue opening the project") }, work).ok, true);
	assert.equal(decide(links, { type: "press", name: "Open Manage Links to correct the problem" }, work).ok, false);
	// nothing typed or picked in it, and Enter could press Manage Links
	assert.equal(decide(links, { type: "key", key: "Enter" }, work).ok, false);
	// not the working copy (an original the user let the agent open): only Cancel or Close, as before
	for (const other of [ctx, { ...ctx, openingWorkCopy: () => false }]) {
		assert.deepEqual(assess(links, other).allowed, ["cancel", "close"]);
		assert.equal(decide(links, { type: "press", name: "Ignore and continue opening the project" }, other).ok, false);
		assert.equal(decide(links, { type: "press", name: "Cancel" }, other).ok, true);
	}
	// another popup's "Ignore" is not this one: no free pass
	assert.equal(missingLinksPopup(popup({ text: "Element is slightly off axis", buttons: ["Ignore", "Cancel"] })), false);
});

test("the run's last open_document: is it the working copy? (the arguments as the tool event carries them)", () => {
	const isWork = (p: string) => /_WORK\.rvt$/i.test(p) && p.toLowerCase().startsWith("c:\\data\\");
	assert.equal(opensWorkCopy(JSON.stringify({ filePath: "C:\\Data\\agent-work\\p1\\House_WORK.rvt" }), isWork), true);
	assert.equal(opensWorkCopy(JSON.stringify({ filePath: "B:\\Projects\\House.rvt" }), isWork), false);
	assert.equal(opensWorkCopy(JSON.stringify({}), isWork), false);
	assert.equal(opensWorkCopy("{not json", isWork), false);
	assert.equal(opensWorkCopy(undefined, isWork), false);
});

// ---- the tools, on a fake screen ---------------------------------------------------------------------------------------------------

function fakeScreen(initial: DialogWindow[]) {
	const s = {
		popupsNow: initial,
		actions: [] as string[],
		listOpenNow: false,
		/** what the screen script would find under a point that is no read button (default: a text of the popup) */
		probeAt: null as Probe | null,
		async popups() {
			return s.popupsNow;
		},
		async shot() {
			return { png: "AAAA", width: 1, height: 1 };
		},
		// the mouse stays where the last click left it (no hand on it)
		cursorAt: { x: 0, y: 0 },
		async cursor() {
			return s.cursorAt;
		},
		async probe(_h: number, x: number, y: number): Promise<Probe> {
			const d = s.popupsNow[0];
			const b = d?.buttons.find((k) => k.rect && x >= k.rect.left && x <= k.rect.right && y >= k.rect.top && y <= k.rect.bottom);
			if (b) return { ...at("Button", b.name, "popup", b.enabled !== false), listOpen: s.listOpenNow };
			if (s.probeAt) return { ...s.probeAt, listOpen: s.listOpenNow };
			if (d && x >= d.rect.left && x <= d.rect.right && y >= d.rect.top && y <= d.rect.bottom) return { ...at("Text"), listOpen: s.listOpenNow };
			return { ...at("", "", "other", false), listOpen: s.listOpenNow };
		},
		async listOpen() {
			return s.listOpenNow;
		},
		async click(_h: number, x: number, y: number, double = false) {
			s.actions.push(`${double ? "double " : ""}click ${x},${y}`);
			s.cursorAt = { x, y };
		},
		async key(_h: number, k: string) {
			s.actions.push(`key ${k}`);
		},
		async type(_h: number, t: string) {
			s.actions.push(`type ${t}`);
		},
		// the press reaches Revit, but the window takes its time to close
		async press(_h: number, name: string) {
			s.actions.push(`press ${name}`);
		},
	};
	return s;
}

const call = async (tools: { name: string }[], name: string, args: object) => (await (tools.find((t) => t.name === name) as any).execute("id", args)) as { content: { type: string; text?: string }[]; isError?: boolean };
const quiet = { log: () => undefined, seesImages: false, sleep: async () => undefined };

test("the agent's own popup tools: their names, a picture in the look, Cancel on the error window, and no ask_user", async () => {
	const screen = fakeScreen([stairs()]);
	const logs: Omit<DialogLogLine, "at" | "source">[] = [];
	const tools = popupAgentTools({ screen, ctx, log: (l) => logs.push(l), seesImages: true, sleep: async () => undefined });
	assert.deepEqual(tools.map((t) => t.name).sort(), [...POPUP_TOOLS].sort());
	const look = await call(tools, "popup_look", {});
	assert.match(look.content[0].text!, /«OK» \(\d+, \d+\) \(greyed out\)/);
	assert.match(look.content[0].text!, /Allowed answers: cancel/);
	assert.equal(look.content[1]?.type, "image");
	const r = await call(tools, "popup_press", { button: "Cancel" });
	assert.notEqual(r.isError, true);
	assert.deepEqual(screen.actions, ["press Cancel"]);
	assert.equal(logs[0].action, "press");
	// a window that is the user's: the agent is told to say so in its reply (it has no ask_user)
	screen.popupsNow = [popup({ hwnd: 101, title: "Autodesk sign in", text: "Please sign in.", buttons: ["OK", "Cancel"] })];
	const sign = await call(tools, "popup_press", { button: "Cancel" });
	assert.match(sign.content[0].text!, /tell them in your reply/);
});

test("review 4: one answer per popup for the whole run: a second one is refused however much later, across the helper and the agent's tools", async () => {
	let t = 1_000_000;
	const screen = fakeScreen([stairs()]);
	const shared = newPopupShared();
	const base = { screen, shared, ctx, ...quiet };
	const helper = dialogTools({ ...base, run: async () => undefined, base: {} as DialogAgentDeps["base"], signal: new AbortController().signal }, { actions: 0, person: false, cleared: false }, { now: () => t });
	const agent = popupAgentTools(base, { now: () => t });
	await call(helper, "screen_press", { button: "Cancel" });
	const again = await call(agent, "popup_press", { button: "Cancel" });
	assert.equal(again.isError, true);
	assert.match(again.content[0].text!, /never a second action/);
	assert.equal((await call(agent, "popup_key", { key: "Escape" })).isError, true);
	// ten minutes on, the same popup still open: still refused (no time window)
	t += 10 * 60_000;
	assert.equal((await call(agent, "popup_press", { button: "Cancel" })).isError, true);
	assert.equal((await call(helper, "screen_click", centre(stairs(), 1))).isError, true);
	assert.deepEqual(screen.actions, ["press Cancel"]);
	// a new popup (another window) gets its own one answer
	screen.popupsNow = [popup({ hwnd: 200, buttons: ["OK"] })];
	assert.notEqual((await call(agent, "popup_press", { button: "OK" })).isError, true);
	assert.deepEqual(screen.actions, ["press Cancel", "press OK"]);
});

test("a click the screen script refused (nothing reached Revit) leaves the popup's one answer unused; a press that reported an error does not", async () => {
	const d = popup({ buttons: ["OK", "Cancel"] });
	const screen = fakeScreen([d]);
	let fail = true;
	screen.click = async () => {
		if (fail) throw new Error("another window covers that point: not clicking");
		screen.actions.push("click");
	};
	const tools = popupAgentTools({ screen, ctx, ...quiet });
	assert.equal((await call(tools, "popup_click", centre(d, 1))).isError, true);
	fail = false;
	assert.notEqual((await call(tools, "popup_click", centre(d, 1))).isError, true);
	assert.deepEqual(screen.actions, ["click"]);
	// a press that times out may still have reached the button: no second try
	const s2 = fakeScreen([popup({ hwnd: 300, buttons: ["OK", "Cancel"] })]);
	s2.press = async () => {
		throw new Error("timed out");
	};
	const t2 = popupAgentTools({ screen: s2, ctx, ...quiet });
	await call(t2, "popup_press", { button: "Cancel" });
	assert.equal((await call(t2, "popup_press", { button: "Cancel" })).isError, true);
});

test("the agent's tools act one at a time: two presses sent together reach the screen one after the other, and only the first is done", async () => {
	const screen = fakeScreen([popup({ buttons: ["OK", "Cancel"] })]);
	const order: string[] = [];
	let release: () => void = () => undefined;
	const gate = new Promise<void>((r) => (release = r));
	screen.press = async (_h: number, name: string) => {
		order.push(`start ${name}`);
		await gate;
		order.push(`end ${name}`);
		screen.actions.push(`press ${name}`);
	};
	const tools = popupAgentTools({ screen, ctx, ...quiet });
	const a = call(tools, "popup_press", { button: "Cancel" });
	const b = call(tools, "popup_press", { button: "OK" });
	await new Promise((r) => setTimeout(r, 10));
	assert.deepEqual(order, ["start Cancel"]);
	release();
	await Promise.all([a, b]);
	assert.deepEqual(screen.actions, ["press Cancel"]);
});

function kitFor(screen: ReturnType<typeof fakeScreen>, sessionPid: () => number | null, extra: { openingWorkCopy?: () => boolean; agentWorking?: (pid: number) => Promise<boolean | null> } = {}) {
	const dir = tmp("popup-kit-");
	return popupKit({ appDir: dir, resourcesDir: dir, run: "r1", own: ctx.own, base: { runtime: {} as never, provider: "x", modelId: "y" } as never, emit: () => undefined, screen, sessionPid, agentWorking: async () => true, ...extra })!;
}

test("review 2: the agent acts only on popups of its own Revit session, only ones opened during agent work, and only with the screen switch on", async () => {
	const own = popup({ hwnd: 55, pid: 7, buttons: ["OK", "Cancel"] });
	const unknownPopup = popup({ hwnd: 56, pid: 7, buttons: ["OK", "Cancel"] });
	const agentPopup = popup({ hwnd: 57, pid: 7, buttons: ["OK", "Cancel"] });
	const foreign = popup({ hwnd: 66, pid: 9, title: "Another Revit", buttons: ["OK", "Cancel"] });
	const screen = fakeScreen([foreign, own]);
	let session: number | null = null;
	let working: boolean | null = false;
	const kit = kitFor(screen, () => session, { agentWorking: async () => working });
	let act = true;
	const tools = agentPopupTools(kit, { act: () => act });
	// the session is not known yet (no Revit call has picked one): nothing is shown or touched
	const none = await call(tools, "popup_look", {});
	assert.match(none.content[0].text!, /No popup of Revit is open now/);
	assert.match(none.content[0].text!, /2 popups of another Revit session/);
	assert.match((await call(tools, "popup_press", { button: "Cancel" })).content[0].text!, /No popup/);
	session = 7;
	// the other Revit's popup is never shown: the look and the press see only pid 7
	const look = await call(tools, "popup_look", {});
	assert.doesNotMatch(look.content[0].text!, /Another Revit/);
	assert.match(look.content[0].text!, /1 popup of another Revit session/);
	// add-in says Revit was NOT doing agent work (Type Properties / Save As): the user's own window
	const users = await call(tools, "popup_press", { button: "Cancel" });
	assert.match(users.content[0].text!, /user's own window/);
	assert.deepEqual(screen.actions, []);
	// add-in unreachable (null): refused with get_dialog_state notice
	working = null;
	screen.popupsNow = [unknownPopup];
	const unreachable = await call(tools, "popup_press", { button: "Cancel" });
	assert.match(unreachable.content[0].text!, /get_dialog_state/);
	assert.deepEqual(screen.actions, []);
	// add-in confirms agent work (true): watcher caches "agent" ownership, switch controls acting
	working = true;
	screen.popupsNow = [agentPopup];
	const w = new DialogWatch({ screen, help: async () => ({ cleared: false, person: false, report: "" }), log: () => undefined, act: () => true, active: () => true, waiting: () => true, owners: kit.owners, sessionPid: kit.sessionPid });
	await w.tick();
	assert.equal(kit.owners.of(agentPopup), "agent", "only the own session's agent-work popup is marked as agent's");
	act = false;
	assert.match((await call(tools, "popup_press", { button: "Cancel" })).content[0].text!, /switched off/);
	assert.deepEqual(screen.actions, []);
	act = true;
	await call(tools, "popup_press", { button: "Cancel" });
	assert.deepEqual(screen.actions, ["press Cancel"]);
	// a new popup opened during confirmed agent work may be answered directly by popup_press too
	screen.popupsNow = [popup({ hwnd: 77, pid: 7, buttons: ["OK"] })];
	await call(tools, "popup_press", { button: "OK" });
	assert.deepEqual(screen.actions, ["press Cancel", "press OK"]);
	assert.equal(join(kit.file), kit.file);
});

test("the watcher keeps to the run's Revit session: another Revit's popup is not seen; while the session is unknown a popup is told, never helped", async () => {
	const foreign = popup({ hwnd: 66, pid: 9 });
	const own = popup({ hwnd: 55, pid: 7 });
	let t = 0;
	let session: number | null = 7;
	const helped: DialogWindow[][] = [];
	const logs: Omit<DialogLogLine, "at" | "source">[] = [];
	const owners = new PopupOwners(async () => true);
	const w = new DialogWatch({
		screen: { popups: async () => [foreign, own] },
		help: async (p) => {
			helped.push(p);
			return { cleared: false, person: false, report: "tried" };
		},
		log: (l) => logs.push(l),
		act: () => true,
		active: () => true,
		waiting: () => true,
		owners,
		sessionPid: () => session,
		graceMs: 8000,
		now: () => t,
	});
	await w.tick();
	t = 9000;
	await w.tick();
	assert.deepEqual(helped.map((h) => h.map((p) => p.pid)), [[7]]);
	assert.equal(owners.of(own), "agent");
	assert.equal(logs.some((l) => l.pid === 9), false, "another Revit's popup is not even logged");
	// user's own popup (agentWorking -> false): told once, never helped
	const userHelped: DialogWindow[][] = [];
	const userLogs: Omit<DialogLogLine, "at" | "source">[] = [];
	let tUser = 0;
	const wUser = new DialogWatch({
		screen: { popups: async () => [own] },
		help: async (p) => (userHelped.push(p), { cleared: false, person: false, report: "" }),
		log: (l) => userLogs.push(l),
		act: () => true,
		active: () => true,
		waiting: () => true,
		owners: new PopupOwners(async () => false),
		sessionPid: () => 7,
		graceMs: 8000,
		now: () => tUser,
	});
	await wUser.tick();
	tUser = 9000;
	await wUser.tick();
	assert.equal(userHelped.length, 0);
	assert.equal(userLogs.filter((l) => l.action === "person").length, 1);
	assert.match(userLogs.find((l) => l.action === "person")!.reason!, /tavs logs/);
	// the session unknown: told once, never helped
	const helped2: DialogWindow[][] = [];
	const logs2: Omit<DialogLogLine, "at" | "source">[] = [];
	const owners2 = new PopupOwners(async () => true);
	session = null;
	let t2 = 0;
	const w2 = new DialogWatch({ screen: { popups: async () => [own] }, help: async (p) => (helped2.push(p), { cleared: false, person: false, report: "" }), log: (l) => logs2.push(l), act: () => true, active: () => true, waiting: () => true, owners: owners2, sessionPid: () => session, graceMs: 8000, now: () => t2 });
	await w2.tick();
	t2 = 9000;
	await w2.tick();
	await w2.tick();
	assert.equal(helped2.length, 0);
	assert.equal(owners2.of(own), "unknown");
	assert.equal(logs2.filter((l) => l.action === "person").length, 1);
	assert.match(logs2.find((l) => l.action === "person")!.reason!, /nezina, kurā Revit sesijā/);
});

test("pickSession tells which Revit the calls went to: a pid choice, the only session, and a name match the server resolved", async () => {
	const fake = (selectedPid: number | null, count: number) => {
		const calls: string[] = [];
		const r = {
			call: async (tool: string, args: Record<string, unknown>) => {
				calls.push(tool);
				if (tool === "list_revit_instances")
					return JSON.stringify({ selectedPid, instances: Array.from({ length: count }, (_, i) => ({ pid: 10 + i, revitVersion: "2026", activeDocument: { title: `M${i}`, path: `C:\\M${i}.rvt` } })) });
				return `Selected: pid ${String(args.pid ?? args.match)}`;
			},
		};
		return { r: r as never, calls };
	};
	const picked: number[] = [];
	const onPick = (p: number) => void picked.push(p);
	await pickSession(() => ({ choice: null, isWork: () => false }), onPick)(fake(null, 1).r);
	await pickSession(() => ({ choice: { pid: 11 }, isWork: () => false }), onPick)(fake(null, 2).r);
	const m = fake(11, 2);
	await pickSession(() => ({ choice: { match: "M1" }, isWork: () => false }), onPick)(m.r);
	assert.deepEqual(picked, [10, 11, 11]);
	assert.deepEqual(m.calls, ["list_revit_instances", "select_revit_instance", "list_revit_instances"]);
	// without a listener no extra call is made
	const q = fake(11, 2);
	await pickSession(() => ({ choice: { match: "M1" }, isWork: () => false }))(q.r);
	assert.deepEqual(q.calls, ["list_revit_instances", "select_revit_instance"]);
});

test("full computer use in a popup: click into a field, type, move with Tab, then one answer; only the answer counts as the popup's one action", async () => {
	const d = popup({ text: "New view name", edits: 1, buttons: ["OK", "Cancel"] });
	const screen = fakeScreen([d]);
	screen.probeAt = at("Edit", "Name");
	const tools = popupAgentTools({ screen, ctx, ...quiet });
	assert.notEqual((await call(tools, "popup_click", { x: 600, y: 350 })).isError, true);
	assert.notEqual((await call(tools, "popup_type", { text: "Stāvs 1 — plāns" })).isError, true);
	assert.notEqual((await call(tools, "popup_key", { key: "Tab" })).isError, true);
	assert.notEqual((await call(tools, "popup_key", { key: "Enter" })).isError, true);
	// the answer was given: a second answer to the same popup is refused, and so is any further action on it
	assert.equal((await call(tools, "popup_press", { button: "OK" })).isError, true);
	assert.equal((await call(tools, "popup_type", { text: "x" })).isError, true);
	assert.deepEqual(screen.actions, ["click 600,350", "type Stāvs 1 — plāns", "key tab", "key enter"]);
});

test("a drop-down list through the tools: open it, pick by click and Enter, close by Escape, then one answer; a click on OK while it is open is refused", async () => {
	const d = popup({ text: "Choose the level", edits: 1, buttons: ["OK", "Cancel"] });
	const screen = fakeScreen([d]);
	const tools = popupAgentTools({ screen, ctx, ...quiet });
	await call(tools, "popup_key", { key: "Alt+Down" });
	screen.listOpenNow = true;
	screen.probeAt = at("ListItem", "Level 2", "dropdown");
	assert.notEqual((await call(tools, "popup_click", { x: 600, y: 540 })).isError, true);
	const okWhileOpen = await call(tools, "popup_click", centre(d, 0));
	assert.equal(okWhileOpen.isError, true);
	assert.match(okWhileOpen.content[0].text!, /drop-down list of the popup is open/);
	// Enter and Escape with the list open: not the popup's answer
	assert.notEqual((await call(tools, "popup_key", { key: "Enter" })).isError, true);
	assert.notEqual((await call(tools, "popup_key", { key: "Escape" })).isError, true);
	screen.listOpenNow = false;
	screen.probeAt = null;
	assert.notEqual((await call(tools, "popup_press", { button: "OK" })).isError, true);
	assert.deepEqual(screen.actions, ["key alt+down", "click 600,540", "key enter", "key escape", "press OK"]);
});

test("a double click on a button is refused (it would be a second press); a double click on a list item is the popup's one answer", async () => {
	const d = popup({ text: "Select a view", buttons: ["OK", "Cancel"] });
	const screen = fakeScreen([d]);
	const tools = popupAgentTools({ screen, ctx, ...quiet });
	const r = await call(tools, "popup_click", { ...centre(d, 0), double: true });
	assert.equal(r.isError, true);
	assert.match(r.content[0].text!, /second press/);
	assert.deepEqual(screen.actions, []);
	screen.probeAt = at("ListItem", "Level 1");
	assert.notEqual((await call(tools, "popup_click", { x: 600, y: 380, double: true })).isError, true);
	assert.equal((await call(tools, "popup_press", { button: "OK" })).isError, true, "the double click was the answer");
	assert.deepEqual(screen.actions, ["double click 600,380"]);
});

test("missing links through the tools: the agent's kit knows the run opens its working copy, and «Ignore and continue opening» is pressed", async () => {
	const links = popup({ hwnd: 90, pid: 7, title: "Unresolved References", text: "Revit could not find or read 1 references. What do you want to do?", buttons: ["Open Manage Links to correct the problem", "Ignore and continue opening the project", "Cancel"] });
	const screen = fakeScreen([links]);
	let opening = true;
	const kit = kitFor(screen, () => 7, { openingWorkCopy: () => opening });
	const tools = agentPopupTools(kit, { act: () => true, waiting: () => true });
	opening = false;
	assert.equal((await call(tools, "popup_press", { button: "Ignore and continue opening the project" })).isError, true);
	opening = true;
	assert.notEqual((await call(tools, "popup_press", { button: "Ignore and continue opening the project" })).isError, true);
	assert.deepEqual(screen.actions, ["press Ignore and continue opening the project"]);
});

test("the screen client reads the probe and the open-list answer of the script (a stand-in runner: no PowerShell)", async () => {
	const seen: string[][] = [];
	const s = new RevitScreen(async (args) => {
		seen.push(args);
		return args[1] === "probe" ? '{"ok":true,"where":"dropdown","controlType":"ListItem","name":"Level 2","enabled":true,"listOpen":true}' : '{"ok":true,"listOpen":false}';
	});
	assert.deepEqual(await s.probe(5, 10.4, 20.6), { where: "dropdown", controlType: "ListItem", name: "Level 2", enabled: true, listOpen: true });
	assert.equal(await s.listOpen(5), false);
	assert.deepEqual(seen, [["-Op", "probe", "-Hwnd", "5", "-X", "10", "-Y", "21"], ["-Op", "listopen", "-Hwnd", "5"]]);
});

test("levels and words: look and wait read, the answers run without a click; the rules and run_command point to popup_*", () => {
	assert.deepEqual(
		POPUP_TOOLS.map((n) => MAIN_TOOL_LEVELS[n]),
		["read", "run", "run", "run", "run", "read"],
	);
	// never revit_*: the gate takes revit_* for a model change and checks the working copy in Revit first, which a popup blocks
	assert.equal(POPUP_TOOLS.some((n) => n.startsWith("revit_")), false);
	for (const n of POPUP_TOOLS) assert.match(REVIT_RULES, new RegExp(n));
	assert.match(REVIT_RULES, /Error - cannot be ignored/);
	assert.match(REVIT_RULES, /Ignore and continue opening the project/);
	assert.match(REVIT_RULES, /VIENU reizi visā darbā/);
	const rc = generalTools.find((t) => t.name === "run_command")!;
	assert.match(rc.description, /popup_look/);
	assert.match(revitShellBlock("Add-Type -AssemblyName UIAutomationClient") ?? "", /popup_press/);
	// the shell itself still never drives a window
	assert.notEqual(revitShellBlock("[System.Windows.Forms.SendKeys]::SendWait('{ESC}')"), null);
});
