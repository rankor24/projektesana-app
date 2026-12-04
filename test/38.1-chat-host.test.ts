// The chat is drawn once and moved (renderer/shell/ChatHost.tsx): which pane gets it, where scrolled boxes end up after a move,
// the window key that does not change with the page (shared/layout.ts), and what the agent log panel keeps outside itself.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AT_END_PX, Claims, FOCUS_KEEP_MS, focusStillWanted, scrollAfterMove, snapScroll } from "../src/renderer/shell/chat-host-logic.ts";
import { askedFilter, isNewAsk, markAsked, readView, resetLogViews, viewKey, writeScroll, writeView, type LogView } from "../src/renderer/panels/agent-log-view.ts";
import { CHAT, floatGroupsStable, floatKey, filterLayout, type Group, type Layout } from "../src/shared/layout.ts";

test("claims: the newest pane gets the chat, the one before gets it back, nobody means out of sight", () => {
	const c = new Claims<string>();
	assert.equal(c.top(), undefined);
	c.claim("dock");
	assert.equal(c.top(), "dock");
	// a second pane at once: the latest wins, no error
	c.claim("float");
	assert.equal(c.top(), "float");
	c.release("float");
	assert.equal(c.top(), "dock");
	c.release("dock");
	assert.equal(c.top(), undefined);
	assert.equal(c.size, 0);
});

test("claims: asking twice moves the pane to the front, releasing a pane that never asked is harmless", () => {
	const c = new Claims<string>();
	c.claim("a");
	c.claim("b");
	c.claim("a");
	assert.equal(c.top(), "a");
	assert.equal(c.size, 2);
	c.release("zzz");
	assert.equal(c.size, 2);
	c.release("a");
	assert.equal(c.top(), "b");
});

test("scroll: a box at the end goes to the end of the new place, a box in the middle to the same pixel, never past the end", () => {
	const atEnd = snapScroll(700, 0, 1000, 300);
	assert.equal(atEnd.atEnd, true);
	// the new place is narrower: the text is taller, the end moved
	assert.equal(scrollAfterMove(atEnd, 1400, 300), 1100);
	const mid = snapScroll(250, 0, 1000, 300);
	assert.equal(mid.atEnd, false);
	assert.equal(scrollAfterMove(mid, 1400, 300), 250);
	// the new place is bigger than the content: nothing to scroll
	assert.equal(scrollAfterMove(mid, 200, 300), 0);
	// the position was a little past the new end
	assert.equal(scrollAfterMove(mid, 500, 300), 200);
});

test("scroll: a fractional position within a couple of pixels of the end counts as the end", () => {
	assert.equal(snapScroll(699.6, 0, 1000, 300).atEnd, true);
	assert.equal(snapScroll(700 - AT_END_PX - 1, 0, 1000, 300).atEnd, false);
	assert.equal(snapScroll(0, 12, 400, 300).left, 12);
});

test("focus: given back to a chat that returns at once (a move), not after a long wait", () => {
	assert.equal(focusStillWanted(1000, 1000 + FOCUS_KEEP_MS), true);
	assert.equal(focusStillWanted(1000, 1000 + FOCUS_KEEP_MS + 1), false);
});

const dock = (tabs: string[], side: "left" | "right" = "right"): Group => ({ tabs, active: tabs[0]!, place: { kind: "dock", side, size: 400, collapsed: false } });
const float = (tabs: string[], z: number): Group => ({ tabs, active: tabs[0]!, place: { kind: "float", x: 10, y: 10, w: 400, h: 300, z } });

test("window key: the chat's window is always the chat's, whatever tab is first", () => {
	const g = float(["viewer.props", CHAT], 1);
	const l: Layout = { groups: [g], focused: null, filters: {} };
	assert.equal(floatKey(l, g), CHAT);
	// a page that hides the first tab does not change it
	const shown = filterLayout(l, (id) => id !== "viewer.props");
	assert.equal(floatKey(l, shown.groups[0]!), CHAT);
});

