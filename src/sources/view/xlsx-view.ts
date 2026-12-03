// A workbook as the spreadsheet view draws it (preview/SheetView.tsx): every sheet's cells with the text Excel shows (its number
// formats applied, Latvian separators), the cell styles (font, fill, borders, alignment, theme colours with their tints),
// merged cells, column widths, row heights, hidden rows / columns, frozen panes and gridlines. Read straight from the xlsx
// (SpreadsheetML in a zip), no Excel needed; an .xls reaches here after Excel converted it (handlers/docview.ts).
import { createRequire } from "node:module";
import { strFromU8, unzipSync } from "fflate";
import type { WbCell, WbRow, WbSheet, WorkbookView } from "../../shared/doc-view-types.js";
import { unxml } from "../text/xml.js";

type Ssf = typeof import("ssf");
const SSF = createRequire(import.meta.url)("ssf") as Ssf;
// Excel's built-in date formats follow the PC's regional settings: on a Latvian PC 14 and 22 show day.month.year
SSF.load("dd\\.mm\\.yyyy", 14);
SSF.load("dd\\.mm\\.yyyy h:mm", 22);

/** What one view carries: a sheet larger than this shows its top-left part and says so. */
export const MAX_ROWS = 5000;
export const MAX_COLS = 200;

const PX_PER_PT = 4 / 3;
const colPx = (w: number) => Math.max(0, Math.round(w * 7 + 5));

const attr = (tag: string, name: string): string | undefined => {
	const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
	return m ? unxml(m[1]!) : undefined;
};
/** Each `<tag …/>` or `<tag …>…</tag>` in `xml` (not `<tags>`). */
const blocks = (xml: string, tag: string): string[] => xml.match(new RegExp(`<${tag}\\b[^>]*?(?:/>|>[\\s\\S]*?</${tag}>)`, "g")) ?? [];
const inner = (xml: string, tag: string): string | undefined => new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`).exec(xml)?.[1];
const openTag = (xml: string, tag: string): string | undefined => new RegExp(`<${tag}\\b[^>]*>`).exec(xml)?.[0];
/** `<b/>`, `<b val="1"/>` on; `<b val="0"/>`, `<u val="none"/>` and no tag off. */
const flag = (xml: string, tag: string): boolean => {
	const t = openTag(xml, tag);
	if (!t) return false;
	const v = attr(t, "val");
	return v === undefined || v === "1" || v === "true" || (v !== "0" && v !== "false" && v !== "none");
};
/** OOXML escapes control characters as _xHHHH_ */
const unesc = (s: string) => s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
const textOf = (xml: string) => unesc(unxml([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join("")));

export const colNumber = (letters: string) => [...letters].reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0);
const cellRef = (ref: string): { c: number; r: number } | null => {
	const m = /^\$?([A-Z]{1,3})\$?(\d+)$/.exec(ref);
	return m ? { c: colNumber(m[1]!), r: Number(m[2]) } : null;
};

// ---- colours ---------------------------------------------------------------------------------------------------------------------

/** Excel's 64 indexed colours (a workbook may replace them in styles.xml <indexedColors>). */
const PALETTE = "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333".split(" ");
/** The Office theme, for a workbook without xl/theme/theme1.xml: dk1 lt1 dk2 lt2 accent1–6 hlink folHlink. */
const OFFICE_THEME = ["000000", "FFFFFF", "44546A", "E7E6E6", "4472C4", "ED7D31", "A5A5A5", "FFC000", "5B9BD5", "70AD47", "0563C1", "954F72"];
const SCHEME = ["dk1", "lt1", "dk2", "lt2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"];

/** The theme colours in the order cells index them: Excel swaps the first two pairs (0 = lt1, 1 = dk1, 2 = lt2, 3 = dk2). */
function themeColors(xml: string | undefined): string[] {
	const scheme = SCHEME.map((n, i) => {
		const b = xml ? inner(xml, `a:${n}`) : undefined;
		const srgb = b ? openTag(b, "a:srgbClr") : undefined;
		const sys = b ? openTag(b, "a:sysClr") : undefined;
		const hex = srgb ? attr(srgb, "val") : sys ? attr(sys, "lastClr") : undefined;
		return hex && /^[0-9A-Fa-f]{6}$/.test(hex) ? hex : OFFICE_THEME[i]!;
	});
	return [scheme[1]!, scheme[0]!, scheme[3]!, scheme[2]!, ...scheme.slice(4)];
}

function hexToHsl(hex: string): [number, number, number] {
	const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	if (max === min) return [0, 0, l];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [h / 6, s, l];
}
function hslToHex(h: number, s: number, l: number): string {
	const f = (p: number, q: number, t: number) => {
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		if (t < 1 / 6) return p + (q - p) * 6 * t;
		if (t < 1 / 2) return q;
		if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
		return p;
	};
	let r = l, g = l, b = l;
	if (s) {
		const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
		const p = 2 * l - q;
		r = f(p, q, h + 1 / 3);
		g = f(p, q, h);
		b = f(p, q, h - 1 / 3);
	}
	return [r, g, b].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
/** Excel's tint: darker towards black below 0, lighter towards white above (on the lightness of HSL). */
export function tinted(hex: string, tint: number): string {
	if (!tint) return hex.toUpperCase();
	const [h, s, l] = hexToHsl(hex);
	return hslToHex(h, s, tint < 0 ? l * (1 + tint) : l * (1 - tint) + tint);
}

function colorOf(tag: string | undefined, theme: string[], palette: string[]): string | undefined {
	if (!tag || attr(tag, "auto") === "1") return undefined;
	const tint = Number(attr(tag, "tint") ?? 0);
	const rgb = attr(tag, "rgb");
	if (rgb && /^[0-9A-Fa-f]{6,8}$/.test(rgb)) return `#${tinted(rgb.slice(-6), tint)}`;
	const th = attr(tag, "theme");
	if (th !== undefined && theme[Number(th)]) return `#${tinted(theme[Number(th)]!, tint)}`;
	const ix = attr(tag, "indexed");
	// 64 and 65 are the system's text and window colours: the default
	if (ix !== undefined && palette[Number(ix)]) return `#${palette[Number(ix)]}`;
	return undefined;
}

