// Sheet compare (vector-diff.ts, shared/sheet-changes.ts, diff-run.ts): the diff of two large sheets is quick (it froze the
// whole app: every line of A against every line of B, on the main thread), a moved line pairs with its NEAREST twin, the
// change list groups by kind and by the step a block moved, rows carry where each change is on A's page, and the diff runs in
// a worker thread.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changeRow, diffPages, sheetRows, type SheetPage } from "../src/sources/sheets/vector-diff.ts";
import { diffSheetsOffThread, traceItemsOffThread } from "../src/sources/sheets/diff-run.ts";
import { diffPixels } from "../src/renderer/preview/pixel-diff-core.ts";
import { changeBox, changeCentre, countByKind, groupChanges, MIN_STEP, type SheetChangeRow } from "../src/shared/sheet-changes.ts";
import type { Segment } from "../src/sources/extract/kl-geometry.ts";

const page = (segments: Segment[], texts: SheetPage["texts"] = [], n = 1): SheetPage => ({ page: n, sheetNo: "AR-2", segments, texts, frame: null, sizeMm: { w: 841, h: 594 } });

/** A pseudo-random sheet of short lines (hatching, symbols) spread over an A1 sheet. */
function lines(n: number, seed: number): Segment[] {
	let s = seed;
	const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
	return Array.from({ length: n }, () => {
		const x = rnd() * 800 + 20;
		const y = rnd() * 560 + 15;
		const l = 1 + rnd() * 20;
		const a = rnd() * Math.PI;
		return { x1: x, y1: y, x2: x + Math.cos(a) * l, y2: y + Math.sin(a) * l };
	});
}

test("two different sheets of 30 000 lines each diff in seconds, not minutes (the freeze)", () => {
	const a = page(lines(30_000, 7));
	const b = page(lines(30_000, 11));
	const t0 = performance.now();
	const d = diffPages(a, b);
	const ms = performance.now() - t0;
	// the old all-pairs scan took minutes here; the grid takes well under a few seconds even on a slow machine
	assert.ok(ms < 8000, `diff took ${Math.round(ms)} ms`);
	assert.ok(d.changes.length > 0);
});

test("unchanged lines are not changes; a block that moved is one step; a moved line pairs with its nearest twin", () => {
	const same: Segment = { x1: 100, y1: 100, x2: 200, y2: 100 };
	// a block of 4 lines moved 10 mm to the right
	const block = [0, 1, 2, 3].map((k) => ({ x1: 300, y1: 200 + k * 5, x2: 320, y2: 200 + k * 5 }));
	const moved = block.map((s) => ({ ...s, x1: s.x1 + 10, x2: s.x2 + 10 }));
	// a short line with two equal twins in B: one 2 mm away, one across the sheet
	const short: Segment = { x1: 500, y1: 400, x2: 502.6, y2: 400 };
	const near: Segment = { x1: 500, y1: 402, x2: 502.6, y2: 402 };
	const far: Segment = { x1: 50, y1: 30, x2: 52.6, y2: 30 };
	const a = page([same, ...block, short]);
	const b = page([same, ...moved, far, near]);
	const d = diffPages(a, b);
	const mv = d.changes.filter((c) => c.kind === "line-moved");
	assert.equal(mv.length, 5);
	const shortMove = mv.find((c) => c.kind === "line-moved" && c.length < 3);
	assert.ok(shortMove && shortMove.kind === "line-moved");
	assert.deepEqual([shortMove.dx, shortMove.dy], [0, 2], "the twin 2 mm away, not the one across the sheet");
	assert.equal(d.changes.filter((c) => c.kind === "line-added").length, 1, "the far twin stays an added line");
	assert.equal(d.changes.filter((c) => c.kind === "line-removed").length, 0);

	const rows = d.changes.map((c) => changeRow(c, a));
	const g = groupChanges(rows);
	assert.deepEqual(g.map((x) => x.kind), ["line-moved", "line-added"]);
	const moves = g[0];
	assert.ok(moves.sub);
	assert.equal(moves.sub[0].idx.length, 4, "the block is one sub-group");
	assert.deepEqual(moves.sub[0].shift, [10, 0]);
	assert.equal(moves.sub.at(-1)!.shift, null, "a step shared by fewer than MIN_STEP lines goes into the rest");
	assert.ok(MIN_STEP > 1);
	assert.deepEqual(moves.idx, moves.sub.flatMap((s) => s.idx), "the list order follows the sub-groups");
	assert.deepEqual(countByKind(rows), [
		{ kind: "line-moved", n: 5 },
		{ kind: "line-added", n: 1 },
	]);
});

