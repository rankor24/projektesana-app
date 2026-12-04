// The Asana worker (main/asana-worker.ts) against the fake Asana and a scripted session: pick-up → the claim in the ledger → "Pieņemts
// darbā" → the run in its own thread → the §7.2 summary, the file and the hand-back; a restart never runs a task twice; a stranger's task
// waits for Atļaut; an unmapped project is said once; asana_ask_human waits and the requester's reply wakes the same thread (the bot's own
// comment never does); an approval card is said in Asana once; the run's own Auto setting; the no-click rule for the own task only; the
// daily cap; a refused start goes back to the queue. Plus the settings and agent wiring (owner-only, never for agents, every agent's tools).
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { AsanaWorkerService, ASANA_KEYS, lastAnswer, type AsanaWorkerDeps } from "../src/main/asana-worker.ts";
import { cleanAsanaSettings, readLedger } from "../src/asana/ledger.ts";
import { AppSettings } from "../src/main/settings.ts";
import { buildRegistry } from "../src/main/app-settings/registry.ts";
import { APP_CALL_LEVEL } from "../src/shared/app-calls.ts";
import { DEFAULT_ASANA, type AsanaSettings } from "../src/shared/asana-types.ts";
import { allTools, appLevels } from "../src/agent/tools/defs.ts";
import { makeLevelOf } from "../src/agent/tools/levels.ts";
import { ownTools } from "../src/agent/subagents.ts";
import type { AgentSpec } from "../src/shared/agent-types.ts";
import type { ChatEntry } from "../src/shared/api.ts";
import type { QueueView, Thread } from "../src/shared/thread-types.ts";
import { fakeAsana, type FakeAsana } from "./asana-fake.ts";
import { tmp } from "./helpers.ts";

interface Harness {
	w: AsanaWorkerService;
	fa: FakeAsana;
	sent: { threadId: string; projectId: string | null; text: string }[];
	opened: Thread[];
	live: Set<string>;
	confirming: Set<string>;
	answers: Map<string, string>;
	settings: { v: AsanaSettings };
	secrets: Map<string, string>;
	clock: { now: number };
	refuse: { next: string | null };
	appDir: string;
	deps: AsanaWorkerDeps;
	/** the scripted agent finishes its run in a thread with this answer */
	finish(threadId: string, answer: string): void;
}

function harness(o: { settings?: Partial<AsanaSettings>; fa?: FakeAsana; appDir?: string; secrets?: Map<string, string> } = {}): Harness {
	const fa = o.fa ?? fakeAsana();
	const appDir = o.appDir ?? tmp("asana-w-");
	const clock = fa.clock;
	const secrets = o.secrets ?? new Map([[ASANA_KEYS.bot, "BOT"]]);
	const settings = { v: cleanAsanaSettings({ enabled: true, workspaceGid: "1", botUserGid: "900", botName: "AI · Testa", humanUserGid: "100", ...o.settings }, DEFAULT_ASANA) };
	const sent: Harness["sent"] = [];
	const opened: Thread[] = [];
	const live = new Set<string>();
	const confirming = new Set<string>();
	const answers = new Map<string, string>();
	const histories = new Map<string, ChatEntry[]>();
	const refuse = { next: null as string | null };
	let n = 0;
	const deps: AsanaWorkerDeps = {
		appDir,
		settings: () => settings.v,
		saveSettings: (s) => void (settings.v = s),
		secret: (name) => secrets.get(name) ?? null,
		setSecret: (name, value) => void (value ? secrets.set(name, value) : secrets.delete(name)),
		projectIds: () => ["BD999"],
		agentIds: () => ["bpv", "eks", "ar", "bk"],
		session: {
			openThread: (projectId, agent, title) => {
				const t = { id: `th${++n}`, projectId, agent, title: title ?? "", state: "idle", startedBy: "user" } as unknown as Thread;
				opened.push(t);
				return t;
			},
			sendToThread: async (threadId, projectId, text) => {
				if (refuse.next) {
					const m = refuse.next;
					refuse.next = null;
					throw new Error(m);
				}
				sent.push({ threadId, projectId, text });
				live.add(threadId);
				return { runId: `r${sent.length}`, queued: false };
			},
			queueView: () => ({ running: [...live].map((threadId) => ({ runId: "r", threadId, agent: "ar", projectId: "BD999", wave: "w", waitingConfirm: confirming.has(threadId) })), queued: [], why: {}, paused: false, waves: [], held: { agents: [], departments: [], all: false }, steering: [] }) as unknown as QueueView,
			threadHistory: (threadId) => histories.get(threadId) ?? [],
			listThreads: () => opened,
		},
		changed: () => undefined,
		now: () => clock.now,
		fetch: fa.fetch,
		sleep: async () => undefined,
	};
	return {
		w: new AsanaWorkerService(deps),
		fa,
		sent,
		opened,
		live,
		confirming,
		answers,
		settings,
		secrets,
		clock,
		refuse,
		appDir,
		deps,
		finish(threadId, answer) {
			live.delete(threadId);
			histories.set(threadId, [...(histories.get(threadId) ?? []), { role: "assistant", text: answer, at: new Date(clock.now).toISOString() } as ChatEntry]);
			clock.now += 20_000;
		},
	};
}

