// One agent run in the dock: what was asked, the sources it touched, every step in words (open one to see the input and
// what came back), each proposed fact with its quote and a link to the page, and what the run changed in the project.
// Steps and the run box follow konkurss-app src/renderer/screens/ActivityPanel.tsx (Run, Step).
import { useEffect, useRef, useState } from "react";
import { baseName, changesText, isRunning, KIND_LABEL, lanesOf, TOOLS, type ActKind, type ActStatus, type Activity, type LaneView, type RunSummary } from "../../shared/activity";
import type { RunRecord, StepRecord } from "../../shared/api";
import { spanText } from "../../shared/agent-log";
import { heartbeatState } from "../../shared/log-view";
import { fmtTokens, usageText } from "../../shared/tokens";
import type { UndoRow } from "../../core/undo-types";
import { call, errText } from "../bridge";
import { ui } from "../state";
import { windows } from "../windows";
import { runViewerAction } from "../run-ui";
import { viewerChips } from "../../shared/ui-instruction";
import { useLoad } from "../ui";
import { locale, tr } from "../i18n";
import { openCite } from "../cite";
import { stepsFromLog } from "./chat-lines";
import { keptGet, useKept } from "./kept";

const ICON: Record<ActKind | "thinking" | "note" | "confirm" | "error", string> = {
	read: "▤",
	search: "⌕",
	write: "✎",
	check: "☑",
	revit: "▦",
	ui: "◳",
	other: "·",
	thinking: "◌",
	note: "ℹ",
	confirm: "⏸",
	error: "✗",
};

