// Combined readable Work view for one agent run (Fable Work-view anatomy + real-log classification).
// Fetches and subscribes to LogEntry[] via agentlog.read + agentlog.entry, falling back gracefully to
// Activity[] or PastRun RunRecord when a log has been pruned.
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { isRunning, type Activity } from "../../shared/activity";
import { spanText, type LogEntry, type LogRun } from "../../shared/agent-log";
import type { RunRecord } from "../../shared/api";
import { heartbeatState } from "../../shared/log-view";
import { activityToWorkItems, buildWorkItems, type ActionCategory, type ErrorSeverity, type WorkItem } from "../../shared/work-view";
import { call, on } from "../bridge";
import { tr, trDyn } from "../i18n";
import { windows } from "../windows";
import { HandoffChip, type A2ACtx } from "./A2A";
import { Markdown } from "./Markdown";
import { duration } from "./RunCard";

export interface WorkFilter {
	thinking: boolean;
	reads: boolean;
	changes: boolean;
	group: boolean;
}

export const DEFAULT_WORK_FILTER: WorkFilter = { thinking: true, reads: true, changes: true, group: true };

const BADGE_LABEL: Record<ActionCategory, () => string> = {
	read: () => tr("LASA"),
	search: () => tr("MEKLĒ"),
	change: () => tr("IZMAIŅA"),
	check: () => tr("PĀRBAUDE"),
	analyze: () => tr("ANALĪZE"),
	team: () => tr("KOMANDA"),
	session: () => tr("SESIJA"),
	rule: () => tr("NOTEIKUMS"),
	internal: () => tr("IEKŠĒJS"),
};