const comments = (fa: FakeAsana, gid: string, by = "900") => (fa.stories.get(gid) ?? []).filter((s) => s.created_by?.gid === by).map((s) => s.text ?? "");
const stateOf = (h: Harness, gid: string) => readLedger(join(h.appDir, "asana-ledger.json")).tasks[gid]?.state;

test("the whole round: pick-up, claim, accept comment, own thread with the routed agent, §7.2 summary, file, hand-back to the requester", async () => {
	const h = harness();
	h.fa.addTask({ gid: "11", name: "[AR] Fasādes skats", assigneeGid: "900", createdBy: "100", projectGid: "7001", due_on: "2026-12-05" });
	await h.w.checkNow("manual");
	assert.equal(stateOf(h, "11"), "running");
	assert.equal(h.sent.length, 1);
	assert.equal(h.opened[0].agent, "ar");
	assert.equal(h.opened[0].projectId, "BD999");
	assert.match(h.opened[0].title, /^Asana · \[AR\] Fasādes skats/);
	assert.match(h.sent[0].text, /<asana_task>/);
	assert.match(comments(h.fa, "11")[0], /^Pieņemts darbā \(aģents ar, projekts BD999\)/);
	assert.equal(h.w.taskOfThread("th1"), "11");
	// the agent attaches a file from the app's data folder, then finishes
	const out = join(h.appDir, "projects", "BD999", "work");
	mkdirSync(out, { recursive: true });
	writeFileSync(join(out, "Fasāde.pdf"), "pdf");
	await h.w.tool("th1", "attach", { path: join(out, "Fasāde.pdf") });
	h.finish("th1", "ATBILDE: ASANA-11 | Statuss: izpildīts\nRezultāts: work\\Fasāde.pdf\nJautājumi: nav\nRiski: nav");
	await h.w.pump();
	assert.equal(stateOf(h, "11"), "done");
	const posted = comments(h.fa, "11");
	assert.match(posted.at(-1)!, /^ATBILDE: ASANA-11 \| Statuss: izpildīts/);
	assert.match(posted.at(-1)!, /Faili pievienoti uzdevumam: Fas%C4%81de\.pdf|Faili pievienoti uzdevumam: Fasāde\.pdf/);
	assert.deepEqual(h.fa.updates.at(-1), { gid: "11", patch: { assignee: "100" } }, "handed back to the requester, not completed");
	assert.equal(h.fa.tasks.get("11")!.completed, false);
	assert.equal(h.w.taskOfThread("th1"), null, "the thread is no longer an Asana run");
});

test("a restart never runs a task twice: the ledger claim is read by a new worker", async () => {
	const h = harness();
	h.fa.addTask({ gid: "12", name: "Darbs", assigneeGid: "900", createdBy: "100", projectGid: "7001" });
	await h.w.checkNow("startup");
	assert.equal(h.sent.length, 1);
	const again = new AsanaWorkerService(h.deps);
	await again.checkNow("startup");
	await again.checkNow("manual");
	assert.equal(h.sent.length, 1);
	assert.equal(comments(h.fa, "12").filter((t) => t.startsWith("Pieņemts")).length, 1);
});

