// Quote highlight on the source page (2.35.1): a scan's own OCR layer misreads letters ("Biives" for "Būves"); the quote must
// still be found and marked, flagged "near" so the user compares the digits. Short quotes (a bare number) stay exact-only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findQuote, nearest, quoteBoxes } from "../src/shared/fact-review.ts";
import type { Fact, Source } from "../src/core/model.ts";
import { ProjectStore } from "../src/core/store.ts";
import { oneTruthCheck } from "../src/checks/checks/one-truth.ts";
import { tmp } from "./helpers.ts";

// the real text layer of BD424 "Dat_01.06.2000,002 adm. ēka" p. 3 (2026-12-03), one item per run, with the whitespace-only
// runs pdfjs gives between them (they made the page read "13.  biives" and the fact's quote was never found)
const page = ["12.", " ", "Biivtilpums (kub.m.):", " ", "8759", "", "13.", " ", "Biives kopeja platiba (kv.m.):", " ", "1957.8", "", "14.", " ", "Boves lietderiba platiba (kv.m.):", " ", "1957.8"];

test("the fact's real quote across whitespace runs: whole", () => {
	const m = findQuote(page, "13. Biives kopeja platiba (kv.m.): 1957.8");
	assert.equal(m?.kind, "whole");
	assert.deepEqual(m?.hits.map((h) => h.item), [6, 8, 10]);
});

test("agent fixed the OCR letters: near, on line 13 not 14", () => {
	const m = findQuote(page, "13. Būves kopeja platiba (kv.m.): 1957.8");
	assert.equal(m?.kind, "near");
	assert.deepEqual(m?.hits.map((h) => h.item), [6, 8, 10]);
});

test("a bare number is never matched loosely", () => {
	assert.equal(findQuote(page, "1967.8"), null);
	assert.equal(findQuote(page, "1957.8")?.kind, "whole");
});

test("too different: not found", () => {
	assert.equal(findQuote(page, "Zemes vienības kadastra apzīmējums 0100 012 0034"), null);
});

test("nearest: start and end of the closest stretch", () => {
	const r = nearest("aaa kopeja platiba bbb", "kopeja platība".normalize("NFKD").replace(/[̀-ͯ]/g, ""));
	assert.deepEqual(r && [r.at, r.end, r.distance], [4, 18, 0]);
	const r2 = nearest("xx biives kopeja yy", "buves kopeja");
	assert.equal(r2?.distance, 2);
	assert.equal("xx biives kopeja yy".slice(r2!.at, r2!.end), "biives kopeja");
});

test("scanned page: OCR words → one box per line, page fractions", () => {
	// a 1000 × 2000 image; the quote runs over two lines
	const words = [
		{ text: "13.", x0: 100, y0: 400, x1: 140, y1: 420 },
		{ text: "Būves", x0: 150, y0: 398, x1: 220, y1: 421 },
		{ text: "kopējā", x0: 230, y0: 400, x1: 300, y1: 420 },
		{ text: "platība", x0: 100, y0: 440, x1: 180, y1: 460 },
		{ text: "1957.8", x0: 600, y0: 441, x1: 680, y1: 461 },
		{ text: "14.", x0: 100, y0: 480, x1: 140, y1: 500 },
	];
	const r = quoteBoxes(words, "13. Būves kopējā platība 1957.8", 1000, 2000);
	assert.equal(r?.kind, "whole");
	assert.equal(r?.boxes.length, 2);
	assert.deepEqual(r!.boxes[0], { x: 0.1, y: 0.199, w: 0.2, h: 0.0115 });
	assert.deepEqual(r!.boxes[1], { x: 0.1, y: 0.22, w: 0.58, h: 0.0105 });
	assert.equal(quoteBoxes(words, "Zemes vienības kadastra numurs", 1000, 2000), null);
});

test("one-truth: every address is a link to its page with the address as the quote", async () => {
	const at = "2026-12-03T10:00:00.000Z";
	const store = ProjectStore.open(tmp(), { id: "BD998", name: "BD998 Testa", root: tmp(), createdAt: at });
	const src = (id: string, title: string): Source => ({ id, kind: "document", folderKey: "1.1", paths: [`${id}.pdf`], title, role: "PU", roleFrom: "folder", versions: [{ sha256: id.padEnd(64, "0"), size: 1, mtime: at, seenAt: at, textState: "ok", pages: 4 }], signers: [] });
	store.write("sources", [src("s1", "1_pielikums"), src("s2", "BIP")], { kind: "sources.set", by: "app" });
	const fact = (id: string, sourceId: string, page: number, value: string): Fact => ({ id, key: "profile.address", value, source: { sourceId, sha: sourceId.padEnd(64, "0"), page, quote: `Adrese: ${value}` }, state: "confirmed", by: "user", at });
	store.write("facts", [fact("f1", "s1", 4, "Testa iela 1, Rīga"), fact("f2", "s2", 1, "Testa iela 8, Rīga")], { kind: "facts.set", by: "app" });
	const run = await oneTruthCheck.run({ store } as never);
	const r = run.results.find((x) => x.key === "profile.address");
	assert.ok(r, "address finding");
	assert.deepEqual(r!.where, { sourceId: "s1", page: 4, quote: "Testa iela 1, Rīga" });
	assert.deepEqual(r!.refs, [
		{ sourceId: "s1", page: 4, quote: "Testa iela 1, Rīga", label: "1_pielikums, lpp. 4" },
		{ sourceId: "s2", page: 1, quote: "Testa iela 8, Rīga", label: "BIP, lpp. 1" },
	]);
});
