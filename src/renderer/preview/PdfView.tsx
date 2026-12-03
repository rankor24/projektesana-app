// PDF preview: pdfjs page canvas + text layer, page navigation, zoom. Selecting text or dragging a region (Apgabals)
// puts it in the Fokuss with the text inside. `overlay` draws on top of the page (pins, inventory geometry).
import { PDF_WASM_URL } from "../pdf-assets";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { pdfSketchFocus, regionFocus, textFocus, type PdfRef } from "../../shared/focus-items";
import { errText } from "../bridge";
import { ui } from "../state";
import type { Markup } from "../../core/model";
import { MarkupDraw, MarkupShapes } from "./Markup";
import { findQuote, type PageBox, type QuoteFound, type QuoteKind } from "../../shared/fact-review";
import { tr } from "../i18n";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PageSize {
	width: number;
	height: number;
	/** PDF user-space size of the page (points) */
	pdfWidth: number;
	pdfHeight: number;
	scale: number;
}

export type PdfMode = "text" | "region" | "pin" | "sketch";
export interface PdfControl {
	setMode(m: PdfMode): void;
}

export function PdfView({
	load,
	sourceId,
	sheet,
	title,
	initialPage,
	jumpKey,
	overlay,
	onPageClick,
	onPage,
	highlight,
	onQuote,
	ocrQuote,
	markup,
	toolbar,
	sketchNote,
	onSketchSent,
	control,
}: {
	load: () => Promise<Uint8Array>;
	/** absent = a file that is not a source: nothing to point the agent at, so selections stay out of the Fokuss */
	sourceId?: string;
	/** a project file the scan did not register (its path): selections go to the Fokuss by path, as a source's go by id */
	sheet?: string;
	title: string;
	initialPage?: number;
	/** a new value turns to initialPage again (and re-marks the quote) even if the number did not change */
	jumpKey?: number;
	overlay?: (page: number, size: PageSize) => ReactNode;
	/** a click in "pin" mode (set by the comment tool window): page fractions */
	onPageClick?: (page: number, x: number, y: number) => void;
	/** text to mark on the page (a fact's quote, a requirement's citation, a finding's value) and what was found (QuoteFound) */
	highlight?: string;
	onQuote?: (found: QuoteFound) => void;
	/** a scanned page (no text layer): where the quote is by OCR of the page (main, sources.quoteBoxes); absent = not looked for */
	ocrQuote?: (page: number, quote: string) => Promise<{ kind: QuoteKind; boxes: PageBox[] } | null>;
	/** the page now shown (the chat sends it in Auto mode) */
	onPage?: (page: number) => void;
	toolbar?: ReactNode;
	/** marks over the page (task 9.4): the saved ones of this page, the pending ones, and the shape being drawn (null = not drawing) */
	markup?: { shape: Markup["shape"] | null; shown: (page: number) => Markup[]; onDone: (page: number, m: Markup) => void };
	/** a rectangle drawn in "sketch" mode (set by the comment tool window) goes to the Fokuss with this note (8.2) */
	sketchNote?: string;
	onSketchSent?: () => void;
	/** the comment tool column drives the view through this (its pin and sketch tools switch the mode); the view fills it in */
	control?: { current: PdfControl | null };
}) {
	const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
	const [err, setErr] = useState<string | null>(null);
	const [page, setPage] = useState(initialPage ?? 1);
	useEffect(() => {
		onPage?.(page);
	}, [page]); // eslint-disable-line react-hooks/exhaustive-deps
	const [zoom, setZoom] = useState<number | "fit">("fit");
	const [mode, setMode] = useState<PdfMode>("text");
	// what the Fokuss points at: the source, else the file by its path (null = nothing to point at)
	const ref: PdfRef | null = sourceId ?? (sheet ? { sheet } : null);
	useEffect(() => {
		if (!control) return;
		const c: PdfControl = { setMode };
		control.current = c;
		return () => {
			if (control.current === c) control.current = null;
		};
	}, [control]);
	const [size, setSize] = useState<PageSize | null>(null);
	// the quote's place on a scanned page, from OCR (the text layer has nothing to mark)
	const [ocrBoxes, setOcrBoxes] = useState<PageBox[] | null>(null);
	const firstBox = useRef<HTMLDivElement>(null);
	const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
	const body = useRef<HTMLDivElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const textDiv = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let live = true;
		let task: pdfjs.PDFDocumentLoadingTask | null = null;
		setDoc(null);
		setErr(null);
		load()
			.then((bytes) => {
				// pdfjs takes ownership of the buffer it is given: hand it a copy
				task = pdfjs.getDocument({ data: new Uint8Array(bytes), wasmUrl: PDF_WASM_URL });
				return task.promise;
			})
			.then((d) => live && (setDoc(d), setPage(Math.min(initialPage ?? 1, d.numPages))))
			.catch((e) => live && setErr(errText(e)));
		return () => {
			live = false;
			void task?.destroy();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [sourceId, sheet]);

	useEffect(() => {
		if (initialPage && doc) setPage(Math.min(initialPage, doc.numPages));
		else if (initialPage) setPage(initialPage);
	}, [initialPage, jumpKey]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (!doc || !canvas.current || !textDiv.current || !body.current) return;
		let cancelled = false;
		let renderTask: pdfjs.RenderTask | null = null;
		(async () => {
			const p = await doc.getPage(page);
			const base = p.getViewport({ scale: 1 });
			const scale = zoom === "fit" ? Math.max(0.2, (body.current!.clientWidth - 40) / base.width) : zoom;
			const vp = p.getViewport({ scale });
			const dpr = window.devicePixelRatio || 1;
			const c = canvas.current!;
			c.width = Math.floor(vp.width * dpr);
			c.height = Math.floor(vp.height * dpr);
			c.style.width = `${Math.floor(vp.width)}px`;
			c.style.height = `${Math.floor(vp.height)}px`;
			const ctx = c.getContext("2d")!;
			renderTask = p.render({ canvas: c, canvasContext: ctx, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
			await renderTask.promise;
			if (cancelled) return;
			const tl = textDiv.current!;
			tl.replaceChildren();
			tl.parentElement!.style.setProperty("--scale-factor", String(scale));
			await new pdfjs.TextLayer({ textContentSource: p.streamTextContent(), container: tl, viewport: vp }).render();
			if (!cancelled) setSize({ width: vp.width, height: vp.height, pdfWidth: base.width, pdfHeight: base.height, scale });
		})().catch((e) => {
			if (!cancelled && !/cancel/i.test(String(e))) setErr(errText(e));
		});
		return () => {
			cancelled = true;
			renderTask?.cancel();
		};
	}, [doc, page, zoom]);

	// the quote (a fact's, a citation's): its text items get the mark, the first one is scrolled into view. A scanned page has no
	// text layer: the quote is then looked for by OCR of the page (main), and its lines are drawn as boxes over the page
	useEffect(() => {
		const tl = textDiv.current;
		setOcrBoxes(null);
		if (!tl || !size) return;
		const spans = [...tl.querySelectorAll<HTMLElement>("span:not(.markedContent)")];
		for (const s of spans) s.classList.remove("quote-hit");
		if (!highlight) return;
		const texts = spans.map((s) => s.textContent ?? "");
		const m = findQuote(texts, highlight);
		if (m) {
			for (const h of m.hits) spans[h.item].classList.add("quote-hit");
			spans[m.hits[0].item].scrollIntoView({ block: "center", behavior: "smooth" });
			return onQuote?.(m.kind);
		}
		// letters on the text layer: the quote is just not on this page; none: a scan, ask OCR
		if (!ocrQuote || (texts.join("").match(/\p{L}/gu)?.length ?? 0) >= 20) return onQuote?.(null);
		let live = true;
		onQuote?.("searching");
		ocrQuote(page, highlight)
			.then((r) => {
				if (!live) return;
				setOcrBoxes(r?.boxes.length ? r.boxes : null);
				onQuote?.(r?.boxes.length ? (r.kind === "whole" ? "ocr" : "ocr-near") : null);
			})
			.catch(() => live && onQuote?.(null));
		return () => {
			live = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [highlight, size, page, jumpKey]);
	useEffect(() => {
		if (ocrBoxes) firstBox.current?.scrollIntoView({ block: "center", behavior: "smooth" });
	}, [ocrBoxes]);

	// text selected in the text layer goes to the Fokuss
	const onMouseUp = () => {
		if (mode !== "text") return;
		const sel = window.getSelection()?.toString() ?? "";
		if (ref && sel.trim().length >= 3) ui.focusAdd(textFocus(ref, title, page, sel));
	};

	const rel = (e: React.MouseEvent) => {
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
	};

	const finishRegion = () => {
		if (!drag || !textDiv.current) return setDrag(null);
		const x = Math.min(drag.x0, drag.x1);
		const y = Math.min(drag.y0, drag.y1);
		const w = Math.abs(drag.x1 - drag.x0);
		const h = Math.abs(drag.y1 - drag.y0);
		setDrag(null);
		if (w < 0.005 || h < 0.005 || !ref) return;
		const box = textDiv.current.getBoundingClientRect();
		const inside = [...textDiv.current.querySelectorAll("span")]
			.filter((s) => {
				const r = s.getBoundingClientRect();
				const cx = (r.left + r.width / 2 - box.left) / box.width;
				const cy = (r.top + r.height / 2 - box.top) / box.height;
				return cx >= x && cx <= x + w && cy >= y && cy <= y + h;
			})
			.map((s) => s.textContent ?? "")
			.join(" ");
		if (mode === "sketch") {
			ui.focusAdd(pdfSketchFocus(ref, title, page, { x, y, w, h }, inside, sketchNote ?? ""));
			onSketchSent?.();
			setMode("text");
		} else ui.focusAdd(regionFocus(ref, title, page, { x, y, w, h }, inside));
	};

	const n = doc?.numPages ?? 0;
	return (
		<div className="fill-col">
			<div className="viewer-bar">
				<b style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={title}>
					{title}
				</b>
				<button disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button>
				<input style={{ width: 46 }} value={page} onChange={(e) => setPage(Math.max(1, Math.min(n || 1, Number(e.target.value) || 1)))} />
				<span className="dim">/ {n || "…"}</span>
				<button disabled={page >= n} onClick={() => setPage(page + 1)}>›</button>
				<button onClick={() => setZoom("fit")} className={zoom === "fit" ? "primary" : ""}>{tr("platums")}</button>
				<button onClick={() => setZoom(Math.max(0.25, (size?.scale ?? 1) / 1.25))}>−</button>
				<button onClick={() => setZoom(Math.min(8, (size?.scale ?? 1) * 1.25))}>+</button>
				<span className="dim small">{size ? `${Math.round(size.scale * 100)}%` : ""}</span>
				<span className="grow" />
				<button className={mode === "text" ? "primary" : ""} onClick={() => setMode("text")} title={tr("Iezīmē tekstu — tas nonāk Fokusā")}>{tr("Teksts")}</button>
				{ref && <button className={mode === "region" ? "primary" : ""} onClick={() => setMode("region")} title={tr("Velc taisnstūri — apgabals nonāk Fokusā")}>{tr("Apgabals")}</button>}
				{toolbar}
				{/* the pin and the sketch are comment tools: they live in the comment tool window (D6), not here */}
			</div>
			{err && <div className="err">{err}</div>}
			<div className="viewer-body" ref={body}>
				<div className="pdf-page" style={size ? { width: size.width, height: size.height } : undefined} onMouseUp={onMouseUp}>
					<canvas ref={canvas} />
					<div className="textLayer" ref={textDiv} />
					{size &&
						ocrBoxes?.map((b, i) => (
							<div key={i} ref={i === 0 ? firstBox : undefined} className="quote-box" style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }} />
						))}
					{size && overlay?.(page, size)}
					{size && markup && <MarkupShapes marks={markup.shown(page)} />}
					{size && markup?.shape && <MarkupDraw key={`${page}:${markup.shape}`} shape={markup.shape} onDone={(m) => markup.onDone(page, m)} />}
					{mode !== "text" && (
						<div
							className="region-layer"
							onMouseDown={(e) => {
								const p = rel(e);
								if (mode === "pin") return onPageClick?.(page, p.x, p.y);
								setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
							}}
							onMouseMove={(e) => drag && setDrag({ ...drag, x1: rel(e).x, y1: rel(e).y })}
							onMouseUp={finishRegion}
						>
							{drag && <div className="region" style={{ left: `${Math.min(drag.x0, drag.x1) * 100}%`, top: `${Math.min(drag.y0, drag.y1) * 100}%`, width: `${Math.abs(drag.x1 - drag.x0) * 100}%`, height: `${Math.abs(drag.y1 - drag.y0) * 100}%` }} />}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
