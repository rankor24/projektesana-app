// The layout model (task 9.0). Every window of the app (a panel, the chat, the viewer's side panels) is in exactly one
// place: floating over the canvas, docked on one of the four sides, minimised, or popped out to its own OS window.
// Windows that sit together are a tab group: a group has an ordered list of tabs and the active one, and one place.
// Each side holds at most one dock group. The chat is never closed, only collapsed. One layout for the whole app, as in BIM
// Crew: a window stays where the user put it when the page changes; a page adds its own windows the first time it is opened.
// Pure and node-free: the renderer store, main's layout file and the tests use the same functions. The model of windows,
// dock sides and tabs is BIM Crew's floating workspace (store.ts WindowState / WindowMode), extended from "one docked
// window at a time" to a group per side.

export const SIDES = ["left", "right", "top", "bottom"] as const;
export type Side = (typeof SIDES)[number];

/** Everything that can be a window. Panels first; the viewer's side panels (9.3); the chat. */
export const PANEL_IDS = ["projekts", "parskats", "faili", "grafiks", "avoti", "prasibas", "telpas", "nodevumi", "atmina", "versijas", "koordinacija", "normativi", "telpaslapa", "iestatijumi", "prasmes", "agenti", "zurnals"] as const;
export const VIEWER_PANEL_IDS = ["viewer.props", "viewer.tree", "viewer.ifcmeta", "viewer.filemeta", "viewer.comments"] as const;
export const COORD_PANEL_IDS = ["coord.matrix", "coord.reference", "coord.lines"] as const;
export const VERS_PANEL_IDS = ["vers.list", "vers.models", "vers.sheets", "vers.revit"] as const;
export const TELPAS_PANEL_IDS = ["telpas.diffs", "telpas.inventory", "telpas.inv"] as const;
/**
 * The comment tool bar (9.4): it floats, sits in the edge column beside the chat or pops out. Since 2.23.2 it is always alone
 * in its group (never a tab of another window, never docked by a drag): a drag only moves it.
 */
export const TOOLS = "tools";
/** The group is the comment tools alone: drawn as slim as their icons, floating or docked. */
export const toolsAlone = (tabs: readonly string[]): boolean => tabs.length === 1 && tabs[0] === TOOLS;
/** The conversation list (BIM Crew: "Chat history", a panel of its own, never inside the chat): a window like the others. */
export const THREADS = "threads";
export const WINDOW_IDS: readonly string[] = ["chat", TOOLS, THREADS, ...PANEL_IDS, ...VIEWER_PANEL_IDS, ...COORD_PANEL_IDS, ...VERS_PANEL_IDS, ...TELPAS_PANEL_IDS];
export const CHAT = "chat";
export const isWindowId = (id: unknown): id is string => typeof id === "string" && WINDOW_IDS.includes(id);

export interface Geo {
	x: number;
	y: number;
	w: number;
	h: number;
}
export interface Vp {
	w: number;
	h: number;
}
/** `restore`: the geometry to go back to after a maximize (BIM Crew WindowState.restore) */
export type FloatPlace = { kind: "float"; z: number; restore?: Geo } & Geo;
export type DockPlace = { kind: "dock"; side: Side; size: number; collapsed: boolean };
export const WORKSPACE_HOST = "workspace";
export const EAR_SNAP = 24;
/** The comment tools attached like a sticker / ear to one side of a window or the workspace (0..1 along that side). */
export type EarPlace = { kind: "ear"; host: string; side: Side; offset: number };
export interface EarHostRect {
	id: string;
	label: string;
	x: number;
	y: number;
	w: number;
	h: number;
	inside?: boolean;
}
/**
 * The slim column between the chat and the canvas (the board's purple "Comment Tools" column, 95 px, beside the chat on every
 * page). One group at most, like a dock side; it is the comment tool bar's default place, and any window can be put there.
 */
export type EdgePlace = { kind: "edge" };
export type Restorable = FloatPlace | DockPlace | EdgePlace | EarPlace;
export type Place = Restorable | { kind: "min"; from: Restorable } | { kind: "pop"; from: Restorable };

export interface Group {
	tabs: string[];
	active: string;
	place: Place;
}
export interface Layout {
	groups: Group[];
	focused: string | null;
	/** a filter a panel opens with (open_panel, links between panels) */
	filters: Record<string, string>;
	/**
	 * The last floating geometry of each window (the user's size and place). A window that floats again after it was docked, put in
	 * the edge column, made a tab of another group or closed comes back at this size, not at a default.
	 */
	sizes?: Record<string, Geo>;
}

export const MIN_W = 280;
/** The comment tools are one column of icons: alone in a floating window they may be this slim (other windows: MIN_W). */
export const TOOLS_W = 60;
/**
 * The floor the layout keeps for a group's width. A group that holds the comment tools may be as slim as they are: on a page
 * where its other tabs are hidden it is drawn as the tools alone, and the size the user gives it there is stored as given.
 * (Up to 2.23.1 this counted the hidden tabs: the store widened a 60 px tools window to 280 px, the screen kept showing 60 px
 * until the next move, and then the window jumped to 280 px with the colours on a second row.)
 */
export const minWOf = (tabs: readonly string[]): number => (tabs.includes(TOOLS) ? TOOLS_W : MIN_W);
/** The narrowest a floating group is drawn with the tabs shown on this page: only the comment tools alone are slim. */
export const drawMinWOf = (tabs: readonly string[]): number => (toolsAlone(tabs) ? TOOLS_W : MIN_W);
export const MIN_H = 200;
/** The floating comment tools window is as tall as its contents (CSS, one row of icons under a one-row header is 67 px); the stored
 *  height only records that, so its floor is below any real contents. */
export const TOOLS_H = 40;
/** The lowest a floating window may be, from its lowest width (only the comment tools alone have a width under MIN_W). */
export const minHOf = (minW: number): number => (minW < MIN_W ? TOOLS_H : MIN_H);
export const MIN_DOCK = 200;
export const DEFAULT_DOCK = 440;
export const DEFAULT_DOCK_H = 320;
const MAX_DOCK_SHARE = 0.6;

const isVertical = (side: Side) => side === "left" || side === "right";
const defaultSize = (side: Side) => (isVertical(side) ? DEFAULT_DOCK : DEFAULT_DOCK_H);

/** The smallest layout: the chat docked on the left. Pages (9.1) build their defaults from this. */
export function emptyLayout(): Layout {
	return { groups: [{ tabs: [CHAT], active: CHAT, place: { kind: "dock", side: "left", size: DEFAULT_DOCK, collapsed: false } }], focused: CHAT, filters: {} };
}

// ---- reading ----

