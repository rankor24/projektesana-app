// 9.17 a window keeps the size the user gave it (2.23.2). His words, sixth time: "fix re-location of resized Comment Tool bar
// and any other window - MUST KEEP SET FORM AND SIZE". The saved layout had the comment tools as a tab of a group with
// "vers.models" and "vers.sheets"; on a page where those are hidden the window is drawn as the tools alone (60 px may be given),
// but the store floored the group at 280 px, so the next move made it 280 px wide. A docked and undocked window also came
// back at the dock's size, not at its own.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as L from "../src/shared/layout.ts";

const VP = { w: 1600, h: 900 };
const geo = (l: L.Layout, id: string) => {
	const p = L.groupOf(l, id)?.place;
	assert.equal(p?.kind, "float");
	return p as L.FloatPlace;
};
test("the tools cannot become a tab of a group (its hidden tabs once set their size); alone, 60 px stays 60 px after a resize and a move", () => {
	// up to 2.23.1 the tools could be merged into vers.models + vers.sheets; on a page where those are hidden the group was drawn
	// as the tools alone, but its size belonged to the hidden windows (280 px wide floating, 320 px high docked)
	let l = L.open(L.emptyLayout(), "vers.models", VP);
	l = L.open(l, "vers.sheets", VP);
	l = L.mergeInto(l, "vers.sheets", "vers.models");
	l = L.open(l, L.TOOLS, VP);
	const before = l;
	assert.equal(L.mergeInto(l, L.TOOLS, "vers.models"), before, "refused, and nothing else in the layout changes");
	assert.equal(L.mergeInto(l, "vers.models", L.TOOLS), before);
	assert.deepEqual(L.groupOf(l, L.TOOLS)?.tabs, [L.TOOLS]);
	assert.equal(L.drawMinWOf(L.groupOf(l, L.TOOLS)!.tabs), L.TOOLS_W);
	const p = geo(l, L.TOOLS);
	l = L.resize(l, L.TOOLS, { x: p.x, y: p.y, w: 60, h: 339 }, VP);
	assert.equal(geo(l, L.TOOLS).w, 60, "the store keeps the width the user dragged to");
	l = L.move(l, L.TOOLS, 700, 300, VP);
	const m = geo(l, L.TOOLS);
	assert.deepEqual([m.x, m.y, m.w, m.h], [700, 300, 60, 339]);
	// a restart reads it back the same
	const again = L.normalize(JSON.parse(JSON.stringify(l)), VP);
	assert.deepEqual([geo(again, L.TOOLS).x, geo(again, L.TOOLS).y, geo(again, L.TOOLS).w], [700, 300, 60]);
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

	l = L.open(l, "faili", VP);
	l = L.resize(l, "faili", { x: 500, y: 150, w: 520, h: 610 }, VP);
	l = L.mergeInto(l, "faili", "grafiks");
	assert.deepEqual(L.groupOf(l, "faili")?.tabs, ["grafiks", "faili"]);
	l = L.pullOut(l, "faili", VP, { x: 50, y: 60 });
	assert.deepEqual([geo(l, "faili").w, geo(l, "faili").h], [520, 610], "a tab pulled out comes back at its own size");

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

test("his saved layout: the tools leave the bottom group on load and float alone, slim", () => {
	// shared.groups of his layout.json, 2026-12-01 08:58
	const saved = {
		groups: [
			{ tabs: ["chat"], active: "chat", place: { kind: "dock", side: "left", size: 441, collapsed: false } },
			{ tabs: ["zurnals", "faili", "vers.list", "vers.revit", "telpas"], active: "faili", place: { kind: "dock", side: "right", size: 453, collapsed: false } },
			{ tabs: ["vers.models", "vers.sheets", "tools"], active: "tools", place: { kind: "dock", side: "bottom", size: 320, collapsed: false } },
		],
		focused: "chat",
		filters: {},
	} as unknown as L.Layout;
	const l = L.normalize(saved, VP);
	assert.deepEqual(L.problems(l), []);
	assert.deepEqual(L.groupOf(l, "vers.models")?.tabs, ["vers.models", "vers.sheets"]);
	assert.equal(L.groupOf(l, "vers.models")?.active, "vers.models");
	assert.deepEqual(L.groupOf(l, L.TOOLS)?.tabs, [L.TOOLS]);
	assert.equal(geo(l, L.TOOLS).w, L.TOOLS_W);
});

test("the tools never join another window's group: not by a dock, not as a tab, not in the edge column", () => {
	let l = L.open(L.emptyLayout(), "vers.models", VP);
	l = L.dock(l, "vers.models", "bottom", VP);
	l = L.open(l, L.TOOLS, VP);
	const before = l;
	assert.equal(L.dock(l, L.TOOLS, "bottom", VP), before, "tools onto a side that holds a panel: nothing happens");
	assert.equal(L.mergeInto(l, L.TOOLS, "vers.models"), before);
	assert.equal(L.mergeInto(l, "vers.models", L.TOOLS), before);
	// a panel docked on the side the tools are docked on floats the tools off, at their own size
	let m = L.open(L.emptyLayout(), L.TOOLS, VP);
	const t = geo(m, L.TOOLS);
	m = L.resize(m, L.TOOLS, { x: t.x, y: t.y, w: 300, h: 67 }, VP);
	m = L.dock(m, L.TOOLS, "top", VP);
	m = L.open(m, "faili", VP);
	m = L.dock(m, "faili", "top", VP);
	assert.deepEqual(L.groupOf(m, "faili")?.tabs, ["faili"]);
	assert.deepEqual([geo(m, L.TOOLS).w, geo(m, L.TOOLS).h], [300, 67]);
	assert.deepEqual(L.problems(m), []);
	// the edge column with the tools takes no other window
	let e = L.toEdge(L.open(L.emptyLayout(), L.TOOLS, VP), L.TOOLS);
	e = L.open(e, "faili", VP);
	assert.deepEqual(L.edgeGroup(L.toEdge(e, "faili"))?.tabs, [L.TOOLS]);
});

// ---- 1.1 of 2026-12-01: "small even horizontal resized Comment tool bar attaches to bottom to maximum size for no reason" ----
// The cause: dropping the bar anywhere in the bottom dock zone (a band 110 to 260 px deep) docked it into the bottom group,
// which held vers.models + vers.sheets at 320 px; on a page where those are hidden it showed as an empty 320 px box. Below, the
// real pointer tracker of shell/drag.ts runs over a stand-in DOM (no window is opened) and drops the bar in that band.

/** a stand-in for the few DOM calls drag.ts makes: the work area's rectangle, no tab strips, mouse listeners */
function fakeDom(vp: L.Vp, work: { left: number; top: number; width: number; height: number }) {
	const on = new Map<string, Set<(e: unknown) => void>>();
	const g = globalThis as unknown as Record<string, unknown>;
	g.window = { innerWidth: vp.w, innerHeight: vp.h, addEventListener() {}, removeEventListener() {} };
	g.document = {
		addEventListener: (t: string, f: (e: unknown) => void) => (on.get(t) ?? on.set(t, new Set()).get(t)!).add(f),
		removeEventListener: (t: string, f: (e: unknown) => void) => on.get(t)?.delete(f),
		createElement: () => ({ style: {}, remove() {} }),
		body: { appendChild() {} },
		querySelector: (sel: string) => (sel === ".workspace" ? { getBoundingClientRect: () => work } : null),
		querySelectorAll: () => [],
	};
	const fire = (t: string, e: unknown) => [...(on.get(t) ?? [])].forEach((f) => f(e));
	return { fire, done: () => (delete g.window, delete g.document) };
}

test("1.1: the small tool bar dropped in the bottom dock zone only moves, keeps its size, and joins nothing", async () => {
	const { track } = await import("../src/renderer/shell/drag.ts");
	const VPX = { w: 1600, h: 900 };
	const dom = fakeDom(VPX, { left: 48, top: 40, width: 1552, height: 860 });
	try {
		const drop = (id: string) => {
			let got: { target: L.DropTarget; moved: boolean } | null = null;
			track({ clientX: 800, clientY: 400 }, id, id, { onMove() {}, onEnd: (_x, _y, moved, target) => (got = { target, moved }) });
			dom.fire("mousemove", { clientX: 800, clientY: 870, buttons: 1 });
			dom.fire("mouseup", { clientX: 800, clientY: 870 });
			return got!;
		};
		// any other window dropped there docks on the bottom (unchanged behaviour)
		assert.deepEqual(drop("faili"), { moved: true, target: { kind: "side", side: "bottom" } });
		// the comment tools: no drop target at all, so FloatingWindow only stores the new place
		assert.deepEqual(drop(L.TOOLS), { moved: true, target: null });
	} finally {
		dom.done();
	}

	// his layout before the drag: the bar floating, slim and horizontal; the Versijas panels docked at the bottom, 320 px
	let l = L.open(L.emptyLayout(), "vers.models", VPX);
	l = L.dock(l, "vers.models", "bottom", VPX, { size: 320 });
	l = L.open(l, "vers.sheets", VPX);
	l = L.mergeInto(l, "vers.sheets", "vers.models");
	l = L.open(l, L.TOOLS, VPX);
	const t = geo(l, L.TOOLS);
	l = L.resize(l, L.TOOLS, { x: t.x, y: t.y, w: 300, h: 67 }, VPX);
	// what FloatingWindow does at the end of that drag (target null): the place changes, the size is the one he set
	l = L.resize(l, L.TOOLS, { x: 650, y: 810, w: 300, h: 67 }, VPX);
	const after = geo(l, L.TOOLS);
	assert.deepEqual([after.x, after.y, after.w, after.h], [650, 810, 300, 67]);
	assert.deepEqual(L.dockGroup(l, "bottom")?.tabs, ["vers.models", "vers.sheets"]);
	// and even a dock call (an old drag path) onto that side is refused: nothing in the layout changes
	assert.equal(L.dock(l, L.TOOLS, "bottom", VPX, { whole: true }), l);
	assert.deepEqual(L.problems(l), []);
});

test("1.2: the tool bar docked alone (an older layout, or back from its own OS window) is as compact as its icons", () => {
	// docked alone on an empty side it keeps no panel size: DockArea draws a toolsAlone group with no height (CSS fits the icons)
	let l = L.open(L.emptyLayout(), L.TOOLS, VP);
	l = L.dock(l, L.TOOLS, "bottom", VP);
	const g = L.dockGroup(l, "bottom")!;
	assert.ok(L.toolsAlone(g.tabs));
	assert.equal(L.toolsAlone(["vers.models", L.TOOLS]), false);
	// a panel that the Versijas page docks on that side later floats the bar off at its own size, never makes it a tab
	l = L.open(l, "vers.models", VP);
	l = L.dock(l, "vers.models", "bottom", VP, { size: 320 });
	assert.deepEqual(L.dockGroup(l, "bottom")?.tabs, ["vers.models"]);
	assert.deepEqual(L.groupOf(l, L.TOOLS)?.tabs, [L.TOOLS]);
	assert.equal(L.groupOf(l, L.TOOLS)?.place.kind, "float");
	assert.deepEqual(L.problems(l), []);
	// popped out while docked alone, and the side is taken when its OS window closes: it floats slim, not at 720 x 520
	let p = L.open(L.emptyLayout(), L.TOOLS, VP);
	p = L.dock(p, L.TOOLS, "bottom", VP);
	p = L.popOut(p, L.TOOLS, VP);
	p = L.open(p, "vers.models", VP);
	p = L.dock(p, "vers.models", "bottom", VP, { size: 320 });
	p = L.popIn(p, L.TOOLS, VP);
	assert.deepEqual(L.dockGroup(p, "bottom")?.tabs, ["vers.models"]);
	assert.equal(geo(p, L.TOOLS).w, L.TOOLS_W);
	assert.deepEqual(L.problems(p), []);
});

test("2.25.0 red button (dockEdge): non-tools occupant in edge column is repaired on load and evicted on click, never blocking tools", () => {
	// exact layout.json shape seen live on 2026-12-01: vers.models+vers.sheets sitting in "edge", tools floating at 165x115
	const stuck: L.Layout = {
		groups: [
			{ tabs: [L.CHAT], active: L.CHAT, place: { kind: "dock", side: "left", size: 440, collapsed: false } },
			{ tabs: ["vers.models", "vers.sheets"], active: "vers.models", place: { kind: "edge" } },
			{ tabs: [L.TOOLS], active: L.TOOLS, place: { kind: "float", z: 1, x: 230, y: 375, w: 165, h: 115 } },
		],
		focused: L.TOOLS,
		filters: {},
		sizes: { tools: { x: 230, y: 375, w: 165, h: 115 } },
	};
	const norm = L.normalize(stuck, VP);
	assert.equal(L.edgeGroup(norm), undefined, "normalize repairs non-tools out of the edge column");
	assert.deepEqual(L.dockGroup(norm, "bottom")?.tabs, ["vers.models", "vers.sheets"]);
	const afterNormEdge = L.toEdge(norm, L.TOOLS, { whole: true }, VP);
	assert.deepEqual(L.edgeGroup(afterNormEdge)?.tabs, [L.TOOLS]);
	assert.deepEqual(L.problems(afterNormEdge), []);

	// even if non-tools somehow occupy edge in memory, clicking dockEdge for TOOLS evicts them to bottom (preserving active tab)
	const clicked = L.toEdge(stuck, L.TOOLS, { whole: true }, VP);
	assert.deepEqual(L.edgeGroup(clicked)?.tabs, [L.TOOLS]);
	assert.deepEqual(L.dockGroup(clicked, "bottom")?.tabs, ["vers.models", "vers.sheets"]);
	assert.equal(L.dockGroup(clicked, "bottom")?.active, "vers.models");
	assert.deepEqual(L.problems(clicked), []);

	// invariant kept: another window still cannot move into edge when TOOLS sit there
	const refused = L.toEdge(clicked, "vers.models", { whole: true }, VP);
	assert.deepEqual(L.edgeGroup(refused)?.tabs, [L.TOOLS]);
});

test("2.25.0 orange button (winPop) removed from all window strips", () => {
	const src = readFileSync(join(import.meta.dirname, "..", "src", "renderer", "shell", "TabGroup.tsx"), "utf8");
	assert.equal(/winPop|windows\.popOut/.test(src), false);
});

test("2.25.0 comment tools sticker / ear: snaps near window or workspace edge, ignores open middle / 30px bottom band, and keeps its remembered size", () => {
	const hosts: L.EarHostRect[] = [
		{ id: L.WORKSPACE_HOST, label: "Darba laukums", x: 500, y: 40, w: 1100, h: 860, inside: true },
		{ id: "faili", label: "Faili", x: 650, y: 120, w: 420, h: 300 },
		{ id: "avoti", label: "Avoti", x: 48, y: 40, w: 400, h: 860 },
	];
	// snaps within 24px of floating window edge, docked panel edge, and workspace edge
	const onWin = L.earTarget(hosts, 650 + 420 + 10, 210);
	assert.equal(onWin?.host, "faili");
	assert.equal(onWin?.side, "right");
	const onDock = L.earTarget(hosts, 448 + 8, 300);
	assert.equal(onDock?.host, "avoti");
	assert.equal(onDock?.side, "right");
	const onWs = L.earTarget(hosts, 1590, 400);
	assert.equal(onWs?.host, L.WORKSPACE_HOST);
	assert.equal(onWs?.side, "right");
	// when a floating window edge and workspace edge overlap closely, prefer the window edge
	const nearBoth = L.earTarget(
		[
			{ id: L.WORKSPACE_HOST, label: "Darba laukums", x: 500, y: 40, w: 1100, h: 860, inside: true },
			{ id: "faili", label: "Faili", x: 502, y: 150, w: 300, h: 240 },
		],
		505,
		220,
	);
	assert.equal(nearBoth?.host, "faili");
	// preserves 1.1: dropping at y=870 of 900 (30px from bottom edge) returns null (beyond 24px snap)
	assert.equal(L.earTarget(hosts, 800, 870), null);

	// layout lifecycle: custom floating size preserved across attachEar -> undock, collapse -> open, and host close
	let l = L.open(L.emptyLayout(), "faili", VP);
	l = L.open(l, "avoti", VP);
	l = L.mergeInto(l, "avoti", "faili");
	l = L.open(l, L.TOOLS, VP);
	const t = geo(l, L.TOOLS);
	l = L.resize(l, L.TOOLS, { x: t.x, y: t.y, w: 184, h: 92 }, VP);
	l = L.attachEar(l, L.TOOLS, "faili", "right", 0.3);
	assert.deepEqual(L.earGroup(l)?.place, { kind: "ear", host: "faili", side: "right", offset: 0.3 });
	assert.deepEqual(L.problems(l), []);

	// minimize and restore keeps ear placement
	const min = L.collapse(l, L.TOOLS, true);
	assert.equal(L.groupOf(min, L.TOOLS)?.place.kind, "min");
	const reopened = L.open(min, L.TOOLS, VP);
	assert.deepEqual(L.earGroup(reopened)?.place, { kind: "ear", host: "faili", side: "right", offset: 0.3 });

	// closing one tab in the host group re-anchors ear to its remaining tab; closing the last tab floats TOOLS at its remembered size
	const afterOneClosed = L.close(reopened, "faili");
	assert.deepEqual(L.earGroup(afterOneClosed)?.place, { kind: "ear", host: "avoti", side: "right", offset: 0.3 });
	assert.deepEqual(L.problems(afterOneClosed), []);
	const afterAllClosed = L.close(afterOneClosed, "avoti");
	assert.equal(L.earGroup(afterAllClosed), undefined);
	assert.deepEqual([geo(afterAllClosed, L.TOOLS).w, geo(afterAllClosed, L.TOOLS).h], [184, 92]);
	assert.deepEqual(L.problems(afterAllClosed), []);

	// undocking directly from ear restores the exact remembered floating size
	const undocked = L.undock(reopened, L.TOOLS, VP);
	assert.deepEqual([geo(undocked, L.TOOLS).w, geo(undocked, L.TOOLS).h], [184, 92]);
	assert.deepEqual(L.problems(undocked), []);

	// normalize repairs an ear pointing at a missing host into a valid float
	const broken: L.Layout = {
		groups: [
			{ tabs: [L.CHAT], active: L.CHAT, place: { kind: "dock", side: "left", size: 440, collapsed: false } },
			{ tabs: [L.TOOLS], active: L.TOOLS, place: { kind: "ear", host: "grafiks", side: "bottom", offset: 0.5 } },
		],
		focused: L.TOOLS,
		filters: {},
		sizes: { tools: { x: 200, y: 200, w: 184, h: 92 } },
	};
	const repaired = L.normalize(broken, VP);
	assert.equal(L.earGroup(repaired), undefined);
	assert.deepEqual([geo(repaired, L.TOOLS).w, geo(repaired, L.TOOLS).h], [184, 92]);
	assert.deepEqual(L.problems(repaired), []);
});
