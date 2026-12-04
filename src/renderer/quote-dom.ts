// The chat's find bar (Ctrl+F) and the way back from a 2.37.0 plain quote ("> …" at the start of a message) to the words it quotes.
// Citēt itself (2.37.1) lives in citations-dom.ts. Adapted from OpenMausBot src/lib/citations-dom.ts (Apache-2.0): the same text reading of a message
// (block elements break lines, buttons and fields are skipped), the same whitespace-blind matching, the same CSS highlight with a selection fallback.
// Message text carries `data-citation-source`; a quote card inside a message (`.msg-quote`) is never read as the message's own text.

type TextChunk = { node: Text; start: number; end: number };
const UNREAD = "button, input, textarea, select, [role=button], [contenteditable], [hidden], [aria-hidden=true], script, style, template, noscript, svg";
const EXCLUDED = `${UNREAD}, .msg-quote`;
const BLOCK = "address, article, aside, blockquote, dd, div, dl, dt, figcaption, figure, footer, h1, h2, h3, h4, h5, h6, header, hr, li, main, nav, ol, p, pre, section, table, td, th, tr, ul";
const SOURCE = "[data-citation-source]";

function readText(root: HTMLElement, excluded = EXCLUDED): { text: string; chunks: TextChunk[] } {
	const parts: string[] = [];
	const chunks: TextChunk[] = [];
	let length = 0;
	let separator = false;
	const visit = (node: Node) => {
		if (node.nodeType === Node.TEXT_NODE) {
			const t = node as Text;
			if (!t.length) return;
			if (separator && length > 0) {
				parts.push("\n");
				length += 1;
			}
			separator = false;
			chunks.push({ node: t, start: length, end: length + t.length });
			parts.push(t.data);
			length += t.length;
			return;
		}
		if (node.nodeType !== Node.ELEMENT_NODE) return;
		const el = node as Element;
		if (el.matches(excluded)) return;
		const block = el.matches(BLOCK);
		if (block || el.tagName === "BR") separator = true;
		for (const child of el.childNodes) visit(child);
		if (block) separator = true;
	};
	visit(root);
	return { text: parts.join(""), chunks };
}

const elementOf = (n: Node): Element | null => (n.nodeType === Node.ELEMENT_NODE ? (n as Element) : n.parentElement);

const collapse = (s: string) => s.replace(/\s+/g, " ");

/** Where offset `n` of the whitespace-collapsed text falls in the raw text. */
function rawOffset(text: string, n: number): number {
	let offset = 0;
	for (const m of text.matchAll(/\s+|\S+/g)) {
		const space = /\s/.test(m[0][0]!);
		const len = space ? 1 : m[0].length;
		if (n <= offset + len) return m.index + (space && n > offset ? m[0].length : n - offset);
		offset += len;
	}
	return text.length;
}

let cleanup: number | undefined;

/** Scrolls to the words a quote came from and lights them up for a moment. Looks first in the messages above `from` (the bubble that quotes),
 *  newest first, then in the rest. False when the words are not in the conversation on screen (another thread, a compacted part). */
export function highlightQuote(root: HTMLElement | null, quote: string, from?: Element | null): boolean {
	if (!root) return false;
	const needle = collapse(quote.replace(/…$/, "")).trim().slice(0, 300);
	if (!needle) return false;
	const sources = [...root.querySelectorAll<HTMLElement>(SOURCE)];
	const at = from ? sources.findIndex((s) => s === from || s.contains(from)) : -1;
	const order = at >= 0 ? [...sources.slice(0, at).reverse(), ...sources.slice(at + 1)] : [...sources].reverse();
	for (const el of order) {
		const stream = readText(el);
		const hit = collapse(stream.text).indexOf(needle);
		if (hit < 0) continue;
		const start = rawOffset(stream.text, hit);
		const end = rawOffset(stream.text, hit + needle.length);
		const a = stream.chunks.find((c) => c.end > start);
		const b = stream.chunks.findLast((c) => c.start < end);
		if (!a || !b) continue;
		const range = document.createRange();
		range.setStart(a.node, Math.max(0, start - a.start));
		range.setEnd(b.node, Math.min(b.node.length, end - b.start));
		el.scrollIntoView({ block: "center", behavior: "smooth" });
		const highlights = (CSS as unknown as { highlights?: { set(name: string, value: unknown): void; delete(name: string): void } }).highlights;
		const H = (globalThis as unknown as { Highlight?: new (r: Range) => unknown }).Highlight;
		window.clearTimeout(cleanup);
		if (highlights && H) {
			highlights.set("quote-source", new H(range));
			cleanup = window.setTimeout(() => highlights.delete("quote-source"), 2_500);
		} else {
			const sel = window.getSelection();
			sel?.removeAllRanges();
			sel?.addRange(range);
		}
		return true;
	}
	return false;
}

/** Find in this conversation (Ctrl+F, 2.37.0): every place the words stand in the messages of `root`, in reading order. Case and runs of spaces do not matter;
 *  a quote card inside a message is searched too. Fewer than two letters find nothing (one letter would light up the whole chat). */
export function findInChat(root: HTMLElement, query: string): Range[] {
	const needle = collapse(query).trim().toLowerCase();
	if (needle.length < 2) return [];
	const out: Range[] = [];
	for (const el of root.querySelectorAll<HTMLElement>(SOURCE)) {
		const stream = readText(el, UNREAD);
		const hay = collapse(stream.text).toLowerCase();
		for (let hit = hay.indexOf(needle); hit >= 0; hit = hay.indexOf(needle, hit + needle.length)) {
			const start = rawOffset(stream.text, hit);
			const end = rawOffset(stream.text, hit + needle.length);
			const a = stream.chunks.find((c) => c.end > start);
			const b = stream.chunks.findLast((c) => c.start < end);
			if (!a || !b) continue;
			const range = document.createRange();
			range.setStart(a.node, Math.max(0, start - a.start));
			range.setEnd(b.node, Math.min(b.node.length, end - b.start));
			out.push(range);
		}
	}
	return out;
}

type Highlights = { set(name: string, value: unknown): void; delete(name: string): void };
const highlightsApi = () => (CSS as unknown as { highlights?: Highlights }).highlights;
const HighlightCtor = () => (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;

/** Lights up all finds ("find-hit") and the current one ("find-current"), and scrolls the current one into the middle of the chat (`scroll`). Empty `ranges` clears both. */
export function showFinds(ranges: Range[], current: number, scroll = true): void {
	const highlights = highlightsApi();
	const H = HighlightCtor();
	if (!highlights || !H) return;
	if (!ranges.length) {
		highlights.delete("find-hit");
		highlights.delete("find-current");
		return;
	}
	highlights.set("find-hit", new H(...ranges));
	const r = ranges[Math.min(Math.max(current, 0), ranges.length - 1)];
	highlights.set("find-current", new H(r));
	if (scroll) elementOf(r.startContainer)?.scrollIntoView({ block: "center" });
}

/** Ctrl+F (Cmd+F): the chat's own find bar. */
export function isFindShortcut(e: KeyboardEvent): boolean {
	if (e.defaultPrevented || e.isComposing || e.altKey || e.shiftKey) return false;
	return (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f";
}