export const groupOf = (l: Layout, id: string): Group | undefined => l.groups.find((g) => g.tabs.includes(id));
export const allWindows = (l: Layout): string[] => l.groups.flatMap((g) => g.tabs);
export const dockGroup = (l: Layout, side: Side): Group | undefined => l.groups.find((g) => g.place.kind === "dock" && g.place.side === side);
export const edgeGroup = (l: Layout): Group | undefined => l.groups.find((g) => g.place.kind === "edge");
export const earGroup = (l: Layout): Group | undefined => l.groups.find((g) => g.place.kind === "ear");
const clampOffset = (v: number): number => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5);
/** The edge column's width: one column of tool icons (their names are in the tooltips). */
export const EDGE_SIZE = 52;
export const floatGroups = (l: Layout): Group[] => l.groups.filter((g) => g.place.kind === "float").sort((a, b) => (a.place as FloatPlace).z - (b.place as FloatPlace).z);
/**
 * The floating groups in the order the layout keeps them, not by height. The window layer draws them in this order and leaves the
 * stacking to each window's z-index: bringing a window to the front must not move its element in the page (a browser resets the
 * scroll of an element that is taken out and put back).
 */
export const floatGroupsStable = (l: Layout): Group[] => l.groups.filter((g) => g.place.kind === "float");
/**
 * What a floating group is kept alive by (its React key). The chat's group is always the chat's. Any other is its first tab as the
 * whole layout holds it, not as the open page shows it: a page hides tabs, and a key made from the shown first tab would change
 * with the page and draw the window (and what is in it) anew.
 */
export function floatKey(full: Layout, shown: Group): string {
	const first = shown.tabs[0] ?? "";
	if (shown.tabs.includes(CHAT)) return CHAT;
	return groupOf(full, first)?.tabs[0] ?? first;
}
const topZ = (l: Layout) => l.groups.reduce((m, g) => (g.place.kind === "float" ? Math.max(m, g.place.z) : m), 0);

// ---- geometry ----

export function clampGeo(g: Geo, vp: Vp, minW = MIN_W): Geo {
	const w = Math.max(minW, Math.min(g.w, vp.w - 16));
	const h = Math.max(minHOf(minW), Math.min(g.h, vp.h - 16));
	return { x: Math.max(0, Math.min(g.x, Math.max(0, vp.w - w))), y: Math.max(0, Math.min(g.y, Math.max(0, vp.h - h))), w, h };
}
/** A bar docked on the top or bottom may be as slim as the comment tool bar; a side panel needs its width. */
export const MIN_DOCK_BAR = 72;
export function clampDock(side: Side, size: number, vp: Vp): number {
	const min = isVertical(side) ? MIN_DOCK : MIN_DOCK_BAR;
	const max = Math.max(min, Math.floor((isVertical(side) ? vp.w : vp.h) * MAX_DOCK_SHARE));
	return Math.max(min, Math.min(Math.round(size), max));
}
/** A new window opens big enough to work in: about half the screen wide and two thirds high (never under 720 x 520). */
export function defaultFloat(vp: Vp): { w: number; h: number } {
	return { w: Math.max(720, Math.min(Math.round(vp.w * 0.55), 1200)), h: Math.max(520, Math.min(Math.round(vp.h * 0.72), 860)) };
}
/** A list wants a tall, narrow window, not half the screen. */
const FLOAT_SIZE: Record<string, { w: number; h: number }> = { [THREADS]: { w: 480, h: 640 }, [TOOLS]: { w: TOOLS_W, h: 560 }, "coord.reference": { w: 680, h: 720 } };
function cascade(l: Layout, vp: Vp, id?: string): Geo {
	const n = l.groups.filter((g) => g.place.kind === "float").length;
	const off = (n % 6) * 28;
	return clampGeo({ x: 120 + off, y: 110 + off, ...((id && FLOAT_SIZE[id]) || defaultFloat(vp)) }, vp, id ? minWOf([id]) : MIN_W);
}
const clampPlace = <P extends Restorable>(p: P, vp: Vp, minW = MIN_W): P => (p.kind === "float" ? { ...p, ...clampGeo(p, vp, minW) } : p.kind === "dock" ? { ...p, size: clampDock(p.side, p.size, vp) } : p);

// ---- helpers that keep the invariants ----

/** The tab at the same index after a removal, else the last one: closing the active tab picks its neighbour. */
function neighbour(tabs: string[], removedAt: number): string {
	return tabs[Math.min(removedAt, tabs.length - 1)];
}

/** Takes `id` out of its group; an emptied group disappears. Returns the group it was in (as it was) for its place. */
function detach(l: Layout, id: string): { layout: Layout; from?: Group } {
	const g = groupOf(l, id);
	if (!g) return { layout: l };
	const at = g.tabs.indexOf(id);
	const tabs = g.tabs.filter((t) => t !== id);
	const groups = tabs.length ? l.groups.map((x) => (x === g ? { ...x, tabs, active: g.active === id ? neighbour(tabs, at) : g.active } : x)) : l.groups.filter((x) => x !== g);
	return { layout: { ...l, groups }, from: g };
}

const restorable = (p: Place): Restorable => (p.kind === "min" || p.kind === "pop" ? p.from : p);

function addGroup(l: Layout, id: string, place: Place): Layout {
	return { ...l, groups: [...l.groups, { tabs: [id], active: id, place }], focused: id };
}

function floatPlace(l: Layout, vp: Vp, near?: Place, id?: string, tabs: readonly string[] = id ? [id] : []): FloatPlace {
	const r = near ? restorable(near) : undefined;
	// the window's own last floating size wins over the dock's size and the default
	const mem = id ? l.sizes?.[id] : undefined;
	const base = r && r.kind === "float" ? { x: r.x + 28, y: r.y + 28, w: mem?.w ?? r.w, h: mem?.h ?? r.h } : mem ? mem : r && r.kind === "dock" ? dockedGeo(r, vp) : cascade(l, vp, id);
	return { kind: "float", z: topZ(l) + 1, ...clampGeo(base, vp, tabs.length ? minWOf(tabs) : MIN_W) };
}
/** Where a docked group would float: over the middle of its side, so it does not jump across the screen. */
function dockedGeo(d: DockPlace, vp: Vp): Geo {
	const w = isVertical(d.side) ? d.size : Math.round(vp.w * 0.5);
	const h = isVertical(d.side) ? Math.round(vp.h * 0.6) : d.size;
	return { x: d.side === "right" ? vp.w - w - 24 : d.side === "left" ? 24 : Math.round((vp.w - w) / 2), y: d.side === "bottom" ? vp.h - h - 24 : d.side === "top" ? 24 : 80, w, h };
}

