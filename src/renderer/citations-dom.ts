// "Citēt" in the chat's DOM (2.37.1): what text of a message is selected, as a citation selector, and the way back from a citation to the exact words.
// Ported from OpenMausBot src/lib/citations-dom.ts (Apache-2.0): the same text reading of a message (block elements break lines, buttons and fields
// are skipped), the same selection boundaries (a triple click does not reach into the next block), the same CSS highlight with a selection fallback,
// the same retry while the source thread is still loading, the same Tab-to-the-button and Ctrl+L shortcuts.
// A citable message carries `data-citation-source` (its time stamp or place) and `data-citation-thread`.
import { createCitationTextSelector, findCitationText, type CitationAttachment } from "../shared/citations";

type TextChunk = { node: Text; start: number; end: number };
const EXCLUDED_SELECTOR = "button, input, textarea, select, [role=button], [contenteditable], [hidden], [aria-hidden=true], script, style, template, noscript, svg";
const BLOCK_SELECTOR = "address, article, aside, blockquote, dd, div, dl, dt, figcaption, figure, footer, h1, h2, h3, h4, h5, h6, header, hr, li, main, nav, ol, p, pre, section, table, td, th, tr, ul";
export const CITATION_SOURCE = "[data-citation-source]";

export function readCitationText(root: HTMLElement): { text: string; chunks: TextChunk[] } {
	const parts: string[] = [];
	const chunks: TextChunk[] = [];
	let length = 0;
	let separator = false;
	const visit = (node: Node) => {
		if (node.nodeType === Node.TEXT_NODE) {
			const text = node as Text;
			if (!text.length) return;
			if (separator && length > 0) {
				parts.push("\n");
				length += 1;
			}
			separator = false;
			chunks.push({ node: text, start: length, end: length + text.length });
			parts.push(text.data);
			length += text.length;
			return;
		}
		if (node.nodeType !== Node.ELEMENT_NODE) return;
		const element = node as Element;
		if (element.matches(EXCLUDED_SELECTOR)) return;
		const block = element.matches(BLOCK_SELECTOR);
		if (block || element.tagName === "BR") separator = true;
		for (const child of element.childNodes) visit(child);
		if (block) separator = true;
	};
	visit(root);
	return { text: parts.join(""), chunks };
}

