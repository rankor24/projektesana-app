// 37.0 Chat quality of life (2.37.0): an agent's question card (`ask_user`) parks its run like an approval card and gets the user's answer back as the tool's result;
// Auto mode never answers it, Stop and the run's end close it unanswered. "Citēt" puts selected chat text in front of a message as blockquotes and reads them back.
// Invented data only.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { askUserTool } from "../src/agent/ask-user.ts";
import { Coordinator } from "../src/agent/coordinator.ts";
import { Holds } from "../src/core/holds.ts";
import { IncidentStore } from "../src/core/incidents.ts";
import { ThreadStore } from "../src/core/threads.ts";
import { QUESTION_DISMISSED, QUESTION_STOPPED, cleanAnswers, formatQuestionAnswers, parseAskQuestions, type AskQuestion } from "../src/shared/ask-question.ts";
import { DEFAULT_DEPARTMENTS } from "../src/shared/departments.ts";
import { needsByProject } from "../src/shared/project-cards.ts";
import { splitQuotes, withQuotes } from "../src/shared/quote.ts";
import { DEFAULT_SETTINGS, type Settings } from "../src/shared/types.ts";
import { tmp } from "./helpers.ts";

const Q: AskQuestion[] = [{ question: "Kuras platības rādīt eksplikācijā?", header: "Platības", options: [{ label: "Kadastra lietas" }, { label: "Modeļa" }], recommended: 0 }];

test("37.0 parseAskQuestions: model input is capped, duplicate labels and empty questions dropped, a bad recommendation ignored", () => {
	const qs = parseAskQuestions({
		questions: [
			{ question: "  A?  ", options: ["x", { label: "x" }, { label: "y", description: "d" }], recommended: 1, multiSelect: true },
			{ question: "" },
			{ question: "B?", options: [{ label: "z" }], recommended: 5 },
			"not a question",
		],
	});
	assert.deepEqual(qs, [
		{ question: "A?", multiSelect: true, options: [{ label: "x" }, { label: "y", description: "d" }], recommended: 1 },
		{ question: "B?", options: [{ label: "z" }] },
	]);
	assert.equal(parseAskQuestions({ questions: [] }), null);
	assert.equal(parseAskQuestions({ questions: Array.from({ length: 9 }, (_, i) => ({ question: `Q${i}` })) })?.length, 4);
});

test("37.0 the answer text names each question beside what was picked or written; unanswered questions are left out", () => {
	const two: AskQuestion[] = [...Q, { question: "Atzīmes?", options: [] }];
	assert.equal(formatQuestionAnswers(two, [["Kadastra lietas"], []]), "Lietotājs atbildēja uz taviem jautājumiem.\n\nJ: Kuras platības rādīt eksplikācijā?\nA: Kadastra lietas");
	assert.equal(formatQuestionAnswers(two, [[], ["  "]]), "");
	assert.deepEqual(cleanAnswers(two, [["a", 3, " b "], "x", ["c"]]), [["a", "b"], []]);
});

function rig(settings: Partial<Settings>, onMeta: (m: { byUser?: boolean }) => void = () => undefined) {
	const dir = tmp("ask-");
	const stores = new Map<string | null, ThreadStore>();
	const threads = (p: string | null) => stores.get(p) ?? (stores.set(p, new ThreadStore(join(dir, `threads-${p ?? "_"}`))), stores.get(p)!);
	const cfg = { ...DEFAULT_SETTINGS, ...settings };
	const got: { offered: boolean; answer: string[][] | null | undefined } = { offered: false, answer: undefined };
	let done!: () => void;
	const finished = new Promise<void>((r) => (done = r));
	// a run that asks the user one question when it may, and ends with the answer
	const runner = {
		run: async (i: { question?: (q: AskQuestion[]) => Promise<string[][] | null>; emit: (e: { type: "done"; text: string }) => void }) => {
			got.offered = !!i.question;
			got.answer = i.question ? await i.question(Q) : undefined;
			i.emit({ type: "done", text: "gatavs" });
			done();
			return { ok: true, answer: JSON.stringify(got.answer), confirmedBatches: 0 };
		},
	};
	const c = new Coordinator({ runner: runner as never, threads, settings: () => cfg, emit: (_id, _e, m) => onMeta(m), queueFile: join(dir, "queue.json"), holds: new Holds(), incidents: new IncidentStore(), departments: () => DEFAULT_DEPARTMENTS });
	const open = () => threads("P1").create({ projectId: "P1", agent: "lead", title: "Saruna", startedBy: "user" });
	const send = (id: string) => c.start({ threadId: id, projectId: "P1", text: "darbs", focus: [], cause: { by: "user" } });
	return { c, open, send, got, finished, cfg };
}