/**
 * True when joining `b` to `a` would put the comment tools in one group with other windows. They never share a group: on a page
 * where the others are hidden the group is drawn as the tools alone, and its size then belonged to windows not on screen (the
 * cause of the tools growing to 280 px, and to the bottom dock's 320 px, in his reports of 2026-12-01).
 */
export function mixesTools(a: readonly string[], b: readonly string[]): boolean {
	const all = [...a, ...b];
	return all.includes(TOOLS) && all.some((t) => t !== TOOLS) && a.length > 0 && b.length > 0;
}

/** The geometry a floating group was given by the user (its size before a maximize), remembered for each of its windows. */
function remember(l: Layout, g: Group | undefined): Layout {
	if (!g || g.place.kind !== "float") return l;
	const src = g.place.restore ?? g.place;
	const geo: Geo = { x: src.x, y: src.y, w: src.w, h: src.h };
	const same = (m?: Geo) => !!m && m.x === geo.x && m.y === geo.y && m.w === geo.w && m.h === geo.h;
	if (g.tabs.every((t) => same(l.sizes?.[t]))) return l;
	const sizes = { ...l.sizes };
	for (const t of g.tabs) sizes[t] = geo;
	return { ...l, sizes };
}
/** A new floating group for one window: at its remembered size, else at its default size. */
function newFloatGeo(l: Layout, vp: Vp, id: string): Geo {
	const mem = l.sizes?.[id];
	return mem ? clampGeo(mem, vp, minWOf([id])) : cascade(l, vp, id);
}
/** The group gets a new floating place, and its windows remember it. */
function placeFloat(l: Layout, g: Group, place: FloatPlace): Layout {
	const ng = { ...g, place };
	return remember({ ...l, groups: l.groups.map((k) => (k === g ? ng : k)) }, ng);
}

// ---- operations ----

/** Opens a window: brings it back from minimised / collapsed / popped state, or floats a new one. */
export function open(l: Layout, id: string, vp: Vp, filter?: string): Layout {
	if (!isWindowId(id)) return l;
	const filters = filter === undefined ? l.filters : { ...l.filters, [id]: filter };
	const g = groupOf(l, id);
	if (!g) return { ...addGroup(l, id, { kind: "float", z: topZ(l) + 1, ...newFloatGeo(l, vp, id) }), filters };
	let place = g.place;
	if (place.kind === "min") place = place.from;
	if (place.kind === "dock") place = { ...place, collapsed: false };
	if (place.kind === "float") place = { ...place, z: topZ(l) + 1 };
	return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, active: id, place } : x)), focused: id, filters };
}

export function focus(l: Layout, id: string): Layout {
	const g = groupOf(l, id);
	if (!g) return l;
	const place = g.place.kind === "float" && (l.focused !== id || g.place.z !== topZ(l)) ? { ...g.place, z: topZ(l) + 1 } : g.place;
	if (l.focused === id && g.active === id && place === g.place) return l;
	return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, active: id, place } : x)), focused: id };
}

export function setActive(l: Layout, id: string): Layout {
	return focus(l, id);
}

/** A move changes the place only: the size stays what the user gave it (only a screen smaller than the window cuts it). */
export function move(l: Layout, id: string, x: number, y: number, vp: Vp): Layout {
	const g = groupOf(l, id);
	if (!g || g.place.kind !== "float") return l;
	const { restore: _r, ...p } = g.place;
	return placeFloat(l, g, { ...p, ...clampGeo({ x, y, w: p.w, h: p.h }, vp, minWOf(g.tabs)) });
}

export function resize(l: Layout, id: string, geo: Geo, vp: Vp): Layout {
	const g = groupOf(l, id);
	if (!g || g.place.kind !== "float") return l;
	const { restore: _r, ...p } = g.place;
	return placeFloat(l, g, { ...p, ...clampGeo(geo, vp, minWOf(g.tabs)) });
}

/** A floating group fills the screen (a margin around it), or goes back to the size it had; a move or resize forgets the old size. */
export function toggleMaximize(l: Layout, id: string, vp: Vp, margin = 8): Layout {
	const g = groupOf(l, id);
	if (!g || g.place.kind !== "float") return l;
	const { restore, ...p } = g.place;
	const place: FloatPlace = restore
		? { ...p, ...clampGeo(restore, vp, minWOf(g.tabs)) }
		: { ...p, restore: { x: p.x, y: p.y, w: p.w, h: p.h }, ...clampGeo({ x: margin, y: margin, w: vp.w - margin * 2, h: vp.h - margin * 2 }, vp, minWOf(g.tabs)) };
	return { ...l, groups: l.groups.map((k) => (k === g ? { ...k, place: { ...place, z: topZ(l) + 1 } } : k)), focused: id };
}
export const isMaximized = (l: Layout, id: string): boolean => { const p = groupOf(l, id)?.place; return p?.kind === "float" && !!p.restore; };

export function resizeDock(l: Layout, side: Side, size: number, vp: Vp): Layout {
	const g = dockGroup(l, side);
	if (!g || g.place.kind !== "dock") return l;
	const p = g.place;
	return { ...l, groups: l.groups.map((k) => (k === g ? { ...k, place: { ...p, size: clampDock(side, size, vp) } } : k)) };
}

/** Docks a window on a side: it joins that side's group as a tab, or starts it. `whole` moves its whole group. */
export function dock(l: Layout, id: string, side: Side, vp: Vp, opts: { whole?: boolean; size?: number } = {}): Layout {
	const g0 = groupOf(l, id);
	if (!g0) return l;
	// the comment tools are never a tab of another window (2.23.2): they do not join a side that holds others (the layout is
	// left exactly as it was), and a window docked on the side where they are floats them off first, at their own size
	const there = dockGroup(l, side);
	if (there && there !== g0 && mixesTools(there.tabs, opts.whole ? g0.tabs : [id])) {
		if ((opts.whole ? g0.tabs : [id]).includes(TOOLS)) return l;
		return dock(undock(l, TOOLS, vp), id, side, vp, opts);
	}
	l = remember(l, g0);
	const g = groupOf(l, id)!;
	const ids = opts.whole ? [...g.tabs] : [id];
	if (g.place.kind === "dock" && g.place.side === side && ids.length === g.tabs.length) return focus(l, id);
	const keep = g.place.kind === "dock" && g.place.side === side ? undefined : g.place;
	let next = l;
	for (const t of ids) next = detach(next, t).layout;
	const target = dockGroup(next, side);
	const active = opts.whole && ids.includes(g.active) ? g.active : id;
	if (target) {
		const place = { ...(target.place as DockPlace), collapsed: false };
		next = { ...next, groups: next.groups.map((x) => (x === target ? { tabs: [...x.tabs.filter((t) => !ids.includes(t)), ...ids], active, place } : x)) };
	} else {
		const size = clampDock(side, opts.size ?? (keep && keep.kind === "dock" ? keep.size : defaultSize(side)), vp);
		next = { ...next, groups: [...next.groups, { tabs: ids, active, place: { kind: "dock", side, size, collapsed: false } }] };
	}
	return { ...next, focused: id };
}

