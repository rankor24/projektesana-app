// A project PDF the scan did not register (a sheet PDF from Faili / Versijas) gets the same comment tools as a scanned source:
// its pins hang on its path, and its region, sketch and text selections reach the agent by that path.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addPin } from "../src/core/pins.ts";
import { ProjectStore } from "../src/core/store.ts";
import { pdfSketchFocus, regionFocus, textFocus } from "../src/shared/focus-items.ts";
import { tmp } from "./helpers.ts";

test("9.18 a file PDF's pin hangs on its path, with its marks", () => {
	const s = ProjectStore.open(tmp(), { id: "BD999", name: "BD999", root: tmp(), createdAt: "2026-12-02T00:00:00Z" });
	const pin = addPin(s, { sheet: "PDF/BD436_AR-2_Plani.pdf", page: 2, x: 0.4, y: 0.6 }, "Durvis nav", "user", { intent: "mark", markup: [{ shape: "circle", points: [[0.4, 0.6], [0.45, 0.6]] }] });
	assert.deepEqual(pin.target, { sheet: "PDF/BD436_AR-2_Plani.pdf", page: 2, x: 0.4, y: 0.6 });
	assert.equal(pin.markup?.length, 1);
});

test("9.18 a file PDF's selections point at the file by path, a source's by id", () => {
	const rect = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 };
	const file = { sheet: "PDF/BD436_AR-2_Plani.pdf" };
	const sketch = pdfSketchFocus(file, "AR-2", 1, rect, "", "pārbaudīt kāpnes");
	assert.equal(sketch.data?.sheet, file.sheet);
	assert.equal(sketch.data?.sourceId, undefined);
	assert.equal(sketch.data?.note, "pārbaudīt kāpnes");
	assert.equal(regionFocus(file, "AR-2", 1, rect, "").data?.sheet, file.sheet);
	assert.equal(textFocus(file, "AR-2", 1, "telpa 102").data?.sheet, file.sheet);
	// the same rectangle on a source and on a file are two different Fokuss items
	assert.notEqual(regionFocus("s1", "AR-2", 1, rect, "").id, regionFocus(file, "AR-2", 1, rect, "").id);
	assert.equal(regionFocus("s1", "AR-2", 1, rect, "").data?.sourceId, "s1");
});