// ---- styles ---------------------------------------------------------------------------------------------------------------------

const BORDER: Record<string, string> = {
	thin: "1px solid", hair: "1px dotted", dotted: "1px dotted", dashed: "1px dashed", dashDot: "1px dashed", dashDotDot: "1px dashed",
	medium: "2px solid", mediumDashed: "2px dashed", mediumDashDot: "2px dashed", mediumDashDotDot: "2px dashed", slantDashDot: "2px dashed",
	thick: "3px solid", double: "3px double",
};
const H_ALIGN: Record<string, string> = { left: "left", center: "center", centerContinuous: "center", right: "right", justify: "justify", distributed: "justify", fill: "left" };
const V_ALIGN: Record<string, string> = { top: "top", center: "middle", bottom: "bottom", justify: "middle", distributed: "middle" };

interface Styles {
	css: string[];
	/** number format code per cell style */
	fmt: (string | number)[];
}

function readStyles(xml: string | undefined, theme: string[]): Styles {
	if (!xml) return { css: [""], fmt: [0] };
	const custom = inner(xml, "indexedColors");
	const palette = custom ? blocks(custom, "rgbColor").map((t) => (attr(t, "rgb") ?? "000000").slice(-6)) : PALETTE;
	const numFmts = new Map<number, string>();
	for (const t of blocks(inner(xml, "numFmts") ?? "", "numFmt")) numFmts.set(Number(attr(t, "numFmtId")), attr(t, "formatCode") ?? "General");
	const fonts = blocks(inner(xml, "fonts") ?? "", "font").map((f) => {
		const css: string[] = [];
		if (flag(f, "b")) css.push("font-weight:bold");
		if (flag(f, "i")) css.push("font-style:italic");
		const deco = [flag(f, "u") && "underline", flag(f, "strike") && "line-through"].filter(Boolean);
		if (deco.length) css.push(`text-decoration:${deco.join(" ")}`);
		const sz = attr(openTag(f, "sz") ?? "", "val");
		if (sz) css.push(`font-size:${Number(sz)}pt`);
		const color = colorOf(openTag(f, "color"), theme, palette);
		if (color) css.push(`color:${color}`);
		const name = attr(openTag(f, "name") ?? "", "val");
		if (name) css.push(`font-family:"${name.replace(/["\\]/g, "")}",Calibri,Arial,sans-serif`);
		const va = attr(openTag(f, "vertAlign") ?? "", "val");
		if (va === "superscript" || va === "subscript") css.push(`vertical-align:${va === "superscript" ? "super" : "sub"};font-size:smaller`);
		return css.join(";");
	});
	const fills = blocks(inner(xml, "fills") ?? "", "fill").map((f) => {
		const p = openTag(f, "patternFill");
		if (p) {
			const type = attr(p, "patternType");
			if (!type || type === "none" || type === "gray125") return "";
			const c = colorOf(openTag(f, "fgColor"), theme, palette) ?? colorOf(openTag(f, "bgColor"), theme, palette);
			return c ? `background:${c}` : "";
		}
		const stop = openTag(f, "color");
		const c = stop ? colorOf(stop, theme, palette) : undefined;
		return c ? `background:${c}` : "";
	});
	const borders = blocks(inner(xml, "borders") ?? "", "border").map((b) => {
		const css: string[] = [];
		for (const [side, names] of [["left", ["left", "start"]], ["right", ["right", "end"]], ["top", ["top"]], ["bottom", ["bottom"]]] as const) {
			const el = names.map((n) => blocks(b, n)[0]).find(Boolean);
			const st = el ? attr(el, "style") : undefined;
			if (!st || !BORDER[st]) continue;
			css.push(`border-${side}:${BORDER[st]} ${colorOf(openTag(el!, "color"), theme, palette) ?? "#000"}`);
		}
		return css.join(";");
	});
	const css: string[] = [];
	const fmt: (string | number)[] = [];
	for (const x of blocks(inner(xml, "cellXfs") ?? "", "xf")) {
		const head = openTag(x, "xf")!;
		const parts = [fonts[Number(attr(head, "fontId") ?? 0)], fills[Number(attr(head, "fillId") ?? 0)], borders[Number(attr(head, "borderId") ?? 0)]];
		const al = openTag(x, "alignment");
		if (al) {
			const h = attr(al, "horizontal");
			if (h && H_ALIGN[h]) parts.push(`text-align:${H_ALIGN[h]}`);
			parts.push(`vertical-align:${V_ALIGN[attr(al, "vertical") ?? "bottom"] ?? "bottom"}`);
			if (attr(al, "wrapText") === "1" || attr(al, "wrapText") === "true") parts.push("white-space:pre-wrap;overflow:hidden");
			const indent = Number(attr(al, "indent") ?? 0);
			if (indent) parts.push(`padding-${h === "right" ? "right" : "left"}:${3 + indent * 9}px`);
		}
		css.push(parts.filter(Boolean).join(";"));
		const id = Number(attr(head, "numFmtId") ?? 0);
		fmt.push(numFmts.get(id) ?? id);
	}
	if (!css.length) css.push(fonts[0] ?? "");
	return { css, fmt: fmt.length ? fmt : [0] };
}

