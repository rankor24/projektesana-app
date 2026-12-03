// The team import (agents.importTeam): the 16 BD role files and their skills read at run time from the user's folder into a temporary app folder. The real BD folder is
// read only when it exists on this PC (docs\BD of the main checkout is the user's, confidential, never copied into the repo: the test copies it into a temp folder and
// deletes nothing); the second test uses a small invented folder so the rules are tested everywhere.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { agentHandlers } from "../src/main/handlers/agents.ts";
import { skillHandlers } from "../src/main/handlers/skills.ts";
import { AppSettings } from "../src/main/settings.ts";
import { fixedTokens, processReserve, revitReserve } from "../src/agent/agents.ts";
import { declarationTokens } from "../src/agent/declarations.ts";
import { listSkills } from "../src/agent/skills.ts";
import { TEAM_IDS, descriptionFromLoma, nameFromHeading } from "../src/agent/team-import.ts";
import { LEAD_FIXED_MAX, ROLE_MAX, SPECIALIST_FIXED_MAX } from "../src/shared/agent-types.ts";
import { BPV_ID, DEFAULT_DEPARTMENT_OF, departmentOf } from "../src/shared/departments.ts";
import { FLEET_DEFAULTS } from "../src/shared/fleet-defaults.ts";
import { tmp } from "./helpers.ts";

const crypto = { available: () => false, encrypt: () => Buffer.alloc(0), decrypt: () => "" };
const REAL_BD = "D:\\Code\\BIM\\projektesana-app\\docs\\BD";
const SYNCED = "D:\\Code\\BIM\\projektesana-app\\resources\\skills";

/** Every file under a folder with its size: what "nothing was written there" is compared with. */
const snapshot = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true, recursive: true })
		.filter((e) => e.isFile())
		.map((e) => `${join(e.parentPath, e.name)}:${statSync(join(e.parentPath, e.name)).size}:${statSync(join(e.parentPath, e.name)).mtimeMs}`)
		.sort();

function app() {
	const dir = tmp("pj-team-");
	const settings = new AppSettings(dir, crypto);
	const skillsDir = existsSync(SYNCED) ? SYNCED : undefined;
	return { dir, settings, h: agentHandlers({ settings, skillsDir }), sk: skillHandlers({ settings, skillsDir }) };
}

test("heading and the first sentence of Loma", () => {
	assert.equal(nameFromHeading("# Agents: Arhitekts\n\n## Loma\nx"), "Arhitekts");
	assert.equal(nameFromHeading("# Meliorators\n"), "Meliorators");
	assert.equal(descriptionFromLoma("# A\n\n## Loma\nTu esi tests. Otrais teikums.\n\n## Cits\nnē"), "Otrais teikums.");
	assert.equal(descriptionFromLoma("## Loma\nPārbauda telpas. Otrais."), "Pārbauda telpas.");
	assert.equal(descriptionFromLoma("# A\n## Loma\nBez punkta beigās"), "Bez punkta beigās");
	assert.equal(descriptionFromLoma("# A\nnav sadaļas"), "");
	assert.equal(descriptionFromLoma(`## Loma\n${"v".repeat(300)}.`).length, 140);
});