const clock = (at: string) => new Date(at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function duration(ms: number): string {
	const s = Math.max(0, Math.round(ms / 1000));
	return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const openSource = (id: string, page?: number, quote?: string) => openCite({ sourceId: id, page, quote });

/** The run's summary line (the newest one, as it replaces itself). */
export const summaryOf = (lines: Activity[]): RunSummary | null => [...lines].reverse().find((l) => l.kind === "summary")?.summary ?? null;

function Mark({ status }: { status?: Activity["status"] }) {
	if (status === "running") return <span className="spin" aria-label={tr("darbojas")} />;
	if (status === "ok") return <span className="ok-mark" aria-label={tr("izdevās")}>✓</span>;
	if (status === "failed") return <span className="bad-mark" aria-label={tr("neizdevās")}>✗</span>;
	if (status === "stopped") return <span className="dim" aria-label={tr("pārtraukts")}>—</span>;
	return null;
}

function Step({ a, live }: { a: Activity; live: boolean }) {
	const icon = a.kind === "tool" ? ICON[a.tool ?? "other"] : ICON[a.kind as "thinking" | "note" | "confirm" | "error"] ?? "·";
	const label = a.kind === "tool" ? KIND_LABEL[a.tool ?? "other"] : a.kind === "thinking" ? KIND_LABEL.thinking : "";
	const head = (
		<>
			<span className="act-ic" aria-hidden>{icon}</span>
			{label && <span className="act-kind">{label}</span>}
			<span className="act-msg">{a.text}</span>
			{a.source && !a.fact && (
				<button
					className="ghost small act-open"
					title={tr("Atvērt avotu priekšskatā")}
					onClick={(e) => {
						e.preventDefault();
						openSource(a.source!.id, a.source!.page);
					}}
				>
					↗
				</button>
			)}
			{a.chars ? <span className="dim act-cost" title={tr("Cik konteksta aizņem šī rīka atbilde (aptuveni)")}>≈{fmtTokens(Math.ceil(a.chars / 3.5))}</span> : null}
			<Mark status={a.status} />
			<span className="act-t">{clock(a.at)}</span>
		</>
	);
	const fact = a.fact && (
		<div className={`act-fact ${a.status ?? ""}`}>
			{a.fact.quote && <span className="act-quote">„{a.fact.quote}”</span>}
			<button className="link small" onClick={() => openSource(a.fact!.sourceId, a.fact!.page ?? undefined, a.fact!.quote)}>
				{tr("atvērt")}{a.fact.page ? tr(" lpp. {page}", { page: a.fact.page }) : ""}
			</button>
			{a.status === "ok" && <span className="dim small">{tr("ieteikts — apstiprini: Projekts → profils")}</span>}
		</div>
	);
	const cls = `act-step k-${a.kind} ${a.tool ? `t-${a.tool}` : ""} ${a.status ?? ""} ${a.fact ? "fact" : ""} ${a.lane && a.step?.endsWith("-now") ? "lane" : ""}`;
	if (!a.detail)
		return (
			<div className={cls}>
				<div className="act-sum">{head}</div>
				{fact}
			</div>
		);
	return (
		<div className={cls}>
			{/* reasoning folds to one line; only the one being written stays open */}
			<details open={a.kind === "thinking" && live}>
				<summary className="act-sum">{head}</summary>
				<pre className="act-pre">{a.detail}</pre>
			</details>
			{fact}
		</div>
	);
}

function Chips({ s }: { s: RunSummary }) {
	if (!s.sources.length && s.listed === null) return null;
	const read = s.sources.filter((x) => x.state === "read").length;
	return (
		<div className="act-sources">
			<div className="dim small">
				{tr("Avoti: {read} izlasīti", { read: read })}{s.listed !== null ? tr(" no {listed}", { listed: s.listed }) : ""}
				{s.sources.some((x) => x.state === "reading") ? tr(" · lasa") : ""}
			</div>
			<div className="act-chips">
				{s.sources.map((x) => (
					<button key={x.id} className={`act-chip ${x.state}`} title={tr("{title} — atvērt", { title: x.title })} onClick={() => openSource(x.id)}>
						{x.state === "read" ? "✓" : x.state === "failed" ? "✗" : "⟳"} {x.title}
						{x.facts > 0 && <span className="act-chip-n">+{x.facts}</span>}
					</button>
				))}
			</div>
		</div>
	);
}

/** What the run changed in the project, each with a way back (task 8.7). Nothing shows when it changed nothing. */
function Changes({ project, run }: { project: string; run: string }) {
	const rows = useLoad<UndoRow[]>(() => call("undo.list", project, run), [project, run]);
	const [err, setErr] = useState<string | null>(null);
	const list = rows.data ?? [];
	if (list.length === 0) return null;
	const live = list.filter((r) => !r.undone).length;
	const undo = (r: UndoRow) =>
		call("undo.apply", project, r.key)
			.then(() => (setErr(null), rows.reload()))
			.catch((e) => setErr(errText(e)));
	return (
		<details className="run-undo">
			<summary className="dim small">
				{tr("Izmaiņas, ko var atsaukt: {live} no {v}", { live: live, v: list.length })}</summary>
			{err && <div className="err">{err}</div>}
			{list.map((r) => (
				<div key={r.key} className={`undo-row ${r.undone ? "done" : ""}`}>
					<span className="grow small" title={r.tool ?? undefined}>
						{r.label}
					</span>
					{r.undone ? (
						<span className="dim small">{tr("atsaukts")}</span>
					) : (
						<button className="small ghost" disabled={!r.undoable} title={r.why ?? tr("Atgriež, kā bija pirms šīs izmaiņas. Nekas netiek dzēsts.")} onClick={() => undo(r)}>
							{tr("Atsaukt")}</button>
					)}
					{!r.undone && !r.undoable && r.why && <span className="dim small">{r.why}</span>}
				</div>
			))}
		</details>
	);
}

/**
 * Lines of one run. Stays open while running, then collapses to a compact 1-line summary on completion unless manually toggled.
 * `ended`: the window knows the run is over (main's run table dropped it) although the feed has no end line for it (the line was lost or the feed moved on): it is not "running".
 */
export function RunCard({ lines, ended = false }: { lines: Activity[]; latest?: boolean; ended?: boolean }) {
	const start = lines.find((l) => l.kind === "start");
	const end = lines.find((l) => l.kind === "done" || l.kind === "error");
	const running = isRunning(lines) && !ended;
	const summary = summaryOf(lines);
	// a helper's or specialist's lines are its own nested card (LaneCard), not steps of the run; a step still "running" in a run that is over was cut off with it
	const steps = lines
		.filter((l) => !l.lane && (l.kind === "tool" || l.kind === "thinking" || l.kind === "note" || l.kind === "confirm" || (l.kind === "error" && !!l.text)))
		.map((l) => (!running && l.status === "running" ? { ...l, status: "stopped" as const } : l));
	const lastStep = steps[steps.length - 1];
	// a lane still "running" in a run that ended lost its end line (the activity buffer moved on, or the run was stopped): it is not working any more
	const lanes = lanesOf(lines).map((l) => (!running && l.status === "running" ? { ...l, status: "stopped" as const } : l));
	const lanesCount = lanes.length;

	// open while it runs, auto-collapse once finished; the person's own open/close wins from then on, and is kept when the card is drawn again (a thread switch, a move of the dock)
	const [pick, setPick] = useKept<boolean | null>(`run:${lines[0].run}:fold`, null);
	const open = pick ?? running;

	// the clock moves while the run is going, even when no line arrives (a long tool call, a long thought)
	const [, setTick] = useState(0);
	useEffect(() => {
		if (!running) return;
		const t = setInterval(() => setTick((n) => n + 1), 1000);
		return () => clearInterval(t);
	}, [running]);
	const now = Date.now();
	const began = start ? Date.parse(start.at) : Date.parse(lines[0].at);
	const lastAt = lines.length ? Date.parse(lines[lines.length - 1].at) : began;
	const took = (end ? Date.parse(end.at) : running ? now : lastAt) - began;
	const hb = running ? heartbeatState(lastAt, now) : null;

	// the step list follows its newest line unless the person scrolled up
	const box = useRef<HTMLDivElement>(null);
	const follow = useRef(true);
	useEffect(() => {
		const el = box.current;
		if (el && running && follow.current) el.scrollTo({ top: el.scrollHeight });
	}, [lines.length, lastStep?.detail?.length, running, open]);

	const changed = summary ? changesText(summary.changes) : "";
	return (
		<details
			className={`run-card ${running ? "running" : end?.kind === "error" ? "failed" : "done"}`}
			open={open}
			onToggle={(e) => {
				const isOpen = e.currentTarget.open;
				if (isOpen !== open) setPick(isOpen);
			}}
		>
			<summary className="run-head">
				{running ? <span className="pulse" /> : end?.kind === "error" ? <span className="bad-mark">✗</span> : <span className="ok-mark">✓</span>}
				{/* the person's own words are the message bubble above the card: the card is titled with a template's label, else "Uzdevums" (the words stay under "Uzdevums aģentam") */}
				<span className="run-title">{start?.template ? start.text : tr("Uzdevums")}</span>
				{lanesCount > 0 && <span className="badge info">{tr("{n} palīgi", { n: lanesCount })}</span>}
				{hb && (
					<span className={`run-hb ${hb.level}`} title={tr("Laiks kopš pēdējās aģenta darbības")}>
						{hb.level === "ok" ? tr("aktīvs {t}", { t: spanText(hb.quietMs) }) : tr("klusums {t}", { t: spanText(hb.quietMs) })}
					</span>
				)}
				<span className="dim small run-meta">
					{clock(lines[0].at).slice(0, 5)} · {summary?.steps ?? 0} {tr("soļi · {took}", { took: duration(took) })}
				</span>
				{summary?.usage && (
					<span className="dim small run-meta" title={tr("{turns} modeļa piegājieni; kešatmiņā lasīti {cacheRead}, ierakstīti {cacheWrite}", { turns: summary.usage.turns, cacheRead: fmtTokens(summary.usage.cacheRead), cacheWrite: fmtTokens(summary.usage.cacheWrite) })}>
						{usageText(summary.usage)}
					</span>
				)}
				<button
					className="ghost small run-log-btn"
					title={tr("Atvērt žurnālā")}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						windows.openLog(start?.run ?? lines[0].run);
					}}
				>
					{tr("Žurnāls")} ↗
				</button>
			</summary>
			{start?.detail && (
				<details className="run-task">
					<summary className="dim small">{tr("Uzdevums aģentam")}</summary>
					<pre className="act-pre">{start.detail}</pre>
				</details>
			)}
			{summary && <Chips s={summary} />}
			<ViewerChips lines={lines} />
			{lanes.length > 0 && (
				<div className="run-lane-cards">
					{lanes.map((l) => (
						<LaneCard key={l.id} lane={l} runId={start?.run ?? lines[0].run} />
					))}
				</div>
			)}
			<div
				className="run-steps"
				ref={box}
				onScroll={(e) => {
					const el = e.currentTarget;
					follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
				}}
			>
				{steps.map((l, i) => (
					<Step key={`${l.step ?? l.kind}-${i}`} a={l} live={running && l === lastStep} />
				))}
				{running && steps.length === 0 && <div className="dim small">{tr("Aģents sāk darbu…")}</div>}
			</div>
			{!running && start?.project && <Changes project={start.project} run={start.run} />}
			<div className="run-foot small">
				{changed ? `${running ? tr("Līdz šim: ") : tr("Izmaiņas: ")}${changed}` : running ? tr("Projektā vēl nekas nav mainīts") : tr("Projektā nekas netika mainīts")}
			</div>
		</details>
	);
}

