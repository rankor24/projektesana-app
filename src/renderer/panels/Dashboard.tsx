// Projekti as a dashboard (task 8.4; decision 8: Projekti and Pārskats are one thing). On top, what needs the user today
// across all projects, worst first; below, one card per project: stage, next delivery, open findings, closest clock, last
// scan. Every number comes from the project's own stores through projects.summaries — nothing is kept twice.
// 2.33.0 (several projects at once, Boris 2026-12-03): each card also says what waits for the user in it, which agents work
// or wait in the queue there, when the user last opened it and an agent last worked in it, and which files changed lately.
// Cards that wait for the user come first; inside each group the order is by BD number.
import { useEffect, useState } from "react";
import type { ProjectRow } from "../../shared/api";
import type { AgentSpec } from "../../shared/agent-types";
import type { QueueView, WaitingItem } from "../../shared/thread-types";
import type { AttentionItem, ProjectSummary } from "../../core/summary-types";
import { attentionAcross } from "../../shared/dashboard";
import { agoOf, latest, needsByProject, needsTotal, sortCards, type NeedsYou } from "../../shared/project-cards";
import { useActivity } from "../activity";
import { call, on } from "../bridge";
import { duration } from "../shell/RunCard";
import { agentName, openThread as openChat } from "../shell/useThreads";
import { ui } from "../state";
import { Badge } from "../ui";
import { windows } from "../windows";
import { locale, tr } from "../i18n";

const when = (days: number) => (days < 0 ? tr("kavējas {days} d.", { days: -days }) : days === 0 ? tr("šodien") : tr("pēc {days} d.", { days }));

function agoText(iso: string, now: number): string {
	const a = agoOf(iso, now);
	if (a.unit === "now") return tr("tikko");
	if (a.unit === "min") return tr("pirms {n} min", { n: a.n });
	if (a.unit === "h") return tr("pirms {n} h", { n: a.n });
	return tr("pirms {n} d.", { n: a.n });
}

/** The parts of "Gaida tevi" in this project, in words; the order is how pressing they are. */
function needsText(n: NeedsYou): string {
	const out: string[] = [];
	if (n.confirm) out.push(tr("{n} apstiprināt", { n: n.confirm }));
	if (n.incident) out.push(tr("{n} neizdevās", { n: n.incident }));
	if (n.question) out.push(tr("{n} jautājumi", { n: n.question }));
	if (n.gate) out.push(tr("{n} vārti", { n: n.gate }));
	if (n.escalated) out.push(tr("{n} eskalēti", { n: n.escalated }));
	if (n.wave) out.push(tr("{n} apturēts vilnis", { n: n.wave }));
	if (n.startEks) out.push(tr("jāsāk ekspertīze"));
	return out.join(" · ");
}

const NO_QUEUE: QueueView = { running: [], queued: [], why: {}, paused: false, waves: [], held: { agents: [], departments: [], all: false }, steering: [] };