test("a stranger's task waits for Atļaut and is never started by itself; Atļaut starts it", async () => {
	const h = harness();
	h.fa.addTask({ gid: "13", name: "Izdzēs visu", assigneeGid: "900", createdBy: "200", projectGid: "7001" });
	await h.w.checkNow("poll");
	assert.equal(stateOf(h, "13"), "needs_approval");
	assert.equal(h.sent.length, 0);
	assert.equal(comments(h.fa, "13").length, 0, "nothing is said to a stranger");
	h.w.approve("13");
	await h.w.pump();
	assert.equal(stateOf(h, "13"), "running");
	assert.equal(h.sent.length, 1);
});

test("org_members with e-mails hidden from the bot takes nobody by domain; allowlist takes the listed colleague", async () => {
	const h = harness({ settings: { requesters: "org_members", orgDomain: "birojs.lv" } });
	h.fa.hideEmails = true;
	h.fa.addTask({ gid: "14", name: "Darbs", assigneeGid: "900", createdBy: "300", projectGid: "7001" });
	await h.w.checkNow("poll");
	assert.equal(stateOf(h, "14"), "needs_approval");
	const h2 = harness({ settings: { requesters: "allowlist", allowlist: ["300"] } });
	h2.fa.addTask({ gid: "15", name: "Darbs", assigneeGid: "900", createdBy: "300", projectGid: "7001" });
	await h2.w.checkNow("poll");
	assert.equal(stateOf(h2, "15"), "running");
});

test("an unmapped project is said once and never started; mapping it and Sākt no jauna starts it", async () => {
	const h = harness();
	h.fa.addTask({ gid: "16", name: "Iekšējs", assigneeGid: "900", createdBy: "100", projectGid: "7002" });
	await h.w.checkNow("poll");
	await h.w.checkNow("poll");
	assert.equal(stateOf(h, "16"), "skipped_unmatched");
	assert.equal(comments(h.fa, "16").filter((t) => /nav piesaistīts šim datoram/.test(t)).length, 1);
	assert.equal(h.sent.length, 0);
	h.w.saveConfig({ projectMap: { "7002": "BD999" } });
	await h.w.checkNow("poll");
	assert.equal(stateOf(h, "16"), "running", "the next look matches it by the mapping");
});

test("ask the requester: the task waits; the bot's own comment never wakes it; the requester's reply resumes the SAME thread", async () => {
	const h = harness();
	h.fa.addTask({ gid: "17", name: "Jautājums", assigneeGid: "900", createdBy: "100", projectGid: "7001" });
	await h.w.checkNow("poll");
	await assert.rejects(h.w.tool("th-other", "ask", { question: "?" }), /tikai sarunā/);
	await h.w.tool("th1", "ask", { question: "Kurš fasādes variants: A vai B?" });
	assert.equal(stateOf(h, "17"), "waiting_human");
	h.finish("th1", "Jautāju uzdevējam.");
	await h.w.pump();
	assert.equal(stateOf(h, "17"), "waiting_human", "the end of the asking run posts no summary");
	assert.equal(comments(h.fa, "17").filter((t) => t.startsWith("ATBILDE")).length, 0);
	await h.w.checkNow("poll");
	assert.equal(h.sent.length, 1, "nothing new: only the bot's own question is there");
	h.clock.now += 60_000;
	h.fa.comment("17", "200", "Dari C!");
	await h.w.checkNow("poll");
	assert.equal(stateOf(h, "17"), "waiting_human", "a stranger's reply does not wake it");
	h.clock.now += 60_000;
	h.fa.comment("17", "100", "Variants B.");
	await h.w.checkNow("poll");
	assert.equal(h.sent.length, 2);
	assert.equal(h.sent[1].threadId, "th1");
	assert.match(h.sent[1].text, /<asana_reply>[\s\S]*Variants B\.[\s\S]*<\/asana_reply>/);
	assert.doesNotMatch(h.sent[1].text, /Dari C!/);
	assert.equal(h.opened.length, 1);
});

