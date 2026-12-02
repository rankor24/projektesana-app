// 31.3 Versijas lists output versions: one row per export batch, a lone version opens on its own.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { recordBatch, recordOutput } from "../src/core/outputs.ts";
import { ProjectStore } from "../src/core/store.ts";
import { outputRows } from "../src/core/versions.ts";
import { planFor } from "../src/shared/versions-view.ts";
import { tmp } from "./helpers.ts";

const put = (dir: string, rel: string, body: string) => {
	const f = join(dir, rel);
	mkdirSync(join(f, ".."), { recursive: true });
	writeFileSync(f, body);
	return f;
};

test("31.3 a 3-sheet export is one row, compared on a sheet that has an earlier version", () => {
	const s = ProjectStore.open(tmp(), { id: "BD999", name: "BD999", root: tmp(), createdAt: "2026-11-06T10:00:00.000Z" });
	recordOutput(s, put(s.dir, "exports/BP/261201_1130/AR/AR-2.pdf", "old"), { purpose: "set", key: "sheet:ar-2.pdf", set: "AR", filed: true });
	recordBatch(s, [1, 2, 3].map((i) => ({ abs: put(s.dir, `exports/BP/261202_0900/AR/AR-${i}.pdf`, `new${i}`), info: { purpose: "set" as const, key: `sheet:ar-${i}.pdf`, set: "AR", stage: "BP", filed: true } })));
	const today = new Date().toISOString().slice(0, 10);
	const rows = outputRows(s, today, today);
	assert.equal(rows.length, 2, "the first export alone, the second as one row");
	const batch = rows.find((r) => /3 faili/.test(r.label))!;
	assert.match(batch.label, /1 jaunas versijas/);
	assert.equal(batch.compare?.mode, "sheet");
	assert.match(batch.compare!.aLabel, /v1$/);
	const lone = rows.find((r) => r !== batch)!;
	assert.equal(lone.compare, undefined);
	const plan = planFor(lone, "overlay");
	assert.equal(plan.how, "open");
	assert.equal(plan.how === "open" && plan.target.kind, "pdf");
});
