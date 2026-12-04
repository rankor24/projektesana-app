// Flat, unboxed Work stream for one agent run in the Chat dock.
// Renders Thinking, Plan updates, Plain-text Actions, Model switches, Errors, and Subagent helpers
// at the same compact density as native activity/log rows, with zero clipping and click-to-inspect raw details.
// Nothing the run left is dropped here: every log kind has a row (or is counted in the footer), failures are never folded away or hidden,
// a run that ended shows no spinner, and when the log is gone the transcript's RunRecord fills in.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isRunning, type Activity } from "../../shared/activity";
import { spanText, type LogEntry, type LogRun, type LogStatus } from "../../shared/agent-log";
import { STEP_DETAIL_KEEP, type RunRecord } from "../../shared/api";
import { heartbeatState } from "../../shared/log-view";
import { usageText } from "../../shared/tokens";
import { viewerChips } from "../../shared/ui-instruction";
import {
	activityToWorkItems,
	buildWorkView,
	clip,
	logEndOf,
	logIsFinal,
	logSize,
	recordToWorkItems,
	sourcesFromLog,
	touchBounded,
	trimToTotal,
	usageFromLog,
	workStats,
	type ActionCategory,
	type ErrorSeverity,
	type NoteTag,
	type SourceView,
	type WorkItem,
} from "../../shared/work-view";
import type { UndoRow } from "../../core/undo-types";
import { call, errText, on } from "../bridge";
import { openCite } from "../cite";
import { tr } from "../i18n";
import { runViewerAction } from "../run-ui";
import { windows } from "../windows";
import { AnswerText, type A2ACtx } from "./A2A";
import { Markdown } from "./Markdown";
import { duration, summaryOf } from "./RunCard";

const TAG_LABEL: Record<ActionCategory, () => string> = {
	revit: () => tr("Revit"),
	read: () => tr("Lasa"),
	search: () => tr("Meklē"),
	change: () => tr("Izmaiņa"),
	check: () => tr("Pārbauda"),
	analyze: () => tr("Analīze"),
	team: () => tr("Komanda"),
	session: () => tr("Sesija"),
	rule: () => tr("Noteikums"),
	internal: () => tr("Iekšējs"),
};

const ERR_TAG_LABEL: Record<ErrorSeverity, () => string> = {
	error: () => tr("Kļūda"),
	warn: () => tr("Brīdinājums"),
	rule: () => tr("Noteikums"),
	bug: () => tr("Lietotnes kļūda"),
	info: () => tr("Info"),
};

const NOTE_TAG_LABEL: Record<NoteTag, () => string> = {
	check: () => tr("Pārbaude"),
	compact: () => tr("Saspiešana"),
	note: () => tr("Piezīme"),
	steer: () => tr("Ziņa"),
	model: () => tr("Modelis"),
	app: () => tr("Lietotne"),
	confirm: () => tr("Apstiprināt"),
	result: () => tr("Atbilde"),
	record: () => tr("Gājiens"),
};

// ---- what outlives the component ----------------------------------------------------------------------------------------------------------------
// Chat/Work toggles, moving the chat to another panel, a window or a thread switch all mount a fresh stream. What the person opened, and the log of a run that is
// over, are kept here by run id so a remount neither closes their rows nor reads the whole log file again.

interface RunUi {
	/** rows the person opened or closed, by row key (a key not in here follows its own default) */
	expanded: Record<string, boolean>;
	/** the internal tools (tool search, memory reads, dialog polling) are shown */
	showInternal: boolean;
}

const UI_KEEP_RUNS = 300;
const uiState = new Map<string, RunUi>();
const uiOf = (runId: string): RunUi => uiState.get(runId) ?? { expanded: {}, showInternal: false };

// The log of a run that is over does not change, so the next mount takes it from here. Bounded in runs, per log and in all: a run's log can be up to 25 MB.
const LOG_KEEP_RUNS = 8;
const LOG_KEEP_CHARS = 2_000_000;
const LOG_KEEP_TOTAL = 6_000_000;
const logCache = new Map<string, { entries: LogEntry[]; size: number }>();

// Which runs the app still holds as running: asked once for all the streams that need it (one call reads up to 300 run files), not once per stream.
let runListAt = 0;
let runList: Promise<LogRun[]> | null = null;
function loadRunList(): Promise<LogRun[]> {
	if (!runList || Date.now() - runListAt > 5000) {
		runListAt = Date.now();
		runList = call("agentlog.runs");
	}
	return runList;
}

