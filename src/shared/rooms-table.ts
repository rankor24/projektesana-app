// The Telpas tables (inventory and comparison with the model): search, filters and the column sort. Pure functions, so the
// panel only keeps the state and draws; the same filter applies to every document's table at once.
import type { InventoryTable, RoomCompareRow } from "./api.js";

export type InvRow = InventoryTable["rows"][number];
export type DiffRow = RoomCompareRow["diffs"][number];

/** A column of the inventory table, and the direction (1 up, -1 down). A click on the same column turns the direction. */
export type InvCol = "floor" | "no" | "name" | "area" | "height" | "page";
export interface ColSort<C extends string> {
	col: C;
	dir: 1 | -1;
}
/** The document's own order: by floor, then by number (the order of the eksplikācija itself). */
export const INV_SORT: ColSort<InvCol> = { col: "floor", dir: 1 };

export interface InvFilter {
	/** matches the room number, the name or the group, any case */
	text: string;
	/** "" = every floor */
	floor: string;
	/** "" = every sheet */
	page: string;
	/** m²; null = no bound */
	minArea: number | null;
	maxArea: number | null;
}
export const NO_INV_FILTER: InvFilter = { text: "", floor: "", page: "", minArea: null, maxArea: null };

export const isInvFiltered = (f: InvFilter) => f.text.trim() !== "" || f.floor !== "" || f.page !== "" || f.minArea !== null || f.maxArea !== null;

/** Numbers as numbers ("-1" before "1", "2" before "10"), everything else as Latvian text with numbers inside ("002/2" before "002/10"). */
export function natCmp(a: string, b: string): number {
	const x = Number(a.replace(",", "."));
	const y = Number(b.replace(",", "."));
	if (a.trim() !== "" && b.trim() !== "" && Number.isFinite(x) && Number.isFinite(y)) return x - y;
	return a.localeCompare(b, "lv", { numeric: true, sensitivity: "base" });
}

/** The column clicked: the same column turns the direction, a new one starts up (area starts down: the big rooms first). */
export function nextSort<C extends string>(cur: ColSort<C>, col: C, downFirst: C[] = []): ColSort<C> {
	if (cur.col === col) return { col, dir: cur.dir === 1 ? -1 : 1 };
	return { col, dir: downFirst.includes(col) ? -1 : 1 };
}

/** The floors and sheets the tables have, in order: what the two filter lists offer. */
export function invFloors(tables: InventoryTable[]): string[] {
	return [...new Set(tables.flatMap((t) => t.rows.map((r) => String(r.floor))))].sort(natCmp);
}
export function invPages(tables: InventoryTable[]): string[] {
	return [...new Set(tables.flatMap((t) => t.rows.map((r) => String(r.page))))].sort(natCmp);
}

export function filterInv(rows: InvRow[], f: InvFilter): InvRow[] {
	const q = f.text.trim().toLocaleLowerCase("lv");
	return rows.filter((r) => {
		if (q && ![r.no, r.name, r.group ?? ""].some((s) => s.toLocaleLowerCase("lv").includes(q))) return false;
		if (f.floor !== "" && String(r.floor) !== f.floor) return false;
		if (f.page !== "" && String(r.page) !== f.page) return false;
		if (f.minArea !== null && r.area < f.minArea) return false;
		if (f.maxArea !== null && r.area > f.maxArea) return false;
		return true;
	});
}

const byFloorNo = (a: InvRow, b: InvRow) => natCmp(String(a.floor), String(b.floor)) || natCmp(a.no, b.no);

/** The rows in the asked order; ties fall back to floor and number, so the same rows always come out the same way. Empty heights go last either way. */
export function sortInv(rows: InvRow[], s: ColSort<InvCol>): InvRow[] {
	const cmp: Record<InvCol, (a: InvRow, b: InvRow) => number> = {
		floor: (a, b) => natCmp(String(a.floor), String(b.floor)),
		no: (a, b) => natCmp(a.no, b.no),
		name: (a, b) => a.name.localeCompare(b.name, "lv", { sensitivity: "base" }),
		area: (a, b) => a.area - b.area,
		height: (a, b) => (a.height ?? 0) - (b.height ?? 0),
		page: (a, b) => a.page - b.page,
	};
	return [...rows].sort((a, b) => {
		if (s.col === "height" && (a.height === null) !== (b.height === null)) return a.height === null ? 1 : -1;
		return s.dir * cmp[s.col](a, b) || byFloorNo(a, b);
	});
}

/** The comparison table: its columns, filter and sort. */
export type DiffCol = "no" | "kind" | "delta" | "floor";
export const DIFF_SORT: ColSort<DiffCol> = { col: "no", dir: 1 };
export interface DiffFilter {
	/** matches the number and both names (inventory and model) */
	text: string;
	/** "" = every kind of difference */
	kind: string;
}
export const NO_DIFF_FILTER: DiffFilter = { text: "", kind: "" };

const diffFloor = (d: DiffRow) => (d.inventory ? String(d.inventory.floor) : d.model?.level ?? "");

export function filterDiffs(rows: DiffRow[], f: DiffFilter): DiffRow[] {
	const q = f.text.trim().toLocaleLowerCase("lv");
	return rows.filter((d) => {
		if (f.kind !== "" && d.kind !== f.kind) return false;
		if (!q) return true;
		return [d.no, d.inventory?.name ?? "", d.model?.name ?? "", d.model?.number ?? ""].some((s) => s.toLocaleLowerCase("lv").includes(q));
	});
}

/** The kinds present, in the order they first appear: what the kind filter offers. */
export const diffKinds = (rows: DiffRow[]) => [...new Set(rows.map((d) => d.kind))];

/** Delta sorts by size (the biggest miss first when down); rows without a delta go last either way. */
export function sortDiffs(rows: DiffRow[], s: ColSort<DiffCol>): DiffRow[] {
	const cmp: Record<DiffCol, (a: DiffRow, b: DiffRow) => number> = {
		no: (a, b) => natCmp(a.no, b.no),
		kind: (a, b) => a.kind.localeCompare(b.kind),
		delta: (a, b) => Math.abs(a.delta ?? 0) - Math.abs(b.delta ?? 0),
		floor: (a, b) => natCmp(diffFloor(a), diffFloor(b)),
	};
	return [...rows].sort((a, b) => {
		if (s.col === "delta" && (a.delta === undefined) !== (b.delta === undefined)) return a.delta === undefined ? 1 : -1;
		return s.dir * cmp[s.col](a, b) || natCmp(a.no, b.no);
	});
}