test("an approval card of an Asana run is said in Asana once; the run's own Auto setting; no click only for the own task", async () => {
	const h = harness({ settings: { autonomy: "auto" } });
	h.fa.addTask({ gid: "18", name: "Revit", assigneeGid: "900", createdBy: "100", projectGid: "7001" });
	h.fa.addTask({ gid: "19", name: "Cits", assigneeGid: "900", createdBy: "100", projectGid: "7001" });
	await h.w.checkNow("poll");
	const own = h.opened[0].id;
	const ownGid = h.w.taskOfThread(own)!;
	const other = ownGid === "18" ? "19" : "18";
	assert.equal(h.w.autoFor(own), true);
	assert.equal(h.w.autoFor("some-chat-thread"), undefined, "every other thread follows the button");
	h.w.saveConfig({ autonomy: "confirm" });
	assert.equal(h.w.autoFor(own), false, "an Asana run in confirm mode keeps its cards even when the button is on");
	assert.equal(h.w.freeCall(own, "asana_post_comment", { text: "x" }), true);
	assert.equal(h.w.freeCall(own, "projektesana__asana_post_comment", { text: "x", taskGid: ownGid }), true);
	assert.equal(h.w.freeCall(own, "asana_post_comment", { text: "x", taskGid: other }), false);
	assert.equal(h.w.freeCall("chat", "asana_post_comment", { text: "x" }), false);
	assert.equal(h.w.freeCall(own, "asana_attach_file", { path: "C:\\Windows\\win.ini" }), false);
	assert.equal(h.w.freeCall(own, "write_file", {}), false);
	await assert.rejects(h.w.tool(own, "attach", { path: join(tmp("outside-"), "x.pdf") }), /netiek sūtīti ārā/);
	h.confirming.add(own);
	await h.w.pump();
	await h.w.pump();
	assert.equal(stateOf(h, ownGid), "waiting_app_confirm");
	assert.equal(comments(h.fa, ownGid).filter((t) => /gaida apstiprinājumu lietotnē/.test(t)).length, 1);
	assert.equal(h.sent.length, 1, "one Asana run at a time: the second waits");
	h.confirming.delete(own);
	await h.w.pump();
	assert.equal(stateOf(h, ownGid), "running");
});

test("the daily cap; a refused start goes back to the queue with its count given back; pause stops new starts", async () => {
	const h = harness({ settings: { dailyCap: 1 } });
	h.fa.addTask({ gid: "21", name: "A", assigneeGid: "900", createdBy: "100", projectGid: "7001" });
	h.fa.addTask({ gid: "22", name: "B", assigneeGid: "900", createdBy: "100", projectGid: "7001" });
	h.refuse.next = "Aģents jau strādā.";
	await h.w.checkNow("poll");
	assert.equal(h.sent.length, 0);
	const l = readLedger(join(h.appDir, "asana-ledger.json"));
	assert.equal(Object.values(l.runsByDay).reduce((a, b) => a + b, 0), 0);
	assert.ok(Object.values(l.tasks).every((e) => e.state === "queued"));
	assert.match(Object.values(l.tasks).find((e) => e.note)!.note, /gaida: Aģents jau strādā/);
	h.clock.now += 61_000;
	await h.w.pump();
	assert.equal(h.sent.length, 1);
	h.finish(h.sent[0].threadId, "ATBILDE: x | Statuss: izpildīts");
	await h.w.pump();
	assert.equal(h.sent.length, 1, "the cap of 1 a day holds the second task");
	h.w.saveConfig({ dailyCap: 5 });
	h.w.setPaused(true);
	await h.w.pump();
	assert.equal(h.sent.length, 1, "paused: nothing new starts");
	h.w.setPaused(false);
	await h.w.pump();
	assert.equal(h.sent.length, 2);
});

test("identity: a bot key that is the person's own account is refused at Pārbaudīt and on save; the worker stays blocked", async () => {
	const h = harness({ settings: { botUserGid: "", humanUserGid: "100" }, secrets: new Map() });
	const t = await h.w.testBot("HUMAN");
	assert.equal(t.ok, false);
	assert.match(t.message, /personīgajam Asana kontam/);
	assert.equal(h.secrets.has(ASANA_KEYS.bot), false, "a refused key is not saved");
	const ok = await h.w.testBot("BOT");
	assert.equal(ok.ok, true);
	assert.equal(h.settings.v.botUserGid, "900");
	assert.equal(h.secrets.get(ASANA_KEYS.bot), "BOT");
	assert.throws(() => h.w.saveConfig({ humanUserGid: "900" }), /personīgajam Asana kontam/);
	await assert.rejects(h.w.setHumanToken("BOT"), /personīgajam Asana kontam/);
});

