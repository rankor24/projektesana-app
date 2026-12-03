// Word and Markdown files drawn as the document, not as the text the scan extracted from them (2.36.0: a .docx showed as one
// grey block of text with Word's field codes, "TOC \o "1-3" \h \z \u", "PAGEREF _Toc… \h 3", and no tables or images).
// Word: docx-preview lays out the pages as Word does (styles, tables, images, headers and footers, footnotes, numbering) in
// this window, nothing leaves the PC. Markdown: marked (GitHub flavour: headings, tables, code, quotes, nested lists).
// The extracted text stays one click away (Teksts) for a registered source: it is what the agent reads, and selecting text in
// either view puts it in the Fokuss, as in the PDF view.
import { useEffect, useRef, useState, type MouseEvent } from "react";
import type { FileRoot } from "../../shared/api";
import { textFocus } from "../../shared/focus-items";
import { call, errText } from "../bridge";
import { ui } from "../state";
import { Err } from "../ui";
import { tr } from "../i18n";
import { TextView } from "./TextView";

const DOCX = new Set([".docx", ".docm", ".dotx"]);
const MD = new Set([".md", ".markdown"]);
/** The file types this view draws (the rest stay in the text view). */
export const isDocExt = (ext: string): boolean => DOCX.has(ext.toLowerCase()) || MD.has(ext.toLowerCase());
const extOf = (name: string): string => (/\.[^.\\/:]+$/.exec(name)?.[0] ?? "").toLowerCase();

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

/** Markdown as HTML. Raw HTML written in the file is shown as text, never run: the page is the app's own window. */
async function markdownHtml(text: string): Promise<string> {
	const { Marked } = await import("marked");
	// an Obsidian / front-matter header ("---\nkey: value\n---") is the note's properties, not a rule and a heading
	let front = "";
	const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
	if (fm) {
		front = `<pre class="doc-front">${escapeHtml(fm[1]!)}</pre>`;
		text = text.slice(fm[0].length);
	}
	const md = new Marked({ gfm: true, async: false, renderer: { html: ({ text: raw }) => escapeHtml(raw) } });
	return front + (md.parse(text) as string);
}

/** After drawing: web links open in the browser, links inside the document scroll to their place, anything else (a file path,
 * `javascript:`) is left as text; a Markdown image that is not embedded (a local path, a web address the window may not load)
 * shows its caption instead of a broken picture. */
function tidy(el: HTMLElement, markdown: boolean) {
	for (const a of Array.from(el.querySelectorAll<HTMLAnchorElement>("a[href]"))) {
		const href = a.getAttribute("href") ?? "";
		if (/^https:\/\//i.test(href)) {
			a.target = "_blank";
			a.rel = "noreferrer";
			a.title = href;
		} else if (!href.startsWith("#")) {
			a.title = href;
			a.removeAttribute("href");
		}
	}
	if (!markdown) return;
	for (const img of Array.from(el.querySelectorAll<HTMLImageElement>("img"))) {
		const src = img.getAttribute("src") ?? "";
		if (src.startsWith("data:")) continue;
		const s = document.createElement("span");
		s.className = "doc-img-missing";
		s.textContent = `🖼 ${img.alt || src}`;
		s.title = src;
		img.replaceWith(s);
	}
}

type Zoom = number | "fit";
const ZOOMS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2];

/** `fileRef`: a docs.bytes ref ("src:<id>" or a Faili "file:<root>:<rel>"). `sourceId`: a registered source (the Teksts view,
 * the Fokuss, the page the chat points at). */
