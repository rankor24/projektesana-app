// 31.0 output folders and versions (docs/superpowers/specs/2026-12-02-output-versioning-design.md), on an invented project.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import type { Project } from "../src/core/model.ts";
import { autoKey, isOutputNoise, listOutputs, nextCheckName, outputDir, outputSeriesKey, outRef, outRefPath, recordBatch, recordOutput, stageFolder, stampFolder } from "../src/core/outputs.ts";
import { ProjectStore } from "../src/core/store.ts";
import { tmp } from "./helpers.ts";

const project = (root: string): Project => ({ id: "BD999", name: "BD999 Testa projekts", root, createdAt: "2026-11-06T10:00:00.000Z" });
const store = () => ProjectStore.open(tmp(), project(tmp()));
const put = (s: ProjectStore, rel: string, body: string) => {
	const f = join(s.dir, rel);
	mkdirSync(join(f, ".."), { recursive: true });
	writeFileSync(f, body);
	return f;
};

test("31.0 the agent's timestamped names fall into one series", () => {
	const keys = ["chk_1st_v1_202612011102.pdf", "chk_1st_v2_202612011104.pdf", "chk_1st_v3_202612011105.pdf", "chk_1st_v4_202612011108.pdf"].map(outputSeriesKey);
	assert.deepEqual(new Set(keys), new Set(["chk_1st.pdf"]));
	assert.equal(outputSeriesKey("BD436_AR-2_Plani_202612011130.pdf"), "bd436_ar-2_plani.pdf");
	assert.equal(outputSeriesKey("Telpas 2026-12-01.xlsx"), "telpas.xlsx");
	// a sheet number is not a revision: AR-3 stays whole
	assert.equal(outputSeriesKey("AR-3_Fasades.pdf"), "ar-3_fasades.pdf");
	assert.notEqual(outputSeriesKey("plans.pdf"), outputSeriesKey("plans.ifc"));
});

test("31.0 same bytes twice → one version; new bytes → v2 with the previous one", () => {
	const s = store();
	const f = put(s, "work/agent/analize.md", "a");
	const r1 = recordOutput(s, f, { purpose: "work", filed: true });
	assert.equal(r1.added, true);
	assert.equal(r1.version.v, 1);
	assert.equal(r1.previous, null);
	const again = recordOutput(s, f, { purpose: "work", filed: false });
	assert.equal(again.added, false, "a parallel call or the catch-all seeing the same file records nothing");
	writeFileSync(f, "b");
	const r2 = recordOutput(s, f, { purpose: "work", filed: true, note: "labots" });
	assert.equal(r2.added, true);
	assert.equal(r2.version.v, 2);
	assert.equal(r2.previous?.v, 1);
	assert.equal(listOutputs(s).length, 1);
	assert.equal(listOutputs(s)[0].versions.length, 2);
	assert.equal(listOutputs(s)[0].versions[1].note, "labots");
	// back to the first content is a new version, not "already there"
	writeFileSync(f, "a");
	assert.equal(recordOutput(s, f, { purpose: "work", filed: true }).version.v, 3);
});

test("31.0 the kept copy does not change when the file is overwritten in place", () => {
	const s = store();
	const f = put(s, "exports/x.pdf", "first");
	const r = recordOutput(s, f, { purpose: "set", filed: true });
	writeFileSync(f, "second");
	assert.equal(readFileSync(outRefPath(s, outRef(r.version)!), "utf8"), "first");
	assert.equal(r.version.blob, join("output-blobs", `${r.version.sha256}.pdf`));
});

test("31.0 a file over the copy limit is recorded without a copy", () => {
	const s = store();
	const f = put(s, "exports/big.ifc", "0123456789");
	const r = recordOutput(s, f, { purpose: "set", filed: true }, { maxCopyBytes: 5 });
	assert.equal(r.version.blob, null);
	assert.equal(outRef(r.version), null);
	assert.equal(r.version.size, 10);
});

test("31.0 folders: set by stage and time, check by topic with _vN, work in work\\agent", () => {
	const s = store();
	const at = new Date(2026, 11, 1, 11, 30);
	assert.equal(stampFolder(at), "261201_1130");
	const set = outputDir(s, { purpose: "set", stage: "bp", set: "AR-2 Plāni", at });
	assert.equal(relative(s.dir, set), join("exports", "BP", "261201_1130", "AR-2 Plani"));
	const chk = outputDir(s, { purpose: "check", topic: "1st floor" });
	assert.equal(relative(s.dir, chk), join("work", "checks", "1st floor"));
	assert.equal(relative(s.dir, outputDir(s, { purpose: "work" })), join("work", "agent"));
	const n1 = nextCheckName(chk, "plans", "pdf");
	assert.equal(n1.v, 1);
	writeFileSync(n1.file, "x");
	writeFileSync(join(chk, "plans_v3.pdf"), "x");
	assert.equal(nextCheckName(chk, "plans_v1", "pdf").v, 4, "one more than the highest, and a _vN the agent typed is dropped");
});

