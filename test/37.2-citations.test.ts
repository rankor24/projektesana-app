// 37.2 Citēt (2.37.1), the OpenMausBot way: each citation carries its own answer. A sent message is the user's words, then pairs of
// hidden marker + readable fallback (quote, answer). The chat reads the pairs back, the model reads only the fallbacks, the selector finds
// the exact words again by offsets and context. Invented data only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPrompt } from "../src/agent/prompt.ts";
import {
	CITATION_MAX_COMMENT_LENGTH,
	citationAttachment,
	citationFallback,
	citationPreviewText,
	composeWithCitations,
	createCitationTextSelector,
	findCitationText,
	isCitationAttachment,
	splitTranscriptCitations,
	withCitationComment,
	withoutCitationMarkers,
} from "../src/shared/citations.ts";

const answer = "Iesaku lietas platības.\n\nUR-1-01 telpai skat. piezīmi 4; UR-1-02 platība 12,4 m².";
const cite = (quote: string, comment = "") => {
	const start = answer.indexOf(quote);
	const selector = createCitationTextSelector(answer, start, start + quote.length);
	assert.ok(selector);
	return citationAttachment({ threadId: "t1", messageId: "2026-12-04T10:00:00.000Z" }, selector, comment);
};

test("each citation carries its own answer: compose and read back as pairs", () => {
	const a = cite("Iesaku lietas platības.", "Nē, ņem modeļa platības.");
	const b = cite("UR-1-02 platība 12,4 m²", "Pārbaudi pret kadastru.");
	const sent = composeWithCitations("@ar Labi, divas piezīmes:", [a, b]);
	// the routing mention stays first
	assert.ok(sent.startsWith("@ar Labi, divas piezīmes:"));
	const back = splitTranscriptCitations(sent);
	assert.equal(back.display, "@ar Labi, divas piezīmes:");
	assert.deepEqual(
		back.citations.map((c) => [c.quote, c.comment]),
		[
			["Iesaku lietas platības.", "Nē, ņem modeļa platības."],
			["UR-1-02 platība 12,4 m²", "Pārbaudi pret kadastru."],
		],
	);
	// only citations, no general text
	const only = splitTranscriptCitations(composeWithCitations("  ", [a]));
	assert.equal(only.display, "");
	assert.equal(only.citations.length, 1);
});

test("the model reads quote + answer pairs, never the hidden marker", () => {
	const a = cite("Iesaku lietas platības.", "Nē, ņem modeļa platības.");
	const b = cite("UR-1-02 platība 12,4 m²");
	const sent = composeWithCitations("Vispārīgi — labi.", [a, b]);
	const plain = withoutCitationMarkers(sent);
	assert.ok(!plain.includes("pj-citation-v1"));
	assert.equal(plain, `Vispārīgi — labi.\n\n> Citāts no sarunas:\n> Iesaku lietas platības.\n\nLietotāja atbilde uz šo citātu:\nNē, ņem modeļa platības.\n\n> Citāts no sarunas:\n> UR-1-02 platība 12,4 m²`);
	const prompt = buildPrompt([], [], sent);
	assert.ok(!prompt.includes("<!--"));
	assert.ok(prompt.includes("Lietotāja atbilde uz šo citātu:\nNē, ņem modeļa platības."));
	// a broken marker is still stripped for the model
	assert.equal(withoutCitationMarkers("<!--pj-citation-v1:bad-->\nx"), "x");
});

test("a fallback that was changed leaves the marker as text (not read as a citation)", () => {
	const a = cite("Iesaku lietas platības.", "Nē.");
	const sent = composeWithCitations("", [a]).replace("Nē.", "Jā.");
	assert.equal(splitTranscriptCitations(sent).citations.length, 0);
});

test("answers: edit, clear, limits; multi-line quote reads as one blockquote", () => {
	const a = cite("Iesaku lietas platības.");
	assert.equal(a.comment, undefined);
	const edited = withCitationComment(a, "  Jā, der.  ");
	assert.equal(edited.comment, "Jā, der.");
	assert.equal(withCitationComment(edited, "   ").comment, undefined);
	assert.ok(isCitationAttachment(edited));
	assert.throws(() => withCitationComment(a, "x".repeat(CITATION_MAX_COMMENT_LENGTH + 1)));
	const multi = cite("Iesaku lietas platības.\n\nUR-1-01");
	assert.equal(citationFallback(multi), "> Citāts no sarunas:\n> Iesaku lietas platības.\n> \n> UR-1-01");
});

test("the selector finds the exact words again: offsets, then context when the text moved", () => {
	const a = cite("platība");
	assert.deepEqual(findCitationText(answer, { text: a.quote, ...a.source }), { start: a.source.start, end: a.source.end });
	// the text above changed: the stored offsets fail, the context finds the same place
	const moved = `Jauns ievads.\n${answer}`;
	const hit = findCitationText(moved, { text: a.quote, ...a.source });
	assert.ok(hit);
	assert.equal(moved.replace(/\s+/g, " ").slice(hit.start, hit.end), "platība");
	// the words are gone: null, not a wrong place
	assert.equal(findCitationText("Pavisam cits teksts.", { text: a.quote, ...a.source }), null);
});

test("preview line: words, then each quote with its answer", () => {
	const sent = composeWithCitations("Labi", [cite("Iesaku lietas platības.", "Nē")]);
	assert.equal(citationPreviewText(sent), "Labi «Iesaku lietas platības.» — Nē");
	assert.equal(citationPreviewText("tikai teksts"), "tikai teksts");
});
