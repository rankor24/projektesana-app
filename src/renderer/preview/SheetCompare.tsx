// Sheet compare: two issues of a sheet, paired by sheet number. Left: A with the pixel overlay (red = only in A, blue =
// only in B) after B is laid onto A's sheet frame; zones outlined. Right: the named changes from the vectors (moved lines,
// changed dimensions, texts), grouped by kind and, for moves, by the step a block moved. A click selects a change and shows
// it on the sheet (Ctrl adds, Shift takes a range, a group's title takes the whole group); the selection becomes a pin on A's
// page or goes to the agent's Fokuss. The marks (line, circle, rectangle, draw), the pin and the sketch are the comment tool
// column's (viewer-actions.ts), as on a PDF page: this view puts its actions there while it is the focused pane.
import { PDF_WASM_URL } from "../pdf-assets";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SheetDiffRow } from "../../shared/api";
import { changeBox, changeCentre, groupChanges, KIND_LABEL, type ChangeGroup, type SheetChangeRow } from "../../shared/sheet-changes";
import { pdfSketchFocus } from "../../shared/focus-items";
import { call, errText } from "../bridge";
import { ui } from "../state";
import { Badge, Empty } from "../ui";
import { computeDiffOffThread, type DiffZone } from "./pixel-diff";
import { TracePanel } from "./TracePanel";
import { tr, trDyn } from "../i18n";
import type { Markup } from "../../core/model";
import { MarkupDraw, MarkupShapes } from "./Markup";
import { pageMarks, paneSurface, usePageMarks } from "../page-marks";
import { viewerActions, type ViewerActions } from "../viewer-actions";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const SCALE = 1.6;
const MM_PT = 72 / 25.4;
/** items a (sub)group lists before "show more": thousands of rows in the DOM made the list itself slow */
const PAGE = 100;
/** the most changes drawn on the sheet at once (a whole group of line work can be thousands) */
const MAX_DRAWN = 3000;

async function renderPage(bytes: Uint8Array, n: number, w?: number, h?: number, frame?: { from: SheetDiffRow["frameA"]; to: SheetDiffRow["frameA"] }): Promise<ImageData> {
	const task = pdfjs.getDocument({ data: new Uint8Array(bytes), wasmUrl: PDF_WASM_URL });
	const doc = await task.promise;
	try {
		const page = await doc.getPage(n);
		const vp = page.getViewport({ scale: SCALE });
		const c = document.createElement("canvas");
		c.width = w ?? Math.ceil(vp.width);
		c.height = h ?? Math.ceil(vp.height);
		const ctx = c.getContext("2d")!;
		ctx.fillStyle = "#fff";
		ctx.fillRect(0, 0, c.width, c.height);
		let transform: number[] | undefined;
		if (frame?.from && frame.to) {
			// B's frame onto A's frame (sheet mm → canvas px, y down)
			const s = (frame.to.x1 - frame.to.x0) / (frame.from.x1 - frame.from.x0 || 1);
			const k = SCALE * MM_PT;
			const ox = (frame.to.x0 - frame.from.x0 * s) * k;
			const oy = (frame.to.y0 - frame.from.y0 * s) * k;
			transform = [s, 0, 0, s, ox, -oy + (1 - s) * c.height];
		}
		await page.render({ canvas: c, canvasContext: ctx, viewport: vp, transform }).promise;
		return ctx.getImageData(0, 0, c.width, c.height);
	} finally {
		await task.destroy();
	}
}

const pct = (v: number) => `${Math.max(0, Math.min(100, v * 100))}%`;
const stepText = (s: [number, number]) => `x ${s[0] >= 0 ? "+" : ""}${s[0].toFixed(1)}, y ${s[1] >= 0 ? "+" : ""}${s[1].toFixed(1)} mm`;