const ERR_BADGE_LABEL: Record<ErrorSeverity, () => string> = {
	error: () => tr("KĻŪDA"),
	warn: () => tr("BRĪDINĀJUMS"),
	rule: () => tr("NOTEIKUMS"),
	bug: () => tr("APP KĻŪDA"),
	info: () => tr("INFO"),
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

function filterItems(items: WorkItem[], filter: WorkFilter): WorkItem[] {
	const out: WorkItem[] = [];
	for (const it of items) {
		if (it.kind === "thinking") {
			if (filter.thinking) out.push(it);
			continue;
		}
		if (it.kind === "action") {
			if (it.error && it.error.severity !== "info") {
				out.push(it);
				continue;
			}
			if (it.isChange || it.category === "change") {
				if (filter.changes) out.push(it);
				continue;
			}
			if (it.category === "read" || it.category === "search" || it.category === "analyze" || it.category === "session") {
				if (filter.reads) out.push(it);
				continue;
			}
			out.push(it);
			continue;
		}
		if (it.kind === "lane-group") {
			const sub = filterItems(it.items, filter);
			if (sub.length > 0 || it.running || it.errors > 0 || it.report) {
				out.push({ ...it, items: sub });
			}
			continue;
		}
		out.push(it);
	}
	return out;
}

function StatusMark({ running, ok, severity }: { running?: boolean; ok?: boolean; severity?: ErrorSeverity | null }) {
	if (running) return <span className="spin" aria-label={tr("darbojas")} />;
	if (severity === "rule" || severity === "info") return <span className="work-mark rule" aria-label={tr("ierobežots")}>⊘</span>;
	if (severity === "warn") return <span className="work-mark warn" aria-label={tr("brīdinājums")}>⚠</span>;
	if (severity === "error" || severity === "bug" || ok === false) return <span className="work-mark bad" aria-label={tr("neizdevās")}>✗</span>;
	if (ok === true) return <span className="work-mark ok" aria-label={tr("izdevās")}>✓</span>;
	return null;
}

const WorkActionRow = memo(function WorkActionRow({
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
	const badgeClass = err ? `wb-${err.severity}` : `wb-${item.category}`;
	const badgeText = err ? ERR_BADGE_LABEL[err.severity]() : BADGE_LABEL[item.category]();
	const hasRaw = item.calls.some((c) => c.call.text || c.result?.text) || (item.failedAttempts?.length ?? 0) > 0 || !!item.toolName;
	const resultLine = err ? trDyn(err.title) : item.resultSummary ? trDyn(item.resultSummary) : undefined;
	const rowCls = [
		"work-row",
		"work-action",
		item.isChange ? "is-change" : "",
		err ? `sev-${err.severity}` : "",
		item.running ? "is-running" : "",
		hasRaw ? "can" : "",
	]
		.filter(Boolean)
		.join(" ");

	return (
		<div className={rowCls}>
			<div className="work-row-head" onClick={hasRaw ? () => onToggle(item.key) : undefined} title={item.toolName}>
				<span className={`work-badge ${badgeClass}`}>{badgeText}</span>
				<div className="work-main">
					<div className="work-title-line">
						<span className="work-label">{trDyn(item.label)}</span>
						{item.where && <span className="work-where">· {trDyn(item.where)}</span>}
						{item.detail && <span className="work-detail-inline">· {trDyn(item.detail)}</span>}
						{item.retriesFixed ? (
							<span className="work-retry-pill" title={tr("Labots pēc neveiksmīga mēģinājuma")}>
								{tr("+{n} atkārtots", { n: item.retriesFixed })}
							</span>
						) : null}
					</div>
					{resultLine && (
						<div className={`work-result-line ${err ? `sev-${err.severity}` : ""}`}>
							{!err && !item.running && <span className="work-res-ic">✓</span>}
							{err?.severity === "warn" && <span className="work-res-ic">⚠</span>}
							{(err?.severity === "error" || err?.severity === "bug") && <span className="work-res-ic">✗</span>}
							{(err?.severity === "rule" || err?.severity === "info") && <span className="work-res-ic">⊘</span>}
							<span>{resultLine}</span>
						</div>
					)}
				</div>
				<div className="work-right">
					<StatusMark running={item.running} ok={item.ok} severity={err?.severity} />
					{item.ms !== undefined && <span className="work-dur">{spanText(item.ms)}</span>}
				</div>
			</div>
			{open && (
				<div className="work-expand">
					<div className="work-expand-meta">
						<code>{item.toolName}</code>
						{item.calls.length > 1 && <span className="dim small">· {tr("{n} izsaukumi", { n: item.calls.length })}</span>}
						<span className="grow" />
						<button
							className="ghost small work-log-link"
							onClick={(e) => {
								e.stopPropagation();
								windows.openLog(runId);
							}}
						>
							{tr("Žurnāls")} ↗
						</button>
					</div>
					{item.failedAttempts && item.failedAttempts.length > 0 && (
						<div className="work-expand-fails">
							{item.failedAttempts.map((fa, idx) => (
								<div key={idx} className="work-expand-sec">
									<div className="dim small">{tr("Iepriekšējais mēģinājums #{n}", { n: idx + 1 })}{fa.error ? `: ${trDyn(fa.error.title)}` : ""}</div>
									{fa.result?.text && <pre className="work-pre">{fa.result.text.slice(0, 2000)}</pre>}
								</div>
							))}
						</div>
					)}
					{item.calls.map((c, idx) => (
						<div key={c.call.n} className="work-expand-call">
							{item.calls.length > 1 && <div className="dim small">#{idx + 1}</div>}
							{c.call.text && (
								<div className="work-expand-sec">
									<div className="dim small">{tr("Ievade")}</div>
									<pre className="work-pre">{c.call.text.slice(0, 6000)}</pre>
								</div>
							)}
							{c.result?.text && (
								<div className="work-expand-sec">
									<div className="dim small">{tr("Atbilde")}</div>
									<pre className="work-pre">{c.result.text.slice(0, 6000)}</pre>
								</div>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	);
});

function WorkThinkingRow({
	item,
	open,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "thinking" }>;
	open: boolean;
	onToggle: (key: string) => void;
}) {
	return (
		<div className={`work-row work-thinking can ${item.open ? "is-running" : ""}`}>
			<div className="work-row-head" onClick={() => onToggle(item.key)}>
				<span className="work-badge wb-thinking">{tr("DOMĀŠANA")}</span>
				<div className="work-main">
					{open ? (
						<div className="work-think-full">{item.text}</div>
					) : (
						<div className="work-think-preview">{item.text || item.preview}</div>
					)}
				</div>
				<div className="work-right">
					{item.open && <span className="spin" aria-label={tr("darbojas")} />}
					<span className="work-caret">{open ? "▾" : "▸"}</span>
				</div>
			</div>
		</div>
	);
}

function WorkPlanRow({
	item,
	open,
	onToggle,
}: {
	item: Extract<WorkItem, { kind: "plan" }>;
	open: boolean;
	onToggle: (key: string) => void;
}) {
	const pct = item.total > 0 ? Math.round((item.done / item.total) * 100) : 0;
	const focusText = item.blocked ? `${tr("Bloķēts:")} ${item.blocked}` : item.doing ?? item.next ?? "";
	return (
		<div className="work-row work-plan can">
			<div className="work-row-head" onClick={() => onToggle(item.key)}>
				<span className="work-badge wb-plan">{tr("PLĀNS")}</span>
				<div className="work-main">
					<div className="work-plan-head">
						<span className="work-label">
							{tr("Plāns")} {item.done}/{item.total}
						</span>
						<div className="work-plan-bar" aria-hidden>
							<div style={{ width: `${pct}%` }} />
						</div>
						{focusText && <span className={`work-plan-focus ${item.blocked ? "bad" : ""}`}>{focusText}</span>}
					</div>
				</div>
				<div className="work-right">
					<StatusMark running={item.running} ok={!item.running} />
					<span className="work-caret">{open ? "▾" : "▸"}</span>
				</div>
			</div>
			{open && item.steps.length > 0 && (
				<div className="work-plan-steps">
					{item.steps.map((s, i) => (
						<div key={i} className={`work-plan-step st-${s.state}`}>
							<span className="work-plan-st">{s.state === "done" ? "✓" : s.state === "doing" ? "▸" : s.state === "blocked" ? "!" : "○"}</span>
							<span>{s.text}</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

function WorkErrorRow({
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
		<div className={`work-row work-err sev-${item.severity} ${hasDetail ? "can" : ""}`}>
			<div className="work-row-head" onClick={hasDetail ? () => onToggle(item.key) : undefined}>
				<span className={`work-badge wb-${item.severity}`}>{ERR_BADGE_LABEL[item.severity]()}</span>
				<div className="work-main">
					<span className="work-label">{trDyn(item.title)}</span>
				</div>
				<div className="work-right">
					<StatusMark severity={item.severity} />
				</div>
			</div>
			{open && item.detail && (
				<div className="work-expand">
					<div className="work-expand-meta">
						<span className="grow" />
						<button className="ghost small work-log-link" onClick={() => windows.openLog(runId)}>
							{tr("Žurnāls")} ↗
						</button>
					</div>
					<pre className="work-pre">{item.detail}</pre>
				</div>
			)}
		</div>
	);
}

function WorkLaneGroupRow({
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
		<div className={`work-lane ${group.errors > 0 ? "failed" : ""} ${group.running ? "is-running" : ""}`}>
			<div className="work-row-head can" onClick={() => onToggle(group.key)}>
				<span className="work-badge wb-helper">{tr("PALĪGS")}</span>
				<div className="work-main">
					<div className="work-title-line">
						<span className="work-label">{who}</span>
						<span className="work-where">
							· {tr("{t} rīki", { t: group.tools })}
							{group.changes > 0 ? ` · ${tr("{n} izmaiņas", { n: group.changes })}` : ""}
							{group.errors > 0 ? ` · ${tr("{n} kļūdas", { n: group.errors })}` : ""}
						</span>
					</div>
				</div>
				<div className="work-right">
					<StatusMark running={group.running} ok={!group.running && group.errors === 0} />
					{span > 0 && <span className="work-dur">{spanText(span)}</span>}
					<span className="work-caret">{isOpen ? "▾" : "▸"}</span>
				</div>
			</div>
			{isOpen && (
				<div className="work-lane-body">
					<WorkItemsList items={group.items} runId={runId} expanded={expanded} onToggle={onToggle} a2a={a2a} />
					{group.report && (
						<details className="work-lane-report">
							<summary className="dim small">{tr("Atskaite")}</summary>
							<pre className="work-pre">{group.report}</pre>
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
						return <WorkActionRow key={it.key} item={it} runId={runId} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "thinking":
						return <WorkThinkingRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "plan":
						return <WorkPlanRow key={it.key} item={it} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "model-switch":
						return (
							<div key={it.key} className="work-model-switch" title={it.text}>
								<span>{tr("Atvērtais modelis: {model}", { model: it.model })}</span>
							</div>
						);
					case "text":
						return (
							<div key={it.key} className="work-text">
								{it.text && <Markdown text={it.text} />}
								{it.handoffs?.map((h, hi) =>
									a2a ? (
										<HandoffChip key={hi} part={{ kind: "handoff", ...h }} ctx={a2a} />
									) : (
										<div key={hi} className="work-handoff-pill">
											↗ {h.what}: {h.text}
										</div>
									),
								)}
							</div>
						);
					case "confirm":
						return (
							<div key={it.key} className="work-row">
								<div className="work-row-head" title={it.tool}>
									<span className="work-badge wb-confirm">{tr("APSTIPRINĀT")}</span>
									<div className="work-main">
										<span className="work-label">{trDyn(it.summary)}</span>
									</div>
								</div>
							</div>
						);
					case "error":
						return <WorkErrorRow key={it.key} item={it} runId={runId} open={!!expanded[it.key]} onToggle={onToggle} />;
					case "lane-group":
						return <WorkLaneGroupRow key={it.key} group={it} runId={runId} expanded={expanded} onToggle={onToggle} a2a={a2a} />;
				}
			})}
		</>
	);
}

export function WorkRunView({
	runId,
	filter,
	resolveSource,
	activityLines,
	pastRun,
	suppressTrailingText,
	a2a,
}: {
	runId: string;
	filter: WorkFilter;
	resolveSource?: (id: string) => string | null;
	activityLines?: Activity[];
	pastRun?: RunRecord;
	suppressTrailingText?: string;
	a2a?: A2ACtx;
}) {
	const [entries, setEntries] = useState<LogEntry[]>([]);
	const [runMeta, setRunMeta] = useState<LogRun | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [open, setOpen] = useState(true);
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
				groupBatches: filter.group,
				foldRetries: filter.group,
				showInternal: false,
				resolveSource,
			});
		}
		if (activityLines?.length) {
			return activityToWorkItems(activityLines, resolveSource);
		}
		return [];
	}, [entries, activityLines, filter.group, resolveSource]);

	const items = useMemo(() => {
		let list = allItems;
		if (suppressTrailingText && list.length > 0 && list[list.length - 1]!.kind === "text") {
			list = list.slice(0, -1);
		}
		return filterItems(list, filter);
	}, [allItems, filter, suppressTrailingText]);

	const toggleKey = useCallback((key: string) => {
		setExpanded((cur) => ({ ...cur, [key]: !cur[key] }));
	}, []);

	const stats = useMemo(() => {
		let actions = 0;
		let changes = 0;
		let errors = 0;
		const count = (list: WorkItem[]) => {
			for (const it of list) {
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
		};
		count(allItems);
		return { actions, changes, errors };
	}, [allItems]);

	const began = runMeta?.startedAt ?? entries[0]?.at ?? (activityLines?.[0] ? Date.parse(activityLines[0].at) : 0);
	const ended = runMeta?.endedAt ?? (running ? now : entries.at(-1)?.at ?? began);
	const spanMs = pastRun && entries.length === 0 ? pastRun.ms : Math.max(0, ended - began);
	const lastEventAt = entries.at(-1)?.at ?? began;
	const hb = running && lastEventAt > 0 ? heartbeatState(lastEventAt, now) : null;

	const usePastFallback = loaded && entries.length === 0 && !activityLines?.length && !!pastRun;

	return (
		<div className={`work-run st-${status}`}>
			<div className="work-run-head" onClick={() => setOpen((o) => !o)}>
				<StatusMark running={running} ok={status === "ok"} severity={status === "failed" ? "error" : null} />
				<span className="work-run-title">{tr("Darba gaita")}</span>
				<span className="work-run-meta dim small">
					{usePastFallback ? tr("{steps} soļi · {took}", { steps: pastRun.steps, took: duration(pastRun.ms) }) : tr("{n} darbības", { n: stats.actions })}
					{stats.changes > 0 ? ` · ${tr("{n} izmaiņas", { n: stats.changes })}` : ""}
					{stats.errors > 0 ? <span className="work-bad"> · {tr("{n} kļūdas", { n: stats.errors })}</span> : null}
					{!usePastFallback && spanMs > 0 ? ` · ${spanText(spanMs)}` : ""}
				</span>
				{hb && (
					<span className={`run-hb ${hb.level}`} title={tr("Laiks kopš pēdējās aģenta darbības")}>
						{hb.level === "ok" ? tr("aktīvs {t}", { t: spanText(hb.quietMs) }) : tr("klusums {t}", { t: spanText(hb.quietMs) })}
					</span>
				)}
				<span className="grow" />
				<button
					className="ghost small run-log-btn"
					title={tr("Atvērt žurnālā")}
					onClick={(e) => {
						e.stopPropagation();
						windows.openLog(runId);
					}}
				>
					{tr("Žurnāls")} ↗
				</button>
				<span className="work-caret">{open ? "▾" : "▸"}</span>
			</div>
			{open && (
				<div className="work-run-body">
					{!loaded && entries.length === 0 && !activityLines?.length && <div className="dim small work-empty">{tr("ielādē…")}</div>}
					{usePastFallback ? (
						<div className="dim small work-empty">
							{pastRun.lanes.length > 0
								? tr("Palīgi: {n} (pilns žurnāls pieejams 30 dienas).", { n: pastRun.lanes.length })
								: tr("Soļu detaļas ir žurnālā.")}
						</div>
					) : (
						<>
							<WorkItemsList items={items} runId={runId} expanded={expanded} onToggle={toggleKey} a2a={a2a} />
							{loaded && running && items.length === 0 && <div className="dim small work-empty">{tr("Aģents sāk darbu…")}</div>}
							{loaded && !running && items.length === 0 && allItems.length > 0 && (
								<div className="dim small work-empty">{tr("Visi soļi paslēpti ar filtriem.")}</div>
							)}
						</>
					)}
				</div>
			)}
		</div>
	);
}
