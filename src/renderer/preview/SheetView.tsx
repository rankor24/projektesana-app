// A workbook as Excel shows it (2.36.0: an .xlsx showed as tab-separated text): the sheet tabs at the bottom, column letters and
// row numbers that stay in place while scrolling, Excel's frozen panes, merged cells, fonts, fills, borders, alignment, column
// widths and row heights, numbers in their Excel format. Text runs over into empty neighbours as in Excel and is cut at a filled
// one. Clicking a cell shows its address and whole text above the sheet. The cells come from the main process
// (sources/view/xlsx-view.ts; an .xls through Excel first).
import { Fragment, useEffect, useId, useMemo, useState } from "react";
import type { WbSheet, WorkbookView } from "../../shared/doc-view-types";
import { textFocus } from "../../shared/focus-items";
import type { FileRoot } from "../../shared/api";
import { call, errText } from "../bridge";
import { ui } from "../state";
import { Err } from "../ui";
import { tr } from "../i18n";
import { TextView } from "./TextView";

const HEAD_W = 44;
const HEAD_H = 20;
/** rows drawn at first; the rest one click away (a 5000-row sheet is 100 000+ cells) */
const PAGE = 1000;

export const colLetters = (n: number): string => {
	let s = "";
	for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
	return s;
};

/** Which cells a merge covers (drawn by its top-left one) and the spans of the top-left ones. */
function mergeMaps(sh: WbSheet) {
	const covered = new Set<string>();
	const span = new Map<string, { rs: number; cs: number }>();
	for (const m of sh.merges) {
		span.set(`${m.r}:${m.c}`, { rs: m.rs, cs: m.cs });
		for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) if (r !== m.r || c !== m.c) covered.add(`${r}:${c}`);
	}
	return { covered, span };
}