test("37.0 coordinator: the question waits in Gaida tevi, counts as a project question, Auto mode leaves it, and the answer reaches the run", async () => {
	const metas: { byUser?: boolean }[] = [];
	const r = rig({ autoApprove: true }, (m) => void metas.push(m));
	await r.send(r.open().id);
	assert.equal(r.got.offered, true, "a conversation the user started may ask");
	const w = r.c.waiting();
	assert.equal(w.length, 1);
	assert.equal(w[0].kind, "ask");
	assert.equal(needsByProject(w).get("P1")?.question, 1);
	r.c.approveWaiting();
	assert.equal(r.c.waiting().length, 1, "Auto mode never answers a question");
	const id = (w[0] as { id: string }).id;
	r.c.answerAsk(id, [["Kadastra lietas", "ar piezīmi"]]);
	await r.finished;
	assert.deepEqual(r.got.answer, [["Kadastra lietas", "ar piezīmi"]]);
	assert.deepEqual(r.c.waiting(), []);
	assert.ok(metas.some((m) => m.byUser), "the user's own run is stamped for the desktop notice");
	assert.throws(() => r.c.answerAsk(id, [["x"]]), /vairs negaida/);
});

test("37.0 coordinator: closing the card or an empty answer gives the run no answer; Stop closes it too", async () => {
	const closed = rig({});
	await closed.send(closed.open().id);
	closed.c.answerAsk((closed.c.waiting()[0] as { id: string }).id, [["  "]]);
	await closed.finished;
	assert.equal(closed.got.answer, null);

	const stopped = rig({});
	await stopped.send(stopped.open().id);
	assert.equal(stopped.c.waiting().length, 1);
	stopped.c.stopAll();
	await stopped.finished;
	assert.deepEqual(stopped.c.waiting(), []);
	assert.equal(stopped.got.answer, null);
});

test("37.0 coordinator: a run the app starts for the user (a routine, an Asana task) may not ask, and is not stamped as the user's own", async () => {
	const metas: { byUser?: boolean }[] = [];
	const r = rig({}, (m) => void metas.push(m));
	const c = r.c;
	const t = r.open();
	await c.start({ threadId: t.id, projectId: "P1", text: "rutīna", focus: [], cause: { by: "app" } });
	await r.finished;
	assert.equal(r.got.offered, false);
	assert.deepEqual(c.waiting(), []);
	assert.ok(metas.length > 0 && metas.every((m) => !m.byUser));
});

test("37.0 ask_user tool: answers come back as text; a closed card says so, a stopped run says it was stopped", async () => {
	const text = async (answer: string[][] | null, stopped = false) => {
		const t = askUserTool(async () => answer, () => stopped);
		const r = (await t.execute("t1", { questions: Q } as never, undefined as never)) as { content: { text: string }[] };
		return r.content[0].text;
	};
	assert.match(await text([["Modeļa"]]), /A: Modeļa/);
	assert.equal(await text(null), QUESTION_DISMISSED);
	assert.equal(await text(null, true), QUESTION_STOPPED);
	const bad = (await askUserTool(async () => null, () => false).execute("t2", { questions: [{ question: " " }] } as never, undefined as never)) as { isError?: boolean };
	assert.equal(bad.isError, true);
});

test("37.0 quotes: sent as blockquotes after a routing @agent, read back as quote cards with the user's own words after them", () => {
	const sent = withQuotes("@ar Kāpēc tā?", ["Iesaku lietas platības,\n\nUR-1-01 piezīme 4", "  «1a»  "]);
	assert.equal(sent, "@ar > Iesaku lietas platības,\n>\n> UR-1-01 piezīme 4\n\n> «1a»\n\nKāpēc tā?");
	assert.deepEqual(splitQuotes(sent), { head: "@ar ", quotes: ["Iesaku lietas platības,\n\nUR-1-01 piezīme 4", "«1a»"], rest: "Kāpēc tā?" });
	assert.equal(withQuotes("bez citāta", []), "bez citāta");
	assert.deepEqual(splitQuotes("Teksts\n> nav citāts sākumā"), { head: "", quotes: [], rest: "Teksts\n> nav citāts sākumā" });
	assert.deepEqual(splitQuotes(withQuotes("", ["tikai citāts"])), { head: "", quotes: ["tikai citāts"], rest: "" });
});