export function DocView({ projectId, fileRef, title, ext: given, sourceId, page, jump }: { projectId: string; fileRef: string; title: string; /** the file's extension (a source's title may not carry it) */ ext?: string; sourceId?: string; page?: number; jump?: number }) {
	const ext = (given || extOf(fileRef) || extOf(title)).toLowerCase();
	const markdown = MD.has(ext) || (!DOCX.has(ext) && /\.(md|markdown)$/i.test(fileRef));
	const host = useRef<HTMLDivElement>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const [mode, setMode] = useState<"doc" | "text">("doc");
	const [st, setSt] = useState<{ busy: boolean; error?: string; pages: number }>({ busy: true, pages: 0 });
	const [zoom, setZoom] = useState<Zoom>("fit");
	const [fit, setFit] = useState(1);
	const natural = useRef(0);

	// draw the file once per file (the Teksts view keeps it drawn underneath)
	useEffect(() => {
		const el = host.current;
		if (!el) return;
		let gone = false;
		el.replaceChildren();
		natural.current = 0;
		setSt({ busy: true, pages: 0 });
		(async () => {
			const bytes = await call("docs.bytes", projectId, fileRef);
			if (gone) return;
			if (markdown) {
				const html = await markdownHtml(new TextDecoder("utf-8").decode(bytes));
				if (gone) return;
				el.innerHTML = `<article class="doc-md">${html}</article>`;
			} else {
				const { renderAsync } = await import("docx-preview");
				if (gone) return;
				await renderAsync(bytes, el, el, {
					className: "docx",
					inWrapper: true,
					breakPages: true,
					// Word's own page breaks (where it last laid the pages out), so "lpp. 3" is Word's page 3
					ignoreLastRenderedPageBreak: false,
					ignoreWidth: false,
					ignoreHeight: false,
					ignoreFonts: false,
					renderHeaders: true,
					renderFooters: true,
					renderFootnotes: true,
					renderEndnotes: true,
					renderComments: false,
					renderChanges: false,
					// an "altChunk" is raw HTML pasted into the document: not drawn in the app's window
					renderAltChunks: false,
					// tab stops (dot leaders in the table of contents, aligned columns)
					experimental: true,
					useBase64URL: false,
				});
			}
			if (gone) return;
			tidy(el, markdown);
			const wrap = el.querySelector<HTMLElement>(".docx-wrapper");
			natural.current = wrap ? wrap.scrollWidth : 0;
			setSt({ busy: false, pages: el.querySelectorAll("section.docx").length });
		})().catch((e) => !gone && setSt({ busy: false, error: errText(e), pages: 0 }));
		return () => {
			gone = true;
			// the pictures and fonts docx-preview made into blob: addresses
			for (const u of new Set(el.innerHTML.match(/blob:[^"')\s]+/g) ?? [])) URL.revokeObjectURL(u);
		};
	}, [projectId, fileRef, markdown]);

	// fit the page width to the pane, again when the pane is resized
	useEffect(() => {
		const sc = scroller.current;
		if (!sc || markdown) return;
		const measure = () => natural.current && setFit(Math.max(0.3, Math.min(1.5, (sc.clientWidth - 8) / natural.current)));
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(sc);
		return () => ro.disconnect();
	}, [markdown, st.busy]);

	const scale = zoom === "fit" ? fit : zoom;
	useEffect(() => {
		const wrap = host.current?.querySelector<HTMLElement>(".docx-wrapper");
		if (wrap) wrap.style.zoom = String(scale);
	}, [scale, st.busy]);

	// the page the chat or a fact points at
	useEffect(() => {
		if (st.busy || !page || mode !== "doc") return;
		host.current?.querySelectorAll("section.docx")[page - 1]?.scrollIntoView({ block: "start" });
	}, [page, jump, st.busy, mode]);

	const step = (d: 1 | -1) => {
		// the next step up or down from where the fit left it
		const next = d === 1 ? ZOOMS.find((z) => z > scale + 0.001) : [...ZOOMS].reverse().find((z) => z < scale - 0.001);
		setZoom(next ?? (d === 1 ? ZOOMS[ZOOMS.length - 1]! : ZOOMS[0]!));
	};

	const openOriginal = () => {
		const f = /^file:([^:]+):(.*)$/.exec(fileRef);
		const p = sourceId ? call("sources.openOriginal", projectId, sourceId) : f ? call("files.open", projectId, f[1] as FileRoot["key"], f[2]!) : Promise.resolve();
		p.catch((e) => setSt((s) => ({ ...s, error: errText(e) })));
	};

	// a link inside the document (the table of contents, a footnote) scrolls there; the app's address never changes
	const onClick = (e: MouseEvent) => {
		const a = (e.target as HTMLElement).closest("a");
		const href = a?.getAttribute("href");
		if (!a || !href?.startsWith("#")) return;
		e.preventDefault();
		const id = decodeURIComponent(href.slice(1));
		const to = host.current?.querySelector(`[id="${CSS.escape(id)}"], [name="${CSS.escape(id)}"]`);
		to?.scrollIntoView({ block: "start" });
	};

	const onMouseUp = () => {
		if (!sourceId) return;
		const sel = window.getSelection();
		const text = sel?.toString() ?? "";
		if (text.trim().length < 3 || !sel?.anchorNode) return;
		const node = sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode.parentElement;
		const section = node?.closest("section.docx");
		const pages = Array.from(host.current?.querySelectorAll("section.docx") ?? []);
		ui.focusAdd(textFocus(sourceId, title, section ? pages.indexOf(section) + 1 : 1, text));
	};

	return (
		<div className="fill-col">
			<div className="viewer-bar">
				<b>{title}</b>
				<span className="dim small">{st.busy ? tr("zīmē dokumentu…") : !markdown && st.pages ? tr("{v} lapas", { v: st.pages }) : ""}</span>
				<span className="grow" />
				{mode === "doc" && !markdown && (
					<span className="doc-zoom">
						<button className="ghost small" title={tr("Tālināt")} onClick={() => step(-1)}>−</button>
						<button className={`ghost small ${zoom === "fit" ? "on" : ""}`} title={tr("Ietilpināt lapas platumu logā")} onClick={() => setZoom("fit")}>
							{Math.round(scale * 100)}%
						</button>
						<button className="ghost small" title={tr("Tuvināt")} onClick={() => step(1)}>+</button>
					</span>
				)}
				{sourceId && (
					<button className="ghost small" title={tr("Teksts, ko aģents lasa no šī faila")} onClick={() => setMode(mode === "doc" ? "text" : "doc")}>
						{mode === "doc" ? tr("Teksts") : tr("Dokuments")}
					</button>
				)}
				<button className="ghost small" onClick={openOriginal}>{tr("Atvērt oriģinālu")}</button>
			</div>
			{st.error && mode === "doc" && <Err error={st.error} />}
			{mode === "text" && sourceId && <TextView sourceId={sourceId} title={title} page={page} bare />}
			<div ref={scroller} className={`viewer-body doc-body ${markdown ? "md-doc" : ""}`} style={mode === "text" ? { display: "none" } : undefined} onClick={onClick} onMouseUp={onMouseUp}>
				<div ref={host} className="doc-host" />
			</div>
		</div>
	);
}