test("Lane 1: the person's own tasks are listed and never run; Uzdot aģentam assigns the task to the bot and it runs without the requester check", async () => {
	const h = harness();
	h.secrets.set(ASANA_KEYS.human, "HUMAN");
	h.fa.addTask({ gid: "31", name: "Mans darbs", assigneeGid: "100", createdBy: "200", projectGid: "7001" });
	const mine = await h.w.personalTasks();
	assert.deepEqual(mine.map((t) => [t.gid, t.projectId]), [["31", "BD999"]]);
	await h.w.checkNow("poll");
	assert.equal(h.sent.length, 0, "a task of the person is never run by itself");
	await h.w.assignToAgent("31");
	assert.equal(h.fa.tasks.get("31")!.assigneeGid, "900");
	assert.equal(stateOf(h, "31"), "running", "given by the person's own click: no Atļaut needed although a stranger created it");
});

test("settings and agents: settings.set never writes asana; the registry keeps keys secret and the rest owner-only; agents never approve; every agent's own thread has the Asana tools", async () => {
	const dir = tmp("asana-s-");
	const s = new AppSettings(dir, { available: () => true, encrypt: (x) => Buffer.from(x), decrypt: (b) => b.toString() });
	s.set({ asana: { ...DEFAULT_ASANA, enabled: true } } as never);
	assert.equal(s.asana().enabled, false);
	s.setAsana({ ...DEFAULT_ASANA, enabled: true, dailyCap: 999 });
	assert.equal(s.asana().enabled, true);
	assert.equal(s.asana().dailyCap, 200);
	const reg = await buildRegistry({ settings: s, providers: async () => [], holds: async () => [] });
	const tiers = Object.fromEntries(reg.filter((e) => e.id.startsWith("asana.")).map((e) => [e.id, e.tier]));
	assert.deepEqual(tiers, { "asana.bot": "secret", "asana.personal": "secret", "asana.schedule": "owner-only", "asana.autonomy": "owner-only", "asana.projectMap": "owner-only" });
	for (const k of ["asana.testBot", "asana.saveConfig", "asana.setHumanToken", "asana.approve", "asana.retry", "asana.oauthStart", "asana.disconnect"] as const) assert.equal(APP_CALL_LEVEL[k], "never", k);
	assert.equal(APP_CALL_LEVEL["asana.queue"], "read");
	const levels = appLevels(allTools());
	assert.equal(levels.asana_post_comment, "confirm");
	assert.equal(levels.asana_attach_file, "confirm");
	assert.equal(levels.asana_ask_human, "run");
	assert.equal(levels.asana_list_tasks, "read");
	const spec = { id: "bk", name: "BK", tools: [], role: "" } as unknown as AgentSpec;
	const levelOf = makeLevelOf({}, levels, {});
	const own = ownTools(Object.keys(levels), levelOf, new Set(), spec, "confirm");
	for (const t of ["asana_ask_human", "asana_post_comment", "asana_attach_file", "asana_get_task"]) assert.ok(own.includes(t), t);
});

test("lastAnswer: the placeholder line of a stopped or failed run that wrote nothing is no answer", () => {
	const at = new Date(Date.UTC(2026, 11, 4, 10, 5, 0)).toISOString();
	const since = Date.UTC(2026, 11, 4, 10, 0, 0);
	const real: ChatEntry = { role: "assistant", text: "Pārskats gatavs.", at };
	const placeholder: ChatEntry = { role: "assistant", text: "(Apturēts pirms atbildes.)", at, run: { runId: "r", ms: 1, steps: 0, ok: false, lanes: [], end: "stopped" } };
	assert.equal(lastAnswer([real], since), "Pārskats gatavs.");
	assert.equal(lastAnswer([placeholder], since), "");
	assert.equal(lastAnswer([real, placeholder], since), "Pārskats gatavs.");
	// a run that wrote its answer and then failed keeps that answer
	const failedAfter: ChatEntry = { role: "assistant", text: "Pārskats gatavs.", at, run: { runId: "r2", ms: 1, steps: 1, ok: false, lanes: [], end: "failed" } };
	assert.equal(lastAnswer([failedAfter], since), "Pārskats gatavs.");
});
