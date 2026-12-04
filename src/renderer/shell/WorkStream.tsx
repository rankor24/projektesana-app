// Flat, unboxed Work stream for one agent run in the Chat dock.
// Renders Thinking, Plan updates, Plain-text Actions, the app's notices (Revit / Lietotne pills), Errors, and Subagent helpers
// at the same compact density as native activity/log rows, with zero clipping and click-to-inspect raw details.
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { isRunning, type Activity } from "../../shared/activity";
import { spanText, type LogEntry, type LogRun } from "../../shared/agent-log";
import type { RunRecord } from "../../shared/api";
import { heartbeatState } from "../../shared/log-view";
import type { NoticeTopic } from "../../shared/types";
import { activityToWorkItems, buildWorkItems, noticePill, type ActionCategory, type ErrorSeverity, type WorkItem } from "../../shared/work-view";
import { call, on } from "../bridge";
import { locale, tr } from "../i18n";
import { windows } from "../windows";
import { AnswerText, type A2ACtx } from "./A2A";
import { Markdown } from "./Markdown";
import { duration } from "./RunCard";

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

function Mark({ running, ok, severity }: { running?: boolean; ok?: boolean; severity?: ErrorSeverity | null }) {
	if (running) return <span className="spin" aria-label={tr("darbojas")} />;
	if (severity === "rule" || severity === "info") return <span className="ws-mark rule" aria-label={tr("ierobežots")}>⊘</span>;
	if (severity === "warn") return <span className="ws-mark warn" aria-label={tr("brīdinājums")}>⚠</span>;
	if (severity === "error" || severity === "bug" || ok === false) return <span className="ws-mark bad" aria-label={tr("neizdevās")}>✗</span>;
	if (ok === true) return <span className="ws-mark ok" aria-label={tr("izdevās")}>✓</span>;
	return <span className="ws-mark muted">·</span>;
}

/** When a row happened, as the clock said (the Log shows the same moment from the run's start). Nothing for a row with no time. */
function Clock({ at }: { at: number }) {
	if (!at) return null;
	const d = new Date(at);
	return (
		<span className="ws-time" title={d.toLocaleString(locale())}>
			{d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })}
		</span>
	);
}

/** The pill of an app notice: Revit (a Revit window, a refused Revit change, the open model) or Lietotne, one sentence, the whole text on a click. */
function NoticeRow({ tag, title, text, at, bad, open, onToggle }: { tag: "revit" | "app"; title: string; text?: string; at?: number; bad?: boolean; open: boolean; onToggle: () => void }) {
	const hasBody = !!text;
	return (
		<div className="ws-item ws-note notice-pill">
			<div className={`ws-row ${hasBody ? "can" : ""}`} onClick={hasBody ? onToggle : undefined}>
				<Mark ok={bad ? false : undefined} />
				<span className={`ws-tag ${tag === "revit" ? "t-revit" : "t-note"}`}>{tag === "revit" ? tr("Revit") : tr("Lietotne")}</span>
				<span className="ws-main">
					<span className="ws-sub">{title}</span>
				</span>
				{at ? <Clock at={at} /> : null}
				{hasBody && <span className="ws-caret">{open ? "▾" : "▸"}</span>}
			</div>
			{open && hasBody && (
				<div className="ws-detail">
					<pre className="ws-pre">{text}</pre>
				</div>
			)}
		</div>
	);
}

/** An app notice in the Saruna view: the same pill as in the Darbs stream. `topic` from the notice event; an old "[lietotne]" line is read from its words. */
export function NoticePill({ text, topic, bad }: { text: string; topic?: NoticeTopic; bad?: boolean }) {
	const pill = noticePill(text, topic);
	const [open, setOpen] = useState(false);
	return <NoticeRow tag={pill.tag} title={pill.title} text={pill.text} bad={bad} open={open} onToggle={() => setOpen((o) => !o)} />;
}

/** Text without its spacing, to tell whether the answer under the stream is the stream's last message. */
const flat = (t: string) => t.replace(/\s+/g, " ").trim();