function excludedAncestor(node: Node): Element | null {
	return (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest(EXCLUDED_SELECTOR) ?? null;
}

function selectedTextBoundary(range: Range, node: Node, last: boolean): Text | null {
	if (!range.intersectsNode(node)) return null;
	if (node.nodeType === Node.TEXT_NODE) {
		const text = node as Text;
		const start = node === range.startContainer ? range.startOffset : 0;
		const end = node === range.endContainer ? range.endOffset : text.length;
		return start < end ? text : null;
	}
	for (let child = last ? node.lastChild : node.firstChild; child; child = last ? child.previousSibling : child.nextSibling) {
		const boundary = selectedTextBoundary(range, child, last);
		if (boundary) return boundary;
	}
	return null;
}

/** The selection as a citation of one message inside `viewport`: the message element, the selector, and the range (for placing the button). Null otherwise. */
export function captureCitationSelection(viewport: HTMLElement, selection: Selection | null) {
	if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
	const range = selection.getRangeAt(0).cloneRange();
	const first = selectedTextBoundary(range, range.commonAncestorContainer, false);
	const last = selectedTextBoundary(range, range.commonAncestorContainer, true);
	if (!first || !last) return null;
	const source = first.parentElement?.closest<HTMLElement>(CITATION_SOURCE);
	if (!source || !viewport.contains(source)) return null;
	range.setStart(first, first === range.startContainer ? range.startOffset : 0);
	range.setEnd(last, last === range.endContainer ? range.endOffset : last.length);
	if (range.collapsed || !source.contains(range.endContainer) || excludedAncestor(range.startContainer) || excludedAncestor(range.endContainer)) return null;
	const stream = readCitationText(source);
	let rawStart: number | null = null;
	let rawEnd = 0;
	for (const chunk of stream.chunks) {
		if (!range.intersectsNode(chunk.node)) continue;
		const start = range.startContainer === chunk.node ? range.startOffset : 0;
		const end = range.endContainer === chunk.node ? range.endOffset : chunk.node.length;
		if (start === end) continue;
		rawStart ??= chunk.start + start;
		rawEnd = chunk.start + end;
	}
	if (rawStart === null) return null;
	const selector = createCitationTextSelector(stream.text, rawStart, rawEnd);
	return selector ? { source, selector, range } : null;
}

function rawTextOffset(text: string, normalizedOffset: number): number {
	let offset = 0;
	for (const match of text.matchAll(/\s+|\S+/g)) {
		const whitespace = /\s/.test(match[0][0]!);
		const length = whitespace ? 1 : match[0].length;
		if (normalizedOffset <= offset + length) return match.index + (whitespace && normalizedOffset > offset ? match[0].length : normalizedOffset - offset);
		offset += length;
	}
	return text.length;
}

export function resolveCitationRange(root: HTMLElement, citation: CitationAttachment): Range | null {
	const stream = readCitationText(root);
	const match = findCitationText(stream.text, { text: citation.quote, ...citation.source });
	if (!match) return null;
	const start = rawTextOffset(stream.text, match.start);
	const end = rawTextOffset(stream.text, match.end);
	const first = stream.chunks.find((chunk) => chunk.end > start);
	const last = stream.chunks.findLast((chunk) => chunk.start < end);
	if (!first || !last) return null;
	const range = root.ownerDocument.createRange();
	range.setStart(first.node, Math.max(0, start - first.start));
	range.setEnd(last.node, Math.min(last.node.length, end - last.start));
	return range;
}

/** The cited message and the exact words in it. The message with the stored id first; a line that streamed in live has another id until the chat is
 *  read again, so then every message of the thread is tried and the one whose words and context match is taken. */
function locate(citation: CitationAttachment): { source: HTMLElement; range: Range } | null {
	const all = [...document.querySelectorAll<HTMLElement>(CITATION_SOURCE)].filter((el) => el.dataset.citationThread === citation.source.threadId);
	const exact = all.find((el) => el.dataset.citationSource === citation.source.messageId);
	for (const source of exact ? [exact, ...all.filter((el) => el !== exact)] : all) {
		const range = resolveCitationRange(source, citation);
		if (range) return { source, range };
	}
	return null;
}

let highlightCleanup: number | undefined;

function sameRange(a: Range, b: Range): boolean {
	return a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;
}

/** Scrolls to the cited words and lights them up for a moment. Tries for a few seconds while another thread opens; false when the words are gone (compacted, changed). */
export async function highlightCitationSource(citation: CitationAttachment): Promise<boolean> {
	for (let attempt = 0; attempt < 30; attempt += 1) {
		const found = locate(citation);
		if (found) {
			const { source, range } = found;
			source.scrollIntoView({ block: "center", behavior: "smooth" });
			const highlights = (CSS as unknown as { highlights?: { set(name: string, value: unknown): void; delete(name: string): void } }).highlights;
			const HighlightConstructor = (globalThis as unknown as { Highlight?: new (range: Range) => unknown }).Highlight;
			window.clearTimeout(highlightCleanup);
			if (highlights && HighlightConstructor) {
				highlights.set("quote-source", new HighlightConstructor(range));
				highlightCleanup = window.setTimeout(() => highlights.delete("quote-source"), 2_500);
			} else {
				const selection = window.getSelection();
				selection?.removeAllRanges();
				selection?.addRange(range);
				highlightCleanup = window.setTimeout(() => {
					if (selection?.rangeCount === 1 && sameRange(selection.getRangeAt(0), range)) selection.removeAllRanges();
				}, 2_500);
			}
			return true;
		}
		await new Promise((resolve) => window.setTimeout(resolve, 100));
	}
	return false;
}

/** Tab once after selecting: the focus goes to the Citēt button (then Enter presses it). Once per selection. */
export function citationTabShortcut() {
	let used = false;
	return {
		reset() {
			used = false;
		},
		handle(event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">, action: HTMLButtonElement | null): boolean {
			if (used || event.key !== "Tab" || event.shiftKey || !action || action.disabled) return false;
			event.preventDefault();
			action.focus({ preventScroll: true });
			used = true;
			return true;
		},
	};
}

/** Ctrl+L (Cmd+L on a Mac): opens the cite card for the selected chat text. */
export function isCitationShortcut(event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "isComposing" | "defaultPrevented">): boolean {
	if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey) return false;
	if (!event.ctrlKey && !event.metaKey) return false;
	return event.key.toLowerCase() === "l";
}
