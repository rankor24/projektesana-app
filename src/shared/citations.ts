// "Citēt" (2.37.1): a citation of chat text, carried with a message. Ported from OpenMausBot src/lib/citations.ts (Apache-2.0; its selection matching
// comes from T3 Code's assistantTextSelection.ts, MIT): the same attachment shape, the same hidden marker plus readable fallback in the message text,
// the same text selector (start/end in whitespace-collapsed text, with 64 characters of context either side) that finds the exact spot again.
// Ours: the source is a thread and one of its messages (the message's time stamp, or its place on screen), the marker is `pj-citation-v1`,
// and the fallback the agent reads is Latvian. Pure: the main process strips the markers before the model reads a message.

export const CITATION_MAX_QUOTE_LENGTH = 12_000;
export const CITATION_MAX_COMMENT_LENGTH = 4_000;
const CITATION_CONTEXT_LENGTH = 64;
const CITATION_MARKER = "<!--pj-citation-v1:";
const CITATION_MARKER_RE = /<!--pj-citation-v1:([A-Za-z0-9_-]{1,100000})-->/g;
// no length cap here: a marker too long to decode must still never reach the model
const CITATION_MARKER_LINE_RE = /<!--pj-citation-v1:[A-Za-z0-9_-]+-->\n?/g;

export type CitationSource = {
	threadId: string;
	/** the cited message: its time stamp, or `i<n>` (its place in the chat) for a line that has none */
	messageId: string;
	start: number;
	end: number;
	prefix: string;
	suffix: string;
};

export type CitationAttachment = {
	kind: "citation";
	version: 1;
	id: string;
	quote: string;
	comment?: string;
	source: CitationSource;
	size: number;
};

export type CitationTextSelector = Pick<CitationSource, "start" | "end" | "prefix" | "suffix"> & { text: string };

function boundedString(value: unknown, max: number, allowEmpty = false): value is string {
	return typeof value === "string" && value.length <= max && (allowEmpty || value.length > 0);
}

export function isCitationAttachment(value: unknown): value is CitationAttachment {
	if (!value || typeof value !== "object") return false;
	const c = value as Record<string, unknown>;
	const s = c.source as Record<string, unknown> | undefined;
	return (
		c.kind === "citation" &&
		c.version === 1 &&
		boundedString(c.id, 200) &&
		boundedString(c.quote, CITATION_MAX_QUOTE_LENGTH) &&
		(c.comment === undefined || boundedString(c.comment, CITATION_MAX_COMMENT_LENGTH, true)) &&
		typeof c.size === "number" &&
		Number.isFinite(c.size) &&
		c.size >= 0 &&
		Boolean(s) &&
		boundedString(s!.threadId, 200) &&
		boundedString(s!.messageId, 200) &&
		Number.isSafeInteger(s!.start) &&
		Number(s!.start) >= 0 &&
		Number.isSafeInteger(s!.end) &&
		Number(s!.end) >= Number(s!.start) &&
		boundedString(s!.prefix, CITATION_CONTEXT_LENGTH, true) &&
		boundedString(s!.suffix, CITATION_CONTEXT_LENGTH, true)
	);
}

function newId(): string {
	return globalThis.crypto?.randomUUID?.() ?? `c${Math.random().toString(36).slice(2)}`;
}

const byteLength = (text: string) => new TextEncoder().encode(text).length;

export function citationAttachment(source: Pick<CitationSource, "threadId" | "messageId">, selector: CitationTextSelector, comment = ""): CitationAttachment {
	const trimmed = comment.trim();
	if (!selector.text.trim() || selector.text.length > CITATION_MAX_QUOTE_LENGTH) throw new Error("Citāts ir tukšs vai par garu.");
	if (trimmed.length > CITATION_MAX_COMMENT_LENGTH) throw new Error("Komentārs ir par garu.");
	return {
		kind: "citation",
		version: 1,
		id: newId(),
		quote: selector.text,
		...(trimmed ? { comment: trimmed } : {}),
		source: { ...source, start: selector.start, end: selector.end, prefix: selector.prefix, suffix: selector.suffix },
		size: byteLength(selector.text) + byteLength(trimmed),
	};
}

export function withCitationComment(citation: CitationAttachment, comment: string): CitationAttachment {
	const trimmed = comment.trim();
	if (trimmed.length > CITATION_MAX_COMMENT_LENGTH) throw new Error("Komentārs ir par garu.");
	const { comment: _old, ...rest } = citation;
	return { ...rest, ...(trimmed ? { comment: trimmed } : {}), size: byteLength(citation.quote) + byteLength(trimmed) };
}

function base64UrlEncode(value: unknown): string {
	const bytes = new TextEncoder().encode(JSON.stringify(value));
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): unknown {
	const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
	const binary = atob(padded);
	return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (ch) => ch.charCodeAt(0))));
}

/** What the agent reads in place of the hidden marker: the quote as a blockquote, and the user's own answer to that quote under it.
 *  A message with several citations reads as pairs (quote, answer; quote, answer), so the agent answers point by point. */
export function citationFallback(citation: CitationAttachment): string {
	const quote = citation.quote
		.split("\n")
		.map((line) => `> ${line}`)
		.join("\n");
	return `> Citāts no sarunas:\n${quote}${citation.comment ? `\n\nLietotāja atbilde uz šo citātu:\n${citation.comment}` : ""}`;
}