// ---- values ---------------------------------------------------------------------------------------------------------------------

const codeOf = (f: string | number): string => (typeof f === "number" ? (SSF.get_table() as Record<number, string>)[f] ?? "General" : f);

/** The text Excel shows for a number in this format; separators as on a Latvian PC (space for thousands, comma for decimals). */
export function formatNumber(v: number, fmt: string | number, date1904 = false): string {
	const code = codeOf(fmt);
	let s: string;
	try {
		s = SSF.format(code, v, { date1904 });
	} catch {
		// a date format written with bare dots ("dd.mm.yyyy"): Excel reads them as separators, the formatter as fractions of a second
		try {
			s = SSF.format(code.replace(/(^|[^\\])\.(?=[^"]*(?:"[^"]*"[^"]*)*$)/g, "$1\\."), v, { date1904 });
		} catch {
			s = String(v);
		}
	}
	if (SSF.is_date(code)) return s;
	// only between digits: a "gab." or "m." written in the format stays as written
	return s.replace(/(\d),(?=\d{3}(?!\d))/g, "$1\u00a0").replace(/(\d)\.(?=\d)/g, "$1,");
}

function cellValue(attrs: string, body: string, shared: string[], fmt: string | number, date1904: boolean): { t: string; n?: 1 } | null {
	const type = attr(attrs, "t");
	const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
	if (type === "s") return v === undefined ? null : { t: shared[Number(v)] ?? "" };
	if (type === "inlineStr") return { t: textOf(inner(body, "is") ?? "") };
	if (type === "str" || type === "e") return v === undefined ? null : { t: unesc(unxml(v)) };
	if (type === "b") return v === undefined ? null : { t: v === "1" ? "TRUE" : "FALSE", n: 1 };
	if (type === "d") return v === undefined ? null : { t: unxml(v).replace("T", " ").replace(/(\.\d+)?Z?$/, ""), n: 1 };
	if (v === undefined) return null;
	const num = Number(v);
	if (!Number.isFinite(num)) return { t: unxml(v) };
	// a number in a text format shows as typed
	if (codeOf(fmt) === "@") return { t: unxml(v) };
	return { t: formatNumber(num, fmt, date1904), n: 1 };
}

// ---- workbook -------------------------------------------------------------------------------------------------------------------

export function xlsxView(buf: Uint8Array): WorkbookView {
	const files = unzipSync(buf, {
		filter: (f) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|theme\/theme1\.xml|worksheets\/[^/]+\.xml)$/.test(f.name),
	});
	const str = (n: string) => (files[n] ? strFromU8(files[n]!) : undefined);
	const wb = str("xl/workbook.xml");
	if (!wb) throw new Error("Tas nav xlsx: nav xl/workbook.xml.");
	const theme = themeColors(str("xl/theme/theme1.xml"));
	const styles = readStyles(str("xl/styles.xml"), theme);
	const shared = blocks(str("xl/sharedStrings.xml") ?? "", "si").map(textOf);
	const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(wb);
	const targets = new Map<string, string>();
	for (const r of blocks(str("xl/_rels/workbook.xml.rels") ?? "", "Relationship")) {
		const id = attr(r, "Id");
		const t = attr(r, "Target");
		if (id && t) targets.set(id, t.startsWith("/") ? t.slice(1) : `xl/${t}`);
	}
	const activeTab = Number(attr(openTag(wb, "workbookView") ?? "", "activeTab") ?? 0);
	const sheets: WbSheet[] = [];
	for (const s of blocks(inner(wb, "sheets") ?? "", "sheet")) {
		const file = targets.get(attr(s, "r:id") ?? "");
		const xml = file ? str(file) : undefined;
		// a chart sheet or a dialog sheet has no cells
		if (!xml) continue;
		sheets.push(readSheet(attr(s, "name") ?? file!, attr(s, "state") === "hidden" || attr(s, "state") === "veryHidden", xml, shared, styles, date1904));
	}
	return { sheets, styles: styles.css, active: Math.min(Math.max(0, activeTab), Math.max(0, sheets.length - 1)) };
}

function readSheet(name: string, hidden: boolean, xml: string, shared: string[], styles: Styles, date1904: boolean): WbSheet {
	const fmtPr = openTag(xml, "sheetFormatPr") ?? "";
	const defW = Number(attr(fmtPr, "defaultColWidth") ?? 0) || Number(attr(fmtPr, "baseColWidth") ?? 8) + 0.71;
	const defH = Number(attr(fmtPr, "defaultRowHeight") ?? 15) || 15;
	const colW = new Map<number, number>();
	const colHidden = new Set<number>();
	for (const c of blocks(inner(xml, "cols") ?? "", "col")) {
		const min = Number(attr(c, "min"));
		const max = Math.min(Number(attr(c, "max")), MAX_COLS + 50);
		for (let i = min; i <= max; i++) {
			if (attr(c, "hidden") === "1" || attr(c, "hidden") === "true") colHidden.add(i);
			const w = attr(c, "width");
			if (w !== undefined) colW.set(i, Number(w));
		}
	}
	const view = openTag(xml, "sheetView") ?? "";
	const pane = openTag(xml, "pane");
	const frozenPane = pane && /frozen/i.test(attr(pane, "state") ?? "");

	const cells = new Map<number, Map<number, WbCell>>();
	const rowH = new Map<number, number>();
	const rowHidden = new Set<number>();
	let maxR = 0;
	let maxC = 0;
	let cutR = 0;
	let cutC = 0;
	let lastR = 0;
	const styledOnly: { r: number; c: number }[] = [];
	for (const row of blocks(inner(xml, "sheetData") ?? "", "row")) {
		const head = openTag(row, "row")!;
		const r = Number(attr(head, "r") ?? lastR + 1);
		lastR = r;
		if (r > MAX_ROWS) {
			if (/<v>|<is>/.test(row)) cutR = Math.max(cutR, r);
			continue;
		}
		const ht = attr(head, "ht");
		if (ht !== undefined) rowH.set(r, Number(ht));
		if (attr(head, "hidden") === "1" || attr(head, "hidden") === "true") rowHidden.add(r);
		let lastC = 0;
		for (const m of row.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
			const attrs = m[1]!;
			const ref = attr(attrs, "r");
			const c = ref ? (cellRef(ref)?.c ?? lastC + 1) : lastC + 1;
			lastC = c;
			if (c > MAX_COLS) {
				if (/<v>|<is>/.test(m[2] ?? "")) cutC = Math.max(cutC, c);
				continue;
			}
			const s = Number(attr(attrs, "s") ?? 0);
			const val = cellValue(attrs, m[2] ?? "", shared, styles.fmt[s] ?? 0, date1904);
			// an empty cell still draws when its style does (a border, a fill)
			if (!val && (!s || !styles.css[s])) continue;
			if (!cells.has(r)) cells.set(r, new Map());
			cells.get(r)!.set(c, val ? { t: val.t, s, ...(val.n ? { n: 1 as const } : {}) } : { t: "", s });
			if (val?.t) {
				maxR = Math.max(maxR, r);
				maxC = Math.max(maxC, c);
			} else styledOnly.push({ r, c });
		}
	}
	// a styled empty cell (a bordered row left for filling in) belongs to the table only near the data: a whole formatted column is not a table
	const dataR = maxR;
	const dataC = maxC;
	for (const p of styledOnly) {
		if (p.r > dataR + 50 || p.c > dataC + 10) continue;
		maxR = Math.max(maxR, p.r);
		maxC = Math.max(maxC, p.c);
	}
	const mergeRefs = blocks(inner(xml, "mergeCells") ?? "", "mergeCell")
		.map((m) => (attr(m, "ref") ?? "").split(":").map(cellRef))
		.filter((p): p is [{ c: number; r: number }, { c: number; r: number }] => p.length === 2 && !!p[0] && !!p[1])
		.filter(([a]) => a.r <= MAX_ROWS && a.c <= MAX_COLS);
	for (const [a, b] of mergeRefs) {
		if (cells.get(a.r)?.get(a.c)?.t) {
			maxR = Math.max(maxR, Math.min(b.r, MAX_ROWS));
			maxC = Math.max(maxC, Math.min(b.c, MAX_COLS));
		}
	}

	const colNos: number[] = [];
	for (let c = 1; c <= maxC; c++) if (!colHidden.has(c)) colNos.push(c);
	const colPos = new Map(colNos.map((c, i) => [c, i]));
	const rows: WbRow[] = [];
	for (let r = 1; r <= maxR; r++) {
		if (rowHidden.has(r)) continue;
		const line = cells.get(r);
		rows.push({ r, h: Math.round((rowH.get(r) ?? defH) * PX_PER_PT), cells: colNos.map((c) => line?.get(c) ?? null) });
	}
	const rowPos = new Map(rows.map((x, i) => [x.r, i]));
	const merges: WbSheet["merges"] = [];
	for (const [a, b] of mergeRefs) {
		const r0 = rowPos.get(a.r);
		const c0 = colPos.get(a.c);
		if (r0 === undefined || c0 === undefined) continue;
		const rs = rows.filter((x) => x.r >= a.r && x.r <= b.r).length;
		const cs = colNos.filter((c) => c >= a.c && c <= b.c).length;
		if (rs * cs > 1) merges.push({ r: r0, c: c0, rs, cs });
	}
	const ySplit = frozenPane ? Number(attr(pane!, "ySplit") ?? 0) : 0;
	const xSplit = frozenPane ? Number(attr(pane!, "xSplit") ?? 0) : 0;
	return {
		name,
		hidden,
		colNos,
		cols: colNos.map((c) => (colW.has(c) ? colPx(colW.get(c)!) : colPx(defW))),
		rows,
		merges,
		frozen: { rows: rows.filter((x) => x.r <= ySplit).length, cols: colNos.filter((c) => c <= xSplit).length },
		gridlines: attr(view, "showGridLines") !== "0" && attr(view, "showGridLines") !== "false",
		...(cutR || cutC ? { cut: { rows: cutR, cols: cutC } } : {}),
	};
}
