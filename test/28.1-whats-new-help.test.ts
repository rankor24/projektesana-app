// "Kas jauns" and Palīdzība: the contracts the Settings pages rely on. Every version entry has Latvian and English text and a date, versions
// are unique and newest first, the installed version has notes (so the update notice has something to open), and every help topic exists in
// both languages under the same file name with a title line.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { compareVersions, notesFor, WHATS_NEW } from "../src/shared/whats-new.ts";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

test("Kas jauns: complete, unique, newest first, and the installed version is described", () => {
	assert.ok(WHATS_NEW.length > 0);
	const seen = new Set<string>();
	for (const v of WHATS_NEW) {
		assert.match(v.version, /^\d+\.\d+\.\d+$/, v.version);
		assert.match(v.date, /^\d{4}-\d{2}-\d{2}$/, v.version);
		assert.ok(!seen.has(v.version), `duplicate ${v.version}`);
		seen.add(v.version);
		assert.ok(v.changes.length > 0, `${v.version} has no changes`);
		for (const c of v.changes) {
			assert.ok(["new", "better", "fixed"].includes(c.kind), v.version);
			assert.ok(c.lv.trim().length > 5 && c.en.trim().length > 5, `${v.version}: empty text`);
		}
	}
	for (let i = 1; i < WHATS_NEW.length; i++) assert.ok(compareVersions(WHATS_NEW[i - 1]!.version, WHATS_NEW[i]!.version) > 0, "newest first");
	assert.ok(notesFor(pkg.version), `package.json is ${pkg.version} but Kas jauns has no entry for it`);
});

test("Kas jauns: versions compare as numbers (2.46 is newer than 2.9)", () => {
	assert.ok(compareVersions("2.46.0", "2.9.1") > 0);
	assert.equal(compareVersions("2.46.0", "2.46.0"), 0);
});

test("Palīdzība: every topic exists in Latvian and English, with a title", () => {
	const dir = (l: string) => join("docs", "user", l);
	assert.ok(existsSync(dir("lv")) && existsSync(dir("en")));
	const lv = readdirSync(dir("lv")).filter((f) => f.endsWith(".md")).sort();
	const en = readdirSync(dir("en")).filter((f) => f.endsWith(".md")).sort();
	assert.ok(lv.length >= 15, `only ${lv.length} topics`);
	assert.deepEqual(lv, en, "a topic is missing in one language");
	for (const f of lv) for (const l of ["lv", "en"]) assert.match(readFileSync(join(dir(l), f), "utf8"), /^#\s+\S/m, `${l}/${f} has no title`);
});