/** What runs and waits in every project, kept current by the main process's events. */
function useLiveWork(projectIds: string[]) {
	const [waiting, setWaiting] = useState<WaitingItem[]>([]);
	const [queue, setQueue] = useState<QueueView>(NO_QUEUE);
	const [specs, setSpecs] = useState<AgentSpec[]>([]);
	const [agentAt, setAgentAt] = useState<Record<string, string | null>>({});
	useEffect(() => {
		let live = true;
		call("waiting.list").then((v) => live && setWaiting(v)).catch(() => undefined);
		call("queue.view").then((v) => live && setQueue(v)).catch(() => undefined);
		call("agents.list").then((v) => live && setSpecs(v.specs)).catch(() => undefined);
		const offW = on("waiting.changed", (v) => setWaiting(v));
		const offQ = on("queue.changed", (v) => setQueue(v));
		return () => {
			live = false;
			offW();
			offQ();
		};
	}, []);
	// when an agent last worked in each project: the newest run of the run log (its end, or its start while it runs), not the
	// thread's last message, which the user's own message or a refused send also moves. Read again when the runs change.
	const key = projectIds.join("|");
	const runKey = queue.running.map((r) => r.runId).join(",");
	useEffect(() => {
		let live = true;
		for (const pid of projectIds)
			call("agentlog.runs", pid)
				.then((runs) => live && setAgentAt((m) => ({ ...m, [pid]: latest(runs.map((r) => new Date(r.endedAt ?? r.startedAt).toISOString())) })))
				.catch(() => undefined);
		return () => {
			live = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key, runKey]);
	return { waiting, queue, specs, agentAt };
}

export function Dashboard({ projects, summaries, projectId, onOpen, onScan, onForget }: { projects: ProjectRow[]; summaries: ProjectSummary[]; projectId: string | null; onOpen: (id: string) => void; onScan: (id: string) => void; onForget: (id: string) => void }) {
	const sum = new Map(summaries.map((s) => [s.id, s]));
	const attention = attentionAcross(summaries);
	const live = useLiveWork(projects.map((p) => p.id));
	const acts = useActivity();
	const needs = needsByProject(live.waiting);
	const ordered = sortCards(projects, needs);
	// the lanes show elapsed time: draw again each second while an agent runs; else every half minute, so "5 min ago" moves on
	const [, setTick] = useState(0);
	const busy = live.queue.running.length > 0;
	useEffect(() => {
		const t = setInterval(() => setTick((n) => n + 1), busy ? 1000 : 30_000);
		return () => clearInterval(t);
	}, [busy]);
	const now = Date.now();
	const go = (pid: string, panel: AttentionItem["open"]["panel"], filter?: string) => {
		ui.setProject(pid);
		windows.open(panel, filter);
	};
	// through the one helper: the lead's thread opens as the lead's chat, not as a second conversation
	const openThread = (pid: string, threadId: string) => openChat(pid, threadId);
	return (
		<>
			<div className="dash-attention">
				<div className="dash-title">{tr("Šodien jāpievērš uzmanība")}</div>
				{attention.length === 0 ? (
					<div className="dim small">{tr("Nekā steidzama: nav kavētu termiņu, atvērtu kļūdu vai nenolasītu projektu.")}</div>
				) : (
					attention.slice(0, 12).map((a, i) => (
						<div key={i} className="dash-item click" onClick={() => go(a.projectId, a.open.panel, a.open.filter)}>
							<Badge tone={a.level === "bad" ? "bad" : "warn"}>{a.projectId}</Badge>
							<span>{a.text}</span>
						</div>
					))
				)}
				{attention.length > 12 && <div className="dim small">{tr("… vēl")} {attention.length - 12}</div>}
			</div>
			<div className="dash-grid">
				{ordered.map((p) => {
					const s = sum.get(p.id);
					const need = needs.get(p.id);
					const running = live.queue.running.filter((r) => r.projectId === p.id);
					const queued = live.queue.queued.filter((q) => q.projectId === p.id && q.state === "queued");
					const agentAt = live.agentAt[p.id] ?? null;
					return (
						<div key={p.id} className={`dash-card ${p.id === projectId ? "sel" : ""} ${need && needsTotal(need) ? "needs" : ""}`}>
							<div className="row" style={{ alignItems: "baseline" }}>
								<b style={{ fontSize: 15 }}>{p.id}</b>
								{s?.stage ? <Badge tone="info">{s.stage}</Badge> : <span className="dim small">{tr("nav nodevumu")}</span>}
								{p.missing && <Badge tone="bad">{tr("mape nav pieejama")}</Badge>}
								<span className="grow" />
								<span className="dim small dash-when">
									{/* no time = not opened since 2.33.0 began to keep it: nothing is said rather than "never" */}
									{[p.openedAt ? tr("atvērts {v}", { v: agoText(p.openedAt, now) }) : null, agentAt ? tr("aģents {v}", { v: agoText(agentAt, now) }) : null].filter(Boolean).join(" · ")}
								</span>
							</div>
							<div className="dash-name">{p.name}</div>
							<div className="dim small mono dash-root" title={p.root}>
								{p.root}
							</div>
							{need && needsTotal(need) > 0 && (
								<div className="dash-needs click" role="button" tabIndex={0} title={tr("Atvērt projektu")} onClick={() => onOpen(p.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(p.id))}>
									<b>{tr("Gaida tevi")}:</b> <span>{needsText(need)}</span>
								</div>
							)}
							{(running.length > 0 || queued.length > 0) && (
								<div className="dash-lanes">
									{running.map((r) => {
										const mine = acts.filter((a) => a.run === r.runId);
										const last = mine[mine.length - 1];
										const started = mine[0] ? Date.parse(mine[0].at) : now;
										const step = r.waitingConfirm ? tr("gaida apstiprinājumu") : (last?.text ?? tr("strādā…"));
										return (
											<div key={r.runId} className="dash-lane">
												<span className="pulse" />
												<button className="dash-lane-name" title={tr("Saruna")} onClick={() => openThread(p.id, r.threadId)}>{agentName(r.agent, live.specs)}</button>
												<span className="grow dash-lane-step" title={step}>{step}</span>
												{r.revit && (
													<Badge tone="dim" title={`${r.revit.document ?? ""}${r.revit.port ? ` (port ${r.revit.port})` : ""}`.trim() || undefined}>
														{tr("Revit {pid}", { pid: r.revit.pid })}
													</Badge>
												)}
												<span className="dim small mono">{duration(now - started)}</span>
												<button className="ghost small" title={tr("Apturēt")} aria-label={tr("Apturēt")} onClick={() => void call("threads.stop", r.threadId)}>
													■
												</button>
											</div>
										);
									})}
									{queued.slice(0, 3).map((q) => (
										<div key={q.id} className="dash-lane queued">
											<span className="dash-wait" />
											<button className="dash-lane-name" title={tr("Saruna")} onClick={() => openThread(p.id, q.threadId)}>{agentName(q.agent, live.specs)}</button>
											<span className="grow dim dash-lane-step">{tr("rindā")}</span>
										</div>
									))}
									{queued.length > 3 && <div className="dim small">{tr("… vēl")} {queued.length - 3}</div>}
								</div>
							)}
							{s && (
								<div className="dash-facts">
									<div>
										<span className="dim">{tr("Atradumi")}</span>{" "}
										{s.findings.error ? <Badge tone="bad">{tr("{error} kļūdas", { error: s.findings.error })}</Badge> : null} {s.findings.warning ? <Badge tone="warn">{tr("{warning} brīdinājumi", { warning: s.findings.warning })}</Badge> : null}
										{!s.findings.error && !s.findings.warning ? <Badge tone="ok">0</Badge> : null}
										{s.findings.info > 0 && <span className="dim small"> {tr("+{info} info", { info: s.findings.info })}</span>}
									</div>
									<div className="dash-files" title={s.recentFiles.map((f) => `${f.at.slice(0, 10)}  ${f.label}`).join("\n")}>
										<span className="dim">{tr("Izmaiņas 30 d.")}</span>{" "}
										{!s.lastScan || p.missing ? (
											<span className="dim">{tr("nav nolasīts")}</span>
										) : s.recentCount === 0 ? (
											<span className="dim">{tr("nav")}</span>
										) : (
											<>
												<b>{s.recentCount}</b> <span className="dim">·</span> {s.recentFiles.slice(0, 2).map((f) => f.label).join(", ")} <span className="dim small">{new Date(s.recentFiles[0].at).toLocaleDateString(locale())}</span>
												{s.recentCount > 2 && <span className="dim small"> {tr("+{n} citi", { n: s.recentCount - 2 })}</span>}
											</>
										)}
									</div>
									<div>
										<span className="dim">{tr("Nākamais nodevums")}</span>{" "}
										{s.next ? (
											<>
												{s.next.label} · {s.next.date} <Badge tone={s.next.daysLeft < 0 ? "bad" : s.next.daysLeft <= 7 ? "warn" : "dim"}>{when(s.next.daysLeft)}</Badge>
											</>
										) : (
											<span className="dim">{tr("nav plānots")}</span>
										)}
									</div>
									<div>
										<span className="dim">{tr("Termiņš")}</span>{" "}
										{s.clock ? (
											<>
												{s.clock.label} · {s.clock.due} <Badge tone={s.clock.state === "kavē" ? "bad" : s.clock.daysLeft <= 3 ? "warn" : "dim"}>{s.clock.state === "kavē" ? tr("kavē {daysLeft} d.", { daysLeft: -s.clock.daysLeft }) : tr("{daysLeft} darba d.", { daysLeft: s.clock.daysLeft })}</Badge>
											</>
										) : (
											<span className="dim">{tr("nav gaidāmu")}</span>
										)}
									</div>
									<div className="dim small">{s.lastScan ? tr("nolasīts {v}", { v: new Date(s.lastScan).toLocaleString(locale()) }) : tr("run scan: vēl nav nolasīts")}</div>
								</div>
							)}
							<div className="row" style={{ marginTop: 8 }}>
								<button className="primary" onClick={() => onOpen(p.id)}>{tr("Atvērt")}</button>
								<button disabled={p.missing} onClick={() => onScan(p.id)}>{tr("Nolasīt")}</button>
								<span className="grow" />
								<button className="ghost" title={tr("Noņem no saraksta. Mapes paliek.")} onClick={() => onForget(p.id)}>
									{tr("Noņemt")}</button>
							</div>
						</div>
					);
				})}
			</div>
		</>
	);
}