export function serializeCitation(citation: CitationAttachment): string {
	return `${CITATION_MARKER}${base64UrlEncode(citation)}-->\n${citationFallback(citation)}`;
}

/** The message as sent: the user's words first (a routing "@agent" stays at the start), each citation after them (OpenMausBot composeMessage). */
export function composeWithCitations(text: string, citations: readonly CitationAttachment[]): string {
	return [text.trim(), ...citations.map(serializeCitation)].filter(Boolean).join("\n\n");
}

/** A sent message read back: the user's words (`display`) and the citations it carried. A marker whose fallback was changed is left as text. */
export function splitTranscriptCitations(text: string): { display: string; citations: CitationAttachment[] } {
	const citations: CitationAttachment[] = [];
	let display = "";
	let cursor = 0;
	for (const match of text.matchAll(CITATION_MARKER_RE)) {
		if (match.index < cursor) continue;
		let citation: CitationAttachment;
		try {
			const decoded = base64UrlDecode(match[1]!);
			if (!isCitationAttachment(decoded)) continue;
			citation = decoded;
		} catch {
			continue;
		}
		const block = `${match[0]}\n${citationFallback(citation)}`;
		if (!text.startsWith(block, match.index)) continue;
		display += text.slice(cursor, match.index);
		cursor = match.index + block.length;
		citations.push(citation);
	}
	return { display: `${display}${text.slice(cursor)}`.trim(), citations };
}

/** The text with every encoded citation removed, valid or not; each readable fallback stays where it was. What the model reads. */
export function withoutCitationMarkers(text: string): string {
	return text.includes(CITATION_MARKER) ? text.replace(CITATION_MARKER_LINE_RE, "") : text;
}

/** One line for a title or a preview: the user's words, then each quote (and its comment). */
export function citationPreviewText(text: string): string {
	const cited = splitTranscriptCitations(text);
	if (!cited.citations.length) return withoutCitationMarkers(text);
	return [cited.display, ...cited.citations.map((c) => (c.comment ? `«${c.quote}» — ${c.comment}` : `«${c.quote}»`))].filter(Boolean).join(" ");
}

const normalizeWhitespace = (text: string) => text.replace(/\s+/g, " ");

function splitsSurrogatePair(text: string, offset: number): boolean {
	const before = text.charCodeAt(offset - 1);
	const after = text.charCodeAt(offset);
	return before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff;
}

/** Where the selected stretch [rawStart, rawEnd) of a message's text lies, as offsets in whitespace-collapsed text with context either side. */
export function createCitationTextSelector(text: string, rawStart: number, rawEnd: number): CitationTextSelector | null {
	const quote = text.slice(rawStart, rawEnd);
	if (!quote.trim()) return null;
	const normalized = normalizeWhitespace(text);
	let start = normalizeWhitespace(text.slice(0, rawStart)).length;
	if (rawStart > 0 && /\s/.test(text[rawStart - 1]!) && /\s/.test(text[rawStart]!)) start -= 1;
	const end = normalizeWhitespace(text.slice(0, rawEnd)).length;
	let prefixStart = Math.max(0, start - CITATION_CONTEXT_LENGTH);
	let suffixEnd = Math.min(normalized.length, end + CITATION_CONTEXT_LENGTH);
	if (splitsSurrogatePair(normalized, prefixStart)) prefixStart += 1;
	if (splitsSurrogatePair(normalized, suffixEnd)) suffixEnd -= 1;
	return { text: quote, start, end, prefix: normalized.slice(prefixStart, start), suffix: normalized.slice(end, suffixEnd) };
}

/** The cited stretch in a message's text again: the stored offsets when they still hold, else the one place whose context matches, else the only place the quote stands. Null when unsure. */
export function findCitationText(text: string, selector: CitationTextSelector): { start: number; end: number } | null {
	const normalized = normalizeWhitespace(text);
	const quote = normalizeWhitespace(selector.text);
	if (!quote.trim()) return null;
	const prefix = normalizeWhitespace(selector.prefix);
	const suffix = normalizeWhitespace(selector.suffix);
	const matchesContext = (start: number, end: number) => normalized.slice(Math.max(0, start - prefix.length), start) === prefix && normalized.slice(end, end + suffix.length) === suffix;
	let match =
		Number.isSafeInteger(selector.start) && Number.isSafeInteger(selector.end) && selector.start >= 0 && selector.end - selector.start === quote.length && normalized.slice(selector.start, selector.end) === quote && matchesContext(selector.start, selector.end)
			? { start: selector.start, end: selector.end }
			: null;
	let onlyQuote: { start: number; end: number } | null = null;
	let quoteCount = 0;
	for (let start = normalized.indexOf(quote); start !== -1; start = normalized.indexOf(quote, start + 1)) {
		const end = start + quote.length;
		quoteCount += 1;
		onlyQuote = { start, end };
		if (!matchesContext(start, end)) continue;
		if (match && match.start !== start) return null;
		match = { start, end };
	}
	return match ?? (quoteCount === 1 ? onlyQuote : null);
}
