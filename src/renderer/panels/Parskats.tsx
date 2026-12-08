// Pārskats — Project Mission Control:
// 1. Slim header + real-data metric pills (no empty placeholder tiles or useless charts)
// 2. Project Plan & Progress at the top (blocked / active / next / proposed / collapsible completed)
// 3. Active Agents, Subagent lanes, Queue, Incidents & live Heartbeat ("is it stuck?")
// 4. Agent Interactions (mailbox) + Recent Runs (clickable to Log)
// 5. Collapsible Project Health, clean Facts table & changed Folders
import { useEffect, useMemo, useState } from "react";
import type { Task } from "../../core/model";
import type { ProjectDashboard } from "../../core/summary-types";
import { lanesOf, type Activity } from "../../shared/activity";
import { spanText, type LogRun } from "../../shared/agent-log";
import { heartbeatState } from "../../shared/log-view";
import type { Message, Topic } from "../../shared/message-types";
import { topicRows, type TopicRow } from "../../shared/a2a";
import type { AgentSpec } from "../../shared/agent-types";
import { useMailbox } from "../shell/useMailbox";
import { addStep, planProgress, tick, type PlanStep } from "../../shared/plan";
import { useActivity } from "../activity";
import { call, errText, on } from "../bridge";
import { commentSubject } from "../comment-subject";
import { factReview } from "../fact-review";
import { locale, tr, trDyn } from "../i18n";
import { whyText } from "../shell/Lane";
import { duration } from "../shell/RunCard";
import { Timeline } from "../shell/Timeline";
import { agentName, useThreads } from "../shell/useThreads";
import { ui, useProcess, useUi } from "../state";
import { Badge, Empty, Err, useLoad } from "../ui";
import { windows } from "../windows";
import { ProcessBlock } from "./ProcessBlock";
import { Profile } from "./Profile";

