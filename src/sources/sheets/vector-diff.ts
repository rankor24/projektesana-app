// Sheet comparison from the PDF vectors (task 5.4): what changed between two issues of a sheet, named — lines added,
// removed or moved, texts added / removed / moved, dimension values changed. Pixel diffs (BIM Crew blueprint-diff) show
// where; this says what.
//
// Pages are paired by sheet number (read from the page text) and else by order. Both pages are aligned on their sheet
// frame (the largest rectangle of stroked lines): coordinates become millimetres from the frame's corner, scaled to A's
// frame, so a sheet re-plotted with another margin or paper size still lines up.
import { pdfGeometry, type Segment } from "../extract/kl-geometry.js";
import type { SheetDiffRow } from "../../shared/api.js";
import type { SheetChangeRow } from "../../shared/sheet-changes.js";

export interface PageText {
	str: string;
	x: number;
	y: number;
}

export interface SheetPage {
	page: number;
	sheetNo: string | null;
	segments: Segment[];
	texts: PageText[];
	frame: { x0: number; y0: number; x1: number; y1: number } | null;
	sizeMm: { w: number; h: number };
}

export type SheetChange =
	| { kind: "line-added" | "line-removed"; seg: Segment; length: number }
	| { kind: "line-moved"; from: Segment; to: Segment; dx: number; dy: number; length: number }
	| { kind: "text-added" | "text-removed"; text: PageText }
	| { kind: "text-moved"; from: PageText; to: PageText }
	| { kind: "dimension-changed"; from: PageText; to: PageText };

export interface PageDiff {
	a: number;
	b: number;
	sheetNo: string | null;
	changes: SheetChange[];
	/** short sentences for the agent and the list */
	summary: string[];
}

const PT_MM = 25.4 / 72;
const SHEET_NO = /\b([A-ZĀ-Ž]{1,4}[- ]?\d{1,3}(?:\.\d{1,2})?)\b/u;
const DIMENSION = /^\d{2,6}(?:[.,]\d{1,2})?$/;
const len = (s: Segment) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);

/** Lines (sheet mm) and positioned texts (sheet mm, origin bottom-left) of every page. */
export async function readSheet(bytes: Uint8Array): Promise<SheetPage[]> {
	const geo = await pdfGeometry(bytes, { minLengthPt: 1 });
	const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
	const task = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
	const doc = await task.promise;
	try {
		const out: SheetPage[] = [];
		for (const g of geo) {
			const page = await doc.getPage(g.page);
			const [vx0, vy0] = page.view;
			const tc = await page.getTextContent();
			const texts = tc.items
				.filter((it): it is Extract<typeof it, { str: string }> => "str" in it && it.str.trim() !== "")
				.map((it) => ({ str: it.str.trim(), x: Math.round((it.transform[4] - vx0) * PT_MM * 100) / 100, y: Math.round((it.transform[5] - vy0) * PT_MM * 100) / 100 }));
			// the sheet number sits in the title block, lower right: take the match nearest to that corner
			const cand = texts.filter((t) => SHEET_NO.test(t.str) && !DIMENSION.test(t.str)).sort((p, q) => q.x - q.y - (p.x - p.y));
			out.push({ page: g.page, sheetNo: cand[0] ? SHEET_NO.exec(cand[0].str)![1].replace(" ", "-") : null, segments: g.segments, texts, frame: frameOf(g.segments), sizeMm: g.sheetMm });
			page.cleanup();
		}
		return out;
	} finally {
		await task.destroy();
	}
}