/** What the agent did to the viewer in this run, as chips: press one to do it again ("↪ #1 · Izolēt 3 elementus"). */
function ViewerChips({ lines }: { lines: Activity[] }) {
	const chips = viewerChips(lines);
	const [err, setErr] = useState<string | null>(null);
	if (!chips.length) return null;
	return (
		<div className="run-chips">
			{chips.map((c) => (
				<button key={c.n} className="chip" title={tr("Atkārtot šo darbību skatā (modelis netiek mainīts)")} onClick={() => runViewerAction(c.action).then((p) => setErr(p))}>
					↪ #{c.n} · {c.label}
				</button>
			))}
			{err && <span className="err small">{err}</span>}
		</div>
	);
}

/** One helper or specialist of a run, nested in the run's card: what it was asked, every step it took (not only the newest), what it reported, and its log.
 *  Open while it works; folded once done unless the person opened it. */
export function LaneCard({ lane, runId }: { lane: LaneView; runId: string }) {
	const running = lane.status === "running";
	const [open, setOpen] = useKept<boolean | null>(`lane:${runId}:${lane.id}:fold`, null);
	const isOpen = open ?? running;
	const who = lane.agent ? `${lane.agent} · ${lane.label}` : lane.label;
	return (
		<details className={`lane-card ${lane.status}`} open={isOpen} onToggle={(e) => e.currentTarget.open !== isOpen && setOpen(e.currentTarget.open)}>
			<summary className="lane-head">
				<Mark status={lane.status} />
				<span className="lane-who" title={who}>
					↳ {who}
				</span>
				<span className="dim small lane-stats">{lane.stats ?? tr("{n} soļi", { n: lane.steps.length })}</span>
				<button
					className="ghost small"
					title={tr("Atvērt žurnālā")}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						windows.openLog(runId);
					}}
				>
					{tr("Žurnāls")} ↗
				</button>
			</summary>
			{lane.brief && (
				<div className="lane-brief">
					<span className="dim small">{tr("Uzdevums:")}</span> {lane.brief}
				</div>
			)}
			{lane.steps.length > 0 && (
				<ol className="lane-steps">
					{lane.steps.map((st) => (
						<li key={st.n} className={st.status}>
							<span className="act-ic" aria-hidden>
								{ICON[st.tool]}
							</span>
							<span className="grow">{st.text}</span>
							<Mark status={st.status} />
						</li>
					))}
				</ol>
			)}
			{running && lane.now && <div className="dim small lane-now">{lane.now}</div>}
			{running && lane.steps.length === 0 && !lane.now && <div className="dim small lane-now">{tr("Sāk darbu…")}</div>}
			{lane.report && (
				<details className="lane-report">
					<summary className="dim small">{tr("Atskaite")}</summary>
					<pre className="act-pre">{lane.report}</pre>
				</details>
			)}
		</details>
	);
}

