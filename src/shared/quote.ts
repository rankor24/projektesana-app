// Quotes in a chat message: text the user selected in the conversation and put in front of their message ("Citēt", like Claude's Quote and
// OpenMausBot's citations, src/lib/citations.ts). A quote travels as a Markdown blockquote, so the model reads it as a quote and the transcript
// keeps it as plain text; the window draws the leading quote blocks of a user's message as quote cards again. Pure: the window and tests use it.

/** The longest quote kept; a longer selection is cut with an ellipsis. */
export const QUOTE_MAX = 4_000;
/** At most this many quotes wait in the composer at once. */
export const MAX_QUOTES = 5;

/** "@ar " / "@visi " at the start of a message routes it: quotes go after it, so the routing still reads it. */
const MENTION_HEAD = /^\s*@\S+\s+/;
const QUOTE_LINE = /^>( |$)/;

/** The selection as one quote: line ends evened, runs of empty lines cut to one, capped. Empty when nothing is left. */
export function cleanQuote(text: string): string {
	const t = text
		.replace(/\r\n?/g, "\n")
		.replace(/[ \t]+\n/g, "\n")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	return t.length > QUOTE_MAX ? `${t.slice(0, QUOTE_MAX - 1).trimEnd()}…` : t;
}

/** The message as sent: the quotes as blockquotes first (after a routing "@agent " if there is one), then the user's own words. */
export function withQuotes(text: string, quotes: readonly string[]): string {
	const qs = quotes.map(cleanQuote).filter(Boolean);
	if (!qs.length) return text;
	const head = MENTION_HEAD.exec(text)?.[0] ?? "";
	const block = qs.map((q) => q.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n")).join("\n\n");
	const body = text.slice(head.length).trim();
	return `${head}${block}${body ? `\n\n${body}` : ""}`;
}

/** A user's message split back into its routing head, the quote blocks it starts with, and the rest. No leading quote: `quotes` is empty and `rest` is the text. */
export function splitQuotes(text: string): { head: string; quotes: string[]; rest: string } {
	const head = MENTION_HEAD.exec(text)?.[0] ?? "";
	const lines = text.slice(head.length).replace(/\r\n?/g, "\n").split("\n");
	const quotes: string[] = [];
	let cur: string[] | null = null;
	let i = 0;
	for (; i < lines.length; i++) {
		const l = lines[i];
		if (QUOTE_LINE.test(l)) {
			(cur ??= []).push(l.replace(/^> ?/, ""));
			continue;
		}
		if (cur) {
			quotes.push(cur.join("\n").trim());
			cur = null;
		}
		// an empty line between two quote blocks belongs to the quotes; anything else starts the user's own words
		if (l.trim() === "" && quotes.length && QUOTE_LINE.test(lines[i + 1] ?? "")) continue;
		break;
	}
	if (cur) quotes.push(cur.join("\n").trim());
	if (!quotes.length) return { head: "", quotes: [], rest: text };
	return { head, quotes: quotes.filter(Boolean), rest: lines.slice(i).join("\n").trim() };
}
