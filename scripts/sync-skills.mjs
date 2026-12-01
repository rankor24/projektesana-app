// Packs the app's own skill copies (skills/<name>/, committed; the user's ruling of 2026-12-01) into resources/skills/ so the agent gets
// them (the Konkursu App pattern). resources/skills is build output and git-ignored. A missing skill is reported, never invented.
// It also says when a repository copy differs from the user's ~/.claude/skills copy: then run `npm run pull-skills` (or bring the change
// back to ~/.claude/skills) so Claude Code and the app use the same text. The build never fails on that.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative } from "node:path";
import { SKILLS, skip } from "./skills-list.mjs";

export { SKILLS };
const source = process.env.PROJEKTESANA_SKILLS_SOURCE ?? join(import.meta.dirname, "..", "skills");
const claude = join(homedir(), ".claude", "skills");
const target = join(import.meta.dirname, "..", "resources", "skills");
const files = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; }) : []).filter((p) => !skip(p));
const TEXT = /\.(md|txt|cs|json|py|js|mjs|ts|ps1|ya?ml|html|css|csv)$/i;
// text compared without line-ending differences; any other file (images, binaries) by its bytes (the 2026-12-01 review)
const content = (p) => (TEXT.test(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : createHash("sha1").update(readFileSync(p)).digest("hex"));
const signature = (dir) => files(dir).map((p) => `${relative(dir, p)}\n${content(p)}`).sort().join("\n\u0000");

const present = SKILLS.filter((s) => existsSync(join(source, s, "SKILL.md")));
const missing = SKILLS.filter((s) => !present.includes(s));
const drift = present.filter((s) => existsSync(join(claude, s, "SKILL.md")) && signature(join(source, s)) !== signature(join(claude, s)));
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const skill of present) cpSync(join(source, skill), join(target, skill), { recursive: true, filter: (p) => !skip(p) });
writeFileSync(join(target, "index.json"), JSON.stringify({ source, syncedAt: new Date().toISOString(), skills: present, missing }, null, 2));
console.log(`skills: ${present.length} synced from ${source}${missing.length ? `; missing: ${missing.join(", ")}` : ""}`);
if (drift.length) console.log(`skills differing from ${claude}: ${drift.join(", ")} (npm run pull-skills to take the Claude copies)`);