const ActionRow = memo(function ActionRow({
	item,
	runId,
	open,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "action" }>;
	runId: string;
	open: boolean;
	onToggle: (key: string) => void;
}) {
	const err = item.error ?? null;
	const tagCls = err ? `t-${err.severity}` : `t-${item.category}`;
	const tagText = err ? ERR_TAG_LABEL[err.severity]() : TAG_LABEL[item.category]();
	const hasRaw = item.calls.some((c) => c.call.text || c.result?.text) || (item.failedAttempts?.length ?? 0) > 0 || !!item.toolName;
	const subText = err ? err.title : item.resultSummary;

	return (
		<div className={`ws-item ${item.isChange ? "is-change" : ""} ${err ? `sev-${err.severity}` : ""}`}>
			<div
				className={`ws-row ${hasRaw ? "can" : ""}`}
				onClick={hasRaw ? () => onToggle(item.key) : undefined}
				title={item.toolName}
			>
				<Mark running={item.running} ok={item.ok} severity={err?.severity} />
				<span className={`ws-tag ${tagCls}`}>{tagText}</span>
				<span className="ws-main">
					<span className="ws-label">{item.label}</span>
					{item.where && <span className="ws-sub"> · {item.where}</span>}
					{item.retriesFixed ? (
						<span className="ws-retry" title={tr("Labots pēc neveiksmīga mēģinājuma")}>
							{" "}· {tr("+{n} atkārtots", { n: item.retriesFixed })}
						</span>
					) : null}
					{subText && <span className={`ws-sub ${err ? `sev-${err.severity}` : ""}`}> · {subText}</span>}
				</span>
				{item.ms !== undefined && <span className="ws-dur">{spanText(item.ms)}</span>}
				{hasRaw && <span className="ws-caret">{open ? "▾" : "▸"}</span>}
			</div>
			{open && (
				<div className="ws-detail">
					<div className="ws-detail-head">
						<code>{item.toolName}</code>
						{item.calls.length > 1 && <span className="dim small">· {tr("{n} izsaukumi", { n: item.calls.length })}</span>}
						<span className="grow" />
						<button
							className="ghost small"
							onClick={(e) => {
								e.stopPropagation();
								windows.openLog(runId);
							}}
						>
							{tr("Žurnāls")} ↗
						</button>
					</div>
					{item.failedAttempts && item.failedAttempts.length > 0 && (
						<div className="ws-detail-fails">
							{item.failedAttempts.map((fa, idx) => (
								<div key={idx} className="ws-detail-sec">
									<div className="dim small">
										{tr("Iepriekšējais mēģinājums #{n}", { n: idx + 1 })}
										{fa.error ? `: ${fa.error.title}` : ""}
									</div>
									{fa.result?.text && <pre className="ws-pre">{fa.result.text.slice(0, 2000)}</pre>}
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
									<pre className="ws-pre">{c.call.text.slice(0, 6000)}</pre>
								</div>
							)}
							{c.result?.text && (
								<div className="ws-detail-sec">
									<div className="dim small">{tr("Atbilde")}</div>
									<pre className="ws-pre">{c.result.text.slice(0, 6000)}</pre>
								</div>
							)}
						</div>
					))}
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
	onToggle: (key: string) => void;
}) {
	return (
		<div className="ws-think can" onClick={() => onToggle(item.key)}>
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
	onToggle: (key: string) => void;
}) {
	const focus = item.blocked ? `${tr("Bloķēts:")} ${item.blocked}` : item.doing ?? item.next ?? "";
	return (
		<div className="ws-item">
			<div className="ws-row can ws-plan-row" onClick={() => onToggle(item.key)}>
				<Mark running={item.running} ok={!item.running} />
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
}: {
	item: Extract<WorkItem, { kind: "error" }>;
	runId: string;
	open: boolean;
	onToggle: (key: string) => void;
}) {
	const hasDetail = !!item.detail;
	return (
		<div className={`ws-item sev-${item.severity}`}>
			<div className={`ws-row ${hasDetail ? "can" : ""}`} onClick={hasDetail ? () => onToggle(item.key) : undefined}>
				<Mark severity={item.severity} />
				<span className={`ws-tag t-${item.severity}`}>{ERR_TAG_LABEL[item.severity]()}</span>
				<span className="ws-main">
					<span className={`ws-label sev-${item.severity}`}>{item.title}</span>
				</span>
				{hasDetail && <span className="ws-caret">{open ? "▾" : "▸"}</span>}
			</div>
			{open && item.detail && (
				<div className="ws-detail">
					<div className="ws-detail-head">
						<span className="grow" />
						<button className="ghost small" onClick={() => windows.openLog(runId)}>
							{tr("Žurnāls")} ↗
						</button>
					</div>
					<pre className="ws-pre">{item.detail}</pre>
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
}: {
	group: Extract<WorkItem, { kind: "lane-group" }>;
	runId: string;
	expanded: Record<string, boolean>;
	onToggle: (key: string) => void;
	a2a?: A2ACtx;
}) {
	const isOpen = expanded[group.key] ?? group.running;
	const who = group.lane.agent ? `${group.lane.agent} · ${group.lane.label}` : group.lane.label;
	const span = Math.max(0, group.endedAt - group.at);
	return (
		<div className={`ws-lane ${group.errors > 0 ? "failed" : ""}`}>
			<div className="ws-row can" onClick={() => onToggle(group.key)}>
				<Mark running={group.running} ok={!group.running && group.errors === 0} />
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
					<WorkItemsList items={group.items} runId={runId} expanded={expanded} onToggle={onToggle} a2a={a2a} />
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
}: {
	items: WorkItem[];
	runId: string;
	expanded: Record<string, boolean>;
	onToggle: (key: string) => void;
	a2a?: A2ACtx;
}) {
	return (
		<>
			{items.map((it) => {
				switch (it.kind) {
					case "action":
						return <ActionRow key={it.key} item={it} runId={runId} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "thinking":
						return <ThinkingRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "plan":
						return <PlanRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "notice":
						return <NoticeRow key={it.key} tag={it.tag} title={it.title} text={it.text} at={it.at} open={!!expanded[it.key]} onToggle={() => onToggle(it.key)} />;
					case "text":
						// each message the agent wrote between its steps is a row of its own, with the time it was written (as the Log shows it)
						return (
							<div key={it.key} className="ws-text">
								<div className="ws-text-body">{it.text ? (a2a ? <AnswerText text={it.text} ctx={a2a} /> : <Markdown text={it.text} />) : null}</div>
								<Clock at={it.at} />
							</div>
						);
					case "confirm":
						return (
							<div key={it.key} className="ws-row" title={it.tool}>
								<span className="ws-mark ok">✓</span>
								<span className="ws-tag t-session">{tr("Apstiprināt")}</span>
								<span className="ws-main">
									<span className="ws-label">{it.summary}</span>
								</span>
							</div>
						);
					case "error":
						return <ErrorRow key={it.key} item={it} runId={runId} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "lane-group":
						return <LaneGroupRow key={it.key} group={it} runId={runId} expanded={expanded} onToggle={onToggle} a2a={a2a} />;
				}
			})}
		</>
	);
}

export function WorkStream({
	runId,
	resolveSource,
	activityLines,
	pastRun,
	answerText,
	a2a,
}: {
	runId: string;
	resolveSource?: (id: string) => string | null;
	activityLines?: Activity[];
	pastRun?: RunRecord;
	/** the answer drawn under the stream (the run's last message): the stream's own copy of it stays out */
	answerText?: string;
	a2a?: A2ACtx;
}) {
	const [entries, setEntries] = useState<LogEntry[]>([]);
	const [runMeta, setRunMeta] = useState<LogRun | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [expanded, setExpanded] = useState<Record<string, boolean>>({});
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		let live = true;
		setEntries([]);
		setRunMeta(null);
		setLoaded(false);
		setExpanded({});
		call("agentlog.read", runId)
			.then((list) => {
				if (!live) return;
				setEntries((cur) => mergeAll(list, cur));
				setLoaded(true);
			})
			.catch(() => live && setLoaded(true));
		return () => {
			live = false;
		};
	}, [runId]);

	useEffect(
		() =>
			on("agentlog.entry", ({ run, entry }) => {
				if (run.runId !== runId) return;
				setRunMeta(run);
				if (entry) setEntries((cur) => mergeOne(cur, entry));
			}),
		[runId],
	);

	const status: LogRun["status"] = useMemo(() => {
		if (runMeta) return runMeta.status;
		if (activityLines?.length) {
			if (isRunning(activityLines)) return "running";
			return activityLines.some((l) => l.kind === "error") ? "failed" : "ok";
		}
		if (pastRun) return pastRun.ok ? "ok" : "failed";
		if (entries.some((e) => e.kind === "run" && e.title === "done" && !e.lane)) return "ok";
		if (entries.some((e) => e.kind === "error" && !e.lane)) return "failed";
		return loaded ? "ok" : "running";
	}, [runMeta, activityLines, pastRun, entries, loaded]);

	const running = status === "running";

	useEffect(() => {
		if (!running) return;
		setNow(Date.now());
		const t = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(t);
	}, [running]);

	const allItems = useMemo(() => {
		if (entries.length > 0) {
			return buildWorkItems(entries, {
				groupBatches: true,
				foldRetries: true,
				showInternal: false,
				resolveSource,
			});
		}
		if (activityLines?.length) {
			return activityToWorkItems(activityLines, resolveSource);
		}
		return [];
	}, [entries, activityLines, resolveSource]);

	const items = useMemo(() => {
		// the stream's last message is the answer under it: drawn once, there. While it streams one copy may be ahead of the other, so either may start the other.
		const want = answerText ? flat(answerText) : "";
		if (!want) return allItems;
		let at = -1;
		for (let i = allItems.length - 1; i >= 0; i--) {
			if (allItems[i]!.kind === "text") {
				at = i;
				break;
			}
		}
		if (at < 0) return allItems;
		const have = flat((allItems[at] as Extract<WorkItem, { kind: "text" }>).text);
		return have.startsWith(want) || want.startsWith(have) ? [...allItems.slice(0, at), ...allItems.slice(at + 1)] : allItems;
	}, [allItems, answerText]);

	const toggleKey = useCallback((key: string) => {
		setExpanded((cur) => ({ ...cur, [key]: !cur[key] }));
	}, []);

	const stats = useMemo(() => {
		let actions = 0;
		let changes = 0;
		let errors = 0;
		for (const it of allItems) {
			if (it.kind === "action") {
				const n = it.count ?? 1;
				actions += n;
				if (it.isChange) changes += n;
				if (it.ok === false || (it.error && it.error.severity !== "info")) errors++;
			} else if (it.kind === "error" && it.severity !== "info") {
				errors++;
			} else if (it.kind === "lane-group") {
				actions += it.tools;
				changes += it.changes;
				errors += it.errors;
			}
		}
		return { actions, changes, errors };
	}, [allItems]);

	const began = runMeta?.startedAt ?? entries[0]?.at ?? (activityLines?.[0] ? Date.parse(activityLines[0].at) : 0);
	const ended = runMeta?.endedAt ?? (running ? now : entries.at(-1)?.at ?? began);
	const spanMs = pastRun && entries.length === 0 ? pastRun.ms : Math.max(0, ended - began);
	const lastEventAt = entries.at(-1)?.at ?? began;
	const hb = running && lastEventAt > 0 ? heartbeatState(lastEventAt, now) : null;
	const usePastFallback = loaded && entries.length === 0 && !activityLines?.length && !!pastRun;

	return (
		<div className={`ws-stream st-${status}`}>
			{!loaded && entries.length === 0 && !activityLines?.length && (
				<div className="dim small">{tr("ielādē…")}</div>
			)}
			{usePastFallback ? (
				<div className="dim small">
					{pastRun.lanes.length > 0
						? tr("Palīgi: {n} (pilns žurnāls pieejams 30 dienas).", { n: pastRun.lanes.length })
						: tr("Soļu detaļas ir žurnālā.")}
				</div>
			) : (
				<>
					<WorkItemsList items={items} runId={runId} expanded={expanded} onToggle={toggleKey} a2a={a2a} />
					{loaded && running && items.length === 0 && <div className="dim small">{tr("Aģents sāk darbu…")}</div>}
				</>
			)}
			<div className="ws-foot">
				{hb && (
					<span className={`run-hb ${hb.level}`} title={tr("Laiks kopš pēdējās aģenta darbības")}>
						{hb.level === "ok" ? tr("aktīvs {t}", { t: spanText(hb.quietMs) }) : tr("klusums {t}", { t: spanText(hb.quietMs) })}
					</span>
				)}
				<span>
					{usePastFallback
						? tr("{steps} soļi · {took}", { steps: pastRun.steps, took: duration(pastRun.ms) })
						: tr("{n} darbības", { n: stats.actions })}
					{stats.changes > 0 ? ` · ${tr("{n} izmaiņas", { n: stats.changes })}` : ""}
					{stats.errors > 0 ? ` · ${tr("{n} kļūdas", { n: stats.errors })}` : ""}
					{!usePastFallback && spanMs > 0 ? ` · ${spanText(spanMs)}` : ""}
				</span>
				<button
					className="ghost small"
					title={tr("Atvērt žurnālā")}
					onClick={() => windows.openLog(runId)}
				>
					{tr("Žurnāls")} ↗
				</button>
			</div>
		</div>
	);
}
