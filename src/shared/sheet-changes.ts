// The sheet compare's change list (vector-diff.ts → SheetCompare): one row per change with where it sits on A's page, and the
// groups the list folds into. A reissued sheet has thousands of changes; most are lines of one block moved by the same step,
// so the list groups by kind first and, for moves, by the step: "143 lines moved by x −226, y −12 mm" is one row, not 143.

export type SheetChangeKind = "dimension-changed" | "text-added" | "text-removed" | "text-moved" | "line-moved" | "line-added" | "line-removed";

export interface SheetChangeRow {
	kind: SheetChangeKind;
	/** the sentence (vector-diff.ts describe) */
	text: string;
	/** where it is on A's page, as page fractions (origin top-left): a segment [x1, y1, x2, y2] or a point [x, y] */
	at: number[];
	/** where it went (moved lines and texts, changed dimensions): B laid onto A's sheet frame, same fractions */
	to?: number[];
	/** the step of a move, sheet mm (x right, y up) */
	shift?: [number, number];
}

/** The order of the groups: what a reader looks for first (dimensions, texts) above the line work. */
export const KIND_ORDER: SheetChangeKind[] = ["dimension-changed", "text-added", "text-removed", "text-moved", "line-moved", "line-added", "line-removed"];

/** Group titles (Latvian; the renderer translates them through tr). */
export const KIND_LABEL: Record<SheetChangeKind, string> = {
	"dimension-changed": "Mainīti izmēri",
	"text-added": "Jauni teksti",
	"text-removed": "Noņemti teksti",
	"text-moved": "Pārvietoti teksti",
	"line-moved": "Pārvietotas līnijas",
	"line-added": "Jaunas līnijas",
	"line-removed": "Noņemtas līnijas",
};

export interface ChangeGroup {
	key: string;
	kind: SheetChangeKind;
	/** indexes into the row's changes, in list order */
	idx: number[];
	/** moves only: the same step together (largest first); the steps shared by fewer than MIN_STEP changes go into one "rest" group */
	sub?: { key: string; shift: [number, number] | null; idx: number[] }[];
}

/** A step shared by fewer changes than this is not a "block that moved": those go into one group of their own. */
export const MIN_STEP = 3;
/** Steps are compared at this resolution, sheet mm. */
const STEP_MM = 0.5;

export function groupChanges(changes: SheetChangeRow[]): ChangeGroup[] {
	const byKind = new Map<SheetChangeKind, number[]>();
	changes.forEach((c, i) => {
		const l = byKind.get(c.kind);
		if (l) l.push(i);
		else byKind.set(c.kind, [i]);
	});
	const out: ChangeGroup[] = [];
	for (const kind of KIND_ORDER) {
		const idx = byKind.get(kind);
		if (!idx?.length) continue;
		const g: ChangeGroup = { key: kind, kind, idx };
		if (kind === "line-moved" || kind === "text-moved") {
			const steps = new Map<string, { shift: [number, number]; idx: number[] }>();
			for (const i of idx) {
				const s = changes[i].shift ?? [0, 0];
				const k = `${Math.round(s[0] / STEP_MM)},${Math.round(s[1] / STEP_MM)}`;
				const e = steps.get(k);
				if (e) e.idx.push(i);
				else steps.set(k, { shift: [Math.round(s[0] / STEP_MM) * STEP_MM, Math.round(s[1] / STEP_MM) * STEP_MM], idx: [i] });
			}
			// a block whose step sits on a bucket edge (10.24 / 10.26 mm) lands in two neighbouring buckets: the smaller one joins
			// the larger neighbour, so one block stays one group
			const cell = (k: string) => k.split(",").map(Number);
			const merged = new Map<string, { shift: [number, number]; idx: number[] }>();
			for (const [k, e] of [...steps.entries()].sort((p, q) => q[1].idx.length - p[1].idx.length)) {
				const [cx, cy] = cell(k);
				let host: string | undefined;
				for (let i = -1; i <= 1 && !host; i++) for (let j = -1; j <= 1 && !host; j++) if (merged.has(`${cx + i},${cy + j}`)) host = `${cx + i},${cy + j}`;
				if (host) merged.get(host)!.idx.push(...e.idx);
				else merged.set(k, { shift: e.shift, idx: [...e.idx] });
			}
			const big = [...merged.entries()].filter(([, e]) => e.idx.length >= MIN_STEP).sort((p, q) => q[1].idx.length - p[1].idx.length);
			const rest = [...merged.values()].filter((e) => e.idx.length < MIN_STEP).flatMap((e) => e.idx);
			g.sub = [...big.map(([k, e]) => ({ key: `${kind}:${k}`, shift: e.shift, idx: e.idx })), ...(rest.length ? [{ key: `${kind}:rest`, shift: null, idx: rest }] : [])];
			// the list order follows the sub-groups, so a Shift range runs down what the user sees
			g.idx = g.sub.flatMap((s) => s.idx);
		}
		out.push(g);
	}
	return out;
}

/** Counts by kind, for a one-line summary of a sheet pair ("12 mainīti izmēri · 143 pārvietotas līnijas"). */
export function countByKind(changes: { kind: SheetChangeKind }[]): { kind: SheetChangeKind; n: number }[] {
	const n = new Map<SheetChangeKind, number>();
	for (const c of changes) n.set(c.kind, (n.get(c.kind) ?? 0) + 1);
	return KIND_ORDER.filter((k) => n.get(k)).map((kind) => ({ kind, n: n.get(kind)! }));
}

/** The bounding box of a change on A's page (fractions), with both ends of a move. */
export function changeBox(c: SheetChangeRow): { x0: number; y0: number; x1: number; y1: number } {
	const xs: number[] = [];
	const ys: number[] = [];
	for (const p of [c.at, c.to ?? []]) for (let i = 0; i + 1 < p.length; i += 2) (xs.push(p[i]), ys.push(p[i + 1]));
	return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The middle of where a change was on A (a pin goes there), clamped to the page. */
export function changeCentre(c: SheetChangeRow): { x: number; y: number } {
	const p = c.at;
	const x = p.length >= 4 ? (p[0] + p[2]) / 2 : p[0];
	const y = p.length >= 4 ? (p[1] + p[3]) / 2 : p[1];
	const cl = (v: number) => Math.min(1, Math.max(0, v));
	return { x: cl(x), y: cl(y) };
}