/**
 * Puts a window in the edge column beside the chat: it joins the column's group as a tab, or starts it. `whole` moves its
 * whole group (the same rule as `dock`).
 */
export function toEdge(l: Layout, id: string, opts: { whole?: boolean } = {}, vp: Vp = { w: 1440, h: 900 }): Layout {
	const g0 = groupOf(l, id);
	if (!g0) return l;
	const ids = opts.whole ? [...g0.tabs] : [id];
	// the comment tools never share the column with another window (2.23.2): if another window tries to join them there,
	// the layout stays as it was; if the tools themselves are sent home while something else sits in the edge column, the
	// occupant is evicted to the bottom dock so the button always works
	const there = edgeGroup(l);
	if (there && there !== g0 && mixesTools(there.tabs, ids)) {
		if (!toolsAlone(ids)) return l;
		const wasActive = there.active;
		for (const t of [...there.tabs]) l = dock(l, t, "bottom", vp, { size: DEFAULT_DOCK_H });
		if (groupOf(l, wasActive)) l = { ...l, groups: l.groups.map((x) => (x.tabs.includes(wasActive) ? { ...x, active: wasActive } : x)) };
	}
	const g1 = groupOf(l, id);
	if (!g1) return l;
	l = remember(l, g1);
	const g = groupOf(l, id)!;
	const moveIds = opts.whole ? [...g.tabs] : [id];
	if (g.place.kind === "edge" && moveIds.length === g.tabs.length) return focus(l, id);
	let next = l;
	for (const t of moveIds) next = detach(next, t).layout;
	const target = edgeGroup(next);
	const active = opts.whole && moveIds.includes(g.active) ? g.active : id;
	next = target
		? { ...next, groups: next.groups.map((x) => (x === target ? { tabs: [...x.tabs.filter((t) => !moveIds.includes(t)), ...moveIds], active, place: x.place } : x)) }
		: { ...next, groups: [...next.groups, { tabs: moveIds, active, place: { kind: "edge" } }] };
	return { ...next, focused: id };
}

/** Sticks the comment tools as a sticker / ear to one side of a window or the workspace (keeping its remembered floating size). */
export function attachEar(l: Layout, id: string, host: string, side: Side, offset: number): Layout {
	const g0 = groupOf(l, id);
	if (!g0 || !toolsAlone(g0.tabs)) return l;
	if (host !== WORKSPACE_HOST && (host === TOOLS || !groupOf(l, host))) return l;
	l = remember(l, g0);
	const g = groupOf(l, id)!;
	return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, place: { kind: "ear", host, side, offset: clampOffset(offset) } } : x)), focused: id };
}

/** The group a window is in leaves its side, the edge column or its ear host and floats (the whole group, as one window). */
export function undock(l: Layout, id: string, vp: Vp): Layout {
	const g = groupOf(l, id);
	if (!g || (g.place.kind !== "dock" && g.place.kind !== "edge" && g.place.kind !== "ear")) return l;
	const place = floatPlace(l, vp, g.place, id, g.tabs);
	return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, place } : x)), focused: id };
}

/** A tab leaves its group and floats on its own (a single window in its own group is only brought to float). */
export function pullOut(l: Layout, id: string, vp: Vp, at?: { x: number; y: number }): Layout {
	const g = groupOf(l, id);
	if (!g) return l;
	if (g.tabs.length === 1) {
		if (g.place.kind !== "dock" && g.place.kind !== "edge" && g.place.kind !== "ear") return l;
		const u = undock(l, id, vp);
		return at ? move(u, id, at.x, at.y, vp) : u;
	}
	const { layout } = detach(l, id);
	const place = floatPlace(layout, vp, g.place, id);
	const moved = at ? { ...place, ...clampGeo({ ...place, x: at.x, y: at.y }, vp, minWOf([id])) } : place;
	return { ...layout, groups: [...layout.groups, { tabs: [id], active: id, place: moved }], focused: id };
}

/** Drops a window onto another window's tab strip: they become one group. `index` is the tab position (default: last). */
export function mergeInto(l: Layout, id: string, targetId: string, index?: number): Layout {
	if (id === targetId) return l;
	const mine = groupOf(l, id);
	const target = groupOf(l, targetId);
	if (!mine || !target) return l;
	// the comment tools are never a tab of another window, nor take one in (2.23.2): the layout is left exactly as it was
	if (mixesTools(target.tabs.filter((t) => t !== id), [id])) return l;
	if (target.place.kind === "min" || target.place.kind === "pop") return l;
	l = remember(l, mine);
	const { layout } = detach(l, id);
	// id !== targetId, so the target group still exists after the detach
	const t = layout.groups.find((x) => x.tabs.includes(targetId))!;
	const tabs = t.tabs.filter((x) => x !== id);
	const at = index === undefined ? tabs.length : Math.max(0, Math.min(index, tabs.length));
	tabs.splice(at, 0, id);
	const place = t.place.kind === "dock" ? { ...t.place, collapsed: false } : t.place.kind === "float" ? { ...t.place, z: topZ(layout) + 1 } : t.place;
	return { ...layout, groups: layout.groups.map((x) => (x === t ? { tabs, active: id, place } : x)), focused: id };
}

/** Moves a tab to another position in its own group. */
export function reorder(l: Layout, id: string, index: number): Layout {
	const g = groupOf(l, id);
	if (!g) return l;
	const tabs = g.tabs.filter((x) => x !== id);
	tabs.splice(Math.max(0, Math.min(index, tabs.length)), 0, id);
	return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, tabs } : x)) };
}

