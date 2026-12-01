// 9.17 a window keeps the size the user gave it (2.23.2). His words, sixth time: "fix re-location of resized Comment Tool bar
// and any other window - MUST KEEP SET FORM AND SIZE". The saved layout had the comment tools as a tab of a group with
// "vers.models" and "vers.sheets"; on a page where those are hidden the window is drawn as the tools alone (60 px may be given),
// but the store floored the group at 280 px, so the next move made it 280 px wide. A docked and undocked window also came
// back at the dock's size, not at its own.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as L from "../src/shared/layout.ts";

const VP = { w: 1600, h: 900 };
const geo = (l: L.Layout, id: string) => {
	const p = L.groupOf(l, id)?.place;
	assert.equal(p?.kind, "float");
	return p as L.FloatPlace;
};
/** the tools floating in one group with two windows that are hidden on the page the user is on */
function toolsWithHiddenTabs(): L.Layout {
	let l = L.emptyLayout();
	l = L.open(l, "vers.models", VP);
	l = L.mergeInto(l, "vers.sheets", "vers.models");
	l = L.open(l, L.TOOLS, VP);
	l = L.mergeInto(l, L.TOOLS, "vers.models");
	l = L.open(l, "vers.sheets", VP);
	l = L.mergeInto(l, "vers.sheets", "vers.models");
	return l;
}

test("the tools in a group with hidden tabs: a 60 px width stays 60 px after a resize and after a move", () => {
	let l = toolsWithHiddenTabs();
	assert.deepEqual(L.groupOf(l, L.TOOLS)?.tabs.sort(), ["tools", "vers.models", "vers.sheets"]);
	// what the page draws: the tools alone, as slim as they are
	const shown = L.filterLayout(l, (id) => id === L.TOOLS || id === L.CHAT);
	assert.deepEqual(L.groupOf(shown, L.TOOLS)?.tabs, [L.TOOLS]);
	assert.equal(L.drawMinWOf(L.groupOf(shown, L.TOOLS)!.tabs), L.TOOLS_W);
	const p = geo(l, L.TOOLS);
	l = L.resize(l, L.TOOLS, { x: p.x, y: p.y, w: 60, h: 339 }, VP);
	assert.equal(geo(l, L.TOOLS).w, 60, "the store keeps the width the user dragged to");
	l = L.move(l, L.TOOLS, 700, 300, VP);
	const m = geo(l, L.TOOLS);
	assert.deepEqual([m.x, m.y, m.w, m.h], [700, 300, 60, 339]);
	// a restart reads it back the same
	const again = L.normalize(JSON.parse(JSON.stringify(l)), VP);
	assert.equal(geo(again, L.TOOLS).w, 60);
	// on a page that shows the other windows the group is drawn at their minimum, the stored size untouched
	assert.equal(L.drawMinWOf(["vers.models", "vers.sheets", L.TOOLS]), L.MIN_W);
});

test("a move never changes a window's size, any window", () => {
	let l = L.open(L.emptyLayout(), "faili", VP);
	const p = geo(l, "faili");
	l = L.resize(l, "faili", { x: p.x, y: p.y, w: 333, h: 444 }, VP);
	for (const [x, y] of [[0, 0], [1200, 100], [40, 600], [5000, 5000]]) {
		l = L.move(l, "faili", x, y, VP);
		assert.equal(geo(l, "faili").w, 333);
		assert.equal(geo(l, "faili").h, 444);
	}
	l = L.resize(l, L.TOOLS, { x: 0, y: 0, w: 1, h: 1 }, VP); // no such floating window: nothing happens
	assert.equal(L.groupOf(l, L.TOOLS), undefined);
});

test("docked, put in the edge column, made a tab or closed: it floats again at its own size", () => {
	let l = L.open(L.emptyLayout(), "grafiks", VP);
	let p = geo(l, "grafiks");
	l = L.resize(l, "grafiks", { x: 300, y: 200, w: 410, h: 380 }, VP);
	l = L.dock(l, "grafiks", "right", VP, { whole: true });
	assert.equal(L.groupOf(l, "grafiks")?.place.kind, "dock");
	l = L.undock(l, "grafiks", VP);
	p = geo(l, "grafiks");
	assert.deepEqual([p.x, p.y, p.w, p.h], [300, 200, 410, 380]);

	l = L.open(l, L.TOOLS, VP);
	const t = geo(l, L.TOOLS);
	l = L.resize(l, L.TOOLS, { x: t.x, y: t.y, w: 150, h: 89 }, VP);
	l = L.toEdge(l, L.TOOLS, { whole: true });
	l = L.undock(l, L.TOOLS, VP);
	assert.deepEqual([geo(l, L.TOOLS).w, geo(l, L.TOOLS).h], [150, 89]);

	l = L.mergeInto(l, L.TOOLS, "grafiks");
	l = L.pullOut(l, L.TOOLS, VP, { x: 50, y: 60 });
	assert.deepEqual([geo(l, L.TOOLS).w, geo(l, L.TOOLS).h], [150, 89], "a tab pulled out comes back at its own size");

	l = L.resize(l, L.TOOLS, { x: 50, y: 60, w: 70, h: 300 }, VP);
	l = L.close(l, L.TOOLS);
	l = L.open(l, L.TOOLS, VP);
	assert.deepEqual([geo(l, L.TOOLS).w, geo(l, L.TOOLS).h], [70, 300]);
});

test("maximize and back gives the tools their slim width, not 280 px", () => {
	let l = L.open(L.emptyLayout(), L.TOOLS, VP);
	const t = geo(l, L.TOOLS);
	l = L.resize(l, L.TOOLS, { x: t.x, y: t.y, w: 60, h: 339 }, VP);
	l = L.toggleMaximize(l, L.TOOLS, VP);
	l = L.toggleMaximize(l, L.TOOLS, VP);
	assert.equal(geo(l, L.TOOLS).w, 60);
	assert.deepEqual(L.problems(l), []);
});