function mergeOne(list: LogEntry[], e: LogEntry): LogEntry[] {
	const i = list.findIndex((x) => x.n === e.n);
	if (i >= 0) {
		const next = list.slice();
		next[i] = e;
		return next;
	}
	return e.n > (list.at(-1)?.n ?? 0) ? [...list, e] : [...list, e].sort((a, b) => a.n - b.n);
}

function mergeAll(a: LogEntry[], b: LogEntry[]): LogEntry[] {
	if (!b.length) return a;
	const map = new Map<number, LogEntry>();
	for (const x of a) map.set(x.n, x);
	for (const x of b) map.set(x.n, x);
	return [...map.values()].sort((x, y) => x.n - y.n);
}

function Mark({ running, ok, severity, stopped }: { running?: boolean; ok?: boolean; severity?: ErrorSeverity | null; stopped?: boolean }) {
	if (running) return <span className="spin" aria-label={tr("darbojas")} />;
	if (stopped) return <span className="ws-mark muted" aria-label={tr("apturēts")}>■</span>;
	if (severity === "rule" || severity === "info") return <span className="ws-mark rule" aria-label={tr("ierobežots")}>⊘</span>;
	if (severity === "warn") return <span className="ws-mark warn" aria-label={tr("brīdinājums")}>⚠</span>;
	if (severity === "error" || severity === "bug" || ok === false) return <span className="ws-mark bad" aria-label={tr("neizdevās")}>✗</span>;
	if (ok === true) return <span className="ws-mark ok" aria-label={tr("izdevās")}>✓</span>;
	return <span className="ws-mark muted">·</span>;
}

/** A body of text, cut to `max` characters, with a mark when what is shown is not the whole (cut here, or cut by the log at its limit). */
function Body({ text, max, cut, chars }: { text: string; max: number; cut?: boolean; chars?: number }) {
	const c = clip(text, max, cut, chars);
	return (
		<>
			<pre className="ws-pre">{c.text}</pre>
			{c.cut && <div className="ws-cut">{tr("… saīsināts, pilns teksts ir žurnālā")}</div>}
		</>
	);
}

type OnToggle = (key: string, shown: boolean) => void;