test("31.0 the stage folder: named, else the open draft's kind, else the latest delivery's, else WIP", () => {
	const s = store();
	assert.equal(stageFolder(s), "WIP");
	const base = { stage: "Tehniskais" as const, label: "x", plannedDate: null, folder: null, items: [], checksRun: [] };
	s.write("deliveries", [{ ...base, id: "d1", kind: "MBP", submittedDate: "2026-10-01" }], { kind: "t", by: "user" });
	assert.equal(stageFolder(s), "MBP");
	s.write("deliveries", [{ ...base, id: "d1", kind: "MBP", submittedDate: "2026-10-01" }, { ...base, id: "d2", kind: "BP", submittedDate: null, draft: { stagingDir: join(s.dir, "nodevumi", "BP", "261201"), startedAt: "2026-11-30T10:00:00Z", date: "2026-12-01", copiedTo: null } }], { kind: "t", by: "user" });
	assert.equal(stageFolder(s), "BP");
	assert.equal(stageFolder(s, "dt"), "DT");
});

test("31.0 the sheets of one export share a batch; a sheet chains across exports by its key", () => {
	const s = store();
	const a = put(s, "exports/BP/261201_1130/AR/AR-1_Plans.pdf", "1");
	const b = put(s, "exports/BP/261201_1130/AR/AR-2_Plans.pdf", "2");
	const rs = recordBatch(s, [
		{ abs: a, info: { purpose: "set", key: "sheet:ar-1_plans.pdf", filed: true } },
		{ abs: b, info: { purpose: "set", key: "sheet:ar-2_plans.pdf", filed: true } },
	]);
	assert.equal(rs[0].version.batch, rs[1].version.batch);
	const later = put(s, "nodevumi/BP/261205/AR-1_Plans.pdf", "1b");
	const r = recordOutput(s, later, { purpose: "set", key: "sheet:ar-1_plans.pdf", filed: true });
	assert.equal(r.version.v, 2);
	assert.equal(r.previous?.path, join("exports", "BP", "261201_1130", "AR", "AR-1_Plans.pdf"));
});

test("31.0 the catch-all's key groups set exports across time folders", () => {
	const s = store();
	assert.equal(autoKey(s, join(s.dir, "exports", "BP", "261201_1130", "AR", "x_202612011130.pdf")), autoKey(s, join(s.dir, "exports", "BP", "261202_0900", "AR", "x_202612020900.pdf")));
	assert.equal(autoKey(s, join(s.dir, "work", "agent", "analize_v2.md")), "auto:work/agent/analize.md");
});

test("31.0 noise: temp files, Revit models and backups, the app's own folders", () => {
	for (const n of ["work/a.tmp", "exports/x.pdf.part", "work/BD999_WORK.rvt", "work/families/Door.0003.rfa", "checkpoints/cp_1__a.pdf", "work/~$doc.docx", "nodevumi/x.json.1234.tmp", "work/x_backup/a.pdf"])
		assert.equal(isOutputNoise(n), true, n);
	for (const n of ["exports/BP/261201_1130/AR/AR-1.pdf", "work/checks/plans/plans_v1.pdf", "work/families/Door.rfa", "work/agent/notes.md"]) assert.equal(isOutputNoise(n), false, n);
});

test("31.0 an out: ref never leaves output-blobs", () => {
	const s = store();
	assert.throws(() => outRefPath(s, "out:..\\project.json"), /Nederīga/);
	assert.throws(() => outRefPath(s, `out:${"a".repeat(64)}.pdf`), /nav atrasta/);
});

test("31.0 a batch is one register write; a missing file is skipped, never thrown; a stale lock is taken over", async () => {
	const { readdirSync, utimesSync } = await import("node:fs");
	const s = store();
	const files = [1, 2, 3].map((i) => put(s, `exports/BP/261201_1130/AR/AR-${i}.pdf`, `p${i}`));
	const kept = () => readdirSync(join(s.dir, "versions")).filter((n) => /^outputs\.\d+\.json$/.test(n)).length;
	recordOutput(s, put(s, "work/agent/a.md", "a"), { purpose: "work", filed: true });
	const before = kept();
	// a lock left by a process that died: older than 30 s, taken over
	const lock = join(s.dir, "outputs.lock");
	writeFileSync(lock, "");
	utimesSync(lock, new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
	const rs = recordBatch(s, [...files, join(s.dir, "exports", "gone.pdf")].map((abs, i) => ({ abs, info: { purpose: "set" as const, key: `sheet:ar-${i}.pdf`, filed: true } })));
	assert.equal(rs.length, 3);
	assert.equal(kept(), before + 1, "three files, one copy of the register under versions\\");
	assert.equal(existsSync(lock), false, "the lock is released");
});

test("31.0 the catch-all's copy of a recorded output is not a new series; a check file keys like its export", () => {
	const s = store();
	const a = put(s, "exports/BP/261201_1130/AR/AR-1.pdf", "same");
	recordOutput(s, a, { purpose: "set", key: "sheet:ar-1.pdf", filed: true });
	const copy = put(s, "exports/BP/261201_1130/AR/AR-1 (2).pdf", "same");
	assert.equal(recordOutput(s, copy, { purpose: "set", filed: false }).added, false);
	assert.equal(listOutputs(s).length, 1);
	assert.equal(autoKey(s, join(s.dir, "work", "checks", "1st floor", "plans_v3.pdf")), "check:1st floor/plans.pdf");
});