/** The sheet frame: the bounding box of the longest horizontal and vertical lines (the border is the longest thing drawn). */
export function frameOf(segs: Segment[]): SheetPage["frame"] {
	const hv = segs.filter((s) => Math.abs(s.x1 - s.x2) < 0.05 || Math.abs(s.y1 - s.y2) < 0.05);
	if (hv.length < 4) return null;
	const longest = Math.max(...hv.map(len));
	const border = hv.filter((s) => len(s) > longest * 0.6);
	const xs = border.flatMap((s) => [s.x1, s.x2]);
	const ys = border.flatMap((s) => [s.y1, s.y2]);
	return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function aligner(a: SheetPage, b: SheetPage): (x: number, y: number) => [number, number] {
	if (!a.frame || !b.frame) return (x, y) => [x, y];
	const sx = (a.frame.x1 - a.frame.x0) / (b.frame.x1 - b.frame.x0 || 1);
	const sy = (a.frame.y1 - a.frame.y0) / (b.frame.y1 - b.frame.y0 || 1);
	return (x, y) => [(x - b.frame!.x0) * sx + a.frame!.x0, (y - b.frame!.y0) * sy + a.frame!.y0];
}

const segKey = (s: Segment, tol: number) => {
	const r = (v: number) => Math.round(v / tol);
	const p = `${r(s.x1)},${r(s.y1)}`;
	const q = `${r(s.x2)},${r(s.y2)}`;
	return p < q ? `${p}|${q}` : `${q}|${p}`;
};

const near = (s: Segment, t: Segment, tol: number) => {
	const d1 = Math.hypot(s.x1 - t.x1, s.y1 - t.y1) + Math.hypot(s.x2 - t.x2, s.y2 - t.y2);
	const d2 = Math.hypot(s.x1 - t.x2, s.y1 - t.y2) + Math.hypot(s.x2 - t.x1, s.y2 - t.y1);
	return Math.min(d1, d2) <= tol * 2;
};

const direction = (s: Segment) => {
	const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
	return ((a % Math.PI) + Math.PI) % Math.PI;
};

/**
 * A bucket grid over points: what lies within one cell of a point is in the 3×3 cells around it. The diff used to test every
 * line of A against every line of B (two sheets of 30 000 lines: 900 million tests on the app's main thread, the whole window
 * stood still); with the grid each line looks at its few neighbours.
 */
class Grid<T> {
	private cells = new Map<string, T[]>();
	constructor(private cell: number) {}
	private key = (cx: number, cy: number) => `${cx},${cy}`;
	add(x: number, y: number, v: T) {
		const k = this.key(Math.floor(x / this.cell), Math.floor(y / this.cell));
		const l = this.cells.get(k);
		if (l) l.push(v);
		else this.cells.set(k, [v]);
	}
	*around(x: number, y: number): Generator<T> {
		const cx = Math.floor(x / this.cell);
		const cy = Math.floor(y / this.cell);
		for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) yield* this.cells.get(this.key(cx + i, cy + j)) ?? [];
	}
}

const mid = (s: Segment): [number, number] => [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2];

/** Segments indexed by their midpoint: two lines that are `near` have midpoints within 2·tol, so a 2·tol cell finds them. */
function segGrid(segs: Segment[], tol: number): Grid<Segment> {
	const g = new Grid<Segment>(tol * 2);
	for (const s of segs) g.add(...mid(s), s);
	return g;
}
const hasNear = (s: Segment, g: Grid<Segment>, tol: number) => {
	for (const t of g.around(...mid(s))) if (near(s, t, tol)) return true;
	return false;
};