test("a block whose step sits on a bucket edge stays one group; a horizontal line moved across the direction wrap is still a move", () => {
	const rows: SheetChangeRow[] = [10.24, 10.26, 10.24, 10.26].map((dx) => ({ kind: "line-moved", text: "", at: [0, 0, 0.1, 0], shift: [dx, 0] }));
	const g = groupChanges(rows)[0];
	assert.equal(g.sub!.length, 1, "one block, one group");
	assert.equal(g.sub![0].idx.length, 4);
	// direction just under π and just over 0 are the same direction
	// A at 0.006 rad (bucket 1), B at π − 0.003 rad (bucket 314): 0.009 rad apart, buckets the old ±1 around the wrap never met
	const a = page([{ x1: 100, y1: 100, x2: 100 + 50 * Math.cos(0.006), y2: 100 + 50 * Math.sin(0.006) }]);
	const b = page([{ x1: 200, y1: 120, x2: 200 - 50 * Math.cos(0.003), y2: 120 + 50 * Math.sin(0.003) }]);
	const d = diffPages(a, b);
	assert.deepEqual(d.changes.map((c) => c.kind), ["line-moved"]);
});

test("trace items come from the worker (no pdfjs on the main thread) and a stuck run times out", async () => {
	const x = new Uint8Array(readFileSync("test/fixtures/text-lv.pdf"));
	const y = new Uint8Array(readFileSync("test/fixtures/scan-lv.pdf"));
	const t = await traceItemsOffThread(x, y);
	assert.ok(Array.isArray(t.items) && Array.isArray(t.untraceable));
	await assert.rejects(diffSheetsOffThread(y, x, 1), /nepabeidzās/, "1 ms is not enough: the worker is stopped, the ask fails");
});

test("a row says where the change is on A's page in fractions, top-left origin; texts and dimensions too", () => {
	const a = page([], [
		{ str: "2400", x: 420.5, y: 297 },
		{ str: "Telpa 101", x: 100, y: 500 },
		{ str: "Vecs", x: 700, y: 50 },
	]);
	const b = page([], [
		{ str: "2450", x: 420.5, y: 297 },
		{ str: "Telpa 101", x: 150, y: 500 },
		{ str: "Jauns", x: 10, y: 10 },
	]);
	const d = diffPages(a, b);
	const kinds = d.changes.map((c) => c.kind).sort();
	assert.deepEqual(kinds, ["dimension-changed", "text-added", "text-moved", "text-removed"]);
	const rows = d.changes.map((c) => changeRow(c, a));
	const dim = rows.find((r) => r.kind === "dimension-changed")!;
	assert.deepEqual(dim.at, [0.5, 0.5]);
	const mvd = rows.find((r) => r.kind === "text-moved")!;
	assert.deepEqual(mvd.shift, [50, 0]);
	assert.ok(Math.abs(mvd.at[1] - (1 - 500 / 594)) < 1e-4, "y is measured from the top");
	const box = changeBox(mvd);
	assert.ok(box.x1 > box.x0, "the box spans both ends of the move");
	const seg: SheetChangeRow = { kind: "line-added", text: "", at: [-0.1, 0.2, 0.3, 0.4] };
	const c = changeCentre(seg);
	assert.ok(Math.abs(c.x - 0.1) < 1e-9 && Math.abs(c.y - 0.3) < 1e-9);
	assert.deepEqual(changeCentre({ kind: "text-added", text: "", at: [1.4, -2] }), { x: 1, y: 0 }, "a pin stays on the page");
	assert.equal(groupChanges(rows)[0].kind, "dimension-changed", "dimensions are listed first");
});

test("pixel diff zones never reach past the canvas (the blue box off the page)", () => {
	const w = 95;
	const h = 61;
	const a = new Uint8ClampedArray(w * h * 4).fill(255);
	const b = new Uint8ClampedArray(w * h * 4).fill(255);
	// B has ink in the bottom-right corner only
	for (let y = 45; y < h; y++) for (let x = 80; x < w; x++) b.set([0, 0, 0, 255], (y * w + x) * 4);
	const { zones, data } = diffPixels(w, h, a, b);
	assert.equal(zones.length, 1);
	const z = zones[0];
	assert.ok(z.x + z.width <= w && z.y + z.height <= h, JSON.stringify(z));
	assert.deepEqual([...data.slice(((h - 1) * w + w - 1) * 4, ((h - 1) * w + w) * 4)], [59, 130, 246, 255], "only in B = blue");
});

test("sheet rows: summary and changes line up one to one", () => {
	const a = page([{ x1: 10, y1: 10, x2: 40, y2: 10 }]);
	const b = page([{ x1: 10, y1: 60, x2: 10, y2: 90 }]);
	const [r] = sheetRows([a], [b]);
	assert.equal(r.summary.length, r.changes.length);
	r.changes.forEach((c, k) => assert.equal(c.text, r.summary[k]));
});

test("the diff runs in a worker thread and a second ask for the same pair is the same answer", async () => {
	const x = new Uint8Array(readFileSync("test/fixtures/text-lv.pdf"));
	const y = new Uint8Array(readFileSync("test/fixtures/scan-lv.pdf"));
	const p1 = diffSheetsOffThread(x, y);
	const p2 = diffSheetsOffThread(x, y);
	assert.equal(p1, p2, "one run for two asks");
	const rows = await p1;
	assert.ok(Array.isArray(rows));
	for (const r of rows) assert.equal(r.summary.length, r.changes.length);
	await assert.rejects(diffSheetsOffThread(new Uint8Array([1, 2, 3]), y), "a broken PDF is an error, not a hang");
});
