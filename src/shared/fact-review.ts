// Facts reviewed next to their quote (task 9.7). The waiting proposals are a walk: waiting first, by profile key; the user
// confirms or rejects each with its source PDF open at the cited page and the quote highlighted, and the card floats by it. A
// value is never confirmed without its quote on screen. Pure and node-free: the card, the PDF view and the tests use the same
// functions.
import { PROFILE_KEYS, type Fact } from "../core/model.js";

export interface ReviewItem {
	factId: string;
	/** the full fact key, e.g. "profile.workType" */
	key: string;
	/** how the key reads to the user ("Būvniecības veids"); other keys are shown as they are */
	label: string;
	value: string;
	sourceId: string;
	page: number;
	quote: string;
	by: Fact["by"];
}

const keyOrder = (key: string): number => {
	const i = (PROFILE_KEYS as readonly string[]).indexOf(key.replace(/^profile\./, ""));
	return i < 0 ? PROFILE_KEYS.length : i;
};

/**
 * The waiting proposals that cite a document (a proposal the user typed himself has no quote and is not in the walk), in the
 * order the walk goes: profile keys in their table order, other keys by name, and within a key the newest first.
 */
export function reviewQueue(facts: Fact[], labelOf: (key: string) => string = (k) => k): ReviewItem[] {
	return facts
		.filter((f) => f.state === "proposed" && "sourceId" in f.source)
		.sort((a, b) => keyOrder(a.key) - keyOrder(b.key) || (keyOrder(a.key) === PROFILE_KEYS.length ? a.key.localeCompare(b.key) : 0) || b.at.localeCompare(a.at))
		.map((f) => {
			const s = f.source as { sourceId: string; page: number; quote: string };
			return { factId: f.id, key: f.key, label: labelOf(f.key), value: f.value, sourceId: s.sourceId, page: s.page, quote: s.quote, by: f.by };
		});
}

/** The other values the same key has (proposed, confirmed or typed), for the card: the user may prefer one of them. */
export function othersFor(facts: Fact[], item: Pick<ReviewItem, "key" | "factId">): Fact[] {
	return facts.filter((f) => f.key === item.key && f.id !== item.factId && f.state !== "rejected").sort((a, b) => b.at.localeCompare(a.at));
}

/** Next / previous in the walk; it stops at the ends (no wrap), so the user knows when the last one is done. */
export function step(queue: ReviewItem[], factId: string | null, dir: 1 | -1): ReviewItem | null {
	if (!queue.length) return null;
	const i = factId ? queue.findIndex((q) => q.factId === factId) : -1;
	if (i < 0) return dir === 1 ? queue[0] : queue[queue.length - 1];
	return queue[i + dir] ?? null;
}

/** After a fact is decided it leaves the walk; the walk goes on with the one that took its place, else the one before it. */
export function afterDecision(queue: ReviewItem[], decidedId: string): { queue: ReviewItem[]; next: ReviewItem | null } {
	const i = queue.findIndex((q) => q.factId === decidedId);
	const rest = queue.filter((q) => q.factId !== decidedId);
	return { queue: rest, next: rest[Math.min(Math.max(i, 0), rest.length - 1)] ?? null };
}

/** "3 / 12" for the card's header. */
export const position = (queue: ReviewItem[], factId: string): string => {
	const i = queue.findIndex((q) => q.factId === factId);
	return i < 0 ? `– / ${queue.length}` : `${i + 1} / ${queue.length}`;
};

// ---- the quote on the page ----

const FOLD = /[̀-ͯ]/g;
/** Text as it is compared: no diacritics, lower case, one space between words, ligatures and odd quotes made plain. */
export const plain = (s: string): string =>
	s
		.normalize("NFKD")
		.replace(FOLD, "")
		.toLowerCase()
		.replace(/[“”„‟«»]/g, '"')
		.replace(/[‘’‚‛]/g, "'")
		.replace(/[‐‑‒–—―]/g, "-")
		.replace(/\s+/g, " ")
		.trim();