export function diffPages(a: SheetPage, b: SheetPage, tol = 0.3): PageDiff {
	const al = aligner(a, b);
	const bSegs = b.segments.map((s) => {
		const [x1, y1] = al(s.x1, s.y1);
		const [x2, y2] = al(s.x2, s.y2);
		return { x1, y1, x2, y2 };
	});
	const bTexts = b.texts.map((t) => {
		const [x, y] = al(t.x, t.y);
		return { ...t, x, y };
	});
	const aKeys = new Set(a.segments.map((s) => segKey(s, tol)));
	const bKeys = new Set(bSegs.map((s) => segKey(s, tol)));
	const aGrid = segGrid(a.segments, tol);
	const bGrid = segGrid(bSegs, tol);
	const removed = a.segments.filter((s) => !bKeys.has(segKey(s, tol)) && !hasNear(s, bGrid, tol));
	const added = bSegs.filter((s) => !aKeys.has(segKey(s, tol)) && !hasNear(s, aGrid, tol));
	const changes: SheetChange[] = [];
	// a removed line and an added line of the same length and direction: the line moved. Of those, the NEAREST one (the first
	// one anywhere on the sheet paired a short line with its twin across the page: "moved by 226 mm"). Added lines are kept in
	// buckets of length × direction, so each removed line looks only at its own kind.
	const DIR = 0.01;
	const kindKey = (l: number, d: number) => `${l},${d}`;
	const byKind = new Map<string, Segment[]>();
	for (const s of added) {
		const k = kindKey(Math.round(len(s) / tol), Math.round(direction(s) / DIR));
		const l = byKind.get(k);
		if (l) l.push(s);
		else byKind.set(k, [s]);
	}
	const taken = new Set<Segment>();
	const movedFrom = new Set<Segment>();
	for (const r of removed) {
		const lr = len(r);
		const dr = direction(r);
		const [rx, ry] = mid(r);
		let best: Segment | null = null;
		let bestD = Infinity;
		const lk = Math.round(lr / tol);
		const dk = Math.round(dr / DIR);
		// direction wraps at π: a line at 179.9° and one at 0.1° point the same way
		const wrap = Math.round(Math.PI / DIR);
		const dks = [dk - 1, dk, dk + 1].flatMap((d) => [d, d - wrap, d + wrap]);
		for (let i = -1; i <= 1; i++)
			for (const d of dks)
				for (const x of byKind.get(kindKey(lk + i, d)) ?? []) {
					if (taken.has(x) || Math.abs(len(x) - lr) > tol) continue;
					const dd = Math.abs(direction(x) - dr);
					if (Math.min(dd, Math.PI - dd) >= DIR) continue;
					const [mx, my] = mid(x);
					const dist = Math.hypot(mx - rx, my - ry);
					if (dist < bestD) (best = x), (bestD = dist);
				}
		if (!best) continue;
		const m = best;
		const dx = Math.round(((m.x1 + m.x2) / 2 - rx) * 100) / 100;
		const dy = Math.round(((m.y1 + m.y2) / 2 - ry) * 100) / 100;
		changes.push({ kind: "line-moved", from: r, to: m, dx, dy, length: Math.round(lr * 100) / 100 });
		taken.add(m);
		movedFrom.add(r);
	}
	for (const s of removed) if (!movedFrom.has(s)) changes.push({ kind: "line-removed", seg: s, length: Math.round(len(s) * 100) / 100 });
	for (const s of added) if (!taken.has(s)) changes.push({ kind: "line-added", seg: s, length: Math.round(len(s) * 100) / 100 });

	// texts: by string and by place, each through an index (the lowest free index wins, as the plain scan did)
	const used = new Set<number>();
	const tTol = 1;
	const byStr = new Map<string, number[]>();
	const tGrid = new Grid<number>(tTol);
	bTexts.forEach((u, i) => {
		const l = byStr.get(u.str);
		if (l) l.push(i);
		else byStr.set(u.str, [i]);
		tGrid.add(u.x, u.y, i);
	});
	const first = (it: Iterable<number>, ok: (i: number) => boolean) => {
		let m = -1;
		for (const i of it) if (!used.has(i) && (m < 0 || i < m) && ok(i)) m = i;
		return m;
	};
	for (const t of a.texts) {
		const close = (i: number) => Math.hypot(bTexts[i].x - t.x, bTexts[i].y - t.y) <= tTol;
		const same = first(byStr.get(t.str) ?? [], close);
		if (same >= 0) {
			used.add(same);
			continue;
		}
		const at = first(tGrid.around(t.x, t.y), close);
		if (at >= 0 && DIMENSION.test(t.str) && DIMENSION.test(bTexts[at].str)) {
			used.add(at);
			changes.push({ kind: "dimension-changed", from: t, to: bTexts[at] });
			continue;
		}
		const moved = first(byStr.get(t.str) ?? [], () => true);
		if (moved >= 0) {
			used.add(moved);
			changes.push({ kind: "text-moved", from: t, to: bTexts[moved] });
			continue;
		}
		changes.push({ kind: "text-removed", text: t });
	}
	bTexts.forEach((u, i) => !used.has(i) && changes.push({ kind: "text-added", text: u }));
	return { a: a.page, b: b.page, sheetNo: a.sheetNo ?? b.sheetNo, changes, summary: changes.map(describe) };
}