/** The selected changes on the sheet: where it was in A (red), where it went in B (blue), a frame around each so a short line is found. */
function ChangeMarks({ changes, sel }: { changes: SheetChangeRow[]; sel: number[] }) {
	if (!sel.length) return null;
	const PAD = 0.006;
	const shape = (p: number[], color: string, key: string) =>
		p.length >= 4 ? <line key={key} x1={p[0]} y1={p[1]} x2={p[2]} y2={p[3]} stroke={color} strokeWidth={3} vectorEffect="non-scaling-stroke" /> : <rect key={key} x={p[0] - 0.002} y={p[1] - 0.002} width={0.004} height={0.004} fill={color} />;
	return (
		<svg className="overlay-svg" viewBox="0 0 1 1" preserveAspectRatio="none" style={{ zIndex: 5 }}>
			{sel.slice(0, MAX_DRAWN).map((k) => {
				const c = changes[k];
				if (!c) return null;
				const b = changeBox(c);
				return (
					<g key={k}>
						<rect x={b.x0 - PAD} y={b.y0 - PAD} width={b.x1 - b.x0 + 2 * PAD} height={b.y1 - b.y0 + 2 * PAD} fill="rgba(217,164,65,0.12)" stroke="#d9a441" strokeWidth={1.5} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
						{shape(c.at, "#ef4444", "a")}
						{c.to && shape(c.to, "#3b82f6", "b")}
					</g>
				);
			})}
		</svg>
	);
}

