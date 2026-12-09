// Refreshes the repository's own skill copies (skills/<name>/) from the user's Claude skills folder, so the app and Claude Code use the
// same text. Run it on purpose (npm run pull-skills), then review and commit the diff. It overwrites files and never deletes: a file that
// is in the repository copy but no longer in the source is listed as stale for the user to remove by hand.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative } from "node:path";
import { CLAUDE_SKILLS, skip } from "./skills-list.mjs";

const source = process.env.PROJEKTESANA_SKILLS_PULL_FROM ?? join(homedir(), ".claude", "skills");
const target = join(import.meta.dirname, "..", "skills");
const files = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; }) : []).filter((p) => !skip(p));

const force = process.argv.includes("--force");
const repo = join(import.meta.dirname, "..");
/** uncommitted changes in the repository copy of a skill are never overwritten without --force (the 2026-12-01 review) */
const dirty = (skill) => { try { return execFileSync("git", ["status", "--porcelain", "--", join("skills", skill)], { cwd: repo, encoding: "utf8" }).trim(); } catch { return ""; } };
const pulled = [], missing = [], stale = [], kept = [];
mkdirSync(target, { recursive: true });
for (const skill of CLAUDE_SKILLS) {
	const from = join(source, skill), to = join(target, skill);
	if (!existsSync(join(from, "SKILL.md"))) { missing.push(skill); continue; }
	if (!force && existsSync(to) && dirty(skill)) { kept.push(skill); continue; }
	cpSync(from, to, { recursive: true, force: true, filter: (p) => !skip(p) });
	pulled.push(skill);
	const have = new Set(files(from).map((p) => relative(from, p)));
	for (const p of files(to)) if (!have.has(relative(to, p))) stale.push(join(skill, relative(to, p)));
}
console.log(`skills pulled: ${pulled.length} from ${source}${missing.length ? `; missing: ${missing.join(", ")}` : ""}`);
if (kept.length) console.log(`kept (uncommitted changes in skills/: commit them or pass --force): ${kept.join(", ")}`);
if (stale.length) console.log(`stale in skills/ (not in the source any more, remove by hand): ${stale.join(", ")}`);