test("window key: another window keeps the key it has in the whole layout when a page hides its first tab", () => {
	const g = float(["viewer.props", "viewer.tree"], 1);
	const l: Layout = { groups: [dock([CHAT], "left"), g], focused: null, filters: {} };
	const shown = filterLayout(l, (id) => id !== "viewer.props");
	const sg = shown.groups.find((x) => x.tabs.includes("viewer.tree"))!;
	assert.deepEqual(sg.tabs, ["viewer.tree"]);
	assert.equal(floatKey(l, sg), "viewer.props");
	assert.equal(floatKey(l, g), "viewer.props");
});

test("window key: every floating group has its own key", () => {
	const a = float(["projekts"], 1);
	const b = float(["faili", "avoti"], 2);
	const l: Layout = { groups: [a, b, dock([CHAT])], focused: null, filters: {} };
	const keys = floatGroupsStable(l).map((g) => floatKey(l, g));
	assert.deepEqual(keys, ["projekts", "faili"]);
});

test("floating windows are drawn in the layout's order: bringing one to the front does not reorder them", () => {
	const a = float(["projekts"], 1);
	const b = float(["faili"], 2);
	const before: Layout = { groups: [a, b], focused: null, filters: {} };
	// the same windows after `faili` ... then `projekts` was clicked: its z is the top now, the array order is the same
	const after: Layout = { groups: [{ ...a, place: { ...(a.place as { kind: "float" }), z: 3 } as Group["place"] }, b], focused: null, filters: {} };
	assert.deepEqual(floatGroupsStable(before).map((g) => g.tabs[0]), ["projekts", "faili"]);
	assert.deepEqual(floatGroupsStable(after).map((g) => g.tabs[0]), ["projekts", "faili"]);
});

const view = (over: Partial<LogView> = {}): LogView => ({ runId: "r1", scope: "project", groups: ["tool"], lanesOnly: false, laneMode: "grouped", query: "", follow: true, mode: "default", flipped: {}, scrollTop: 0, ...over });

test("log view: what the panel showed is read back for the same project and not for another", () => {
	resetLogViews();
	writeView(viewKey("p1"), view({ runId: "run-a", query: "revit", flipped: { "x:1": true }, scrollTop: 120, follow: false }));
	const back = readView(viewKey("p1"))!;
	assert.equal(back.runId, "run-a");
	assert.equal(back.query, "revit");
	assert.deepEqual(back.flipped, { "x:1": true });
	assert.equal(back.scrollTop, 120);
	assert.equal(readView(viewKey("p2")), undefined);
	assert.equal(viewKey(null), "");
});

test("log view: the scroll alone is written into the view that is held, and nothing happens when there is none", () => {
	resetLogViews();
	writeScroll("p1", 40);
	assert.equal(readView("p1"), undefined);
	writeView("p1", view());
	writeScroll("p1", 400);
	assert.equal(readView("p1")!.scrollTop, 400);
});

test("log view: the oldest view goes when more than the limit are held", () => {
	resetLogViews();
	for (let i = 0; i < 30; i++) writeView(`p${i}`, view({ runId: `r${i}` }));
	assert.equal(readView("p0"), undefined);
	assert.equal(readView("p29")!.runId, "r29");
	// a view that is written again counts as the newest
	writeView("p6", view({ runId: "again" }));
	for (let i = 30; i < 36; i++) writeView(`p${i}`, view());
	assert.equal(readView("p6")!.runId, "again");
});

test("log ask: an ask the panel already acted on does not override the user's pick when the panel starts again", () => {
	resetLogViews();
	assert.equal(isNewAsk(undefined, undefined), false);
	assert.equal(isNewAsk("thread:t1@100", askedFilter()), true);
	markAsked("thread:t1@100");
	// the panel is moved: the layout still holds the same filter
	assert.equal(isNewAsk("thread:t1@100", askedFilter()), false);
	// the chat's button clicked again writes a new time: counts again
	assert.equal(isNewAsk("thread:t1@250", askedFilter()), true);
});
