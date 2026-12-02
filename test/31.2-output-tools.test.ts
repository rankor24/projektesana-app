// 31.2 the agents' side of the output register: list_outputs shows the history, file_output files a file the agent made by a command.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { ToolCtx } from "../src/agent/tools/context.ts";
import { allTools } from "../src/agent/tools/defs.ts";
import { workFolder } from "../src/agent/tools/project-write.ts";
import { listOutputs } from "../src/core/outputs.ts";
import { ProjectStore } from "../src/core/store.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS } from "../src/shared/fleet-defaults.ts";
import { tmp } from "./helpers.ts";

function rig() {
	const appDir = tmp();
	const projectsDir = join(appDir, "projects");
	const store = ProjectStore.open(projectsDir, { id: "BD999", name: "BD999 Testa iela 1", root: tmp("pj-root-"), createdAt: "2026-11-06T10:00:00.000Z" });
	const ctx: ToolCtx = { projectsDir, projectId: "BD999", dataDir: appDir, appDir, runDir: null, agent: null, thread: null };
	const run = async (name: string, args: Record<string, unknown>) => allTools().find((t) => t.name === name)!.run(ctx, args as never);
	return { appDir, store, ctx, run };
}

test("31.2 the agent's work folder is the project's work\\agent; the old agent-work folder stays readable", async () => {
	const r = rig();
	assert.equal(workFolder(r.ctx), join(r.store.dir, "work", "agent"));
	const old = join(r.appDir, "agent-work", "BD999");
	mkdirSync(old, { recursive: true });
	writeFileSync(join(old, "veca.md"), "vecs");
	const res = (await r.run("read_file", { path: "veca.md" })) as unknown;
	assert.match(JSON.stringify(res), /vecs/);
});

test("31.2 file_output: a check is copied to work\\checks\\<topic> as _vN and listed; the original stays", async () => {
	const r = rig();
	assert.match(String(await r.run("list_outputs", {})), /no data/);
	const src = join(workFolder(r.ctx), "render_202612011102.pdf");
	mkdirSync(workFolder(r.ctx), { recursive: true });
	writeFileSync(src, "one");
	const a = (await r.run("file_output", { path: src, purpose: "check", name: "1st floor", note: "pirmais skats" })) as { file: string; version: string; series: string };
	assert.equal(a.file, join(r.store.dir, "work", "checks", "1st floor", "render_v1.pdf"));
	assert.equal(readFileSync(a.file, "utf8"), "one");
	assert.equal(existsSync(src), true, "the original is not moved");
	writeFileSync(src, "two");
	const b = (await r.run("file_output", { path: src, purpose: "check", name: "1st floor" })) as { file: string; series: string };
	assert.equal(b.file, join(r.store.dir, "work", "checks", "1st floor", "render_v2.pdf"));
	assert.equal(b.series, a.series, "the second filing continues the series");
	const list = String(await r.run("list_outputs", { purpose: "check" }));
	assert.match(list, /1st floor/);
	const hist = String(await r.run("list_outputs", { series: a.series }));
	assert.match(hist, /v1[\s\S]*pirmais skats[\s\S]*v2/);
	assert.equal(listOutputs(r.store).find((s) => s.id === a.series)?.versions.every((v) => v.filed), true);
});

test("31.2 file_output: a set goes to exports\\<STAGE>\\<stamp>\\<set>", async () => {
	const r = rig();
	mkdirSync(workFolder(r.ctx), { recursive: true });
	writeFileSync(join(workFolder(r.ctx), "Telpas.xlsx"), "x");
	const a = (await r.run("file_output", { path: "Telpas.xlsx", purpose: "set", name: "Telpas", stage: "BP" })) as { relative: string };
	assert.match(a.relative, /^exports[\\/]BP[\\/]\d{6}_\d{4}[\\/]Telpas[\\/]Telpas\.xlsx$/);
});

test("31.2 every role that has the common tools gets file_output, new agents and existing ones", () => {
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) if (d.tools.includes("write_document") && id !== "eks") assert.equal(d.tools.includes("file_output"), true, id);
	const add = FLEET_ADDITIONS.find((a) => a.marker === ".fleet-setup-17");
	assert.ok(add);
	assert.equal(Object.values(add.tools).every((t) => t.includes("file_output")), true);
	assert.equal(allTools().find((t) => t.name === "list_outputs")?.level, "read");
});