test("a small invented team: created, then updated with the user's own settings kept", () => {
	const src = tmp("pj-team-src-");
	const role = (name: string, loma: string) => `# Agents: ${name}\n\n## Loma\n${loma}\n\n## Darbs\nParasts teksts.\n`;
	writeFileSync(join(src, "01_a.md"), role("Vadītājs", "Tu esi vadītājs. Otrs teikums."));
	writeFileSync(join(src, "02_b.md"), role("Arhitekts", "Tu esi arhitekts."));
	const skill = (group: string, name: string) => {
		mkdirSync(join(src, "skilli", group, name), { recursive: true });
		writeFileSync(join(src, "skilli", group, name, "SKILL.md"), `---\nname: ${name}\ndescription: Apraksts ${name}.\n---\n\n# ${name}\n`);
	};
	skill("00-kopigie", "kopigs");
	skill("01-vaditajs", "vadibas-skills");
	skill("02-arhitekts", "ar-skills");
	const a = app();
	const r1 = a.h["agents.importTeam"](src) as ReturnType<typeof a.h["agents.importTeam"]> & { created: string[] };
	assert.deepEqual(r1.created.sort(), ["ar", "bpv"]);
	assert.equal(r1.missing.length, 14);
	assert.deepEqual(r1.skills.imported.sort(), ["ar-skills", "kopigs", "vadibas-skills"]);
	const { specs } = a.settings.agentSpecs();
	const ar = specs.find((s) => s.id === "ar")!;
	assert.equal(ar.name, "Arhitekts");
	assert.equal(ar.description, "Tu esi arhitekts.");
	assert.equal(ar.roleFile, true);
	assert.equal(departmentOf(ar), "arhitektura");
	const syncedNames = existsSync(SYNCED) ? new Set(listSkills(SYNCED).map((s) => s.name)) : new Set<string>();
	const defaultSkills = (id: string) => (FLEET_DEFAULTS[id]?.skills ?? []).filter((n) => syncedNames.has(n));
	assert.deepEqual(ar.skills?.sort(), [...new Set(["ar-skills", "kopigs", ...defaultSkills("ar")])].sort());
	assert.equal(readFileSync(join(a.dir, "agents", "ar.md"), "utf8"), role("Arhitekts", "Tu esi arhitekts."));
	assert.equal(a.settings.get().teamFolder, src);

	// the user changes settings; the re-import keeps them, updates text and name, and does not drop a skill's tested mark
	a.h["agents.save"](specs.map((s) => (s.id === "ar" ? { ...s, provider: "openai-codex", model: "x", mayMessage: ["bpv"], department: "", skills: [...(s.skills ?? []), "mans"] } : s)));
	a.sk["skills.tested"]("ar-skills", true);
	writeFileSync(join(src, "02_b.md"), role("Arhitekts (jauns)", "Tu esi jaunais arhitekts."));
	const r2 = a.h["agents.importTeam"](src);
	assert.deepEqual(r2.created, []);
	assert.deepEqual(r2.updated.sort(), ["ar", "bpv"]);
	assert.deepEqual(r2.skills.imported, []);
	assert.equal(r2.skills.kept.length, 3);
	const ar2 = a.settings.agentSpecs().specs.find((s) => s.id === "ar")!;
	assert.equal(ar2.name, "Arhitekts (jauns)");
	assert.equal(ar2.provider, "openai-codex");
	assert.equal(ar2.model, "x");
	assert.deepEqual(ar2.mayMessage, ["bpv"]);
	assert.equal(ar2.department, "", "a department the user took the agent out of is not put back");
	assert.ok(ar2.skills?.includes("mans"));
	assert.equal(a.sk["skills.list"]().find((s) => s.name === "ar-skills")?.tested, true);
	assert.match(readFileSync(join(a.dir, "agents", "ar.md"), "utf8"), /jaunais arhitekts/);
	assert.throws(() => a.h["agents.importTeam"](join(src, "nav")), /nav atrasta/);
});