/** Closes a window. The chat is refused (it can only be collapsed). If the comment tools sat as an ear on it, they re-anchor to a remaining tab or float at their own size. */
export function close(l: Layout, id: string): Layout {
	if (id === CHAT) return l;
	const hostBefore = groupOf(l, id);
	if (!hostBefore) return l;
	const { layout } = detach(remember(l, hostBefore), id);
	const restTab = hostBefore.tabs.find((t) => t !== id);
	const restGroup = restTab ? groupOf(layout, restTab) : undefined;
	let next = layout;
	const toolsG = groupOf(next, TOOLS);
	if (toolsG) {
		const fallbackFloat = (): FloatPlace => ({ kind: "float", z: topZ(next) + 1, ...(next.sizes?.[TOOLS] ?? { x: 120, y: 110, ...FLOAT_SIZE[TOOLS] }) });
		if (toolsG.place.kind === "ear" && toolsG.place.host === id) {
			const place: Place = restGroup ? { ...toolsG.place, host: restGroup.active } : fallbackFloat();
			next = { ...next, groups: next.groups.map((x) => (x === toolsG ? { ...x, place } : x)) };
		} else if ((toolsG.place.kind === "min" || toolsG.place.kind === "pop") && toolsG.place.from.kind === "ear" && toolsG.place.from.host === id) {
			const from: Restorable = restGroup ? { ...toolsG.place.from, host: restGroup.active } : fallbackFloat();
			next = { ...next, groups: next.groups.map((x) => (x === toolsG ? { ...x, place: { kind: toolsG.place.kind, from } as Place } : x)) };
		}
	}
	const filters = { ...next.filters };
	delete filters[id];
	return { ...next, filters, focused: next.focused === id ? (dockGroup(next, "left")?.active ?? null) : next.focused };
}
export const canClose = (id: string) => id !== CHAT;

/**
 * Opens a window that was closed where the page's default layout keeps it: as a tab beside a window of its default group that
 * is open, else docked on the default side, else floating. An open window is only brought to the front. Nothing a user moved
 * elsewhere is moved back: only the reopened window is placed.
 */
export function reopen(l: Layout, id: string, def: Layout, vp: Vp): Layout {
	if (groupOf(l, id)) return open(l, id, vp);
	const home = groupOf(def, id);
	const opened = open(l, id, vp);
	if (!home) return opened;
	const mate = home.tabs.find((t) => t !== id && groupOf(l, t));
	if (mate) return mergeInto(opened, id, mate);
	const p = home.place.kind === "min" || home.place.kind === "pop" ? home.place.from : home.place;
	return p.kind === "dock" ? dock(opened, id, p.side, vp, { size: p.size }) : p.kind === "edge" ? toEdge(opened, id) : opened;
}

/** Collapses a docked group to a strip, or minimises a floating / edge / ear one. Works for the chat. */
export function collapse(l: Layout, id: string, on = true): Layout {
	const g = groupOf(l, id);
	if (!g) return l;
	const p = g.place;
	if (p.kind === "dock") return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, place: { ...p, collapsed: on } } : x)) };
	if ((p.kind === "float" || p.kind === "edge" || p.kind === "ear") && on) return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, place: { kind: "min", from: p } } : x)) };
	if (p.kind === "min" && !on) return { ...l, groups: l.groups.map((x) => (x === g ? { ...x, place: p.from } : x)) };
	return l;
}
export const minimise = (l: Layout, id: string) => collapse(l, id, true);

/** Rail click: present and in front → close it (the chat only collapses); else open it. */
export function toggle(l: Layout, id: string, vp: Vp): Layout {
	const g = groupOf(l, id);
	const visible = g && g.place.kind !== "min" && g.place.kind !== "pop" && !(g.place.kind === "dock" && g.place.collapsed);
	if (g && visible && l.focused === id && g.active === id) return id === CHAT ? collapse(l, id) : close(l, id);
	return open(l, id, vp);
}

/** Pops a window out to its own OS window. It remembers where it was. */
export function popOut(l: Layout, id: string, vp: Vp): Layout {
	const g = groupOf(l, id);
	if (!g || g.place.kind === "pop") return l;
	const from = restorable(g.place);
	const { layout } = detach(l, id);
	return { ...layout, groups: [...layout.groups, { tabs: [id], active: id, place: { kind: "pop", from: clampPlace(from, vp, minWOf([id])) } }], focused: layout.focused === id ? null : layout.focused };
}

/** The popped-out window closes: it docks back (into that side's group) or floats where it was. */
export function popIn(l: Layout, id: string, vp: Vp): Layout {
	const g = groupOf(l, id);
	if (!g || g.place.kind !== "pop") return l;
	const from = clampPlace(g.place.from, vp, minWOf([id]));
	const { layout } = detach(l, id);
	// it floats at its own last size first: if the side or the column refuses it (the comment tools never join another window,
	// 2.23.2), that is where it stays, not at the 720 px default
	if (from.kind === "dock") return dock(addGroup(layout, id, { kind: "float", z: topZ(layout) + 1, ...newFloatGeo(layout, vp, id) }), id, from.side, vp, { size: from.size });
	if (from.kind === "edge") return toEdge(addGroup(layout, id, { kind: "float", z: topZ(layout) + 1, ...newFloatGeo(layout, vp, id) }), id);
	if (from.kind === "ear") return attachEar(addGroup(layout, id, { kind: "float", z: topZ(layout) + 1, ...newFloatGeo(layout, vp, id) }), id, from.host, from.side, from.offset);
	return { ...layout, groups: [...layout.groups, { tabs: [id], active: id, place: { ...from, z: topZ(layout) + 1 } }], focused: id };
}
export const poppedOut = (l: Layout): string[] => l.groups.filter((g) => g.place.kind === "pop").flatMap((g) => g.tabs);
/** Every popped window docked back where it was: the OS windows are gone after a restart. */
export function popInAll(l: Layout, vp: Vp): Layout {
	let next = l;
	for (const id of poppedOut(l)) next = popIn(next, id, vp);
	return next;
}

export function setFilter(l: Layout, id: string, filter: string | undefined): Layout {
	const filters = { ...l.filters };
	if (filter === undefined) delete filters[id];
	else filters[id] = filter;
	return { ...l, filters };
}

/**
 * The layout as it is drawn on one page (B5): only the windows `shown` keeps. A group keeps its place and order with the
 * hidden tabs left out; a group with nothing left is not drawn; a hidden active tab gives the front to the first one shown.
 * Nothing is removed from the real layout: a page's windows come back, where they were, when that page is opened again.
 */
export function filterLayout(l: Layout, shown: (id: string) => boolean): Layout {
	let changed = false;
	const groups: Group[] = [];
	for (const g of l.groups) {
		const tabs = g.tabs.filter(shown);
		if (tabs.length === g.tabs.length) {
			groups.push(g);
			continue;
		}
		changed = true;
		if (tabs.length) groups.push({ ...g, tabs, active: tabs.includes(g.active) ? g.active : tabs[0] });
	}
	return changed ? { ...l, groups, focused: l.focused && shown(l.focused) ? l.focused : null } : l;
}

// ---- drag targets ----

export type DropTarget =
	| { kind: "side"; side: Side }
	| { kind: "tabs"; targetId: string }
	| { kind: "ear"; host: string; side: Side; offset: number; line: { x: number; y: number; w: number; h: number }; label: string }
	| null;
export const EDGE = 48;