/** The steps of finished runs whose record has no step list (older records), read from the run's agent log on the first open and kept for the window's life, by run id. `null`: the log is gone. */
const pastSteps = new Map<string, StepRecord[] | null>();
const pastReading = new Set<string>();
const PAST_KEEP = 80;

function rememberSteps(id: string, steps: StepRecord[] | null) {
	pastSteps.delete(id);
	pastSteps.set(id, steps);
	while (pastSteps.size > PAST_KEEP) {
		const oldest = pastSteps.keys().next().value;
		if (oldest === undefined) break;
		pastSteps.delete(oldest);
	}
}

/** One step of a finished run, from the transcript: the same line the live card drew (no clock: the record keeps how long it took, not when). */
function PastStep({ s }: { s: StepRecord }) {
	const kind: ActKind = s.tool ? (TOOLS[baseName(s.tool)]?.kind ?? "revit") : "other";
	const head = (
		<>
			<span className="act-ic" aria-hidden>{ICON[kind]}</span>
			<span className="act-kind">{KIND_LABEL[kind]}</span>
			<span className="act-msg">{s.label}</span>
			<Mark status={s.status} />
			{s.ms !== undefined && <span className="act-t">{duration(s.ms)}</span>}
		</>
	);
	const cls = `act-step k-tool t-${kind} ${s.status}`;
	if (!s.detail)
		return (
			<div className={cls}>
				<div className="act-sum">{head}</div>
			</div>
		);
	return (
		<div className={cls}>
			<details>
				<summary className="act-sum">{head}</summary>
				<pre className="act-pre">{s.detail}</pre>
			</details>
		</div>
	);
}