test("the real BD team: 16 agents, their departments and skills, only the temp folder written", { skip: !existsSync(REAL_BD) }, () => {
	const src = join(tmp("pj-team-real-"), "BD");
	cpSync(REAL_BD, src, { recursive: true });
	// what the folder holds, counted here from the files (nothing of its content is written into the test): skills per role folder, by the role number
	const skillsIn = (prefix: string): number => {
		const g = readdirSync(join(src, "skilli")).find((n) => n.startsWith(prefix));
		return g ? readdirSync(join(src, "skilli", g)).filter((n) => existsSync(join(src, "skilli", g, n, "SKILL.md"))).length : 0;
	};
	const nn = (id: string) => Object.entries(TEAM_IDS).find(([, v]) => v === id)![0];
	const allSkills = readdirSync(join(src, "skilli"), { withFileTypes: true }).filter((e) => e.isDirectory()).reduce((n, e) => n + skillsIn(e.name.slice(0, 3)), 0);
	const before = snapshot(src);
	const realBefore = snapshot(REAL_BD);
	const a = app();
	const r = a.h["agents.importTeam"](src);
	assert.deepEqual(r.skipped, []);
	assert.deepEqual(r.missing, []);
	assert.equal(r.created.length, 16);
	const { specs } = a.settings.agentSpecs();
	const syncedNames = existsSync(SYNCED) ? new Set(listSkills(SYNCED).map((s) => s.name)) : new Set<string>();
	for (const id of Object.values(TEAM_IDS)) {
		const s = specs.find((x) => x.id === id);
		assert.ok(s, `agent ${id}`);
		assert.equal(s.roleFile, true);
		assert.ok(s.name.length >= 2 && !s.name.startsWith("Agents"), `name of ${id}: ${s.name}`);
		assert.ok(s.description.length > 10 && s.description.length <= 140, `description of ${id}`);
		assert.equal(departmentOf(s), DEFAULT_DEPARTMENT_OF[id]);
		const syncedCount = (FLEET_DEFAULTS[id]?.skills ?? []).filter((n) => syncedNames.has(n)).length;
		assert.equal((s.skills ?? []).length, skillsIn(`00-`) + skillsIn(`${nn(id)}-`) + syncedCount, `${id}: the common skills, those of its own folder, and its synced Revit defaults`);
		assert.ok(readFileSync(join(a.dir, "agents", `${id}.md`), "utf8").startsWith("# Agents:"));
	}
	assert.equal(r.skills.refused.length, 0, JSON.stringify(r.skills.refused));
	assert.equal(r.skills.imported.length, allSkills, "every skill of the folder is in the library");
	assert.equal(r.skills.notReady, allSkills, "imported skills are drafts until the user marks them tested");
	// everything the importer wrote is inside the temp app folder; the source folders are unchanged
	assert.deepEqual(snapshot(src), before);
	assert.deepEqual(snapshot(REAL_BD), realBefore);
	assert.equal(readdirSync(join(a.dir, "skills")).filter((n) => existsSync(join(a.dir, "skills", n, "SKILL.md"))).length, allSkills);
	// a second import changes nothing it should not: same agents, no new skills
	const again = a.h["agents.importTeam"](src);
	assert.equal(again.updated.length, 16);
	assert.equal(again.skills.imported.length, 0);
	assert.equal(a.settings.agentSpecs().specs.length, specs.length);

	// even with every imported skill marked ready, every specialist and the lead stay under the context limits, and re-import succeeds
	for (const s of a.sk["skills.list"]()) {
		if (s.origin === "office" && s.placeholders === 0) a.sk["skills.tested"](s.name, true);
	}
	const readySkills = listSkills(existsSync(SYNCED) ? SYNCED : "", join(a.dir, "skills")).map((s) => (s.origin === "office" ? { ...s, state: "ready" as const, tested: true } : s));
	const leadTokens = fixedTokens(null, { appDir: a.dir, userName: "Test", specs, skills: readySkills, knowledge: "" }, 0);
	assert.ok(leadTokens <= LEAD_FIXED_MAX, `lead: ${leadTokens} of ${LEAD_FIXED_MAX}`);
	for (const s of specs) {
		const n = fixedTokens(s, { appDir: a.dir, userName: "Test", specs, skills: readySkills, knowledge: "", chief: s.id === BPV_ID, ...processReserve(s) }, declarationTokens(s) + revitReserve(s));
		assert.ok(n <= SPECIALIST_FIXED_MAX, `${s.id}: ${n} of ${SPECIALIST_FIXED_MAX}`);
	}
	const afterTested = a.h["agents.importTeam"](src);
	assert.deepEqual(afterTested.skipped, []);
	assert.equal(afterTested.updated.length, 16);
});