/** Which side a dragged window docks to when the pointer is within `edge` px of a screen edge (nearest edge in a corner). */
export function dockSideAt(vp: Vp, x: number, y: number, edge = EDGE): Side | null {
	const d: [Side, number][] = [
		["left", x],
		["right", vp.w - x],
		["top", y],
		["bottom", vp.h - y],
	];
	const near = d.filter(([, v]) => v >= 0 && v <= edge).sort((a, b) => a[1] - b[1]);
	return near[0]?.[0] ?? null;
}

export interface StripRect {
	/** any tab id of the group the strip belongs to (the active one) */
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
}
/** The part of the screen a window can dock in: the work area (below the top bar, right of the rail). */
export interface Zone {
	x: number;
	y: number;
	w: number;
	h: number;
}
/** How deep a dock zone reaches into the work area: a clear band, never under 110 px, at most a fifth of the area (260 px). */
export function snapBand(z: Zone, side: Side): number {
	const len = isVertical(side) ? z.w : z.h;
	return Math.round(Math.max(110, Math.min(len * 0.2, 260)));
}
/** The four dock zones as rectangles, to draw them while a window is dragged and to hit-test them. */
export function snapZones(z: Zone): { side: Side; x: number; y: number; w: number; h: number }[] {
	const l = snapBand(z, "left"), r = snapBand(z, "right"), t = snapBand(z, "top"), b = snapBand(z, "bottom");
	return [
		{ side: "left", x: z.x, y: z.y, w: l, h: z.h },
		{ side: "right", x: z.x + z.w - r, y: z.y, w: r, h: z.h },
		{ side: "top", x: z.x, y: z.y, w: z.w, h: t },
		{ side: "bottom", x: z.x, y: z.y + z.h - b, w: z.w, h: b },
	];
}
/** The zone the pointer is in; in a corner (two zones overlap) the one whose edge the pointer is nearer, as a share of its band. */
export function dockSideInZone(z: Zone, x: number, y: number): Side | null {
	const hits = snapZones(z)
		.filter((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
		.map((r) => {
			const depth = r.side === "left" ? x - r.x : r.side === "right" ? r.x + r.w - x : r.side === "top" ? y - r.y : r.y + r.h - y;
			return { side: r.side, share: depth / (isVertical(r.side) ? r.w : r.h) };
		})
		.sort((a, b) => a.share - b.share);
	return hits[0]?.side ?? null;
}
/**
 * What a dragged window drops on: a tab strip first (it joins that group), else a dock zone (it docks there). With the work
 * area's `zone` the zones are the bands at its edges (drawn while dragging); without, the 48 px at the screen's edges.
 */
export function dropTarget(vp: Vp, strips: StripRect[], x: number, y: number, dragging?: string, zone?: Zone): DropTarget {
	const s = strips.find((r) => r.id !== dragging && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
	if (s) return { kind: "tabs", targetId: s.id };
	const side = zone ? dockSideInZone(zone, x, y) : dockSideAt(vp, x, y);
	return side ? { kind: "side", side } : null;
}
/** The index a tab dropped at pointer x takes among tabs with the given left edges and widths. */
export function tabIndexAt(tabs: { x: number; w: number }[], x: number): number {
	const i = tabs.findIndex((t) => x < t.x + t.w / 2);
	return i < 0 ? tabs.length : i;
}

/**
 * Nearest edge of an in-app window or workspace within `snap` px when dragging the comment tools as a sticker / ear.
 * Prefers a floating/docked window edge over the workspace edge when both are within reach. Returns null outside `snap`
 * so normal floating drops anywhere else stay unaffected.
 */
export function earTarget(hosts: readonly EarHostRect[], x: number, y: number, snap = EAR_SNAP): Extract<DropTarget, { kind: "ear" }> | null {
	type Hit = Extract<DropTarget, { kind: "ear" }> & { dist: number; inside: boolean };
	const hits: Hit[] = [];
	for (const h of hosts) {
		if (h.w < 40 || h.h < 40) continue;
		const alongY = y >= h.y - snap && y <= h.y + h.h + snap;
		const alongX = x >= h.x - snap && x <= h.x + h.w + snap;
		const ox = clampOffset((x - h.x) / h.w);
		const oy = clampOffset((y - h.y) / h.h);
		const candidates: [Side, number, boolean, number, { x: number; y: number; w: number; h: number }][] = [
			["left", Math.abs(x - h.x), alongY, oy, { x: h.inside ? h.x : h.x - 2, y: h.y, w: 4, h: h.h }],
			["right", Math.abs(x - (h.x + h.w)), alongY, oy, { x: h.inside ? h.x + h.w - 4 : h.x + h.w - 2, y: h.y, w: 4, h: h.h }],
			["top", Math.abs(y - h.y), alongX, ox, { x: h.x, y: h.inside ? h.y : h.y - 2, w: h.w, h: 4 }],
			["bottom", Math.abs(y - (h.y + h.h)), alongX, ox, { x: h.x, y: h.inside ? h.y + h.h - 4 : h.y + h.h - 2, w: h.w, h: 4 }],
		];
		for (const [side, dist, ok, offset, line] of candidates) {
			if (ok && dist <= snap) hits.push({ kind: "ear", host: h.id, side, offset, line, label: h.label, dist, inside: !!h.inside });
		}
	}
	if (!hits.length) return null;
	const minDist = Math.min(...hits.map((c) => c.dist));
	const win = hits.filter((c) => !c.inside && c.dist <= minDist + 6).sort((a, b) => a.dist - b.dist)[0];
	const best = win ?? hits.sort((a, b) => a.dist - b.dist)[0];
	return { kind: "ear", host: best.host, side: best.side, offset: best.offset, line: best.line, label: best.label };
}

// ---- repair: every invariant, applied to anything read from disk or after the window changed size ----

export function normalize(raw: Layout, vp: Vp): Layout {
	const seen = new Set<string>();
	const sideTaken = new Map<Side, Group>();
	let edge: Group | undefined;
	const groups: Group[] = [];
	for (const g of Array.isArray(raw?.groups) ? raw.groups : []) {
		const tabs = (Array.isArray(g?.tabs) ? g.tabs : []).filter((t) => {
			if (!isWindowId(t) || seen.has(t)) return false;
			seen.add(t);
			return true;
		});
		if (!tabs.length || !g.place) continue;
		const active = tabs.includes(g.active) ? g.active : tabs[0];
		const place = fixPlace(g.place, vp, minWOf(tabs));
		if (!place) continue;
		if (place.kind === "dock") {
			const have = sideTaken.get(place.side);
			if (have) {
				have.tabs.push(...tabs);
				continue;
			}
			const ng = { tabs, active, place };
			sideTaken.set(place.side, ng);
			groups.push(ng);
			continue;
		}
		if (place.kind === "edge") {
			// one edge column: a second one joins the first as tabs
			if (edge) {
				edge.tabs.push(...tabs);
				continue;
			}
			edge = { tabs, active, place };
			groups.push(edge);
			continue;
		}
		groups.push({ tabs, active, place });
	}
	// the comment tools never share a group (a layout saved before 2.23.2 may have them as a tab of a docked group): they
	// leave it and float on their own, at their remembered size, else as the slim column
	const sizesIn = cleanSizes(raw?.sizes);
	const mixed = groups.find((g) => g.tabs.includes(TOOLS) && g.tabs.length > 1);
	if (mixed) {
		mixed.tabs = mixed.tabs.filter((t) => t !== TOOLS);
		if (mixed.active === TOOLS) mixed.active = mixed.tabs[0];
		const at = sizesIn?.[TOOLS] ?? { x: 120, y: 110, ...FLOAT_SIZE[TOOLS] };
		groups.push({ tabs: [TOOLS], active: TOOLS, place: { kind: "float", z: Number.MAX_SAFE_INTEGER, ...clampGeo(at, vp, TOOLS_W) } });
	}
	// an edge column holding panels other than the comment tools blocks the tools' "home column" button: evict those panels to bottom dock
	if (edge && edge.tabs.length && !toolsAlone(edge.tabs)) {
		const bottom = sideTaken.get("bottom");
		if (bottom && toolsAlone(bottom.tabs)) {
			const at = sizesIn?.[TOOLS] ?? { x: 120, y: 110, ...FLOAT_SIZE[TOOLS] };
			bottom.place = { kind: "float", z: Number.MAX_SAFE_INTEGER, ...clampGeo(at, vp, TOOLS_W) };
			edge.place = { kind: "dock", side: "bottom", size: clampDock("bottom", DEFAULT_DOCK_H, vp), collapsed: false };
			sideTaken.set("bottom", edge);
		} else if (bottom) {
			bottom.tabs.push(...edge.tabs);
			const ei = groups.indexOf(edge);
			if (ei >= 0) groups.splice(ei, 1);
		} else {
			edge.place = { kind: "dock", side: "bottom", size: clampDock("bottom", DEFAULT_DOCK_H, vp), collapsed: false };
			sideTaken.set("bottom", edge);
		}
	}
	// an ear placement belongs only to the comment tools alone, and only on a host present in the layout (or workspace)
	for (const g of groups) {
		const hostBad = (host: string) => host !== WORKSPACE_HOST && (host === TOOLS || !seen.has(host));
		const fallbackGeo = () => clampGeo(sizesIn?.[g.active] ?? { x: 120, y: 110, ...(FLOAT_SIZE[g.active] ?? defaultFloat(vp)) }, vp, minWOf(g.tabs));
		if (g.place.kind === "ear" && (!toolsAlone(g.tabs) || hostBad(g.place.host))) {
			g.place = { kind: "float", z: Number.MAX_SAFE_INTEGER, ...fallbackGeo() };
		} else if ((g.place.kind === "min" || g.place.kind === "pop") && g.place.from.kind === "ear" && (!toolsAlone(g.tabs) || hostBad(g.place.from.host))) {
			g.place = { kind: g.place.kind, from: { kind: "float", z: 1, ...fallbackGeo() } } as Place;
		}
	}
	// z: keep the order, make it 1..n
	const floats = groups.filter((g) => g.place.kind === "float").sort((a, b) => (a.place as FloatPlace).z - (b.place as FloatPlace).z);
	floats.forEach((g, i) => ((g.place as FloatPlace).z = i + 1));
	const sizes = sizesIn;
	let out: Layout = { groups, focused: raw?.focused && seen.has(raw.focused) ? raw.focused : null, filters: cleanFilters(raw?.filters, seen), ...(sizes ? { sizes } : {}) };
	if (!seen.has(CHAT)) {
		const left = dockGroup(out, "left");
		out = left
			? { ...out, groups: out.groups.map((g) => (g === left ? { ...g, tabs: [CHAT, ...g.tabs] } : g)) }
			: { ...out, groups: [{ tabs: [CHAT], active: CHAT, place: { kind: "dock", side: "left", size: DEFAULT_DOCK, collapsed: false } }, ...out.groups] };
	}
	return out;
}
function cleanFilters(f: unknown, ids: Set<string>): Record<string, string> {
	if (!f || typeof f !== "object") return {};
	return Object.fromEntries(Object.entries(f as Record<string, unknown>).filter(([k, v]) => ids.has(k) && typeof v === "string")) as Record<string, string>;
}
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** The remembered floating sizes, kept as stored (a window is fitted to the screen when it floats again). */
function cleanSizes(raw: unknown): Record<string, Geo> | undefined {
	if (!raw || typeof raw !== "object") return undefined;
	const out: Record<string, Geo> = {};
	for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
		const o = v as Record<string, unknown> | null;
		if (!isWindowId(k) || !o || typeof o !== "object") continue;
		const g = { x: num(o.x, NaN), y: num(o.y, NaN), w: num(o.w, NaN), h: num(o.h, NaN) };
		if ([g.x, g.y, g.w, g.h].every(Number.isFinite) && g.w > 0 && g.h > 0) out[k] = g;
	}
	return Object.keys(out).length ? out : undefined;
}
function fixRestorable(p: unknown, vp: Vp, minW = MIN_W): Restorable | null {
	const o = p as Record<string, unknown> | null;
	if (!o || typeof o !== "object") return null;
	if (o.kind === "float") {
			const r = o.restore as Record<string, unknown> | undefined;
			const restore = r && typeof r === "object" ? clampGeo({ x: num(r.x, 0), y: num(r.y, 0), w: num(r.w, 720), h: num(r.h, 520) }, vp, minW) : undefined;
			return { kind: "float", z: num(o.z, 1), ...clampGeo({ x: num(o.x, 0), y: num(o.y, 0), w: num(o.w, 720), h: num(o.h, 520) }, vp, minW), ...(restore ? { restore } : {}) };
		}
	if (o.kind === "dock" && (SIDES as readonly unknown[]).includes(o.side)) return { kind: "dock", side: o.side as Side, size: clampDock(o.side as Side, num(o.size, defaultSize(o.side as Side)), vp), collapsed: o.collapsed === true };
	if (o.kind === "edge") return { kind: "edge" };
	if (o.kind === "ear" && (SIDES as readonly unknown[]).includes(o.side) && (o.host === WORKSPACE_HOST || (isWindowId(o.host) && o.host !== TOOLS))) {
		return { kind: "ear", host: o.host, side: o.side as Side, offset: clampOffset(num(o.offset, 0.5)) };
	}
	return null;
}
function fixPlace(p: unknown, vp: Vp, minW = MIN_W): Place | null {
	const o = p as Record<string, unknown> | null;
	if (o && (o.kind === "min" || o.kind === "pop")) {
		const from = fixRestorable(o.from, vp, minW);
		return from ? { kind: o.kind, from } : null;
	}
	return fixRestorable(p, vp, minW);
}

// ---- the store: one layout for the app ----

export interface LayoutStore {
	version: 1;
	/** the one layout, shared by every page and every OS window */
	shared?: Layout;
	/** pages whose own windows were added to the shared layout (a page adds them once, so a window the user closed stays closed) */
	visited?: string[];
	/** the per-page layouts of the first Phase 9 builds: kept in the file format only (no longer read) */
	pages: Record<string, Layout>;
	/** the page that was open when the app closed */
	current?: string;
	/** the list sidebar between the rail and the chat (BIM Crew's Explorer / Sessions column) */
	sidebar?: SidebarState;
	/** one-time repairs already applied to `shared` (a later start never applies one twice) */
	migrated?: string[];
}
export const emptyStore = (): LayoutStore => ({ version: 1, pages: {} });

/**
 * The list sidebar (B3), as BIM Crew's secondary column (App.tsx: ProjectSidebar / SessionSidebar + ResizeHandle): which list
 * page it shows, whether it is open, its width. A rail click on the list that is showing closes it; dragging its edge
 * `SIDEBAR_COLLAPSE` px past the minimum closes it too.
 */
export interface SidebarState {
	id: string | null;
	open: boolean;
	width: number;
	/** the filter the list was opened with (a link from another panel, the agent's open_panel) */
	filter?: string;
}
export const SIDEBAR_MIN = 240;
export const SIDEBAR_MAX = 600;
export const SIDEBAR_DEFAULT = 340;
export const SIDEBAR_COLLAPSE = 56;
export const clampSidebar = (w: number): number => Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, Math.round(w)));
export const emptySidebar = (): SidebarState => ({ id: null, open: false, width: SIDEBAR_DEFAULT });
export function cleanSidebar(raw: unknown): SidebarState {
	const o = raw as Record<string, unknown> | null;
	if (!o || typeof o !== "object") return emptySidebar();
	const id = typeof o.id === "string" ? o.id : null;
	return { id, open: id !== null && o.open === true, width: clampSidebar(num(o.width, SIDEBAR_DEFAULT)), ...(typeof o.filter === "string" ? { filter: o.filter } : {}) };
}

