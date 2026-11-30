// 24.0 The app problem reports reach the author through the office folder (agent/app-issues-office.ts): one file per report, sent once, a folder
// that cannot be reached loses nothing, status and decisions read back, the list shows what the author did, only the author decides, and a caller
// that names no folder (tests, anything but main) never reaches the file server.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { listIssues, reportIssue } from "../src/agent/app-issues.ts";
import { DEFAULT_OFFICE_ISSUES, officeFolder, readOfficeReports, readStatus, sendPending, withOffice, writeDecision, writeStatus } from "../src/agent/app-issues-office.ts";
import type { AgentSession } from "../src/agent/session.ts";
import type { Registry } from "../src/core/registry.ts";
import { routineHandlers } from "../src/main/handlers/routines.ts";
import type { RoutineService } from "../src/main/routines-scheduler.ts";
import { AppSettings } from "../src/main/settings.ts";
import { APP_CALL_LEVEL } from "../src/shared/app-calls.ts";
import { tmp } from "./helpers.ts";

const who = { pc: "BD-PC 07", user: "Anna", version: "2.21.0" };
const plainCrypto = { available: () => true, encrypt: (s: string) => Buffer.from(s), decrypt: (b: Buffer) => b.toString() };

test("sendPending: one file per report with the sender, each sent once; the local log keeps 'sent'", async () => {
	const app = tmp();
	const office = join(tmp(), "Projektesana-problemas");
	const a = reportIssue(app, { agent: "ar", title: "view_page neredz reģionu", details: "Lapa 3", where: "view_page" }).issue;
	reportIssue(app, { agent: "bk", title: "Trūkst rīka sienas tipam", details: "…", where: "Revit" });
	const r = await sendPending(app, office, who);
	assert.deepEqual(r, { sent: 2, pending: 0, reachable: true });
	const files = readdirSync(join(office, "reports"));
	assert.equal(files.length, 2);
	assert.ok(files.every((f) => /^\d{4}-\d{2}-\d{2}_BD-PC-07_ai/.test(f)), files.join());
	const row = JSON.parse(readFileSync(join(office, "reports", files.find((f) => f.includes(a.id))!), "utf8"));
	assert.equal(row.pc, "BD-PC 07");
	assert.equal(row.user, "Anna");
	assert.equal(row.version, "2.21.0");
	assert.equal(row.title, "view_page neredz reģionu");
	assert.ok(listIssues(app).every((i) => i.sentAt), "both marked sent");
	assert.deepEqual(await sendPending(app, office, who), { sent: 0, pending: 0, reachable: true }, "nothing sent twice");
	reportIssue(app, { agent: "ar", title: "Jauna problēma pēc tam", details: "", where: "x" });
	assert.equal((await sendPending(app, office, who)).sent, 1);
	assert.equal(readdirSync(join(office, "reports")).length, 3);
});

test("sendPending: a folder that cannot be made loses nothing and says so; the report goes on the next try", async () => {
	const app = tmp();
	const blocker = join(tmp(), "a-file");
	writeFileSync(blocker, "not a folder");
	reportIssue(app, { agent: "ar", title: "Problēma bez tīkla", details: "", where: "x" });
	const r = await sendPending(app, join(blocker, "office"), who);
	assert.deepEqual(r, { sent: 0, pending: 1, reachable: false });
	assert.equal(listIssues(app)[0].sentAt, undefined);
	const office = join(tmp(), "office");
	assert.equal((await sendPending(app, office, who)).sent, 1);
});