export function SheetCompare({ projectId, a, b, aLabel, bLabel, only = false, paneIndex = 0, focused = true }: { projectId: string; a: string; b: string; aLabel: string; bLabel: string; /** list only the sheets that differ (9.9) */ only?: boolean; paneIndex?: number; focused?: boolean }) {
	const [rows, setRows] = useState<SheetDiffRow[] | null>(null);
	const [i, setI] = useState(0);
	// marks drawn on the sheet (fractions of it), for the page's comment strip ("Apgabals" takes the rectangle); they belong to one sheet
	const surface = paneSurface(paneIndex);
	const marks = usePageMarks().by[surface] ?? [];
	const [shape, setShape] = useState<Markup["shape"] | null>(null);
	useEffect(() => () => pageMarks.clear(surface), [surface, i]);
	const [zones, setZones] = useState<DiffZone[]>([]);
	const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
	const [err, setErr] = useState<string | null>(null);
	const [msg, setMsg] = useState<string | null>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const bytes = useRef<{ a: Uint8Array; b: Uint8Array } | null>(null);
	// A | B (9.9 / V2): both issues side by side on the same sheet, scrolled and zoomed together; the zoom serves both modes
	const [mode, setMode] = useState<"overlay" | "split">("overlay");
	const [zoom, setZoom] = useState(1);
	const sides = useRef<{ a: ImageData; b: ImageData; diff: ImageData } | null>(null);
	const canA = useRef<HTMLCanvasElement>(null);
	const canB = useRef<HTMLCanvasElement>(null);
	const scA = useRef<HTMLDivElement>(null);
	const scB = useRef<HTMLDivElement>(null);
	const body = useRef<HTMLDivElement>(null);
	const sheet = useRef<HTMLDivElement>(null);
	const sheetA = useRef<HTMLDivElement>(null);
	const [drawn, setDrawn] = useState(0);
	// the list: the selected changes (indexes into the row's changes), the one a Shift range starts from, the open groups
	const [sel, setSel] = useState<number[]>([]);
	const [anchor, setAnchor] = useState<number | null>(null);
	const [open, setOpen] = useState<Set<string>>(new Set());
	const [shown, setShown] = useState<Record<string, number>>({});
	// the comment column's pin (next click) or sketch (next rectangle), with its text
	const [pending, setPending] = useState<{ kind: "pin" | "sketch"; text: string } | null>(null);
	const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

	useEffect(() => {
		let live = true;
		setRows(null);
		setErr(null);
		Promise.all([call("sheets.bytes", projectId, a), call("sheets.bytes", projectId, b), call("sheets.diff", projectId, a, b)])
			.then(([x, y, d]) => {
				if (!live) return;
				bytes.current = { a: x, b: y };
				// "only changes": the sheets the diff found something on (the list is the same either way)
				setRows(only ? d.filter((r) => r.changes.length > 0) : d);
				setI(0);
			})
			.catch((e) => live && setErr(errText(e)));
		return () => {
			live = false;
		};
	}, [projectId, a, b, only]);

	// a new sheet: nothing selected, the groups folded
	useEffect(() => {
		setSel([]);
		setAnchor(null);
		setOpen(new Set());
		setShown({});
		setPending(null);
	}, [rows, i]);

	// render both pages and the pixel diff once per sheet (not again on every switch between Overlay and A | B)
	useEffect(() => {
		const r = rows?.[i];
		if (!r || !bytes.current) return;
		let live = true;
		sides.current = null;
		setZones([]);
		(async () => {
			const ia = await renderPage(bytes.current!.a, r.a);
			const ib = await renderPage(bytes.current!.b, r.b, ia.width, ia.height, { from: r.frameB, to: r.frameA });
			if (!live) return;
			const { diff, zones: z } = await computeDiffOffThread(ia, ib);
			if (!live) return;
			sides.current = { a: ia, b: ib, diff };
			setDims({ w: ia.width, h: ia.height });
			setZones(z);
			setDrawn((n) => n + 1);
		})().catch((e) => live && setErr(errText(e)));
		return () => {
			live = false;
		};
	}, [rows, i]);

	// paint whichever canvases the mode shows
	useEffect(() => {
		const s = sides.current;
		if (!s) return;
		const paint = (c: HTMLCanvasElement | null, img: ImageData) => {
			if (!c) return;
			c.width = img.width;
			c.height = img.height;
			c.getContext("2d")!.putImageData(img, 0, 0);
		};
		if (mode === "overlay") paint(canvas.current, s.diff);
		else (paint(canA.current, s.a), paint(canB.current, s.b));
	}, [mode, drawn]);

	const r = rows?.[i];
	const selSet = useMemo(() => new Set(sel), [sel]);
	const groups = useMemo<ChangeGroup[]>(() => (r ? groupChanges(r.changes) : []), [r]);
	const changes = r?.changes ?? [];

	// the comment tool column drives this view while it is the focused pane (as SourcePdf does)
	useEffect(() => {
		if (!focused || !r) return;
		const act: ViewerActions = {
			kind: "page",
			ready: true,
			selected: sel.length,
			shape,
			marks: marks.length,
			pin: (t) => {
				if (!t.trim()) return setErr(tr("Ieraksti piezīmes tekstu."));
				if (!a.startsWith("src:")) return setErr(tr("Piezīmi var likt tikai avotam (A ir fails ārpus avotiem)."));
				setErr(null);
				setPending({ kind: "pin", text: t });
				setMsg(tr("Klikšķini lapā, kur likt piezīmi."));
			},
			sketch: (t) => {
				setErr(null);
				setPending({ kind: "sketch", text: t });
				setMsg(tr("Velc taisnstūri lapā: tas ar tekstu aiziet aģentam."));
			},
			setShape,
			clearMarks: () => pageMarks.clear(surface),
			isolate: () => {},
			showAll: () => {},
			colourBy: () => {},
		};
		viewerActions.set(act);
		return () => viewerActions.clear(act);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [focused, r, shape, marks.length, sel.length, surface, a]);

	useEffect(() => {
		if (!focused) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			const t = e.target as HTMLElement | null;
			if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
			if (pending) return (setPending(null), setMsg(null), setDrag(null));
			setSel([]);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [pending, focused]);

	/** scrolls the sheet so the change is in the middle of the view */
	const reveal = (k: number) => {
		const c = changes[k];
		const wrap = mode === "overlay" ? sheet.current : sheetA.current;
		const sc = mode === "overlay" ? body.current : scA.current;
		if (!c || !wrap || !sc) return;
		const bx = changeBox(c);
		const w = wrap.getBoundingClientRect();
		const v = sc.getBoundingClientRect();
		const px = w.left + ((bx.x0 + bx.x1) / 2) * w.width;
		const py = w.top + ((bx.y0 + bx.y1) / 2) * w.height;
		sc.scrollBy({ left: px - (v.left + v.width / 2), top: py - (v.top + v.height / 2), behavior: "smooth" });
	};

	/** `list`: the rows the click was in (a group, or one step of a move), so a Shift range runs down what is on screen */
	const pickOne = (k: number, list: number[], e: React.MouseEvent) => {
		if (e.shiftKey && anchor !== null) {
			const p = list.indexOf(anchor);
			const q = list.indexOf(k);
			if (p >= 0 && q >= 0) {
				const range = list.slice(Math.min(p, q), Math.max(p, q) + 1);
				setSel(e.ctrlKey || e.metaKey ? [...new Set([...sel, ...range])] : range);
				return;
			}
		}
		if (e.ctrlKey || e.metaKey) {
			setSel(selSet.has(k) ? sel.filter((x) => x !== k) : [...sel, k]);
			setAnchor(k);
			return;
		}
		setSel(sel.length === 1 && sel[0] === k ? [] : [k]);
		setAnchor(k);
		reveal(k);
	};
	const pickAll = (idx: number[], e: React.MouseEvent) => {
		const all = idx.every((k) => selSet.has(k));
		if (e.ctrlKey || e.metaKey) {
			const drop = new Set(idx);
			setSel(all ? sel.filter((k) => !drop.has(k)) : [...new Set([...sel, ...idx])]);
		}
		else setSel(all && sel.length === idx.length ? [] : idx);
		setAnchor(null);
	};
	const toggle = (key: string) => {
		const n = new Set(open);
		if (n.has(key)) n.delete(key);
		else n.add(key);
		setOpen(n);
	};

	if (err && !rows) return <div className="err">{err}</div>;
	if (!rows) return <Empty title={tr("salīdzina…")} />;
	if (!rows.length || !r) return <Empty title={tr("no data")}>{tr("Lapas nav sapārotas.")}</Empty>;

	/** a pin on A's page with the marks drawn on the sheet (as SourcePdf does); the marks go with it */
	const addPin = (x: number, y: number, text: string) => {
		const drawnMarks = pageMarks.of(surface);
		return call("pins.add", projectId, { sourceId: a.slice(4), page: r.a, x, y }, text, drawnMarks.length ? { intent: "mark", markup: drawnMarks } : undefined)
			.then(() => (setMsg(tr("Piezīme pielikta.")), pageMarks.clear(surface)))
			.catch((e) => setErr(errText(e)));
	};
	const selTexts = () => sel.map((k) => changes[k]?.text ?? "").filter(Boolean);
	const pinSel = () => {
		if (!sel.length) return;
		if (!a.startsWith("src:")) return setErr(tr("Piezīmi var likt tikai avotam (A ir fails ārpus avotiem)."));
		const t = selTexts();
		const text = `${r.sheetNo ?? ""}: ${t.slice(0, 10).join("; ")}${t.length > 10 ? tr(" … un vēl {n}", { n: t.length - 10 }) : ""}`;
		const at = changeCentre(changes[sel[0]]);
		void addPin(at.x, at.y, text);
	};
	const agentSel = () => {
		if (!sel.length) return;
		const t = selTexts();
		const label = t.length === 1 ? `${r.sheetNo ?? ""}: ${t[0]}` : tr("{sheet}: {n} izmaiņas", { sheet: r.sheetNo ?? "", n: t.length });
		ui.focusAdd({ kind: "text", id: `cmp:${a}:${b}:${r.a}:${[...sel].sort((x, y) => x - y).slice(0, 50).join(",")}`, label: label.slice(0, 60), data: { a: aLabel, b: bLabel, sheet: r.sheetNo, changes: t.slice(0, 200), count: t.length } });
	};

	const rel = (e: React.MouseEvent) => {
		const q = (e.currentTarget as HTMLElement).getBoundingClientRect();
		return { x: (e.clientX - q.left) / q.width, y: (e.clientY - q.top) / q.height };
	};
	const finishSketch = () => {
		const d = drag;
		setDrag(null);
		if (!d || !pending || pending.kind !== "sketch") return;
		const rect = { x: Math.min(d.x0, d.x1), y: Math.min(d.y0, d.y1), w: Math.abs(d.x1 - d.x0), h: Math.abs(d.y1 - d.y0) };
		if (rect.w < 0.005 || rect.h < 0.005) return;
		// the changes inside the rectangle are its text: what the agent is pointed at
		const inside = changes.filter((c) => {
			const m = changeCentre(c);
			return m.x >= rect.x && m.x <= rect.x + rect.w && m.y >= rect.y && m.y <= rect.y + rect.h;
		});
		const ref = a.startsWith("src:") ? a.slice(4) : { sheet: a };
		ui.focusAdd(pdfSketchFocus(ref, aLabel, r.a, rect, inside.slice(0, 30).map((c) => c.text).join("; "), pending.text));
		setPending(null);
		setMsg(null);
	};
	/** the layer that takes the comment column's pin click or sketch rectangle */
	const pendingLayer = pending && (
		<div
			className="region-layer"
			onMouseDown={(e) => {
				const p = rel(e);
				if (pending.kind === "pin") {
					void addPin(p.x, p.y, `${r.sheetNo ?? ""}: ${pending.text}`);
					setPending(null);
					return;
				}
				setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
			}}
			onMouseMove={(e) => drag && setDrag({ ...drag, x1: rel(e).x, y1: rel(e).y })}
			onMouseUp={finishSketch}
		>
			{drag && <div className="region" style={{ left: pct(Math.min(drag.x0, drag.x1)), top: pct(Math.min(drag.y0, drag.y1)), width: pct(Math.abs(drag.x1 - drag.x0)), height: pct(Math.abs(drag.y1 - drag.y0)) }} />}
		</div>
	);

	const itemRows = (idx: number[], key: string) => {
		const n = shown[key] ?? PAGE;
		return (
			<>
				{idx.slice(0, n).map((k) => (
					<div key={k} className={`row small dwg-change sheet-change ${selSet.has(k) ? "sel" : ""}`} onClick={(e) => pickOne(k, idx, e)} title={tr("Klikšķis: parādīt lapā · Ctrl: pievienot · Shift: diapazons")}>
						<span className={`dwg-dot kind-${changes[k].kind}`} />
						<span className="grow">{changes[k].text}</span>
					</div>
				))}
				{idx.length > n && (
					<button className="ghost small sheet-more" onClick={() => setShown({ ...shown, [key]: n + PAGE * 5 })}>
						{tr("rādīt vēl ({n})", { n: idx.length - n })}
					</button>
				)}
			</>
		);
	};
	const header = (key: string, label: string, idx: number[], depth: number) => {
		const all = idx.length > 0 && idx.every((k) => selSet.has(k));
		return (
			<div className={`row small sheet-group depth-${depth} ${all ? "sel" : ""}`}>
				<button className="ghost small sheet-caret" onClick={() => toggle(key)} aria-label={open.has(key) ? tr("Sakļaut") : tr("Izvērst")}>
					{open.has(key) ? "▾" : "▸"}
				</button>
				<span className="grow click" onClick={(e) => pickAll(idx, e)} title={tr("Klikšķis: iezīmēt visu grupu lapā · Ctrl: pievienot")}>
					{label}
				</span>
				<span className="dim">{idx.length}</span>
			</div>
		);
	};

	const zoomBtns = (
		<>
			<button className="small" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}>−</button>
			<button className="small" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
			<button className="small" onClick={() => setZoom((z) => Math.min(8, z * 1.25))}>+</button>
		</>
	);
	const zoneBoxes =
		dims &&
		zones.map((z) => <div key={z.id} className="region" style={{ left: pct(z.x / dims.w), top: pct(z.y / dims.h), width: pct(z.width / dims.w), height: pct(z.height / dims.h) }} />);
	const marksLayer = (
		<>
			<ChangeMarks changes={changes} sel={sel} />
			<MarkupShapes marks={marks} />
			{shape && !pending && <MarkupDraw shape={shape} onDone={(m) => pageMarks.add(surface, m)} />}
			{pendingLayer}
		</>
	);

	return (
		<div className="fill-col">
			<div className="viewer-bar">
				<b>{aLabel}</b> → <b>{bLabel}</b>
				<select value={i} onChange={(e) => setI(Number(e.target.value))}>
					{rows.map((x, k) => (
						<option key={k} value={k}>
							{x.sheetNo ?? tr("lpp. {a}", { a: x.a })} {tr("({v} izmaiņas)", { v: x.changes.length })}</option>
					))}
				</select>
				<div className="seg">
					<button className={mode === "overlay" ? "on" : ""} onClick={() => setMode("overlay")} title={tr("A un B vienā lapā: sarkans tikai A, zils tikai B")}>
						{tr("Pārklājums")}
					</button>
					<button className={mode === "split" ? "on" : ""} onClick={() => setMode("split")} title={tr("A pa kreisi, B pa labi: viena lapa, kopā ritina un tuvina")}>
						{tr("A | B")}
					</button>
				</div>
				{zoomBtns}
				<Badge tone="bad">{tr("sarkans: tikai A")}</Badge>
				<Badge tone="info">{tr("zils: tikai B")}</Badge>
				<span className="dim small">{dims ? tr("{v} zonas", { v: zones.length }) : tr("zīmē lapas…")}</span>
				{/* the marks, the pin and the sketch are comment tools: they live in the comment tool column (D6), not here */}
			</div>
			{(msg || err) && (
				<div className={`${err ? "err" : "dim"} small`} style={{ padding: "2px 10px" }}>
					{err ?? msg}
				</div>
			)}
			<div className="split" style={{ gridTemplateColumns: "minmax(0,1fr) 340px", flex: 1, minHeight: 0 }}>
				{mode === "split" ? (
					<div className="dwg-split">
						<div className="dwg-split-side">
							<div className="dwg-split-label">A · {aLabel}</div>
							<div ref={scA} className="viewer-body" onScroll={() => syncScroll(scA.current, scB.current)}>
								<div ref={sheetA} className="sheet-wrap" style={{ width: `${zoom * 100}%` }}>
									<canvas ref={canA} />
									{zoneBoxes}
									{marksLayer}
								</div>
							</div>
						</div>
						<div className="dwg-split-side">
							<div className="dwg-split-label">B · {bLabel}</div>
							<div ref={scB} className="viewer-body" onScroll={() => syncScroll(scB.current, scA.current)}>
								<div className="sheet-wrap" style={{ width: `${zoom * 100}%` }}>
									<canvas ref={canB} />
									{zoneBoxes}
									<ChangeMarks changes={changes} sel={sel} />
								</div>
							</div>
						</div>
					</div>
				) : (
					<div ref={body} className="viewer-body">
						<div ref={sheet} className="sheet-wrap" style={{ width: `${zoom * 100}%` }}>
							<canvas ref={canvas} />
							{/* zones in fractions of the sheet: the canvas is drawn at its own size, so pixels put them off the page */}
							{zoneBoxes}
							{marksLayer}
						</div>
					</div>
				)}
				<div className="pane fill sheet-changes" style={{ borderLeft: "1px solid var(--border)" }}>
					<div className="section-title">{tr("Izmaiņas (no vektoriem)")}</div>
					{changes.length === 0 && <div className="dim">{tr("Vektoros izmaiņu nav.")}</div>}
					{sel.length > 0 && (
						<div className="row small sheet-selbar">
							<b>{tr("iezīmētas {n}", { n: sel.length })}</b>
							{sel.length > MAX_DRAWN && <span className="dim">{tr("lapā rādītas pirmās {n}", { n: MAX_DRAWN })}</span>}
							<span className="grow" />
							<button className="small ghost" onClick={pinSel} title={tr("Piezīme A lapā pie pirmās iezīmētās izmaiņas")}>
								{tr("piezīme")}
							</button>
							<button className="small ghost" onClick={agentSel}>
								{tr("→ aģentam")}
							</button>
							<button className="small ghost" onClick={() => setSel([])} title={tr("Notīrīt iezīmi (Esc)")}>
								×
							</button>
						</div>
					)}
					{groups.map((g) => (
						<div key={g.key}>
							{header(g.key, trDyn(KIND_LABEL[g.kind]), g.idx, 0)}
							{open.has(g.key) &&
								(g.sub
									? g.sub.map((s) => (
											<div key={s.key}>
												{header(s.key, s.shift ? tr("par {step}", { step: stepText(s.shift) }) : tr("citas pārvietošanas"), s.idx, 1)}
												{open.has(s.key) && itemRows(s.idx, s.key)}
											</div>
										))
									: itemRows(g.idx, g.key))}
						</div>
					))}
					<TracePanel projectId={projectId} a={a} b={b} />
				</div>
			</div>
		</div>
	);
}

function syncScroll(from: HTMLDivElement | null, to: HTMLDivElement | null) {
	if (!from || !to) return;
	if (Math.abs(to.scrollTop - from.scrollTop) > 1) to.scrollTop = from.scrollTop;
	if (Math.abs(to.scrollLeft - from.scrollLeft) > 1) to.scrollLeft = from.scrollLeft;
}
