// 31.1 the output register's catch-all: what a call made by any route (a shell command, Claude Code's Write) is recorded, once.
import assert from "node:assert/strict";
import { mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { Project } from "../src/core/model.ts";
import { diffOutputs, purposeOf, recordFound, snapshotOutputs } from "../src/core/output-watch.ts";
import { listOutputs, recordOutput } from "../src/core/outputs.ts";
import { ProjectStore } from "../src/core/store.ts";
import { tmp } from "./helpers.ts";

const project = (root: string): Project => ({ id: "BD999", name: "BD999 Testa projekts", root, createdAt: "2026-11-06T10:00:00.000Z" });
const put = (dir: string, rel: string, body: string) => {
	const f = join(dir, rel);
	mkdirSync(join(f, ".."), { recursive: true });
	writeFileSync(f, body);
	return f;
};

test("31.1 new and changed files are found, unchanged ones and noise are not", () => {
	const s = ProjectStore.open(tmp(), project(tmp()));
	const legacy = tmp("agent-work-");
	const same = put(s.dir, "exports/old.pdf", "x");
	const changed = put(s.dir, "work/agent/notes.md", "1");
	const before = snapshotOutputs(s, [legacy]);
	writeFileSync(changed, "22");
	utimesSync(changed, new Date(), new Date(Date.now() + 5000));
	const made = put(s.dir, "work/checks/plans/plans_v1.pdf", "p");
	const old = put(legacy, "skripts.py", "print(1)");
	put(s.dir, "work/BD999_WORK.rvt", "model");
	put(s.dir, "exports/a.pdf.part", "half");
	const found = diffOutputs(before, snapshotOutputs(s, [legacy]), s.dir);
	assert.deepEqual(new Set(found), new Set([changed, made, old]));
	assert.equal(found.includes(same), false);
});

test("31.1 found files are recorded unfiled with a purpose by place; a tool's own record is not doubled", () => {
	const s = ProjectStore.open(tmp(), project(tmp()));
	assert.deepEqual(purposeOf(s, join(s.dir, "work", "checks", "plans", "a.pdf")), { purpose: "check", topic: "plans" });
	assert.deepEqual(purposeOf(s, join(s.dir, "exports", "BP", "x.pdf")), { purpose: "set" });
	assert.deepEqual(purposeOf(s, join(s.dir, "work", "agent", "x.md")), { purpose: "work" });
	const own = put(s.dir, "exports/BP/261201_1130/AR/AR-1.pdf", "sheet");
	recordOutput(s, own, { purpose: "set", key: "sheet:ar-1.pdf", filed: true });
	const shell = put(s.dir, "work/agent/chk_1st_v1_202612011102.pdf", "1");
	const rs = recordFound(s, [own, shell, join(s.dir, "work", "gone.pdf")]);
	assert.equal(rs.length, 2, "the missing file is skipped, not thrown");
	assert.equal(rs[0].added, false);
	assert.equal(rs[1].version.filed, false);
	const later = put(s.dir, "work/agent/chk_1st_v2_202612011104.pdf", "2");
	const r = recordFound(s, [later])[0];
	assert.equal(r.version.v, 2, "the shell's v1/v2 files are one series");
	assert.equal(listOutputs(s).length, 2);
});

test("31.1 the watch lists only for tools that write any file, and records under the run's scope", async () => {
	const { outputWatch } = await import("../src/core/output-watch.ts");
	const projectsDir = tmp();
	const s = ProjectStore.open(projectsDir, project(tmp()));
	const w = outputWatch({ projectsDir, projectId: "BD999", scope: { run: "r1", agent: "ar", thread: "t1" } });
	w.before("c1", "revit_set_parameter");
	put(s.dir, "work/agent/from-revit.md", "x");
	assert.deepEqual(w.after("c1"), [], "a Revit edit lists nothing");
	w.before("c2", "run_command");
	put(s.dir, "work/agent/script.pdf", "y");
	put(s.dir, "nodevumi/BP/261201/staged.pdf", "z");
	const rs = w.after("c2");
	assert.equal(rs.length, 1, "only the agent's folders: delivery staging is recorded by its own tools");
	assert.equal(rs[0].version.agent, "ar");
	assert.equal(rs[0].version.tool, "run_command");
	assert.equal(rs[0].version.filed, false);
});

test("31.1 a file tool records only the file its call names (no folder listing); a lane's file carries the lane's agent", async () => {
	const { outputWatch } = await import("../src/core/output-watch.ts");
	const projectsDir = tmp();
	const s = ProjectStore.open(projectsDir, project(tmp()));
	const work = join(s.dir, "work", "agent");
	const w = outputWatch({ projectsDir, projectId: "BD999", scope: { run: "r1", agent: "lead", thread: "t1" }, resolveTarget: (p) => (p.includes(":") ? p : join(work, p)) });
	w.before("c1", "write_file", { path: "piezimes.md" }, "bk");
	put(s.dir, "work/agent/piezimes.md", "teksts");
	put(s.dir, "exports/other.pdf", "made meanwhile by someone else");
	const rs = w.after("c1");
	assert.equal(rs.length, 1, "only the named file");
	assert.equal(rs[0].version.path, join("work", "agent", "piezimes.md"));
	assert.equal(rs[0].version.agent, "bk");
	// a target outside the project's data is not ours
	w.before("c2", "copy_file", { to: "C:/elsewhere/x.pdf" });
	assert.deepEqual(w.after("c2"), []);
});

test("31.1 two empty files are two outputs, not copies of each other", () => {
	const s = ProjectStore.open(tmp(), project(tmp()));
	const a = put(s.dir, "work/agent/a.txt", "");
	const b = put(s.dir, "work/agent/b.txt", "");
	recordFound(s, [a]);
	assert.equal(recordFound(s, [b])[0].added, true);
	assert.equal(listOutputs(s).length, 2);
});
