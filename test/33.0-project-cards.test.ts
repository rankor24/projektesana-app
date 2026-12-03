// 2.33.0: Projekti cards with several projects at once, and the bottom strip as one rolling line (Boris 2026-12-03).
import assert from "node:assert/strict";
import { test } from "node:test";
import { agoOf, bdNumber, byBdNumber, latest, mustRoll, needsByProject, needsTotal, rollSeconds, sortCards, stripSegments } from "../src/shared/project-cards.ts";
import { recentFiles } from "../src/core/summary.ts";
import type { WaitingItem } from "../src/shared/thread-types.ts";

const incident = (projectId: string | null): WaitingItem =>
	({ kind: "incident", id: "i1", at: "2026-12-03T08:00:00Z", projectId, threadId: "t", agent: "ar", what: "failed", detail: "", request: "", retries: 0, mayRetry: true }) as WaitingItem;

test("what waits for the user is counted per project; items with no project belong to no card", () => {
	const waiting: WaitingItem[] = [
		{ kind: "confirm", id: "c1", threadId: "t1", agent: "ar", projectId: "BD436", tool: "send_code_to_revit", batch: "b" },
		{ kind: "confirm", id: "c2", threadId: "t2", agent: "bk", projectId: "BD436", tool: "x", batch: "b" },
		{ kind: "question", noteId: "n1", projectId: "BD427", from: "ar", title: "Q" },
		{ kind: "gate", gate: "g", projectId: "BD427", noteId: "n2" },
		{ kind: "interrupted", interrupted: 2, queued: 1 },
		{ kind: "start-eks", projectId: "BD424" },
		incident(null),
		incident("BD424"),
	];
	const n = needsByProject(waiting);
	assert.equal(n.get("BD436")?.confirm, 2);
	assert.equal(needsTotal(n.get("BD436")!), 2);
	assert.equal(needsTotal(n.get("BD427")!), 2);
	assert.equal(n.get("BD424")?.startEks, 1);
	assert.equal(n.get("BD424")?.incident, 1);
	assert.equal(n.size, 3);
});

test("cards: the projects that wait for the user first, each group by BD number (not by text)", () => {
	const rows = [{ id: "BD99" }, { id: "BD436" }, { id: "BD1000" }, { id: "Demo" }, { id: "BD424" }, { id: "BD427" }];
	const needs = needsByProject([
		{ kind: "question", noteId: "n", projectId: "BD436", from: "ar", title: "Q" },
		{ kind: "start-eks", projectId: "BD1000" },
	]);
	assert.deepEqual(
		sortCards(rows, needs).map((r) => r.id),
		["BD436", "BD1000", "BD99", "BD424", "BD427", "Demo"],
	);
	// nothing waits: plain BD order, the input is not changed
	assert.deepEqual(
		sortCards(rows, new Map()).map((r) => r.id),
		["BD99", "BD424", "BD427", "BD436", "BD1000", "Demo"],
	);
	assert.equal(rows[0].id, "BD99");
	assert.equal(bdNumber("bd436"), 436);
	assert.equal(bdNumber("Demo"), null);
	assert.ok(byBdNumber("BD99", "BD100") < 0);
});

test("strip: project · department · agent · conversation · task, empty parts out, a repeat in a row once", () => {
	const s = stripSegments({ project: "BD436", department: "Arhitektūra", agent: "Arhitekts", conversation: "Sienu tipi", task: "Sienu tipi" });
	assert.deepEqual(
		s.map((g) => `${g.part}:${g.text}`),
		["project:BD436", "department:Arhitektūra", "agent:Arhitekts", "conversation:Sienu tipi"],
	);
	const t = stripSegments({ project: null, department: null, agent: "Vadošais aģents", conversation: "  ", task: "1. model\n  all   needed" });
	assert.deepEqual(
		t.map((g) => g.text),
		["Vadošais aģents", "1. model all needed"],
	);
});

test("strip: rolls only when wider than its room, at an even pace that does not jump with every character", () => {
	assert.equal(mustRoll(800, 800), false);
	assert.equal(mustRoll(802, 800), false);
	assert.equal(mustRoll(900, 800), true);
	// rolling stops only when clearly narrower: a width at the edge does not toggle it
	assert.equal(mustRoll(790, 800, true), true);
	assert.equal(mustRoll(750, 800, true), false);
	assert.equal(rollSeconds(100), 12);
	assert.equal(rollSeconds(1500), 28);
	assert.equal(rollSeconds(1510), rollSeconds(1520));
});

test("last opened and agent active read as how long ago; the newest thread time wins", () => {
	const now = Date.parse("2026-12-03T12:00:00Z");
	assert.deepEqual(agoOf("2026-12-03T11:59:30Z", now), { unit: "now" });
	assert.deepEqual(agoOf("2026-12-03T11:56:00Z", now), { unit: "min", n: 4 });
	assert.deepEqual(agoOf("2026-12-03T09:00:00Z", now), { unit: "h", n: 3 });
	assert.deepEqual(agoOf("2026-11-30T12:00:00Z", now), { unit: "d", n: 3 });
	assert.deepEqual(agoOf("not a date", now), { unit: "now" });
	assert.equal(latest(["2026-12-01T00:00:00Z", null, "2026-12-03T00:00:00Z", undefined]), "2026-12-03T00:00:00Z");
	assert.equal(latest([]), null);
});

test("recent files: the folder's files changed in the window, newest first; laws are not the project's files", () => {
	const v = (mtime: string) => ({ mtime });
	const r = recentFiles(
		[
			{ id: "a", kind: "document", title: "AR_modelis.ifc", versions: [v("2026-10-01T10:00:00Z"), v("2026-12-02T10:00:00Z")] },
			{ id: "b", kind: "document", title: "Vecs.pdf", versions: [v("2026-10-01T10:00:00Z")] },
			{ id: "c", kind: "photoSurvey", title: "Foto 2026-11-20", versions: [v("2026-11-20T08:00:00Z")] },
			{ id: "d", kind: "law", title: "LBN 201-15", versions: [v("2026-12-03T08:00:00Z")] },
			{ id: "e", kind: "document", title: "Tukšs", versions: [] },
		],
		"2026-11-03",
	);
	assert.deepEqual(
		r.map((f) => f.sourceId),
		["a", "c"],
	);
	assert.equal(r[0].label, "AR_modelis.ifc");
});
