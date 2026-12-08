import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { Registry } from "../src/core/registry.js";
import { readJson, snapshotAppData, trimRevitBackups, writeAtomic } from "../src/core/safe-file.js";

const tmp = () => mkdtempSync(join(tmpdir(), "pj-safe-"));

test("a damaged file falls back to the previous version, not to empty", () => {
	const d = tmp();
	const f = join(d, "x.json");
	writeAtomic(f, JSON.stringify({ a: 1 }));
	writeAtomic(f, JSON.stringify({ a: 2 }));
	writeFileSync(f, '{"a":', "utf8"); // a half-written file
	assert.deepEqual(readJson(f), { a: 1 });
});

test("a project list cut in half still lists the projects, and adding one keeps them", () => {
	const d = tmp();
	const office = join(d, "BD424 Duntes");
	mkdirSync(office);
	const office2 = join(d, "BD427 Other");
	mkdirSync(office2);
	const r = new Registry(join(d, "projects.json"), join(d, "projects"));
	r.add(office);
	r.add(office2); // second save leaves the first list as projects.json.bak
	writeFileSync(join(d, "projects.json"), "[{", "utf8");
	assert.deepEqual(r.list().map((p) => p.id), ["BD424"]);
	const office3 = join(d, "BD428 Third");
	mkdirSync(office3);
	r.add(office3);
	assert.deepEqual(r.list().map((p) => p.id), ["BD424", "BD428"]);
});

test("snapshot copies the key files and keeps only the last 15", () => {
	const d = tmp();
	mkdirSync(join(d, "keys"));
	mkdirSync(join(d, "chromium"));
	writeFileSync(join(d, "settings.json"), "{}");
	writeFileSync(join(d, "keys", "anthropic.key"), "k");
	writeFileSync(join(d, "chromium", "Local State"), "ls");
	for (let i = 0; i < 20; i++) snapshotAppData(d, new Date(Date.UTC(2026, 10, 1, 0, i)));
	const all = readdirSync(join(d, "backups"));
	assert.equal(all.length, 15);
	const last = join(d, "backups", all.sort().at(-1)!);
	assert.ok(existsSync(join(last, "keys", "anthropic.key")) && existsSync(join(last, "chromium", "Local State")) && existsSync(join(last, "settings.json")));
});

test("one compressed zip of the records per day, the last 5; no models, no copies of office files", () => {
	const d = tmp();
	const p = join(d, "projects", "BD424");
	for (const s of ["notes", "threads", "text", "blobs", "work", "revisions", "output-blobs", "versions", "exports"]) mkdirSync(join(p, s), { recursive: true });
	mkdirSync(join(d, "library"));
	writeFileSync(join(p, "findings.json"), "[1]");
	writeFileSync(join(p, "threads.db"), "db");
	writeFileSync(join(p, "threads.db-wal"), "wal");
	writeFileSync(join(p, "notes", "piezīme.md"), "n");
	writeFileSync(join(p, "plāns.pdf"), "pdf");
	for (const s of ["text", "blobs", "work", "revisions", "output-blobs", "versions", "exports"]) writeFileSync(join(p, s, "x.json"), "big");
	writeFileSync(join(d, "library", "k.md"), "k");
	const day = (n: number) => new Date(Date.UTC(2026, 10, n, 12));
	snapshotAppData(d, day(1));
	const root = join(d, "backups");
	const zip = unzipSync(readFileSync(join(root, "state-2026-11-01.zip")));
	assert.deepEqual(Object.keys(zip).sort(), ["library/k.md", "projects/BD424/findings.json", "projects/BD424/notes/piezīme.md", "projects/BD424/threads.db", "projects/BD424/threads.db-wal"]);
	assert.equal(strFromU8(zip["projects/BD424/findings.json"]!), "[1]");
	assert.ok(!existsSync(join(root, "mirror")), "no mirror");
	// the first start of the day makes the zip; a later start that day leaves it as it is
	writeFileSync(join(p, "findings.json"), "[2]");
	snapshotAppData(d, day(1));
	assert.equal(strFromU8(unzipSync(readFileSync(join(root, "state-2026-11-01.zip")))["projects/BD424/findings.json"]!), "[1]");
	for (let n = 2; n <= 8; n++) snapshotAppData(d, day(n));
	assert.deepEqual(readdirSync(root).sort(), [4, 5, 6, 7, 8].map((n) => `state-2026-11-0${n}.zip`));
});

test("Revit's numbered backups in a work folder: only the newest of each model stays", () => {
	const d = tmp();
	const work = join(d, "projects", "BD424", "work");
	mkdirSync(join(work, "families"), { recursive: true });
	mkdirSync(join(work, "M_WORK_backup"));
	const put = (name: string, age: number) => {
		const f = join(work, name);
		writeFileSync(f, "r");
		const t = new Date(Date.UTC(2026, 10, 1) - age * 1000);
		utimesSync(f, t, t);
	};
	put("M_WORK.rvt", 0);
	put("M_WORK.0001.rvt", 30);
	put("M_WORK.0002.rvt", 20);
	put("M_WORK.0003.rvt", 10);
	put(join("families", "Logs.rfa"), 0);
	put(join("families", "Logs.0001.rfa"), 20);
	put(join("families", "Logs.0002.rfa"), 10);
	put("Lost.0001.rvt", 20); // its model is gone: these may be the only copy
	put("Lost.0002.rvt", 10);
	put("Māja.rvt", 0);
	put("Māja.2025.rvt", 20); // a name of its own, not Revit's numbering
	put(join("M_WORK_backup", "x.0001.rvt"), 20);
	assert.equal(trimRevitBackups(join(d, "projects")), 3);
	assert.deepEqual(readdirSync(work).sort(), ["Lost.0001.rvt", "Lost.0002.rvt", "M_WORK.0003.rvt", "M_WORK.rvt", "M_WORK_backup", "Māja.2025.rvt", "Māja.rvt", "families"].sort());
	assert.deepEqual(readdirSync(join(work, "families")).sort(), ["Logs.0002.rfa", "Logs.rfa"]);
	assert.ok(existsSync(join(work, "M_WORK_backup", "x.0001.rvt")));
});

test("snapshot of an empty data folder does nothing", () => {
	assert.equal(snapshotAppData(tmp()), null);
});