/** The shared layout; a store without one starts from the open page's default. */
export function sharedLayout(s: LayoutStore, page: string, defaultFor: (page: string) => Layout, vp: Vp): Layout {
	return normalize(s.shared ?? defaultFor(page), vp);
}
export function withShared(s: LayoutStore, l: Layout, visited?: string[]): LayoutStore {
	return { ...s, shared: l, ...(visited ? { visited } : {}) };
}

/**
 * Adds the windows of a page's default layout that the layout does not have, each where the default puts it (beside a
 * default mate that is open, else docked on its default side). Windows already open stay where they are, every existing group
 * keeps the tab it had in front, and the focus does not move: a page you open must not rearrange what you arranged.
 */
export function addMissing(l: Layout, def: Layout, vp: Vp): Layout {
	const front = new Map<string, string>();
	for (const g of l.groups) for (const t of g.tabs) front.set(t, g.active);
	let next = l;
	for (const g of def.groups) for (const id of g.tabs) if (!groupOf(next, id)) next = reopen(next, id, def, vp);
	return {
		...next,
		focused: l.focused,
		groups: next.groups.map((g) => {
			const was = g.tabs.map((t) => front.get(t)).find((a): a is string => !!a && g.tabs.includes(a));
			return was && was !== g.active ? { ...g, active: was } : g;
		}),
	};
}