export interface QuoteHit {
	/** index of a text item of the page and the range of characters of it that belong to the quote (plain text, in item order) */
	item: number;
	from: number;
	to: number;
}
export interface QuoteMatch {
	hits: QuoteHit[];
	/** "whole": the quote found as written; "near": found with a few letters different (an OCR text layer reads "Biives" for
	 * "Būves", the agent wrote the word right): the user compares the digits himself; "start": only its first words (a line
	 * broken or hyphenated differently) */
	kind: QuoteKind;
}
export type QuoteKind = "whole" | "near" | "start";
/** what a view found of a quote on its page: a QuoteKind from the text layer, "ocr" / "ocr-near" from OCR of a scan, "searching"
 * while that OCR runs, null = not on this page */
export type QuoteFound = QuoteKind | "ocr" | "ocr-near" | "searching" | null;

/**
 * Where a quote is on a page, from the text items the PDF text layer holds (each item is one run of text). The items are joined
 * with a space and compared without case, diacritics or line breaks. If the whole quote is not found as written, the closest
 * stretch of the page within a fifth of its letters is taken ("near": a scan's own OCR layer misreads letters, the agent's quote
 * has them right; found 2026-12-03 on a 2000 cadastral scan, "Biives kopeja platiba" for "Būves kopējā platība"). Quotes under
 * 8 letters (a bare number) are only ever matched exactly. Last, its first six words are looked for (the extractor and the text
 * layer can break a line differently), and the match says so. Null = not on this page.
 */
export function findQuote(items: string[], quote: string): QuoteMatch | null {
	const q = plain(quote);
	if (q.length < 3) return null;
	const spans: { start: number; end: number }[] = [];
	let joined = "";
	for (const raw of items) {
		const t = plain(raw);
		// pdfjs gives whitespace-only runs (" ", "") between the words of many PDFs: they add no separator, or the page reads
		// "13.  biives" with two spaces and a quote with one never matches (found 2026-12-03, BD424 cadastral scan)
		if (t && joined) joined += " ";
		spans.push({ start: joined.length, end: joined.length + t.length });
		joined += t;
	}
	const locate = (needle: string, kind: QuoteKind): QuoteMatch | null => {
		const at = joined.indexOf(needle);
		return at < 0 ? null : range(at, at + needle.length, kind);
	};
	const range = (at: number, end: number, kind: QuoteKind): QuoteMatch | null => {
		const hits: QuoteHit[] = [];
		spans.forEach((s, item) => {
			if (s.end <= at || s.start >= end || s.end === s.start) return;
			hits.push({ item, from: Math.max(at, s.start) - s.start, to: Math.min(end, s.end) - s.start });
		});
		return hits.length ? { hits, kind } : null;
	};
	const whole = locate(q, "whole");
	if (whole) return whole;
	const near = nearest(joined, q);
	if (near) {
		const m = range(near.at, near.end, "near");
		if (m) return m;
	}
	const words = q.split(" ");
	return words.length > 6 ? locate(words.slice(0, 6).join(" "), "start") : null;
}

// ---- the quote on a scanned page (no text layer: the words and their boxes come from OCR) ----

export interface OcrWord {
	text: string;
	/** the word's box in the OCR image, pixels */
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}
/** a marked stretch of a page, fractions of its width and height (0–1, from the top left) */
export interface PageBox {
	x: number;
	y: number;
	w: number;
	h: number;
}

/**
 * Where a quote is on a scanned page: the OCR words are the "text items", found as findQuote finds them, and each line of the
 * hit becomes one box (the words of a line merged), as fractions of the page so the view draws them at any zoom.
 */
export function quoteBoxes(words: OcrWord[], quote: string, width: number, height: number): { kind: QuoteKind; boxes: PageBox[] } | null {
	if (!width || !height) return null;
	const m = findQuote(words.map((w) => w.text), quote);
	if (!m) return null;
	const lines: OcrWord[] = [];
	for (const h of m.hits) {
		const w = words[h.item];
		const last = lines[lines.length - 1];
		// the same line: the boxes overlap in height by more than half of the smaller one
		const overlap = last ? Math.min(last.y1, w.y1) - Math.max(last.y0, w.y0) : -1;
		if (last && overlap > 0.5 * Math.min(last.y1 - last.y0, w.y1 - w.y0)) Object.assign(last, { x0: Math.min(last.x0, w.x0), y0: Math.min(last.y0, w.y0), x1: Math.max(last.x1, w.x1), y1: Math.max(last.y1, w.y1) });
		else lines.push({ ...w });
	}
	return { kind: m.kind, boxes: lines.map((l) => ({ x: l.x0 / width, y: l.y0 / height, w: (l.x1 - l.x0) / width, h: (l.y1 - l.y0) / height })) };
}