const ActionRow = memo(function ActionRow({
	item,
	runId,
	open,
	onToggle,
	canOpenLog,
}: {
	item: Extract<WorkItem, { kind: "action" }>;
	runId: string;
	open: boolean;
	onToggle: OnToggle;
	canOpenLog: boolean;
}) {
	const err = item.error ?? null;
	const tagCls = err ? `t-${err.severity}` : `t-${item.category}`;
	const tagText = err ? ERR_TAG_LABEL[err.severity]() : TAG_LABEL[item.category]();
	const hasRaw = item.calls.some((c) => c.call.text || c.result?.text) || !!item.recordDetail || (item.failedAttempts?.length ?? 0) > 0 || !!item.toolName;
	const subText = err ? err.title : item.resultSummary;
	const fails = item.failedAttempts ?? [];

	return (
		<div className={`ws-item ${item.isChange ? "is-change" : ""} ${err ? `sev-${err.severity}` : ""}`}>
			<div
				className={`ws-row ${hasRaw ? "can" : ""}`}
				onClick={hasRaw ? () => onToggle(item.key, open) : undefined}
				title={item.toolName}
			>
				<Mark running={item.running} ok={item.ok} severity={err?.severity} stopped={item.stopped} />
				<span className={`ws-tag ${tagCls}`}>{tagText}</span>
				<span className="ws-main">
					<span className="ws-label">{item.label}</span>
					{item.where && <span className="ws-sub"> · {item.where}</span>}
					{item.retriesFixed ? (
						<span className="ws-retry" title={tr("Labots pēc neveiksmīga mēģinājuma")}>
							{" "}· {tr("{n} neizdevās, atkārtots", { n: item.retriesFixed })}
						</span>
					) : null}
					{subText && <span className={`ws-sub ${err ? `sev-${err.severity}` : ""}`}> · {subText}</span>}
				</span>
				{item.ms !== undefined && <span className="ws-dur">{spanText(item.ms)}</span>}
				{hasRaw && <span className="ws-caret">{open ? "▾" : "▸"}</span>}
			</div>
			{fails.length > 0 && (
				// the attempts that failed before this call went through: shown as their own dim rows, never folded away
				<div className="ws-fails">
					{fails.map((fa) => (
						<div key={fa.call.n} className="ws-row ws-failed-row" title={fa.call.name ?? fa.call.title}>
							<Mark ok={false} />
							<span className="ws-main">
								<span className="ws-sub sev-error">{fa.error?.title ?? tr("neizdevās")}</span>
							</span>
							{fa.result?.ms !== undefined && <span className="ws-dur">{spanText(fa.result.ms)}</span>}
						</div>
					))}
				</div>
			)}
			{open && (
				<div className="ws-detail">
					<div className="ws-detail-head">
						<code>{item.toolName}</code>
						{item.calls.length > 1 && <span className="dim small">· {tr("{n} izsaukumi", { n: item.calls.length })}</span>}
						<span className="grow" />
						{canOpenLog && (
							<button
								className="ghost small"
								onClick={(e) => {
									e.stopPropagation();
									windows.openLog(runId);
								}}
							>
								{tr("Žurnāls")} ↗
							</button>
						)}
					</div>
					{fails.length > 0 && (
						<div className="ws-detail-fails">
							{fails.map((fa, idx) => (
								<div key={fa.call.n} className="ws-detail-sec">
									<div className="dim small">
										{tr("Iepriekšējais mēģinājums #{n}", { n: idx + 1 })}
										{fa.error ? `: ${fa.error.title}` : ""}
									</div>
									{fa.result?.text && <Body text={fa.result.text} max={2000} cut={fa.result.cut} chars={fa.result.chars} />}
								</div>
							))}
						</div>
					)}
					{item.calls.map((c, idx) => (
						<div key={c.call.n} className="ws-detail-call">
							{item.calls.length > 1 && <div className="dim small">#{idx + 1}</div>}
							{c.call.text && (
								<div className="ws-detail-sec">
									<div className="dim small">{tr("Ievade")}</div>
									<Body text={c.call.text} max={6000} cut={c.call.cut} />
								</div>
							)}
							{c.result?.text && (
								<div className="ws-detail-sec">
									<div className="dim small">{tr("Atbilde")}</div>
									<Body text={c.result.text} max={6000} cut={c.result.cut} chars={c.result.chars} />
								</div>
							)}
						</div>
					))}
					{item.recordDetail && (
						<div className="ws-detail-sec">
							<div className="dim small">{item.ok ? tr("Atbilde") : tr("Kļūda")}</div>
							<Body text={item.recordDetail} max={STEP_DETAIL_KEEP} cut={item.recordDetail.length >= STEP_DETAIL_KEEP} />
						</div>
					)}
				</div>
			)}
		</div>
	);
});

function ThinkingRow({
	item,
	open,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "thinking" }>;
	open: boolean;
	onToggle: OnToggle;
}) {
	return (
		<div className="ws-think can" onClick={() => onToggle(item.key, open)}>
			<div className="ws-think-head">
				<span className="ws-tag t-thinking">{tr("Domāšana")}</span>
				{item.open && <span className="spin" aria-label={tr("darbojas")} />}
				<span className="grow" />
				<span className="ws-caret">{open ? "▾" : "▸"}</span>
			</div>
			<div className={open ? "ws-think-full" : "ws-think-preview"}>{item.text || item.preview}</div>
		</div>
	);
}