export function SheetView({ projectId, fileRef, title, sourceId, page }: { projectId: string; fileRef: string; title: string; sourceId?: string; page?: number }) {
	const scope = `wb${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
	const [wb, setWb] = useState<WorkbookView | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [sheet, setSheet] = useState(0);
	const [mode, setMode] = useState<"sheet" | "text">("sheet");
	const [zoom, setZoom] = useState(1);
	const [limit, setLimit] = useState(PAGE);
	const [sel, setSel] = useState<{ r: number; c: number } | null>(null);

	useEffect(() => {
		let gone = false;
		setWb(null);
		setError(null);
		call("workbook.view", projectId, fileRef)
			.then((v) => {
				if (gone) return;
				setWb(v);
				// the chat's "page" of a workbook is its sheet; otherwise the sheet Excel opens on
				setSheet(page && page <= v.sheets.length ? page - 1 : v.active);
			})
			.catch((e) => !gone && setError(errText(e)));
		return () => {
			gone = true;
		};
	}, [projectId, fileRef]);
	useEffect(() => {
		if (wb && page && page <= wb.sheets.length) setSheet(page - 1);
	}, [page, wb]);
	useEffect(() => {
		setLimit(PAGE);
		setSel(null);
	}, [sheet]);

	const css = useMemo(() => (wb ? wb.styles.map((s, i) => (s ? `.${scope} .s${i}{${s}}` : "")).join("\n") : ""), [wb, scope]);
	const sh = wb?.sheets[sheet];
	const maps = useMemo(() => (sh ? mergeMaps(sh) : null), [sh]);

	const openOriginal = () => {
		const f = /^file:([^:]+):(.*)$/.exec(fileRef);
		const p = sourceId ? call("sources.openOriginal", projectId, sourceId) : f ? call("files.open", projectId, f[1] as FileRoot["key"], f[2]!) : Promise.resolve();
		p.catch((e) => setError(errText(e)));
	};

	const onMouseUp = () => {
		if (!sourceId) return;
		const text = window.getSelection()?.toString() ?? "";
		if (text.trim().length >= 3) ui.focusAdd(textFocus(sourceId, `${title} · ${sh?.name ?? ""}`, sheet + 1, text));
	};

	const selCell = sh && sel ? sh.rows[sel.r]?.cells[sel.c] : null;
	const selAddr = sh && sel ? `${colLetters(sh.colNos[sel.c]!)}${sh.rows[sel.r]?.r ?? ""}` : "";

	return (
		<div className="fill-col">
			<div className="viewer-bar">
				<b>{title}</b>
				<span className="dim small">
					{!wb && !error ? tr("lasa darbgrāmatu…") : sh ? tr("{r} rindas × {c} kolonnas", { r: sh.rows.length, c: sh.cols.length }) : ""}
					{wb?.converted ? ` · ${tr("pārveidots no .xls ar Excel")}` : ""}
				</span>
				<span className="grow" />
				{mode === "sheet" && wb && (
					<span className="doc-zoom">
						<button className="ghost small" title={tr("Tālināt")} onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.1) * 10) / 10))}>−</button>
						<button className="ghost small" title={tr("100%")} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
						<button className="ghost small" title={tr("Tuvināt")} onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.1) * 10) / 10))}>+</button>
					</span>
				)}
				{sourceId && (
					<button className="ghost small" title={tr("Teksts, ko aģents lasa no šī faila")} onClick={() => setMode(mode === "sheet" ? "text" : "sheet")}>
						{mode === "sheet" ? tr("Teksts") : tr("Tabula")}
					</button>
				)}
				<button className="ghost small" onClick={openOriginal}>{tr("Atvērt oriģinālu")}</button>
			</div>
			{mode === "text" && sourceId ? (
				<TextView sourceId={sourceId} title={title} bare />
			) : (
				<>
					{error && <Err error={error} />}
					{sh && (
						<div className="wb-cellbar">
							<span className="wb-addr">{selAddr || " "}</span>
							<span className="wb-val" title={selCell?.t}>{selCell?.t ?? ""}</span>
						</div>
					)}
					{sh?.cut && (
						<div className="dim small" style={{ padding: "2px 10px" }}>
							{tr("Rāda pirmās {r} rindas un {c} kolonnas; lapā dati ir līdz {rr}. rindai / {cc}. kolonnai — visu redz Excel.", { r: 5000, c: 200, rr: sh.cut.rows || "—", cc: sh.cut.cols || "—" })}
						</div>
					)}
					<div className="viewer-body wb-body" onMouseUp={onMouseUp}>
						<style>{css}</style>
						{sh && maps && sh.rows.length === 0 && <div className="dim" style={{ padding: 16 }}>{tr("Lapa ir tukša.")}</div>}
						{sh && maps && sh.rows.length > 0 && (
							<SheetGrid sh={sh} maps={maps} scope={scope} zoom={zoom} limit={limit} sel={sel} onSel={setSel} />
						)}
						{sh && sh.rows.length > limit && (
							<button className="ghost small" style={{ margin: 8 }} onClick={() => setLimit((l) => l + PAGE)}>
								{tr("Rādīt vēl {n} rindas ({left} atlikušas)", { n: Math.min(PAGE, sh.rows.length - limit), left: sh.rows.length - limit })}
							</button>
						)}
					</div>
					{wb && wb.sheets.length > 0 && (
						<div className="wb-tabs">
							{wb.sheets.map((s, i) => (
								<button key={i} className={`wb-tab ${i === sheet ? "on" : ""} ${s.hidden ? "hid" : ""}`} title={s.hidden ? tr("Excel šo lapu slēpj") : s.name} onClick={() => setSheet(i)}>
									{s.name}
								</button>
							))}
						</div>
					)}
				</>
			)}
		</div>
	);
}

function SheetGrid({ sh, maps, scope, zoom, limit, sel, onSel }: { sh: WbSheet; maps: ReturnType<typeof mergeMaps>; scope: string; zoom: number; limit: number; sel: { r: number; c: number } | null; onSel: (s: { r: number; c: number }) => void }) {
	// frozen panes: the offsets of each frozen row / column from the sheet's top-left corner
	const top: number[] = [];
	for (let i = 0, y = HEAD_H; i < sh.frozen.rows; i++) {
		top.push(y);
		y += sh.rows[i]?.h ?? 20;
	}
	const left: number[] = [];
	for (let i = 0, x = HEAD_W; i < sh.frozen.cols; i++) {
		left.push(x);
		x += sh.cols[i] ?? 64;
	}
	const rows = sh.rows.slice(0, limit);
	const width = HEAD_W + sh.cols.reduce((a, b) => a + b, 0);
	return (
		<table className={`wb ${scope} ${sh.gridlines ? "grid" : ""}`} style={{ width, zoom }}>
			<colgroup>
				<col style={{ width: HEAD_W }} />
				{sh.cols.map((w, i) => (
					<col key={i} style={{ width: w }} />
				))}
			</colgroup>
			<thead>
				<tr style={{ height: HEAD_H }}>
					<th className="wb-corner" />
					{sh.colNos.map((c, i) => (
						<th key={i} className={`wb-ch ${sel?.c === i ? "on" : ""}`} style={i < sh.frozen.cols ? { left: left[i], zIndex: 4 } : undefined}>
							{colLetters(c)}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{rows.map((row, ri) => {
					const frozenRow = ri < sh.frozen.rows;
					return (
						<tr key={row.r} style={{ height: row.h }}>
							<th className={`wb-rh ${sel?.r === ri ? "on" : ""}`} style={frozenRow ? { top: top[ri], zIndex: 4 } : undefined}>
								{row.r}
							</th>
							{row.cells.map((cell, ci) => {
								const key = `${ri}:${ci}`;
								if (maps.covered.has(key)) return null;
								const span = maps.span.get(key);
								const frozenCol = ci < sh.frozen.cols;
								// Excel lets text run on into an empty neighbour (not numbers, not merged or wrapped cells)
								const next = row.cells[ci + 1];
								const spill = !!cell?.t && !cell.n && !span && (!next || !next.t) && !maps.covered.has(`${ri}:${ci + 1}`);
								const cls = [cell ? `s${cell.s}` : "", cell?.n ? "n" : "", spill ? "ov" : "", sel?.r === ri && sel?.c === ci ? "sel" : "", frozenRow || frozenCol ? "fz" : ""].filter(Boolean).join(" ");
								const style = frozenRow || frozenCol ? { ...(frozenRow ? { top: top[ri] } : {}), ...(frozenCol ? { left: left[ci] } : {}), zIndex: frozenRow && frozenCol ? 3 : 2 } : undefined;
								return (
									<Fragment key={ci}>
										<td className={cls} rowSpan={span?.rs} colSpan={span?.cs} style={style} onClick={() => onSel({ r: ri, c: ci })}>
											{cell?.t}
										</td>
									</Fragment>
								);
							})}
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}