const mm = (v: number) => `${v.toFixed(1)} mm`;
export function describe(c: SheetChange): string {
	switch (c.kind) {
		case "line-moved":
			return `līnija ${mm(c.length)} pārvietota par ${mm(Math.hypot(c.dx, c.dy))} (x ${c.dx >= 0 ? "+" : ""}${c.dx.toFixed(1)}, y ${c.dy >= 0 ? "+" : ""}${c.dy.toFixed(1)} mm lapā)`;
		case "line-added":
			return `jauna līnija ${mm(c.length)} pie (${c.seg.x1.toFixed(0)}; ${c.seg.y1.toFixed(0)}) mm`;
		case "line-removed":
			return `noņemta līnija ${mm(c.length)} pie (${c.seg.x1.toFixed(0)}; ${c.seg.y1.toFixed(0)}) mm`;
		case "dimension-changed":
			return `izmērs ${c.from.str} → ${c.to.str}`;
		case "text-moved":
			return `teksts “${c.from.str}” pārvietots`;
		case "text-added":
			return `jauns teksts “${c.text.str}”`;
		case "text-removed":
			return `noņemts teksts “${c.text.str}”`;
	}
}

/** Pairs pages by sheet number, then the rest by order. */
export function pairPages(a: SheetPage[], b: SheetPage[]): [SheetPage, SheetPage][] {
	const pairs: [SheetPage, SheetPage][] = [];
	const freeB = new Set(b);
	const restA: SheetPage[] = [];
	for (const p of a) {
		const q = p.sheetNo ? b.find((x) => freeB.has(x) && x.sheetNo === p.sheetNo) : undefined;
		if (q) {
			pairs.push([p, q]);
			freeB.delete(q);
		} else restA.push(p);
	}
	const rb = b.filter((x) => freeB.has(x));
	restA.forEach((p, i) => rb[i] && pairs.push([p, rb[i]]));
	return pairs;
}

/** One change as a list row: its sentence and where it is on A's page, in page fractions (top-left origin). */
export function changeRow(c: SheetChange, a: SheetPage): SheetChangeRow {
	const f = (v: number) => Math.round(v * 1e5) / 1e5;
	const pt = (x: number, y: number) => [f(x / a.sizeMm.w), f(1 - y / a.sizeMm.h)];
	const seg = (s: Segment) => [...pt(s.x1, s.y1), ...pt(s.x2, s.y2)];
	const text = describe(c);
	switch (c.kind) {
		case "line-moved":
			return { kind: c.kind, text, at: seg(c.from), to: seg(c.to), shift: [c.dx, c.dy] };
		case "line-added":
		case "line-removed":
			return { kind: c.kind, text, at: seg(c.seg) };
		case "text-moved":
			return { kind: c.kind, text, at: pt(c.from.x, c.from.y), to: pt(c.to.x, c.to.y), shift: [Math.round((c.to.x - c.from.x) * 100) / 100, Math.round((c.to.y - c.from.y) * 100) / 100] };
		case "dimension-changed":
			return { kind: c.kind, text, at: pt(c.from.x, c.from.y), to: pt(c.to.x, c.to.y) };
		case "text-added":
		case "text-removed":
			return { kind: c.kind, text, at: pt(c.text.x, c.text.y) };
	}
}

/** The compare list of two issues: every sheet pair with its changes (what sheets.diff answers). */
export function sheetRows(pa: SheetPage[], pb: SheetPage[]): SheetDiffRow[] {
	return pairPages(pa, pb).map(([x, y]) => {
		const r = diffPages(x, y);
		return { a: r.a, b: r.b, sheetNo: r.sheetNo, summary: r.summary, changes: r.changes.map((c) => changeRow(c, x)), frameA: x.frame, frameB: y.frame };
	});
}

export async function diffSheets(a: Uint8Array, b: Uint8Array): Promise<PageDiff[]> {
	const [pa, pb] = await Promise.all([readSheet(a), readSheet(b)]);
	return pairPages(pa, pb).map(([x, y]) => diffPages(x, y));
}