/** The longest quote the approximate pass compares (its start): enough to pin the place, cheap on a dense page. */
const NEAR_MAX = 400;

/**
 * The stretch of `text` closest to `quote` by edit distance (letters added, dropped or changed), the quote allowed to start
 * anywhere (Sellers' semi-global alignment). Null when even the best one differs in more than a fifth of the quote's letters,
 * or the quote is too short to be matched loosely.
 */
export function nearest(text: string, quote: string): { at: number; end: number; distance: number } | null {
	const q = quote.slice(0, NEAR_MAX);
	const m = q.length;
	if (m < 8 || !text) return null;
	const limit = Math.max(1, Math.floor(m / 5));
	// one column per character of the text: cost[i] = edits to match q[0..i) ending here, from[i] = where that match starts
	// (row 0 is free: the quote may begin at any character, so from[0] of column j is j)
	let cost = new Int32Array(m + 1);
	let from = new Int32Array(m + 1);
	let nextCost = new Int32Array(m + 1);
	let nextFrom = new Int32Array(m + 1);
	for (let i = 0; i <= m; i++) cost[i] = i;
	let best: { at: number; end: number; distance: number } | null = null;
	for (let j = 1; j <= text.length; j++) {
		const c = text.charCodeAt(j - 1);
		nextCost[0] = 0;
		nextFrom[0] = j;
		for (let i = 1; i <= m; i++) {
			// the cheapest step; on a tie the one starting earlier, so a misread word is marked whole ("biives", not "iives")
			let v = cost[i - 1] + (q.charCodeAt(i - 1) === c ? 0 : 1);
			let f = from[i - 1];
			const left = cost[i] + 1;
			if (left < v || (left === v && from[i] < f)) (v = left), (f = from[i]);
			const up = nextCost[i - 1] + 1;
			if (up < v || (up === v && nextFrom[i - 1] < f)) (v = up), (f = nextFrom[i - 1]);
			nextCost[i] = v;
			nextFrom[i] = f;
		}
		if (nextCost[m] <= limit && (!best || nextCost[m] < best.distance)) best = { at: nextFrom[m], end: j, distance: nextCost[m] };
		[cost, nextCost] = [nextCost, cost];
		[from, nextFrom] = [nextFrom, from];
	}
	return best;
}

// ---- the keyboard ----

export type ReviewKey = "confirm" | "reject" | "next" | "prev";
/**
 * What a key does in the review: Enter confirms, Delete rejects, → / ← walk. Nothing while the user types in a field (the
 * "write it myself" box), and nothing with a modifier key held.
 */
export function keyAction(e: { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; shiftKey?: boolean }, typing: boolean): ReviewKey | null {
	if (typing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
	if (e.key === "Enter") return "confirm";
	if (e.key === "Delete" || e.key === "Backspace") return "reject";
	if (e.key === "ArrowRight") return "next";
	if (e.key === "ArrowLeft") return "prev";
	return null;
}

/**
 * A value is never confirmed without its quote on screen: the page of the cited source must be the one shown, and the card (which
 * always prints the quote) must be showing this fact. Anything else leaves the buttons off and says why.
 */
export function confirmProblem(item: ReviewItem | null, shown: { sourceId: string | null; page: number | null } | null, cardFact: string | null): string | null {
	if (!item) return "Nav fakta, ko pārskatīt.";
	if (cardFact !== item.factId) return "Karte rāda citu faktu.";
	if (!shown || shown.sourceId !== item.sourceId) return "Avota dokuments nav atvērts: atver to, lai redzētu citātu.";
	if (shown.page !== item.page) return `Atver lappusi ${item.page}: tur ir citāts.`;
	return null;
}