test("status and decisions: written, merged, read back with the reports newest first; a bad state or id is refused", async () => {
	const app = tmp();
	const office = tmp();
	const old = reportIssue(app, { agent: "ar", title: "Vecā problēma", details: "", where: "a" }, new Date("2026-11-20T10:00:00Z")).issue;
	const fresh = reportIssue(app, { agent: "ar", title: "Jaunā problēma", details: "", where: "b" }, new Date("2026-11-29T10:00:00Z")).issue;
	await sendPending(app, office, who);
	assert.deepEqual(await readStatus(office), {}, "no triage yet");
	await writeStatus(office, { [old.id]: { state: "fixed", at: "2026-11-30T08:00:00Z", version: "2.17.2", note: "Izlabots." } });
	await writeStatus(office, { [fresh.id]: { state: "waiting", at: "2026-11-30T08:00:00Z" } });
	const st = await readStatus(office);
	assert.equal(st[old.id].state, "fixed", "an earlier status stays when another is written");
	assert.equal(st[fresh.id].state, "waiting");
	await assert.rejects(writeStatus(office, { [fresh.id]: { state: "done" as never, at: "x" } }), /Nederīgs statuss/);
	await writeDecision(office, fresh.id, { decision: "approve", by: "Boris", at: "2026-11-30T09:00:00Z" });
	await assert.rejects(writeDecision(office, "../escape", { decision: "approve", by: "x", at: "x" }), /Nederīgs/);
	const reports = await readOfficeReports(office);
	assert.deepEqual(reports.map((r) => r.id), [fresh.id, old.id]);
	assert.equal(reports[0].decision?.decision, "approve");
	assert.equal(reports[1].office?.version, "2.17.2");
	const merged = withOffice(listIssues(app), st);
	assert.equal(merged.find((i) => i.id === old.id)?.office?.state, "fixed");
});

test("the office default is the file server by its network path; a folder in settings wins", () => {
	assert.match(DEFAULT_OFFICE_ISSUES, /^\\\\192\.168\.10\.22\\Dokumenti\\.*Projektesana-problemas$/);
	assert.equal(officeFolder(null), DEFAULT_OFFICE_ISSUES);
	assert.equal(officeFolder("  "), DEFAULT_OFFICE_ISSUES);
	assert.equal(officeFolder("D:\\x"), "D:\\x");
});

function handlers(dir: string, issuesFolder?: string) {
	const settings = new AppSettings(dir, plainCrypto);
	const h = routineHandlers({ registry: {} as Registry, settings, session: {} as AgentSession, routines: {} as RoutineService, emit: () => {}, version: "2.21.0", ...(issuesFolder ? { issuesFolder: () => issuesFolder } : {}) });
	return { h, settings };
}

test("handlers: no folder named (tests, anything but main) never reaches the file server; the list is the local one", async () => {
	const dir = tmp();
	reportIssue(dir, { agent: "ar", title: "Lokāla problēma", details: "", where: "x" });
	const { h } = handlers(dir);
	assert.equal((await h["appIssues.list"]()).length, 1);
	const o = await h["appIssues.office"]();
	assert.deepEqual({ ...o, reports: o.reports.length }, { folder: "", reachable: false, pending: 1, author: false, reports: 0 });
	assert.equal(listIssues(dir)[0].sentAt, undefined, "nothing was sent anywhere");
});

test("handlers: the list shows the author's status; only the author sees every PC's reports and decides; an agent never decides", async () => {
	const dir = tmp();
	const office = tmp();
	const a = reportIssue(dir, { agent: "ar", title: "Reģions netiek ņemts vērā", details: "", where: "view_page" }).issue;
	const { h, settings } = handlers(dir, office);
	const o = await h["appIssues.office"]();
	assert.equal(o.reachable, true);
	assert.equal(o.pending, 0);
	assert.equal(o.author, false);
	assert.deepEqual(o.reports, [], "a colleague's PC does not list the office");
	await assert.rejects(Promise.resolve().then(() => h["appIssues.decide"](a.id, "approve")), /tikai lietotnes autors/);
	await writeStatus(office, { [a.id]: { state: "waiting", at: new Date().toISOString(), note: "Gaida lēmumu." } });
	assert.equal((await h["appIssues.list"]())[0].office?.state, "waiting");
	// the author flag is set by hand in settings.json: settings.set never writes it
	settings.set({ appAuthor: true } as never);
	assert.equal(settings.get().appAuthor, undefined, "settings.set refuses appAuthor");
	const f = join(dir, "settings.json");
	writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, "utf8")), appAuthor: true }));
	const mine = await h["appIssues.office"]();
	assert.equal(mine.author, true);
	assert.equal(mine.reports.length, 1);
	const d = await h["appIssues.decide"](a.id, "reject", "  Nemainām.  ");
	assert.equal(d.decision, "reject");
	assert.equal(d.note, "Nemainām.");
	assert.equal((await h["appIssues.office"]()).reports[0].decision?.decision, "reject");
	assert.equal(APP_CALL_LEVEL["appIssues.decide"], "never");
	assert.equal(APP_CALL_LEVEL["appIssues.office"], "read");
});