const newStepId = () => `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const clockHm = (iso: string) => {
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
};

interface SubLaneSummary {
	id: string;
	label: string;
	step: string;
	status: "running" | "ok" | "failed";
	startedAt: number;
	endedAt: number;
}

/** The helpers of a run for the live list: their status is the lane's own (its header line), not the newest step's (2.30 numbers every step). */
function summarizeSubLanes(lines: readonly Activity[]): SubLaneSummary[] {
	return lanesOf(lines).map((l) => {
		const own = lines.filter((a) => a.lane?.id === l.id);
		const times = own.map((a) => Date.parse(a.at) || Date.now());
		const last = l.steps[l.steps.length - 1];
		return { id: l.id, label: l.agent ? `${l.agent}: ${l.label}` : l.label, step: l.now ?? last?.text ?? "", status: l.status === "stopped" ? "failed" : l.status, startedAt: Math.min(...times), endedAt: Math.max(...times) };
	});
}

export function Parskats() {
	const [waiting, setWaiting] = useState(false);
	const { projectId } = useUi();
	const d = useLoad<ProjectDashboard | null>(() => (projectId ? call("projects.dashboard", projectId) : Promise.resolve(null)), [projectId]);
	const plan = useLoad(() => (projectId ? call("plan.get", projectId) : Promise.resolve(null)), [projectId]);
	const todos = useLoad(() => (projectId ? call("todos.list", projectId) : Promise.resolve([] as Task[])), [projectId]);
	const mailbox = useLoad<{ topics: Topic[]; messages: Message[] }>(
		() => (projectId ? call("mailbox.list", projectId) : Promise.resolve({ topics: [], messages: [] })),
		[projectId],
	);
	// the exchange limit a topic's count is shown against (the mailbox itself is read above, with this page's own reloads)
	const limit = useMailbox(projectId).exchanges;
	const [runs, setRuns] = useState<LogRun[]>([]);
	const [err, setErr] = useState<string | null>(null);
	const [allFacts, setAllFacts] = useState(false);
	const [scanning, setScanning] = useState(false);
	const [showDone, setShowDone] = useState(false);
	const [addingStep, setAddingStep] = useState(false);
	const [stepDraft, setStepDraft] = useState("");
	const [now, setNow] = useState(() => Date.now());

	const T = useThreads(projectId);
	const acts = useActivity();
	const proc = useProcess(projectId);

	useEffect(() => {
		if (!projectId) {
			setRuns([]);
			return;
		}
		let live = true;
		call("agentlog.runs", projectId)
			.then((r) => live && setRuns(r))
			.catch(() => undefined);
		const offLog = on("agentlog.entry", ({ run }) => {
			if (run.projectId !== projectId) return;
			setRuns((list) => {
				const i = list.findIndex((x) => x.runId === run.runId);
				if (i < 0) return [run, ...list].sort((a, b) => b.startedAt - a.startedAt);
				const next = list.slice();
				next[i] = run;
				return next;
			});
		});
		const offQueue = on("queue.changed", () => mailbox.reload());
		const offThread = on("threads.changed", (ev) => {
			if (ev.projectId === projectId) mailbox.reload();
		});
		return () => {
			live = false;
			offLog();
			offQueue();
			offThread();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [projectId]);

	const runningHere = useMemo(() => T.queue.running.filter((r) => r.projectId === projectId), [T.queue.running, projectId]);
	const queuedHere = useMemo(() => T.queue.queued.filter((q) => q.state === "queued" && q.projectId === projectId), [T.queue.queued, projectId]);
	const incidentsHere = useMemo(
		() => T.waiting.filter((w): w is Extract<(typeof T.waiting)[number], { kind: "incident" }> => w.kind === "incident" && w.projectId === projectId),
		[T.waiting, projectId],
	);
	const confirmsHere = useMemo(
		() => T.waiting.filter((w): w is Extract<(typeof T.waiting)[number], { kind: "confirm" }> => w.kind === "confirm" && w.projectId === projectId),
		[T.waiting, projectId],
	);

	useEffect(() => {
		if (runningHere.length === 0) return;
		setNow(Date.now());
		const t = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(t);
	}, [runningHere.length]);

	if (!projectId) return <Empty title={tr("nav projekta")}>{tr("Atver vai pievieno projektu (augšā: projekta nosaukums).")}</Empty>;
	if (d.error) return <Err error={d.error} />;
	const x = d.data;
	if (!x) return <div className="dim small" style={{ padding: 12 }}>{tr("lasa projektu…")}</div>;

	const scan = () => {
		setScanning(true);
		setErr(null);
		call("projects.scan", projectId)
			.then(() => ui.bump())
			.catch((e) => setErr(errText(e)))
			.finally(() => setScanning(false));
	};
	const toAgent = (i: number) => {
		const row = x.todo[i];
		call("todos.add", projectId, { title: row.task.title, note: row.task.note })
			.then(() => (ui.focusAdd({ kind: "text", id: `todo:${i}:${row.text.slice(0, 20)}`, label: `jāizdara: ${row.text}`, data: { open: row.open } }), ui.bump()))
			.catch((e) => setErr(errText(e)));
	};

	const steps = plan.data?.steps ?? [];
	const prog = planProgress(steps);
	const blockedSteps = steps.filter((s) => s.state === "blocked");
	const activeSteps = [...blockedSteps, ...steps.filter((s) => s.state === "doing"), ...steps.filter((s) => s.state === "todo")];
	const doneSteps = steps.filter((s) => s.state === "done");
	const proposedTodos = (todos.data ?? []).filter((t) => t.state === "proposed");

	const savePlan = (next: PlanStep[]) => {
		setErr(null);
		call("plan.set", projectId, next)
			.then(() => plan.reload())
			.catch((e) => setErr(errText(e)));
	};
	const addPlanStep = () => {
		if (stepDraft.trim().length < 2) return;
		savePlan(addStep(steps, stepDraft, newStepId()));
		setStepDraft("");
		setAddingStep(false);
	};

	const proposals = x.facts.filter((f) => f.state === "proposed");
	const visibleTiles = x.tiles.filter((t) => !(t.tone === "dim" && (t.id === "delivery" || t.id === "deadline" || t.id === "coordination")));
	const hasTimeline = x.timeline.stages.some((s) => s.marks.length > 0 || s.bars.length > 0);

	// the mailbox by topic, the one that moved last first: who talks to whom, how many exchanges of the limit, open / agreed / passed up
	const allTopics = topicRows(mailbox.data?.topics ?? [], mailbox.data?.messages ?? []);
	const topics = allTopics.slice(0, 12);
	const recentRuns = runs.slice(0, 8);
	const changedFolders = x.folders.filter((f) => (f.changed ?? 0) > 0).length;
	const activeFolders = x.folders.filter((f) => f.files > 0 || (f.changed ?? 0) > 0);
	const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;

	return (
		<div className="pane fill parskats">
			{err && <div className="err">{err}</div>}
			<div className="row ps-head">
				<b style={{ fontSize: 15 }}>{x.id}</b>
				<span className="grow ps-name">{x.name}</span>
				{x.stage && <Badge tone="info">{x.stage}</Badge>}
				{x.missing && <Badge tone="bad">{tr("mape nav pieejama")}</Badge>}
				<span className="dim small">{x.lastScan ? tr("nolasīts {v}", { v: new Date(x.lastScan).toLocaleString(locale()) }) : tr("vēl nav nolasīts")}</span>
				<button className="primary small" disabled={x.missing || scanning} onClick={scan}>
					{scanning ? tr("Nolasa…") : tr("Skenēt")}
				</button>
			</div>

			{(visibleTiles.length > 0 || proposals.length > 0) && (
				<div className="ps-metrics">
					{visibleTiles.map((t) => (
						<button key={t.id} className={`ps-metric ${t.tone}`} onClick={() => windows.go(t.open.panel, t.open.filter)} title={t.sub ? `${trDyn(t.title)} — ${trDyn(t.sub)}` : trDyn(t.title)}>
							<span className="dim">{trDyn(t.title)}:</span>
							<b>{trDyn(t.value)}</b>
							{t.sub && <span className="dim small">({trDyn(t.sub)})</span>}
						</button>
					))}
					{proposals.length > 0 && (
						<button className="ps-metric warn" onClick={() => proposals[0].factId && factReview.start(projectId, proposals[0].factId)}>
							<span className="dim">{tr("Fakti")}:</span>
							<b>{tr("{v} gaida", { v: proposals.length })}</b>
						</button>
					)}
				</div>
			)}

			{proc?.mode === "process" && <ProcessBlock projectId={projectId} />}
			{hasTimeline && <Timeline t={x.timeline} />}

			{/* Zone 1: Project Plan & Progress */}
			<section className="ps-card ps-plan">
				<div className="ps-card-head">
					<b>{tr("Projekta plāns")}</b>
					{prog.total > 0 && <span className="dim small mono">{prog.done}/{prog.total}</span>}
					{blockedSteps.length > 0 && <Badge tone="bad">{tr("{n} bloķēti", { n: blockedSteps.length })}</Badge>}
					{proposedTodos.length > 0 && <Badge tone="warn">{tr("{length} gaida", { length: proposedTodos.length })}</Badge>}
					<span className="grow" />
					{prog.total > 0 && (
						<div className="ps-plan-bar" title={`${pct}%`}>
							<div style={{ width: `${pct}%` }} />
						</div>
					)}
					<button className="ghost small" onClick={() => setAddingStep((v) => !v)} title={tr("Pievienot uzdevumu")}>
						+
					</button>
				</div>

				{addingStep && (
					<div className="row ps-plan-add">
						<input
							autoFocus
							className="grow"
							placeholder={tr("jauns solis…")}
							value={stepDraft}
							onChange={(e) => setStepDraft(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") addPlanStep();
								if (e.key === "Escape") setAddingStep(false);
							}}
						/>
						<button className="small primary" disabled={stepDraft.trim().length < 2} onClick={addPlanStep}>{tr("Saglabāt")}</button>
					</div>
				)}

				{proposedTodos.map((t) => (
					<div key={t.id} className="ps-plan-row proposed">
						<Badge tone="warn">{tr("piedāvājums")}</Badge>
						<span className="grow" title={t.note}>{t.title}{t.due ? ` · ${t.due}` : ""}</span>
						<button className="small primary" onClick={() => call("todos.update", projectId, t.id, { state: "open" }).then(() => todos.reload()).catch((e) => setErr(errText(e)))}>
							{tr("Pieņemt")}
						</button>
						<button className="small ghost" onClick={() => call("todos.remove", projectId, t.id).then(() => todos.reload()).catch((e) => setErr(errText(e)))}>
							{tr("Noraidīt")}
						</button>
					</div>
				))}

				{activeSteps.length === 0 && doneSteps.length === 0 && proposedTodos.length === 0 ? (
					<div className="dim small">{tr("Plāna vēl nav. Aģents to uzrakstīs daudzsoļu darbam; vari rakstīt arī pats.")}</div>
				) : (
					<div className="ps-plan-list">
						{activeSteps.map((s) => (
							<div key={s.id} className={`ps-plan-row st-${s.state}`}>
								<input type="checkbox" checked={false} onChange={() => savePlan(tick(steps, s.id))} aria-label={s.text} />
								<span className="ps-plan-dot" aria-hidden>{s.state === "blocked" ? "!" : s.state === "doing" ? "●" : "○"}</span>
								<span className="grow ps-plan-text">{s.text}</span>
								<span className="dim small">{s.state === "blocked" ? tr("bloķēts") : s.state === "doing" ? tr("darbā") : ""}</span>
							</div>
						))}
						{doneSteps.length > 0 && (
							<div className="ps-plan-done">
								<button className="ghost small" onClick={() => setShowDone((v) => !v)}>
									{showDone ? "▾" : "▸"} {tr("Pabeigti ({v})", { v: doneSteps.length })}
								</button>
								{showDone &&
									doneSteps.map((s) => (
										<div key={s.id} className="ps-plan-row st-done">
											<input type="checkbox" checked onChange={() => savePlan(tick(steps, s.id))} aria-label={s.text} />
											<span className="grow ps-plan-text">{s.text}</span>
										</div>
									))}
							</div>
						)}
					</div>
				)}
			</section>

			{/* Zone 2: Live Agents, Subagents, Queue & Incidents */}
			<section className="ps-card ps-live">
				<div className="ps-card-head">
					<b>{tr("Aktīvais darbs")}</b>
					<span className="dim small">
						{runningHere.length > 0
							? tr("{n} strādā", { n: runningHere.length })
							: queuedHere.length > 0
								? tr("{n} gaida rindā", { n: queuedHere.length })
								: tr("brīvs")}
					</span>
					{incidentsHere.length > 0 && <Badge tone="bad">{tr("{n} incidenti", { n: incidentsHere.length })}</Badge>}
					{confirmsHere.length > 0 && <Badge tone="warn">{tr("{n} gaida apstiprinājumu", { n: confirmsHere.length })}</Badge>}
				</div>

				{runningHere.length === 0 && queuedHere.length === 0 && incidentsHere.length === 0 && confirmsHere.length === 0 ? (
					<div className="dim small">{tr("Visi aģenti šobrīd brīvi.")}</div>
				) : (
					<div className="ps-live-list">
						{runningHere.map((r) => {
							const runActs = acts.filter((a) => a.run === r.runId);
							const logRun = runs.find((xRun) => xRun.runId === r.runId);
							const laneItem = T.lanes.find((l) => l.threadId === r.threadId);
							const lastAct = runActs[runActs.length - 1];
							const startedAt = runActs[0] ? Date.parse(runActs[0].at) : logRun?.startedAt ?? now;
							const lastEventAt = lastAct ? Date.parse(lastAct.at) : startedAt;
							const hb = heartbeatState(lastEventAt, now);
							const subLanes = summarizeSubLanes(runActs);
							const curStep = r.waitingConfirm ? tr("gaida apstiprinājumu") : laneItem?.step ?? lastAct?.text ?? tr("strādā…");
							return (
								<div key={r.runId} className={`ps-live-block hb-${hb.level}`}>
									<div className="ps-live-row">
										<span className="pulse" />
										<b>{agentName(r.agent, T.specs)}</b>
										{logRun?.model && <span className="dim small mono">{logRun.model}</span>}
										<span className="grow ps-live-step">{curStep}</span>
										<span className="dim small mono">{duration(now - startedAt)}</span>
										<span className={`run-hb ${hb.level}`}>
											{hb.level === "ok"
												? tr("aktīvs {t}", { t: spanText(hb.quietMs) })
												: hb.level === "warn"
													? tr("klusums {t}", { t: spanText(hb.quietMs) })
													: tr("klusums {t} · 5m", { t: spanText(hb.quietMs) })}
										</span>
										<button className="small ghost" onClick={() => T.select(r.threadId)}>{tr("Saruna")}</button>
										<button className="small ghost" onClick={() => windows.openLog(r.runId)}>{tr("Žurnāls")}</button>
										<button className="small" onClick={() => void call("threads.stop", r.threadId)}>{tr("Apturēt")}</button>
									</div>
									{subLanes.length > 0 && (
										<div className="ps-sub-lanes">
											{subLanes.map((sl) => (
												<div key={sl.id} className={`ps-sub-lane st-${sl.status}`}>
													<span>{sl.status === "running" ? "↳" : sl.status === "failed" ? "✗" : "✓"}</span>
													<b>{sl.label}</b>
													<span className="grow ps-live-step dim">{sl.step}</span>
													<span className="dim small mono">{spanText((sl.status === "running" ? now : sl.endedAt) - sl.startedAt)}</span>
												</div>
											))}
										</div>
									)}
								</div>
							);
						})}

						{queuedHere.map((q) => (
							<div key={q.id} className="ps-live-row queued">
								<span className="dim">◷</span>
								<b>{agentName(q.agent, T.specs)}</b>
								<span className="grow dim small">{whyText(T.queue.why?.[q.id] ?? null)}</span>
								<button className="small ghost" onClick={() => T.select(q.threadId)}>{tr("Saruna")}</button>
							</div>
						))}

						{confirmsHere.map((c) => (
							<div key={c.id} className="ps-live-row confirm-item">
								<Badge tone="warn">{agentName(c.agent, T.specs)}</Badge>
								<span className="grow ps-live-step">{c.tool}: {c.batch.split("\n")[0]}</span>
								<button className="small primary" onClick={() => void T.confirm(c.id, true)}>{tr("Atļaut")}</button>
								<button className="small" onClick={() => void T.confirm(c.id, false)}>{tr("Noraidīt")}</button>
							</div>
						))}

						{incidentsHere.map((inc) => (
							<div key={inc.id} className="ps-live-row incident">
								<span className="bad-mark">✗</span>
								<b>{agentName(inc.agent, T.specs)}</b>
								<span className="grow ps-live-step">{inc.detail || inc.request}</span>
								{inc.mayRetry && (
									<button className="small primary" onClick={() => void call("incidents.retry", inc.id)}>{tr("Atkārtot")}</button>
								)}
								{inc.agent !== "bpv" && (
									<button className="small" onClick={() => void call("incidents.ask", inc.id).then((r) => T.select(r.threadId))}>{tr("Pajautāt BPV")}</button>
								)}
								<button className="small ghost" onClick={() => void call("incidents.dismiss", inc.id)}>{tr("Noņemt")}</button>
							</div>
						))}
					</div>
				)}
			</section>

			{/* Zone 3: Agent Interactions + Recent Runs */}
			<div className="ps-cols">
				<section className="ps-card">
					<div className="ps-card-head">
						<b>{tr("Aģentu saziņa")}</b>
						<span className="dim small" title={allTopics.length > topics.length ? tr("Rādīti {n} jaunākie no {all}", { n: topics.length, all: allTopics.length }) : undefined}>
							{allTopics.length}
						</span>
					</div>
					{topics.length === 0 ? (
						<div className="dim small">{tr("Aģenti šajā projektā vēl nav sūtījuši viens otram ziņas.")}</div>
					) : (
						<div className="ps-list">
							{topics.map((r) => (
								<TopicLine key={r.topic.id} row={r} limit={limit} specs={T.specs} onOpen={T.select} />
							))}
						</div>
					)}
				</section>

				<section className="ps-card">
					<div className="ps-card-head">
						<b>{tr("Pēdējie gājieni")}</b>
						<span className="dim small">{runs.length}</span>
					</div>
					{recentRuns.length === 0 ? (
						<div className="dim small">{tr("Nav neviena gājiena žurnāla.")}</div>
					) : (
						<div className="ps-list">
							{recentRuns.map((r) => (
								<button key={r.runId} className="ps-run-row" onClick={() => windows.openLog(r.runId)} title={r.title}>
									<span className={`alog-dot st-${r.status}`} />
									<b>{agentName(r.agent, T.specs)}</b>
									<span className="dim small mono">{clockHm(new Date(r.startedAt).toISOString())}</span>
									<span className="grow ps-run-title">{r.title || "—"}</span>
									<span className="dim small mono">{tr("{t} rīki", { t: r.tools })}</span>
									{r.errors > 0 && <span className="bad-mark small">{r.errors}✗</span>}
									<span className="dim small mono">{spanText((r.endedAt ?? now) - r.startedAt)}</span>
								</button>
							))}
						</div>
					)}
				</section>
			</div>

			{/* Zone 4: Collapsible Project Health, Clean Facts Table & Folders */}
			<details className="ps-card ps-health">
				<summary className="ps-card-head ps-health-sum">
					<b>{tr("Projekta stāvoklis un fakti")}</b>
					<span className="dim small">
						{tr("{todo} jāizdara · {facts} fakti gaida · {folders} mainītas mapes", {
							todo: x.todo.length,
							facts: proposals.length,
							folders: changedFolders,
						})}
					</span>
				</summary>
				<div className="ps-cols ps-health-body">
					<section>
						<div className="section-title">{tr("Jāizdara")}</div>
						{x.todo.length === 0 ? (
							<div className="dim small">{tr("Nekā steidzama: nav kavētu termiņu, atvērtu kļūdu vai nenolasītu mapju.")}</div>
						) : (
							x.todo.map((r, i) => (
								<div key={i} className="ps-todo">
									<Badge tone={r.level === "bad" ? "bad" : "warn"}>{r.level === "bad" ? tr("steidzami") : tr("drīz")}</Badge>
									<span className="grow click" onClick={() => windows.go(r.open.panel, r.open.filter)}>
										{r.text}
									</span>
									<button className="small ghost" title={tr("Kļūst par uzdevumu un nonāk aģenta Fokusā")} onClick={() => toAgent(i)}>
										{tr("→ aģentam")}
									</button>
								</div>
							))
						)}

						<div className="section-title" style={{ marginTop: 10 }}>{tr("Mapes")}</div>
						{activeFolders.length === 0 ? (
							<div className="dim small">{tr("no data: projekts vēl nav nolasīts.")}</div>
						) : (
							activeFolders.map((f) => (
								<div key={f.key} className="ps-folder click" onClick={() => windows.go("faili")}>
									<span className="mono small dim">{f.key}</span>
									<span className="grow">{f.name}</span>
									<span className="small" title={tr("faili")}>{f.files}</span>
									<span className="small dim" title={tr("modeļi (IFC, RVT)")}>{f.models ? tr("{n} mod.", { n: f.models }) : ""}</span>
									<span className={`small ${f.changed ? "" : "dim"}`} title={tr("mainīti pēdējās 30 dienās")}>{f.changed ? tr("{n} mainīti", { n: f.changed }) : ""}</span>
								</div>
							))
						)}
						<div style={{ marginTop: 6 }}>
							<button className="small ghost" onClick={() => windows.go("versijas")}>{tr("Visas versijas")}</button>
						</div>
					</section>

					<section>
						<div className="section-title">
							{tr("Fakti")} {proposals.length > 0 && <Badge tone="warn">{tr("{v} gaida", { v: proposals.length })}</Badge>}
							{proposals.length > 0 && (
								<button className={`small ${waiting ? "primary" : "ghost"}`} onClick={() => setWaiting(!waiting)} title={tr("Rādīt tikai faktus, kas gaida tavu apstiprinājumu")}>
									{waiting ? tr("rādīt visus") : tr("tikai gaidošie")}
								</button>
							)}
						</div>
						<div className="ps-facts-tbl">
							{x.facts
								.filter((f) => !waiting || f.state === "proposed")
								.map((f) => (
									<div
										key={f.key}
										className={`ps-fact-row ${f.state}`}
										title={f.value ?? tr("nav datu")}
										onClick={() =>
											f.state === "proposed" && f.factId
												? factReview.start(projectId, f.factId)
												: commentSubject.pick({ thing: "fact", key: `profile.${f.key}` }, `fakts: ${f.label}`)
										}
									>
										<span className="dim small ps-fact-k">{f.label}</span>
										<span className="ps-fact-v">
											{f.state === "confirmed" ? <span className="ok-mark">✓ </span> : f.state === "proposed" ? <span className="ps-prop-dot">● </span> : null}
											{f.value ?? <span className="dim">—</span>}
										</span>
									</div>
								))}
						</div>
						<div className="row" style={{ marginTop: 6 }}>
							{proposals.length > 0 && (
								<button className="small primary" title={tr("Avota dokuments atveras pie citāta; Enter apstiprina, Del noraida, bultiņas pāriet")} onClick={() => factReview.start(projectId)}>
									{tr("Pārskatīt {v} priekšlikumus", { v: proposals.length })}
								</button>
							)}
							<button className="small ghost" onClick={() => setAllFacts(!allFacts)}>
								{allFacts ? tr("Slēpt faktu tabulu") : tr("Visi fakti ar avotiem")}
							</button>
						</div>
					</section>
				</div>
				{allFacts && <Profile projectId={projectId} />}
			</details>
		</div>
	);
}

const TOPIC_STATE: Record<Topic["state"], [string, () => string]> = { open: ["info", () => tr("atvērts")], agreed: ["ok", () => tr("vienošanās")], "passed-up": ["warn", () => tr("nodots tālāk")] };
const KIND_SHORT: Record<Message["kind"], () => string> = { task: () => tr("uzdevums"), ask: () => tr("jautājums"), reply: () => tr("atbilde") };

/** One topic between two agents: who, how far (the most one side sent, of the limit), its state; open it for every message with a way into either thread. */
function TopicLine({ row, limit, specs, onOpen }: { row: TopicRow; limit: number; specs: readonly AgentSpec[]; onOpen: (threadId: string) => void }) {
	const [a, b] = row.topic.parties;
	const most = Math.max(0, ...Object.values(row.byParty));
	const [cls, word] = TOPIC_STATE[row.topic.state];
	const threadOf = (agent: string) => {
		for (let i = row.messages.length - 1; i >= 0; i--) {
			const m = row.messages[i]!;
			if (m.from === agent) return m.fromThread;
			if (m.to === agent) return m.toThread;
		}
		return null;
	};
	return (
		<details className="ps-topic">
			<summary className="ps-mail-row">
				<span className="dim small mono">{clockHm(row.last)}</span>
				<b className="ps-mail-dir">
					{agentName(a, specs)} ↔ {agentName(b, specs)}
				</b>
				<span className="grow ps-mail-text" title={row.topic.title}>
					{row.topic.title}
				</span>
				<span className="badge dim" title={tr("Ziņas par šo tematu no vienas puses pret atļauto skaitu")}>
					{most}/{limit}
				</span>
				<span className={`badge ${cls}`}>{word()}</span>
			</summary>
			<div className="ps-topic-body">
				{row.messages.map((m) => (
					<button key={m.id} className="ps-topic-msg" onClick={() => onOpen(m.toThread)} title={m.text}>
						<span className="dim small mono">{clockHm(m.at)}</span>
						<span className="small">
							{agentName(m.from, specs)} → {agentName(m.to, specs)}
						</span>
						<span className="badge dim">{KIND_SHORT[m.kind]()}</span>
						<span className="grow ps-mail-text small">{m.task?.goal ?? m.text}</span>
					</button>
				))}
				<div className="row">
					{[a, b].map((x) => {
						const t = threadOf(x);
						return t ? (
							<button key={x} className="small ghost" onClick={() => onOpen(t)}>
								{tr("Atvērt: {name}", { name: agentName(x, specs) })} ↗
							</button>
						) : null;
					})}
					{row.topic.noteId && (
						<button className="small ghost" onClick={() => windows.open("atmina")} title={row.topic.noteId}>
							{tr("Lēmums Atmiņā")} ↗
						</button>
					)}
				</div>
			</div>
		</details>
	);
}