/** Reads a store from whatever was on disk. Damaged → an empty store (every page then uses its default). */
export function parseStore(text: string | null | undefined, vp: Vp): LayoutStore {
	if (!text) return emptyStore();
	try {
		const j = JSON.parse(text) as Partial<LayoutStore>;
		if (!j || j.version !== 1 || typeof j.pages !== "object" || j.pages === null) return emptyStore();
		const pages: Record<string, Layout> = {};
		for (const [k, v] of Object.entries(j.pages)) if (v && typeof v === "object") pages[k] = normalize(v as Layout, vp);
		const out: LayoutStore = { version: 1, pages };
			if (j.shared && typeof j.shared === "object") out.shared = normalize(j.shared as Layout, vp);
			if (Array.isArray(j.visited)) out.visited = j.visited.filter((x): x is string => typeof x === "string");
		if (typeof j.current === "string") out.current = j.current;
		if (j.sidebar) out.sidebar = cleanSidebar(j.sidebar);
		if (Array.isArray(j.migrated)) out.migrated = j.migrated.filter((x): x is string => typeof x === "string");
		return out;
	} catch {
		return emptyStore();
	}
}

/** Checks the invariants; returns the problems (empty = valid). Used by the tests and by the page registry's test. */
export function problems(l: Layout): string[] {
	const out: string[] = [];
	const seen = new Set<string>();
	const docks = new Set<string>();
	for (const g of l.groups) {
		if (!g.tabs.length) out.push("empty group");
		if (!g.tabs.includes(g.active)) out.push(`active ${g.active} not in its group`);
		for (const t of g.tabs) {
			if (!isWindowId(t)) out.push(`unknown window ${t}`);
			if (seen.has(t)) out.push(`window ${t} twice`);
			seen.add(t);
		}
		if (g.place.kind === "dock") {
			if (docks.has(g.place.side)) out.push(`two groups on ${g.place.side}`);
			docks.add(g.place.side);
		}
		if (g.place.kind === "edge") {
			if (docks.has("edge")) out.push("two edge columns");
			docks.add("edge");
		}
		if (g.place.kind === "ear") {
			if (!toolsAlone(g.tabs)) out.push("ear with non-tools");
			if (g.place.host !== WORKSPACE_HOST && (g.place.host === TOOLS || !groupOf(l, g.place.host))) out.push(`ear on missing host ${g.place.host}`);
		}
		if ((g.place.kind === "min" || g.place.kind === "pop") && g.place.from.kind === "ear") {
			if (!toolsAlone(g.tabs)) out.push("ear with non-tools");
			if (g.place.from.host !== WORKSPACE_HOST && (g.place.from.host === TOOLS || !groupOf(l, g.place.from.host))) out.push(`ear on missing host ${g.place.from.host}`);
		}
	}
	if (!seen.has(CHAT)) out.push("no chat");
	if (l.focused !== null && !seen.has(l.focused)) out.push("focus on a missing window");
	return out;
}