/**
 * A finished run as the transcript kept it: the card of a run from before the app was restarted or the thread was opened again (its activity lines are gone).
 * Same look as the live card: its steps (from the record; an older record's from the run's agent log, read when the card is opened), its helpers, how it ended.
 * Folded to one line; the fold the person chose is kept.
 */
export function PastRunCard({ run }: { run: RunRecord }) {
	// a card the person opened while the feed still had the run (RunCard's key) stays open when the feed's lines are gone and this card takes over
	const [open, setOpen] = useKept<boolean>(`past:${run.runId}:fold`, () => keptGet<boolean | null>(`run:${run.runId}:fold`, null) === true);
	const [, bump] = useState(0);
	const own = run.stepList?.length ? run.stepList : null;
	const needLog = !own && run.steps > 0;
	useEffect(() => {
		if (!open || !needLog || pastSteps.has(run.runId) || pastReading.has(run.runId)) return;
		pastReading.add(run.runId);
		call("agentlog.read", run.runId)
			.then((log) => {
				const steps = stepsFromLog(log);
				rememberSteps(run.runId, steps.length ? steps : null);
			})
			.catch(() => rememberSteps(run.runId, null))
			.finally(() => {
				pastReading.delete(run.runId);
				bump((n) => n + 1);
			});
	}, [open, needLog, run.runId]);
	const steps = own ?? (needLog ? pastSteps.get(run.runId) : null) ?? null;
	const reading = needLog && open && !pastSteps.has(run.runId);
	const lanes: LaneView[] = run.lanes.map((l) => {
		const status: ActStatus = l.ok ? "ok" : "failed";
		return {
			id: l.id,
			label: l.label,
			...(l.agent ? { agent: l.agent } : {}),
			status,
			...(l.brief ? { brief: l.brief } : {}),
			steps: l.tools.map((text, i) => ({ n: i + 1, text, tool: "other" as ActKind, status: "ok" as ActStatus })),
			...(l.report ? { report: l.report } : {}),
			stats: [tr("{n} soļi", { n: l.tools.length }), l.ms !== undefined ? duration(l.ms) : ""].filter(Boolean).join(" · "),
		};
	});
	return (
		<details className={`run-card past ${run.ok ? "done" : "failed"}`} open={open} onToggle={(e) => e.currentTarget.open !== open && setOpen(e.currentTarget.open)}>
			<summary className="run-head">
				{run.ok ? <span className="ok-mark">✓</span> : <span className="bad-mark">✗</span>}
				<span className="run-title">{tr("Uzdevums")}</span>
				{lanes.length > 0 && <span className="badge info">{tr("{n} palīgi", { n: lanes.length })}</span>}
				<span className="dim small run-meta">{tr("{steps} soļi · {took}", { steps: run.steps, took: duration(run.ms) })}</span>
				<button
					className="ghost small run-log-btn"
					title={tr("Atvērt žurnālā")}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						windows.openLog(run.runId);
					}}
				>
					{tr("Žurnāls")} ↗
				</button>
			</summary>
			{lanes.length > 0 && (
				<div className="run-lane-cards">
					{lanes.map((l) => (
						<LaneCard key={l.id} lane={l} runId={run.runId} />
					))}
				</div>
			)}
			{steps && steps.length > 0 ? (
				<div className="run-steps">
					{steps.map((st, i) => (
						<PastStep key={i} s={st} />
					))}
				</div>
			) : reading ? (
				<div className="dim small run-foot">{tr("ielādē…")}</div>
			) : lanes.length === 0 ? (
				<div className="dim small run-foot">{tr("Soļu detaļas ir žurnālā.")}</div>
			) : null}
		</details>
	);
}