function PlanRow({
	item,
	open,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "plan" }>;
	open: boolean;
	onToggle: OnToggle;
}) {
	const focus = item.blocked ? `${tr("Bloķēts:")} ${item.blocked}` : item.doing ?? item.next ?? "";
	return (
		<div className="ws-item">
			<div className="ws-row can ws-plan-row" onClick={() => onToggle(item.key, open)}>
				<Mark running={item.running} stopped={item.stopped} ok={!item.running && !item.stopped} />
				<span className="ws-tag t-plan">{tr("Plāns")} {item.done}/{item.total}</span>
				<span className="ws-main">
					{focus && <span className={`ws-sub ${item.blocked ? "sev-error" : ""}`}>{focus}</span>}
				</span>
				<span className="ws-caret">{open ? "▾" : "▸"}</span>
			</div>
			{open && item.steps.length > 0 && (
				<div className="ws-plan-steps">
					{item.steps.map((s, i) => (
						<div key={i} className={`ws-plan-step st-${s.state}`}>
							<span className="ws-plan-st">{s.state === "done" ? "✓" : s.state === "doing" ? "▸" : s.state === "blocked" ? "!" : "○"}</span>
							<span>{s.text}</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

function ErrorRow({
	item,
	runId,
	open,
	onToggle,
	canOpenLog,
}: {
	item: Extract<WorkItem, { kind: "error" }>;
	runId: string;
	open: boolean;
	onToggle: OnToggle;
	canOpenLog: boolean;
}) {
	const hasDetail = !!item.detail;
	return (
		<div className={`ws-item sev-${item.severity}`}>
			<div className={`ws-row ${hasDetail ? "can" : ""}`} onClick={hasDetail ? () => onToggle(item.key, open) : undefined}>
				<Mark severity={item.severity} />
				<span className={`ws-tag t-${item.severity}`}>{ERR_TAG_LABEL[item.severity]()}</span>
				<span className="ws-main">
					<span className={`ws-label sev-${item.severity}`}>{item.title}</span>
				</span>
				{hasDetail && <span className="ws-caret">{open ? "▾" : "▸"}</span>}
			</div>
			{open && item.detail && (
				<div className="ws-detail">
					{canOpenLog && (
						<div className="ws-detail-head">
							<span className="grow" />
							<button className="ghost small" onClick={() => windows.openLog(runId)}>
								{tr("Žurnāls")} ↗
							</button>
						</div>
					)}
					<pre className="ws-pre">{item.detail}</pre>
				</div>
			)}
		</div>
	);
}

/** A check, a compaction, the app's own remark, a message that steered the run, the model an attempt began on, an answer whose call is not in the log. */
function NoteRow({
	item,
	open,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "note" }>;
	open: boolean;
	onToggle: OnToggle;
}) {
	const hasBody = !!item.text && item.text.trim() !== "" && item.text.trim() !== item.title;
	return (
		<div className="ws-item ws-note">
			<div className={`ws-row ${hasBody ? "can" : ""}`} onClick={hasBody ? () => onToggle(item.key, open) : undefined}>
				<Mark ok={item.tone === "ok" ? true : item.tone === "bad" ? false : undefined} severity={item.tone === "warn" ? "warn" : null} />
				<span className="ws-tag t-note">{NOTE_TAG_LABEL[item.tag]()}</span>
				<span className="ws-main">
					<span className="ws-sub">{item.title}</span>
				</span>
				{hasBody && <span className="ws-caret">{open ? "▾" : "▸"}</span>}
			</div>
			{open && hasBody && (
				<div className="ws-detail">
					<Body text={item.text!} max={6000} cut={item.cut} />
				</div>
			)}
		</div>
	);
}

/** An approval the run asked for: every call of the batch with its own words, and the batch as it was sent. Cut or unreadable batches show their raw text open. */
function ConfirmRow({
	item,
	expanded,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "confirm" }>;
	expanded: Record<string, boolean>;
	onToggle: OnToggle;
}) {
	const showRaw = expanded[item.key] ?? !item.exact;
	const answer =
		item.answer === "allow" ? tr("Atļauts") : item.answer === "deny" ? tr("Noraidīts") : item.answer === "none" ? tr("bez atbildes") : "";
	return (
		<div className="ws-item" title={item.tool}>
			<div className="ws-row can" onClick={() => onToggle(item.key, showRaw)}>
				<Mark ok={item.answer === "allow" ? true : item.answer === "deny" ? false : undefined} />
				<span className="ws-tag t-session">{tr("Apstiprināt")}</span>
				<span className="ws-main">
					<span className="ws-label">{item.summary}</span>
					{answer && <span className="ws-sub"> · {answer}</span>}
				</span>
				<span className="ws-caret">{showRaw ? "▾" : "▸"}</span>
			</div>
			{item.items.length > 1 && (
				<ul className="ws-confirm-list">
					{item.items.map((x, i) => (
						<li key={i} title={x.tool}>
							{x.desc.label}
							{x.desc.where ? <span className="ws-sub"> · {x.desc.where}</span> : null}
						</li>
					))}
				</ul>
			)}
			{showRaw && (
				<div className="ws-detail">
					<div className="dim small">{tr("Tehniskās detaļas")}</div>
					<Body text={item.raw} max={8000} cut={!item.exact && item.raw.length >= 3990} />
				</div>
			)}
		</div>
	);
}

function LaneGroupRow({
	group,
	runId,
	expanded,
	onToggle,
	a2a,
	canOpenLog,
}: {
	group: Extract<WorkItem, { kind: "lane-group" }>;
	runId: string;
	expanded: Record<string, boolean>;
	onToggle: OnToggle;
	a2a?: A2ACtx;
	canOpenLog: boolean;
}) {
	// open while it works unless the person closed it; a row the person opened stays open
	const isOpen = expanded[group.key] ?? group.running;
	const who = group.lane.agent ? `${group.lane.agent} · ${group.lane.label}` : group.lane.label;
	const span = Math.max(0, group.endedAt - group.at);
	return (
		<div className={`ws-lane ${group.errors > 0 || group.failed ? "failed" : ""}`}>
			<div className="ws-row can" onClick={() => onToggle(group.key, isOpen)}>
				<Mark running={group.running} stopped={group.stopped} ok={!group.running && !group.stopped && group.errors === 0 && !group.failed} />
				<span className="ws-tag t-team">{tr("Palīgs")}</span>
				<span className="ws-main">
					<span className="ws-label">↳ {who}</span>
					<span className="ws-sub">
						{" "}· {tr("{t} rīki", { t: group.tools })}
						{group.changes > 0 ? ` · ${tr("{n} izmaiņas", { n: group.changes })}` : ""}
						{group.errors > 0 ? ` · ${tr("{n} kļūdas", { n: group.errors })}` : ""}
					</span>
				</span>
				{span > 0 && <span className="ws-dur">{spanText(span)}</span>}
				<span className="ws-caret">{isOpen ? "▾" : "▸"}</span>
			</div>
			{isOpen && (
				<div className="ws-lane-body">
					{group.brief && (
						<div className="ws-lane-brief">
							<span className="dim small">{tr("Uzdevums:")}</span> {group.brief}
						</div>
					)}
					<WorkItemsList items={group.items} runId={runId} expanded={expanded} onToggle={onToggle} a2a={a2a} canOpenLog={canOpenLog} />
					{group.report && (
						<details className="ws-lane-report">
							<summary className="dim small">{tr("Atskaite")}</summary>
							<pre className="ws-pre">{group.report}</pre>
						</details>
					)}
				</div>
			)}
		</div>
	);
}

function WorkItemsList({
	items,
	runId,
	expanded,
	onToggle,
	a2a,
	canOpenLog,
}: {
	items: WorkItem[];
	runId: string;
	expanded: Record<string, boolean>;
	onToggle: OnToggle;
	a2a?: A2ACtx;
	canOpenLog: boolean;
}) {
	return (
		<>
			{items.map((it) => {
				switch (it.kind) {
					case "action":
						return <ActionRow key={it.key} item={it} runId={runId} open={!!expanded[it.key]} onToggle={onToggle} canOpenLog={canOpenLog} />;
					case "thinking":
						return <ThinkingRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "plan":
						return <PlanRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "model-switch":
						return (
							<div key={it.key} className="ws-div" title={it.text}>
								<span>{tr("Atvērtais modelis: {model}", { model: it.model })}</span>
							</div>
						);
					case "text":
						return (
							<div key={it.key} className={`ws-text ${it.after ? "after" : ""}`}>
								{it.text ? (a2a ? <AnswerText text={it.text} ctx={a2a} /> : <Markdown text={it.text} />) : null}
							</div>
						);
					case "confirm":
						return <ConfirmRow key={it.key} item={it} expanded={expanded} onToggle={onToggle} />;
					case "note":
						return <NoteRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "error":
						return <ErrorRow key={it.key} item={it} runId={runId} open={!!expanded[it.key]} onToggle={onToggle} canOpenLog={canOpenLog} />;
					case "lane-group":
						return <LaneGroupRow key={it.key} group={it} runId={runId} expanded={expanded} onToggle={onToggle} a2a={a2a} canOpenLog={canOpenLog} />;
				}
			})}
		</>
	);
}

/** What the run changed in the project, each with a way back (the same list the Saruna card shows). Read only when the person opens it: the stream of a past run
 *  must not call the project for every answer in the chat. */
function UndoList({ project, run, open, onToggle }: { project: string; run: string; open: boolean; onToggle: OnToggle }) {
	const [rows, setRows] = useState<UndoRow[] | null>(null);
	const [err, setErr] = useState<string | null>(null);
	const load = useCallback(() => {
		call("undo.list", project, run)
			.then((r) => (setRows(r), setErr(null)))
			.catch((e) => setErr(errText(e)));
	}, [project, run]);
	useEffect(() => {
		if (open && rows === null && err === null) load();
	}, [open, rows, err, load]);
	const list = rows ?? [];
	const live = list.filter((r) => !r.undone).length;
	const undo = (r: UndoRow) =>
		call("undo.apply", project, r.key)
			.then(() => load())
			.catch((e) => setErr(errText(e)));
	return (
		<details className="run-undo" open={open} onToggle={(e) => e.currentTarget.open !== open && onToggle("ws:undo", open)}>
			<summary className="dim small">{rows ? tr("Izmaiņas, ko var atsaukt: {live} no {v}", { live, v: list.length }) : tr("Izmaiņas, ko var atsaukt")}</summary>
			{err && <div className="err">{err}</div>}
			{rows && list.length === 0 && <div className="dim small">{tr("Nav ierakstu")}</div>}
			{list.map((r) => (
				<div key={r.key} className={`undo-row ${r.undone ? "done" : ""}`}>
					<span className="grow small" title={r.tool ?? undefined}>
						{r.label}
					</span>
					{r.undone ? (
						<span className="dim small">{tr("atsaukts")}</span>
					) : (
						<button className="small ghost" disabled={!r.undoable} title={r.why ?? tr("Atgriež, kā bija pirms šīs izmaiņas. Nekas netiek dzēsts.")} onClick={() => undo(r)}>
							{tr("Atsaukt")}
						</button>
					)}
					{!r.undone && !r.undoable && r.why && <span className="dim small">{r.why}</span>}
				</div>
			))}
		</details>
	);
}

/** The sources the run touched, as chips (press one to open it). */
function SourceChips({ sources, listed }: { sources: SourceView[]; listed: number | null }) {
	if (!sources.length && listed === null) return null;
	const read = sources.filter((x) => x.state === "read").length;
	return (
		<div className="act-sources">
			<div className="dim small">
				{tr("Avoti: {read} izlasīti", { read })}
				{listed !== null ? tr(" no {listed}", { listed }) : ""}
				{sources.some((x) => x.state === "reading") ? tr(" · lasa") : ""}
			</div>
			<div className="act-chips">
				{sources.map((x) => (
					<button key={x.id} className={`act-chip ${x.state}`} title={tr("{title} — atvērt", { title: x.title })} onClick={() => openCite({ sourceId: x.id })}>
						{x.state === "read" ? "✓" : x.state === "failed" ? "✗" : "⟳"} {x.title}
						{x.facts > 0 && <span className="act-chip-n">+{x.facts}</span>}
					</button>
				))}
			</div>
		</div>
	);
}

/** What the agent did to the viewer in this run, as chips: press one to do it again. Needs the activity lines (the viewer's instructions are in the tool answers there). */
function ViewerChipRow({ lines }: { lines: Activity[] }) {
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

export function WorkStream(props: {
	runId: string;
	resolveSource?: (id: string) => string | null;
	activityLines?: Activity[];
	pastRun?: RunRecord;
	/** the chat shows the answer in its own bubble right after this stream: leave the answer out of it (see `answerText`) */
	suppressTrailingText?: boolean;
	/** the text of that bubble: with it only text that really is in the bubble is left out; without it only the last text of a run that ended with its answer */
	answerText?: string;
	/** the project of the run: where its undo list is read. Falls back to what the log or the activity lines know. */
	projectId?: string | null;
	a2a?: A2ACtx;
}) {
	// a fresh stream per run id, so nothing of another run's state can carry over
	return <WorkStreamInner key={props.runId} {...props} />;
}

function WorkStreamInner({ runId, resolveSource, activityLines, pastRun, suppressTrailingText, answerText, projectId, a2a }: Parameters<typeof WorkStream>[0]) {
	// a run with no live activity feed (it ended before this mount, or its lines were cut): its log is read when the stream comes near the screen, not when the chat mounts
	const lazy = !activityLines?.length;
	// a run the transcript knows is over: its log no longer changes
	const settledPast = !!pastRun && lazy;
	const cached = logCache.get(runId)?.entries;
	const [entries, setEntries] = useState<LogEntry[]>(cached ?? []);
	const [runMeta, setRunMeta] = useState<LogRun | null>(null);
	const [loaded, setLoaded] = useState(!!cached);
	const [loadErr, setLoadErr] = useState<string | null>(null);
	const [seen, setSeen] = useState(!lazy || !!cached);
	const [ui, setUi] = useState<RunUi>(() => uiOf(runId));
	const [lookup, setLookup] = useState<LogStatus | null>(null);
	const [now, setNow] = useState(() => Date.now());
	const root = useRef<HTMLDivElement>(null);

	// what the person opened outlives this component
	useEffect(() => {
		// nothing to keep until the person has opened, closed or switched something
		if (!uiState.has(runId) && !ui.showInternal && Object.keys(ui.expanded).length === 0) return;
		touchBounded(uiState, runId, ui, UI_KEEP_RUNS);
	}, [runId, ui]);

	// the log of a stream that waits is read when it comes near the screen
	useEffect(() => {
		if (seen) return;
		const el = root.current;
		if (!el || typeof IntersectionObserver === "undefined") {
			setSeen(true);
			return;
		}
		const io = new IntersectionObserver(
			(hits) => {
				if (hits.some((h) => h.isIntersecting)) {
					setSeen(true);
					io.disconnect();
				}
			},
			{ rootMargin: "400px" },
		);
		io.observe(el);
		return () => io.disconnect();
	}, [seen]);

	useEffect(() => {
		if (!seen || loaded) return;
		let live = true;
		call("agentlog.read", runId)
			.then((list) => {
				if (!live) return;
				setEntries((cur) => mergeAll(list, cur));
				setLoadErr(null);
				setLoaded(true);
			})
			.catch((e) => {
				if (!live) return;
				// not swallowed: the stream says the log could not be read
				setLoadErr(errText(e));
				setLoaded(true);
			});
		return () => {
			live = false;
		};
	}, [runId, seen, loaded]);

	useEffect(
		() =>
			on("agentlog.entry", ({ run, entry }) => {
				if (run.runId !== runId) return;
				setRunMeta(run);
				if (entry) setEntries((cur) => mergeOne(cur, entry));
			}),
		[runId],
	);

	// The run's status: its own log first (a live notice, then its own end), then the transcript record, then the activity feed (one buffer for every run: it is cut
	// from the front and can have lost the end line). Only when none of them knows, the log's meta says whether the app still holds the run.
	const logEnd = useMemo(() => logEndOf(entries), [entries]);
	const known: LogStatus | null = useMemo(() => {
		if (runMeta) return runMeta.status;
		if (logEnd) return logEnd.status;
		if (pastRun) return pastRun.end === "stopped" ? "stopped" : pastRun.ok ? "ok" : "failed";
		if (activityLines?.length) {
			if (isRunning(activityLines)) return "running";
			return activityLines.some((l) => l.kind === "error") ? "failed" : "ok";
		}
		return null;
	}, [runMeta, logEnd, pastRun, activityLines]);

	useEffect(() => {
		if (known !== null || !loaded || lookup !== null) return;
		let live = true;
		loadRunList()
			.then((rs) => live && setLookup(rs.find((r) => r.runId === runId)?.status ?? "stopped"))
			.catch(() => live && setLookup("stopped"));
		return () => {
			live = false;
		};
	}, [known, loaded, lookup, runId]);

	const status: LogStatus = known ?? lookup ?? "running";
	const running = status === "running";
	// firm evidence only: an unknown status counts as running, so a just re-attached live run never flashes "stopped"
	const ended = !running;

	useEffect(() => {
		if (!running) return;
		setNow(Date.now());
		const t = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(t);
	}, [running]);

	// keep the log of an ended run for the next mount (Chat/Work toggle, moving the chat, a thread switch)
	const keep = useRef({ entries, ended, loaded: loaded && !loadErr, settledPast });
	keep.current = { entries, ended, loaded: loaded && !loadErr, settledPast };
	const remember = useCallback(() => {
		const k = keep.current;
		if (!k.loaded || !k.ended || k.entries.length === 0) return;
		// the app's own text (revision note, room check) can still land in the first moments after the end
		if (!k.settledPast && Date.now() - (k.entries.at(-1)?.at ?? 0) < 30_000) return;
		// a log with a block still open can grow (the app's revision note waits for Revit): it is read again instead of kept
		if (!logIsFinal(k.entries)) return;
		const size = logSize(k.entries);
		if (size > LOG_KEEP_CHARS) return;
		touchBounded(logCache, runId, { entries: k.entries, size }, LOG_KEEP_RUNS);
		trimToTotal(logCache, LOG_KEEP_TOTAL);
	}, [runId]);
	useEffect(() => {
		remember();
	}, [remember, entries, ended, loaded, loadErr]);
	useEffect(() => remember, [remember]);

	// an empty log is "gone" only for a run that is over: one that has just started has no first entry yet
	const logGone = loaded && !loadErr && entries.length === 0 && (!!pastRun || ended);
	// the transcript's record stands in for the log: shown as the whole stream once the log was asked for and had nothing, and as the footer line until then
	const noLogYet = !!pastRun && entries.length === 0 && !activityLines?.length;
	const fromRecord = noLogYet && loaded;

	const view = useMemo(() => {
		if (entries.length > 0) {
			return buildWorkView(entries, {
				groupBatches: true,
				foldRetries: true,
				showInternal: ui.showInternal,
				runEnded: ended,
				resolveSource,
				suppressAnswer: suppressTrailingText ? { text: answerText } : undefined,
			});
		}
		if (activityLines?.length) {
			return { items: activityToWorkItems(activityLines, resolveSource, { runEnded: ended }), hiddenInternal: 0 };
		}
		if (fromRecord && pastRun) return { items: recordToWorkItems(pastRun), hiddenInternal: 0 };
		return { items: [] as WorkItem[], hiddenInternal: 0 };
	}, [entries, activityLines, pastRun, fromRecord, ui.showInternal, ended, resolveSource, suppressTrailingText, answerText]);
	const items = view.items;

	const toggleKey = useCallback<OnToggle>((key, shown) => {
		setUi((cur) => ({ ...cur, expanded: { ...cur.expanded, [key]: !shown } }));
	}, []);
	const toggleInternal = useCallback(() => setUi((cur) => ({ ...cur, showInternal: !cur.showInternal })), []);

	const stats = useMemo(() => workStats(items), [items]);

	const usage = useMemo(() => (runMeta?.usage && runMeta.usage.turns > 0 ? runMeta.usage : usageFromLog(entries)), [runMeta, entries]);
	const sources = useMemo<SourceView[]>(() => {
		if (entries.length > 0) return sourcesFromLog(entries, (id) => resolveSource?.(id) ?? null, ended);
		return summaryOf(activityLines ?? [])?.sources ?? [];
	}, [entries, activityLines, resolveSource, ended]);
	const listed = useMemo(() => summaryOf(activityLines ?? [])?.listed ?? null, [activityLines]);
	const project = projectId ?? runMeta?.projectId ?? activityLines?.find((l) => l.project)?.project ?? null;

	const began = runMeta?.startedAt ?? entries[0]?.at ?? (activityLines?.[0] ? Date.parse(activityLines[0].at) : 0);
	const endedAt = runMeta?.endedAt ?? (running ? now : entries.at(-1)?.at ?? began);
	const spanMs = pastRun && entries.length === 0 ? pastRun.ms : Math.max(0, endedAt - began);
	const lastEventAt = entries.at(-1)?.at ?? began;
	const hb = running && lastEventAt > 0 ? heartbeatState(lastEventAt, now) : null;
	const waiting = !loaded && entries.length === 0 && !activityLines?.length;

	return (
		<div ref={root} className={`ws-stream st-${status}`}>
			{waiting && <div className="dim small">{seen ? tr("ielādē…") : "…"}</div>}
			{loadErr && (
				<div className="err small">
					{loadErr}{" "}
					<button
						className="ghost small"
						onClick={() => {
							setLoadErr(null);
							setLoaded(false);
						}}
					>
						{tr("Mēģināt vēlreiz")}
					</button>
				</div>
			)}
			{fromRecord && (
				<div className="dim small">
					{logGone ? tr("Žurnāls vairs nav pieejams (vecāks par 30 dienām): rāda soļus, ko saglabāja saruna.") : tr("Žurnāls nav nolasāms: rāda soļus, ko saglabāja saruna.")}
				</div>
			)}
			<WorkItemsList items={items} runId={runId} expanded={ui.expanded} onToggle={toggleKey} a2a={a2a} canOpenLog={!logGone} />
			{fromRecord && items.length === 0 && pastRun && <div className="dim small">{tr("Soļu detaļas nav saglabātas.")}</div>}
			{loaded && running && items.length === 0 && <div className="dim small">{tr("Aģents sāk darbu…")}</div>}
			{loaded && !running && items.length === 0 && !pastRun && !loadErr && <div className="dim small">{tr("Šim gājienam nav ierakstu žurnālā.")}</div>}
			{(sources.length > 0 || listed !== null) && <SourceChips sources={sources} listed={listed} />}
			{activityLines && activityLines.length > 0 && <ViewerChipRow lines={activityLines} />}
			{ended && project && stats.changes > 0 && <UndoList project={project} run={runId} open={!!ui.expanded["ws:undo"]} onToggle={toggleKey} />}
			<div className="ws-foot">
				{hb && (
					<span className={`run-hb ${hb.level}`} title={tr("Laiks kopš pēdējās aģenta darbības")}>
						{hb.level === "ok" ? tr("aktīvs {t}", { t: spanText(hb.quietMs) }) : tr("klusums {t}", { t: spanText(hb.quietMs) })}
					</span>
				)}
				{(view.hiddenInternal > 0 || ui.showInternal) && (
					<button className="ghost small" onClick={toggleInternal} title={tr("Rīku meklēšana, atmiņas lasīšana un dialogu pārbaude")}>
						{ui.showInternal ? tr("Paslēpt iekšējos soļus") : tr("{n} iekšējie soļi paslēpti · rādīt", { n: view.hiddenInternal })}
					</button>
				)}
				<span>
					{noLogYet && pastRun
						? tr("{steps} soļi · {took}", { steps: pastRun.steps, took: duration(pastRun.ms) })
						: tr("{n} darbības", { n: stats.actions })}
					{stats.changes > 0 ? ` · ${tr("{n} izmaiņas", { n: stats.changes })}` : ""}
					{stats.errors > 0 ? ` · ${tr("{n} kļūdas", { n: stats.errors })}` : ""}
					{!noLogYet && spanMs > 0 ? ` · ${spanText(spanMs)}` : ""}
				</span>
				{usage && (
					<span className="dim" title={tr("{turns} modeļa piegājieni", { turns: usage.turns })}>
						{usageText(usage)}
					</span>
				)}
				{!logGone && (
					<button className="ghost small" title={tr("Atvērt žurnālā")} onClick={() => windows.openLog(runId)}>
						{tr("Žurnāls")} ↗
					</button>
				)}
			</div>
		</div>
	);
}
