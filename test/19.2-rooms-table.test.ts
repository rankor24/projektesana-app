// 19.2 Telpas tables: search, filters and column sort of the inventory and the comparison (shared/rooms-table).
import assert from "node:assert/strict";
import { test } from "node:test";
import { filterDiffs, filterInv, INV_SORT, invFloors, natCmp, nextSort, NO_DIFF_FILTER, NO_INV_FILTER, sortDiffs, sortInv, type DiffRow, type InvRow } from "../src/shared/rooms-table.ts";

const row = (id: string, floor: string, no: string, name: string, area: number, height: number | null, page: number): InvRow => ({ id, floor, no, name, area, height, page });
const rows = [row("a", "1", "101", "Kabinets", 18.2, 3, 5), row("b", "-1", "002/10", "gaitenis", 24.4, null, 4), row("c", "-1", "002/2", "Gaitenis", 5.7, 3, 4), row("d", "10", "1001", "Noliktava", 2.1, 2.6, 9)];

test("numbers sort as numbers, room numbers naturally", () => {
	assert.deepEqual(["10", "-1", "2", "1"].sort(natCmp), ["-1", "1", "2", "10"]);
	assert.ok(natCmp("002/2", "002/10") < 0);
	assert.deepEqual(invFloors([{ sourceId: "s", title: "t", rows, totals: [], unread: [], state: "teksts" }]), ["-1", "1", "10"]);
});

test("the document order is floor then number; a column click sorts and turns", () => {
	assert.deepEqual(sortInv(rows, INV_SORT).map((r) => r.id), ["c", "b", "a", "d"]);
	const area = nextSort(INV_SORT, "area", ["area"]);
	assert.deepEqual(area, { col: "area", dir: -1 });
	assert.deepEqual(sortInv(rows, area).map((r) => r.id), ["b", "a", "c", "d"]);
	assert.deepEqual(nextSort(area, "area"), { col: "area", dir: 1 });
	// an empty height goes last both ways
	assert.equal(sortInv(rows, { col: "height", dir: 1 }).at(-1)!.id, "b");
	assert.equal(sortInv(rows, { col: "height", dir: -1 }).at(-1)!.id, "b");
});

test("search matches number or name in any case; floor, sheet and area range narrow it", () => {
	assert.deepEqual(filterInv(rows, { ...NO_INV_FILTER, text: "GAIT" }).map((r) => r.id), ["b", "c"]);
	assert.deepEqual(filterInv(rows, { ...NO_INV_FILTER, text: "002/1" }).map((r) => r.id), ["b"]);
	assert.deepEqual(filterInv(rows, { ...NO_INV_FILTER, floor: "-1", minArea: 10 }).map((r) => r.id), ["b"]);
	assert.deepEqual(filterInv(rows, { ...NO_INV_FILTER, page: "9" }).map((r) => r.id), ["d"]);
	assert.deepEqual(filterInv(rows, { ...NO_INV_FILTER, maxArea: 6 }).map((r) => r.id), ["c", "d"]);
});

test("comparison: filter by kind and text, the biggest area miss first", () => {
	const diffs: DiffRow[] = [
		{ kind: "area", no: "101", message: "", delta: -0.4, tolerance: 0.1, inventory: { floor: "1", no: "101", name: "Kabinets", area: 18.2 } },
		{ kind: "missing-in-model", no: "002/2", message: "", inventory: { floor: "-1", no: "002/2", name: "Gaitenis", area: 5.7 } },
		{ kind: "area", no: "1001", message: "", delta: 2.5, tolerance: 0.1, model: { number: "1001", name: "Noliktava", level: "10", area: 4.6, id: "7" } },
	];
	assert.deepEqual(filterDiffs(diffs, { ...NO_DIFF_FILTER, kind: "area" }).map((d) => d.no), ["101", "1001"]);
	assert.deepEqual(filterDiffs(diffs, { ...NO_DIFF_FILTER, text: "noliktava" }).map((d) => d.no), ["1001"]);
	assert.deepEqual(sortDiffs(diffs, { col: "delta", dir: -1 }).map((d) => d.no), ["1001", "101", "002/2"]);
});