test("skipped roles leave no role file written, colliding synced skills are not counted as kept, and already-over specialists can still be trimmed", () => {
	const src = tmp("pj-team-edge-");
	const role = (name: string, body = "Parasts teksts.") => `# Agents: ${name}\n\n## Loma\n${name}.\n\n## Darbs\n${body}\n`;
	writeFileSync(join(src, "01_a.md"), role("Vadītājs"));
	writeFileSync(join(src, "02_b.md"), "   \n"); // blank role: validateSpec rejects, must NOT write agents/ar.md
	writeFileSync(join(src, "07_c.md"), role("Konstruktors", "x".repeat(ROLE_MAX + 100))); // over ROLE_MAX: skipped up front
	// BOM-prefixed skill + synced-colliding skill (revit-modeling exists in SYNCED)
	mkdirSync(join(src, "skilli", "01-vaditajs", "bom-skill"), { recursive: true });
	writeFileSync(join(src, "skilli", "01-vaditajs", "bom-skill", "SKILL.md"), "\uFEFF---\nname: bom-skill\ndescription: BOM skill.\n---\n\n# BOM\n");
	mkdirSync(join(src, "skilli", "01-vaditajs", "revit-modeling"), { recursive: true });
	writeFileSync(join(src, "skilli", "01-vaditajs", "revit-modeling", "SKILL.md"), "---\nname: revit-modeling\ndescription: Duplicate.\n---\n\n# Dup\n");

	const a = app();
	const r = a.h["agents.importTeam"](src);
	assert.deepEqual(r.created, ["bpv"]);
	assert.deepEqual(r.skipped.map((x) => x.id).sort(), ["ar", "bk"]);
	assert.equal(existsSync(join(a.dir, "agents", "ar.md")), false, "skipped blank role never writes a file");
	assert.equal(existsSync(join(a.dir, "agents", "bk.md")), false, "skipped oversized role never writes a file");
	assert.ok(r.skills.imported.includes("bom-skill"), "UTF-8 BOM front matter is parsed");
	if (existsSync(SYNCED)) {
		assert.ok(r.skills.refused.some((x) => x.name === "revit-modeling"));
		assert.ok(!r.skills.kept.includes("revit-modeling"), "refused synced-name collision is not also listed as kept");
	}

	// if an existing agent's role file grew past SPECIALIST_FIXED_MAX externally, saving another agent or trimming the over-limit agent still works,
	// while making it heavier or saving a brand-new over-limit specialist is refused
	const specs = a.settings.agentSpecs().specs;
	const bpv = specs.find((s) => s.id === "bpv")!;
	const hugeRole = "x".repeat(ROLE_MAX);
	const hugeSkills = Array.from({ length: 40 }, (_, i) => `office-sk-${i}`);
	for (const sk of hugeSkills) {
		mkdirSync(join(a.dir, "skills", sk), { recursive: true });
		writeFileSync(join(a.dir, "skills", sk, "SKILL.md"), `---\nname: ${sk}\ndescription: ${"d".repeat(380)}\n---\n\n# ${sk}\n`);
	}
	for (const sk of hugeSkills) a.sk["skills.tested"](sk, true);
	// push bpv over SPECIALIST_FIXED_MAX by saving an oversized skill list directly to settings (simulating an app/skill update pushing an existing agent over)
	const overBpv = { ...bpv, tools: [...bpv.tools, "create_room", "create_level", "create_grid", "send_code_to_revit", "delete_element"], skills: [...(bpv.skills ?? []), ...hugeSkills] };
	writeFileSync(join(a.dir, "agents", "bpv.md"), `# Agents: BPV\n\n## Loma\nBPV.\n\n${hugeRole.slice(0, ROLE_MAX - 40)}`);
	const skillsNow = listSkills(existsSync(SYNCED) ? SYNCED : "", join(a.dir, "skills"));
	const nOver = fixedTokens(overBpv, { appDir: a.dir, userName: "", specs: [overBpv], skills: skillsNow, knowledge: "", chief: true, ...processReserve(overBpv) }, declarationTokens(overBpv) + revitReserve(overBpv));
	if (nOver > SPECIALIST_FIXED_MAX) {
		a.settings.saveAgentSpecs([overBpv]);
		// trimming skills or keeping bpv unchanged while saving another agent succeeds
		const trimmed = a.h["agents.save"]([{ ...overBpv, skills: ["bom-skill"] }]);
		assert.deepEqual(trimmed[0]!.skills, ["bom-skill"]);
		// restore overBpv and verify making it heavier is refused
		a.settings.saveAgentSpecs([overBpv]);
		writeFileSync(join(a.dir, "agents", "ar.md"), role("Arhitekts"));
		const validAr = { id: "ar", name: "Arhitekts", description: "AR", prompt: "", roleFile: true, tools: ["write_note"] };
		// saving validAr alongside unchanged overBpv works
		a.h["agents.save"]([overBpv, validAr]);
		// making overBpv heavier is refused
		assert.throws(() => a.h["agents.save"]([{ ...overBpv, prompt: "p".repeat(3000) }, validAr]), /pastāvīgais konteksts/);
	}
});
