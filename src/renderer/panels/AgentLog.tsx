// The agent log (Žurnāls): everything an agent run does and receives, compact and scannable:
// - narrow dock: 1-line collapsible Runs picker; wide dock: side-by-side split
// - single compact toolbar with search, kind chips, lanes filter, follow toggle, and ⋯ overflow menu
// - paired tool call+result rows, grouped subagent lane blocks, directional mail badges, and collapsed Answer previews
// - live heartbeat footer showing time since last event while a run is active
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Source } from "../../core/model";
import { clockMs, groupOf, LOG_GROUPS, logMarkdown, matches, spanText, type LogEntry, type LogGroup, type LogKind, type LogRun } from "../../shared/agent-log";
import { buildLogItems, defaultEntryOpen, firstLine, heartbeatState, mailIdOf, type LaneMode, type LogViewItem } from "../../shared/log-view";
import { classifyError, describeAction } from "../../shared/work-view";
import { fmtTokens } from "../../shared/tokens";
import { call, errText, on } from "../bridge";
import { tr } from "../i18n";
import { SplitHandle, useSplit } from "../shell/SplitHandle";
import { useUi } from "../state";
import { Empty, Err, useLoad } from "../ui";
import { askedFilter, isNewAsk, markAsked, readView, viewKey, writeScroll, writeView } from "./agent-log-view";
import "../agent-log.css";

const LOG_MODE_KEY = "projektesana:alog-mode";
function readLogMode(): "readable" | "raw" {
	try {
		return localStorage.getItem(LOG_MODE_KEY) === "raw" ? "raw" : "readable";
	} catch {
		return "readable";
	}
}

const KIND_LABEL: Record<LogKind, () => string> = {
	run: () => tr("gājiens"),
	system: () => tr("sistēma"),
	prompt: () => tr("uzdevums"),
	thinking: () => tr("domāšana"),
	text: () => tr("atbilde"),
	tool: () => tr("rīka izsaukums"),
	result: () => tr("rīka atbilde"),
	usage: () => tr("patēriņš"),
	retry: () => tr("atkārtojums"),
	compact: () => tr("saspiešana"),
	confirm: () => tr("apstiprinājums"),
	lane: () => tr("palīgs"),
	check: () => tr("pārbaude"),
	error: () => tr("kļūda"),
	note: () => tr("piezīme"),
};

const GROUP_LABEL: Record<LogGroup, () => string> = {
	prompt: () => tr("Uzdevums"),
	reasoning: () => tr("Domāšana"),
	answer: () => tr("Atbilde"),
	tool: () => tr("Rīki"),
	error: () => tr("Kļūdas"),
	info: () => tr("Info"),
};

const STATUS_LABEL = { running: () => tr("darbojas"), ok: () => tr("izdevās"), failed: () => tr("neizdevās"), stopped: () => tr("pārtraukts") } as const;

const SHOW_MAX = 20_000;

const pad = (n: number) => String(n).padStart(2, "0");
const dayClock = (at: number) => {
	const d = new Date(at);
	const now = new Date();
	const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	return d.toDateString() === now.toDateString() ? time : `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${time}`;
};

const costOf = (u: LogRun["usage"]) => (u.cost === null ? "" : ` · $${u.cost < 1 ? u.cost.toFixed(3) : u.cost.toFixed(2)}`);

function save(fileName: string, mime: string, text: string) {
	const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
	const a = document.createElement("a");
	a.href = url;
	a.download = fileName;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function copy(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

function RunRow({ r, on: selected, onPick }: { r: LogRun; on: boolean; onPick: () => void }) {
	const end = r.endedAt ?? Date.now();
	const revitNote = r.revit ? `Revit pid ${r.revit.pid}${r.revit.document ? ` (${r.revit.document})` : ""}` : "";
	return (
		<button className={`alog-run ${selected ? "on" : ""} st-${r.status}`} onClick={onPick} title={[r.runId, r.model ?? "", revitNote].filter(Boolean).join("\n")}>
			<span className="alog-run-top">
				{r.status === "running" ? <span className="spin" aria-label={STATUS_LABEL.running()} /> : <span className={`alog-dot st-${r.status}`} aria-label={STATUS_LABEL[r.status]()} />}
				<b>{r.agent || "—"}</b>
				<span className="dim small">{dayClock(r.startedAt)}</span>
				<span className="dim small alog-run-span">{spanText(end - r.startedAt)}</span>
			</span>
			<span className="alog-run-title">{r.title || "—"}</span>
			<span className="dim small alog-run-meta">
				{r.model ? `${r.model} · ` : ""}
				{revitNote ? `${revitNote} · ` : ""}
				{tr("{n} ieraksti · {t} rīki", { n: r.entries, t: r.tools })}
				{r.errors ? <span className="alog-bad"> · {tr("{n} kļūdas", { n: r.errors })}</span> : null}
				{r.usage.turns ? ` · ${fmtTokens(r.usage.input + r.usage.cacheRead)} → ${fmtTokens(r.usage.output)}${costOf(r.usage)}` : ""}
			</span>
		</button>
	);
}

function Body({ text }: { text: string }) {
	const [all, setAll] = useState(false);
	const cut = !all && text.length > SHOW_MAX;
	return (
		<>
			<pre className="alog-pre">{cut ? text.slice(0, SHOW_MAX) : text}</pre>
			{cut && (
				<button className="ghost small" onClick={() => setAll(true)}>
					{tr("Rādīt visu ({n} rakstzīmes)", { n: text.length })}
				</button>
			)}
		</>
	);
}

const Entry = memo(function Entry({ e, t0, open, onToggle }: { e: LogEntry; t0: number; open: boolean; onToggle: (key: string, open: boolean) => void }) {
	const [copied, setCopied] = useState(false);
	const label = KIND_LABEL[e.kind]();
	const bodyText = e.text ?? "";
	const hasBody = bodyText.length > 0;
	const preview = !open && hasBody ? firstLine(bodyText, 88) : "";
	const lane = e.lane ? `${e.lane.agent ? `${e.lane.agent}: ` : ""}${e.lane.label}` : "";
	const doCopy = async (ev: React.MouseEvent) => {
		ev.stopPropagation();
		const ok = await copy(`[${clockMs(e.at)}] ${label}${lane ? ` (${lane})` : ""} ${e.title}\n${bodyText}`.trimEnd());
		setCopied(ok);
		setTimeout(() => setCopied(false), 1200);
	};
	return (
		<div className={`alog-e k-${e.kind} g-${groupOf(e.kind)} ${e.ok === false ? "failed" : ""}`}>
			<div className={`alog-h ${hasBody ? "can" : ""}`} onClick={hasBody ? () => onToggle(`e:${e.n}`, open) : undefined}>
				<span className="alog-caret" aria-hidden>{hasBody ? (open ? "▾" : "▸") : ""}</span>
				<span className="alog-t" title={new Date(e.at).toISOString()}>+{spanText(e.at - t0)}</span>
				<span className={`alog-kind k-${e.kind}`}>{label}</span>
				<span className="alog-title">
					{e.name && e.title === e.name ? <code>{e.name}</code> : e.title}
					{preview && preview !== e.title ? <span className="alog-preview dim"> · {preview}</span> : null}
				</span>
				{e.kind === "result" && (e.ok === false ? <span className="bad-mark" aria-label={tr("neizdevās")}>✗</span> : <span className="ok-mark" aria-label={tr("izdevās")}>✓</span>)}
				{e.ms !== undefined && <span className="badge dim" title={tr("Cik ilgi ilga")}>{spanText(e.ms)}</span>}
				{e.chars !== undefined && e.chars > 0 && <span className="badge dim" title={tr("Visa atbilde rakstzīmēs")}>{e.chars.toLocaleString()} {tr("zīm.")}</span>}
				{e.kind === "text" && e.chars === undefined && bodyText.length > 0 && <span className="badge dim">{bodyText.length.toLocaleString()} {tr("zīm.")}</span>}
				{e.open && <span className="spin" aria-label={tr("darbojas")} />}
				{hasBody && (
					<button className="ghost small alog-copy" title={tr("Kopēt šo ierakstu")} onClick={doCopy}>
						{copied ? tr("Nokopēts") : tr("Kopēt")}
					</button>
				)}
			</div>
			{hasBody && open && (
				<div className="alog-body">
					<Body text={bodyText} />
					{e.cut && <div className="dim small">{tr("Ieraksts nogriezts: žurnālā ir tikai pirmās rakstzīmes.")}</div>}
				</div>
			)}
		</div>
	);
});

const PairedToolRow = memo(function PairedToolRow({
	item,
	t0,
	now,
	open,
	onToggle,
	onJump,
	readable,
	resolveSource,
}: {
	item: Extract<LogViewItem, { kind: "paired-tool" }>;
	t0: number;
	now: number;
	open: boolean;
	onToggle: (key: string, open: boolean) => void;
	/** a mail call: open the run its message set off (the recipient's work) */
	onJump?: (messageId: string) => void;
	readable: boolean;
	resolveSource?: (id: string) => string | null;
}) {
	const [copied, setCopied] = useState(false);
	const { call: c, result: r } = item;
	const hasBody = !!(c.text || r?.text);
	const toolName = c.name ?? c.title;
	const desc = useMemo(() => (readable ? describeAction(toolName, c.text, r?.text, resolveSource) : null), [readable, toolName, c.text, r?.text, resolveSource]);
	const classified = useMemo(() => (readable && (r || item.failed) ? classifyError(toolName, r?.text, r?.ok) : null), [readable, r, item.failed, toolName]);
	const isErr = item.failed || (!!classified && classified.severity !== "info");
	const doCopy = async (ev: React.MouseEvent) => {
		ev.stopPropagation();
		const text = [`[${clockMs(c.at)}] ${toolName}`, c.text ? `Input:\n${c.text}` : "", r?.text ? `Result:\n${r.text}` : ""].filter(Boolean).join("\n\n");
		const ok = await copy(text);
		setCopied(ok);
		setTimeout(() => setCopied(false), 1200);
	};
	return (
		<div className={`alog-e k-tool ${isErr ? "failed" : ""} ${item.running ? "running" : ""}`}>
			<div className={`alog-h ${hasBody ? "can" : ""}`} onClick={hasBody ? () => onToggle(item.key, open) : undefined}>
				<span className="alog-caret" aria-hidden>{hasBody ? (open ? "▾" : "▸") : ""}</span>
				<span className="alog-t" title={clockMs(c.at)}>+{spanText(c.at - t0)}</span>
				{item.isMail ? (
					<span className="alog-mail-badge" title={toolName}>→ {item.target ?? tr("ziņa")}</span>
				) : item.isDelegate ? (
					<span className="alog-del-badge" title={toolName}>↳ {item.target ?? tr("palīgs")}</span>
				) : (
					<span className="alog-gear" aria-hidden>⚙</span>
				)}
				{readable && desc ? (
					<span className="alog-title" title={toolName}>
						<span className="alog-readable-label">{desc.label}</span>
						{desc.where && <span className="dim"> · {desc.where}</span>}
						{classified ? (
							<span className={`alog-err-inline sev-${classified.severity}`}> · {classified.title}</span>
						) : desc.resultSummary ? (
							<span className="dim"> · {desc.resultSummary}</span>
						) : null}
					</span>
				) : (
					<>
						<code className="alog-tool-name">{toolName}</code>
						{item.summary && <span className="alog-title dim">{item.summary}</span>}
						{!item.summary && <span className="alog-title" />}
					</>
				)}
				{item.running ? (
					<>
						<span className="spin" aria-label={tr("darbojas")} />
						<span className="badge dim">{spanText(Math.max(0, now - c.at))}</span>
					</>
				) : classified?.severity === "warn" ? (
					<span className="warn-mark" aria-label={tr("brīdinājums")}>⚠</span>
				) : isErr ? (
					<span className="bad-mark" aria-label={tr("neizdevās")}>✗</span>
				) : (
					<span className="ok-mark" aria-label={tr("izdevās")}>✓</span>
				)}
				{item.isMail && onJump && mailIdOf(r?.text) && (
					<button
						className="ghost small alog-jump"
						title={tr("Atvērt saņēmēja gājienu, ko šī ziņa izraisīja")}
						onClick={(ev) => {
							ev.stopPropagation();
							onJump(mailIdOf(r?.text)!);
						}}
					>
						{tr("saņēmēja gājiens")} ↗
					</button>
				)}
				{r?.ms !== undefined && <span className="badge dim" title={tr("Cik ilgi ilga")}>{spanText(r.ms)}</span>}
				{r?.chars !== undefined && r.chars > 0 && <span className="badge dim" title={tr("Visa atbilde rakstzīmēs")}>{r.chars.toLocaleString()} {tr("zīm.")}</span>}
				{hasBody && (
					<button className="ghost small alog-copy" title={tr("Kopēt šo ierakstu")} onClick={doCopy}>
						{copied ? tr("Nokopēts") : tr("Kopēt")}
					</button>
				)}
			</div>
			{hasBody && open && (
				<div className="alog-body">
					{c.text && (
						<div className="alog-pair-section">
							<div className="dim small">{tr("Ievade")}</div>
							<Body text={c.text} />
						</div>
					)}
					{r?.text && (
						<div className="alog-pair-section">
							<div className="dim small">{tr("Atbilde")}</div>
							<Body text={r.text} />
							{r.cut && <div className="dim small">{tr("Ieraksts nogriezts: žurnālā ir tikai pirmās rakstzīmes.")}</div>}
						</div>
					)}
				</div>
			)}
		</div>
	);
});

const LaneGroupRow = memo(function LaneGroupRow({
	group,
	t0,
	now,
	isOpenKey,
	onToggle,
	onJump,
	readable,
	resolveSource,
}: {
	group: Extract<LogViewItem, { kind: "lane-group" }>;
	t0: number;
	now: number;
	isOpenKey: (key: string, fallback: boolean) => boolean;
	onToggle: (key: string, open: boolean) => void;
	onJump?: (messageId: string) => void;
	readable: boolean;
	resolveSource?: (id: string) => string | null;
}) {
	const open = isOpenKey(group.key, group.running);
	const who = group.lane.agent ? `${group.lane.agent} · ${group.lane.label}` : group.lane.label;
	const span = (group.running ? Math.max(now, group.startedAt) : group.endedAt) - group.startedAt;
	return (
		<div className={`alog-lane-group ${group.errors > 0 ? "failed" : ""} ${group.running ? "running" : ""}`}>
			<div className="alog-h can" onClick={() => onToggle(group.key, open)}>
				<span className="alog-caret" aria-hidden>{open ? "▾" : "▸"}</span>
				<span className="alog-t">+{spanText(group.startedAt - t0)}</span>
				<span className="badge info alog-lane" title={who}>↳ {who}</span>
				<span className="alog-title dim">
					{tr("{t} rīki", { t: group.tools })}
					{group.running && group.lastTitle ? ` · ${group.lastTitle}` : ""}
				</span>
				{group.errors > 0 && <span className="badge bad">{tr("{n} kļūdas", { n: group.errors })}</span>}
				{group.running ? <span className="spin" aria-label={tr("darbojas")} /> : group.errors > 0 ? <span className="bad-mark">✗</span> : <span className="ok-mark">✓</span>}
				<span className="badge dim">{spanText(span)}</span>
			</div>
			{open && (
				<div className="alog-lane-items">
					{group.items.map((sub) =>
						sub.kind === "paired-tool" ? (
							<PairedToolRow key={sub.key} item={sub} t0={t0} now={now} open={isOpenKey(sub.key, sub.failed)} onToggle={onToggle} onJump={onJump} readable={readable} resolveSource={resolveSource} />
						) : sub.kind === "entry" ? (
							<Entry key={sub.key} e={sub.entry} t0={t0} open={isOpenKey(sub.key, defaultEntryOpen(sub.entry))} onToggle={onToggle} />
						) : null,
					)}
				</div>
			)}
		</div>
	);
});

/** A run's entries with the live ones merged in: an entry with a number already held is replaced (a streamed answer grows). */
function merge(list: LogEntry[], e: LogEntry): LogEntry[] {
	const i = list.findIndex((x) => x.n === e.n);
	if (i >= 0) {
		const next = list.slice();
		next[i] = e;
		return next;
	}
	return e.n > (list.at(-1)?.n ?? 0) ? [...list, e] : [...list, e].sort((a, b) => a.n - b.n);
}

/** `filter`: a run id to show, or `thread:<id>` for the newest run of a thread (the chat's link); an `@<time>` suffix makes the same ask count again. */
export function AgentLog({ filter }: { filter?: string }) {
	const { projectId } = useUi();
	const vkey = viewKey(projectId);
	// what this panel showed the last time it was drawn (the run picked, the search, the open rows, the scroll): the panel is drawn
	// only while its tab is in front, so it starts again from this each time (agent-log-view.ts)
	const [restored] = useState(() => readView(vkey));
	const [runs, setRuns] = useState<LogRun[]>([]);
	const [loaded, setLoaded] = useState(false);
	const [error, setError] = useState<unknown>(null);
	const [scope, setScope] = useState<"project" | "all">(restored?.scope ?? "project");
	const [runId, setRunId] = useState<string | null>(restored?.runId ?? null);
	const [entries, setEntries] = useState<LogEntry[]>([]);
	const [groups, setGroups] = useState<Set<LogGroup>>(() => new Set(restored?.groups ?? LOG_GROUPS));
	const [lanesOnly, setLanesOnly] = useState(restored?.lanesOnly ?? false);
	// a helper's whole story in one block (default), or in time order with the run's own steps between
	const [laneMode, setLaneMode] = useState<LaneMode>(restored?.laneMode ?? "grouped");
	const [query, setQuery] = useState(restored?.query ?? "");
	const [logMode, setLogMode] = useState<"readable" | "raw">(readLogMode);
	const setAndSaveLogMode = (m: "readable" | "raw") => {
		setLogMode(m);
		try {
			localStorage.setItem(LOG_MODE_KEY, m);
		} catch {
			// storage unavailable
		}
	};
	const [follow, setFollow] = useState(restored?.follow ?? true);
	const [mode, setMode] = useState<"default" | "all" | "none">(restored?.mode ?? "default");
	const [flipped, setFlipped] = useState<Record<string, boolean>>(restored?.flipped ?? {});
	const [runsOpen, setRunsOpen] = useState(false);
	const [menuOpen, setMenuOpen] = useState(false);
	const [note, setNoteRaw] = useState<string | null>(null);
	const setNote = setNoteRaw;
	const [now, setNow] = useState(() => Date.now());
	const rootRef = useRef<HTMLDivElement>(null);
	const scrollRef = useRef<HTMLDivElement>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	const [wide, setWide] = useState(false);
	const split = useSplit("projektesana:alog-split", 34);
	const selected = useRef<string | null>(null);
	selected.current = runId;

	useEffect(() => {
		const el = rootRef.current;
		if (!el || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(([c]) => setWide((c?.contentRect.width ?? 0) >= 900));
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	useEffect(() => {
		if (!menuOpen) return;
		const down = (e: PointerEvent) => {
			if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
		};
		const key = (e: KeyboardEvent) => {
			if (e.key === "Escape") setMenuOpen(false);
		};
		document.addEventListener("pointerdown", down);
		document.addEventListener("keydown", key);
		return () => {
			document.removeEventListener("pointerdown", down);
			document.removeEventListener("keydown", key);
		};
	}, [menuOpen]);

	const loadRuns = useCallback(() => {
		call("agentlog.runs")
			.then((r) => (setRuns(r), setError(null)))
			.catch((e) => setError(e))
			.finally(() => setLoaded(true));
	}, []);
	useEffect(loadRuns, [loadRuns]);

	useEffect(
		() =>
			on("agentlog.entry", ({ run, entry }) => {
				setRuns((list) => {
					const i = list.findIndex((x) => x.runId === run.runId);
					if (i < 0) return [run, ...list].sort((a, b) => b.startedAt - a.startedAt);
					const next = list.slice();
					next[i] = run;
					return next;
				});
				if (entry && selected.current === run.runId) setEntries((list) => merge(list, entry));
			}),
		[],
	);

	const shown = useMemo(() => (scope === "all" ? runs : runs.filter((r) => r.projectId === projectId)), [runs, scope, projectId]);

	// the ask is remembered outside the panel: the layout keeps the chat's last "open this run" for as long as the panel is open, and a
	// panel that is drawn again (moved, floated, its tab in front again) must not let that old ask replace the run the user picked since
	useEffect(() => {
		if (!loaded) return;
		if (filter && isNewAsk(filter, askedFilter())) {
			const want = filter.replace(/@\d+$/, "");
			const wanted = want.startsWith("thread:") ? runs.find((r) => r.threadId === want.slice(7))?.runId : runs.some((r) => r.runId === want) ? want : undefined;
			if (wanted) {
				markAsked(filter);
				if (wanted !== runId) setRunId(wanted);
				return;
			}
		}
		if (runId && runs.some((r) => r.runId === runId)) return;
		setRunId((shown.find((r) => r.status === "running") ?? shown[0])?.runId ?? null);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [loaded, filter, runs.length, scope, projectId]);

	// the rows the user opened stay while the panel comes back to the run it had; any other run starts with its own defaults
	const rowsOf = useRef(restored?.runId ?? null);
	// where the entries were scrolled to, given back once they are drawn (only when the user was reading, not following the end)
	const scrollBack = useRef<number | null>(restored && !restored.follow ? restored.scrollTop : null);
	useEffect(() => {
		setEntries([]);
		if (rowsOf.current === null || rowsOf.current !== runId) {
			setFlipped({});
			scrollBack.current = null;
			writeScroll(vkey, 0);
		}
		rowsOf.current = null;
		if (!runId) return;
		let live = true;
		call("agentlog.read", runId)
			.then((e) => live && (setEntries((cur) => [...new Map([...e, ...cur].map((x) => [x.n, x] as const)).values()].sort((a, b) => a.n - b.n)), setError(null)))
			.catch((e) => live && setError(e));
		return () => {
			live = false;
		};
	}, [runId]);

	const run = runs.find((r) => r.runId === runId) ?? null;
	const srcProj = run?.projectId ?? projectId;
	const sourcesLoad = useLoad(() => (srcProj ? call("sources.list", srcProj) : Promise.resolve([] as Source[])), [srcProj]);
	const sourceMap = useMemo(() => new Map((sourcesLoad.data ?? []).map((s) => [s.id, s.title] as const)), [sourcesLoad.data]);
	const resolveSource = useCallback((id: string) => sourceMap.get(id) ?? null, [sourceMap]);
	const isRunActive = run?.status === "running";

	useEffect(() => {
		if (!isRunActive) return;
		setNow(Date.now());
		const t = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(t);
	}, [isRunActive]);

	const t0 = run?.startedAt ?? entries[0]?.at ?? 0;
	const hasLanes = useMemo(() => entries.some((e) => !!e.lane), [entries]);
	const visible = useMemo(
		() =>
			entries.filter(
				(e) =>
					matches(e, groups, query) &&
					(!lanesOnly || !!e.lane) &&
					!((e.kind === "text" || e.kind === "thinking") && !e.text && !e.open),
			),
		[entries, groups, query, lanesOnly],
	);
	const items = useMemo(() => buildLogItems(visible, laneMode), [visible, laneMode]);
	// a mail call → the run its message started: the run that read it (kept on the message when delivered), else that thread's first run after it was sent
	const jumpToMail = useCallback(
		async (messageId: string) => {
			// a note that goes by itself, like the other notes of this page
			const setNote = (t: string) => {
				setNoteRaw(t);
				setTimeout(() => setNoteRaw((cur) => (cur === t ? null : cur)), 4000);
			};
			try {
				const mb = await call("mailbox.list", run?.projectId ?? projectId);
				const m = mb.messages.find((x) => x.id === messageId);
				if (!m) return setNote(tr("Ziņa vairs nav pastkastē."));
				const sentAt = Date.parse(m.at);
				const target = (m.run && runs.find((x) => x.runId === m.run)) || [...runs].filter((x) => x.threadId === m.toThread && x.startedAt >= sentAt).sort((a, b) => a.startedAt - b.startedAt)[0];
				if (target) {
					if (scope === "project" && target.projectId !== projectId) setScope("all");
					setRunId(target.runId);
				} else setNote(m.state === "queued" ? tr("Saņēmējs vēl nav sācis darbu pie šīs ziņas.") : tr("Saņēmēja gājiena žurnāls nav atrasts."));
			} catch (e) {
				setNote(errText(e));
			}
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[runs, run?.projectId, projectId, scope],
	);
	const runningTool = useMemo(() => {
		for (let i = items.length - 1; i >= 0; i--) {
			const it = items[i];
			if (it.kind === "paired-tool" && it.running) return it;
		}
		return null;
	}, [items]);

	const isOpenKey = useCallback(
		(key: string, fallback: boolean) => flipped[key] ?? (mode === "all" ? true : mode === "none" ? false : fallback),
		[flipped, mode],
	);

	useEffect(() => {
		const el = scrollRef.current;
		if (follow && el) el.scrollTop = el.scrollHeight;
	}, [entries, follow, items.length]);

	// the old position is waited for a few seconds at most: later growth of the list must not pull a reader back to it
	useEffect(() => {
		const t = setTimeout(() => (scrollBack.current = null), 5000);
		return () => clearTimeout(t);
	}, []);
	useEffect(() => {
		const el = scrollRef.current;
		const want = scrollBack.current;
		if (want === null || !el || items.length === 0) return;
		// the entries may still be arriving: wait until the box is tall enough to scroll there
		if (el.scrollHeight - el.clientHeight < want) return;
		scrollBack.current = null;
		el.scrollTop = want;
	}, [items.length]);

	// every change of what the panel shows is written out, for the next time it is drawn
	useEffect(() => {
		const prev = readView(vkey);
		writeView(vkey, { runId, scope, groups: [...groups], lanesOnly, laneMode, query, follow, mode, flipped, scrollTop: prev?.runId === runId ? prev.scrollTop : 0 });
	}, [vkey, runId, scope, groups, lanesOnly, laneMode, query, follow, mode, flipped]);

	const toggle = useCallback((key: string, cur: boolean) => setFlipped((f) => ({ ...f, [key]: !cur })), []);
	const toggleGroup = (g: LogGroup) =>
		setGroups((s) => {
			const n = new Set(s);
			if (n.has(g)) n.delete(g);
			else n.add(g);
			return n;
		});

	const say = (t: string) => {
		setNote(t);
		setTimeout(() => setNote(null), 2200);
	};
	const copyAll = async () => say((await copy(run ? logMarkdown(run, visible) : "")) ? tr("Nokopēts") : tr("Nevarēja nokopēt"));
	const saveAs = (format: "md" | "jsonl") => {
		if (!runId) return;
		call("agentlog.export", runId, format)
			.then((f) => save(f.fileName, f.mime, f.text))
			.catch((e) => setError(e));
	};

	const list = (
		<div className="alog-runs" ref={split.ref} style={{ flex: `0 0 ${split.pct}%` }}>
			<div className="alog-runs-head">
				<b>{tr("Gājieni")}</b>
				<select value={scope} onChange={(e) => setScope(e.target.value as "project" | "all")} aria-label={tr("Kuru projektu gājienus rādīt")}>
					<option value="project">{tr("Šis projekts")}</option>
					<option value="all">{tr("Visi projekti")}</option>
				</select>
				<span className="dim small">{shown.length}</span>
			</div>
			<div className="alog-runs-list">
				{shown.length === 0 && loaded && <Empty title={tr("Nav neviena gājiena žurnāla")}>{tr("Uzdod aģentam kaut ko, un tas parādīsies šeit.")}</Empty>}
				{shown.map((r) => (
					<RunRow key={r.runId} r={r} on={r.runId === runId} onPick={() => setRunId(r.runId)} />
				))}
			</div>
		</div>
	);

	const narrowPicker = (
		<div className="alog-picker-wrap">
			<button className="alog-run-picker" onClick={() => setRunsOpen((o) => !o)} aria-expanded={runsOpen}>
				{run ? (
					<span className="alog-picker-summary">
						{run.status === "running" ? <span className="spin" aria-label={STATUS_LABEL.running()} /> : <span className={`alog-dot st-${run.status}`} aria-label={STATUS_LABEL[run.status]()} />}
						<b>{run.agent || "—"}</b>
						<span className="dim">{dayClock(run.startedAt)}</span>
						<span className="dim">{spanText((run.endedAt ?? now) - run.startedAt)}</span>
						<span className="dim">{tr("{t} rīki", { t: run.tools })}</span>
						{run.errors > 0 && <span className="alog-bad">{tr("{n} kļūdas", { n: run.errors })}</span>}
					</span>
				) : (
					<span className="dim">{tr("Izvēlies gājienu")}</span>
				)}
				<span className="dim small alog-picker-count">{shown.length} {runsOpen ? "▴" : "▾"}</span>
			</button>
			{runsOpen && (
				<div className="alog-runs-drawer">
					<div className="alog-runs-head">
						<b>{tr("Gājieni")}</b>
						<select value={scope} onChange={(e) => setScope(e.target.value as "project" | "all")} aria-label={tr("Kuru projektu gājienus rādīt")}>
							<option value="project">{tr("Šis projekts")}</option>
							<option value="all">{tr("Visi projekti")}</option>
						</select>
					</div>
					<div className="alog-runs-list">
						{shown.length === 0 && loaded && <Empty title={tr("Nav neviena gājiena žurnāla")}>{tr("Uzdod aģentam kaut ko, un tas parādīsies šeit.")}</Empty>}
						{shown.map((r) => (
							<RunRow
								key={r.runId}
								r={r}
								on={r.runId === runId}
								onPick={() => {
									setRunId(r.runId);
									setRunsOpen(false);
								}}
							/>
						))}
					</div>
				</div>
			)}
		</div>
	);

	const lastEventAt = entries.at(-1)?.at ?? run?.startedAt ?? now;
	const hb = isRunActive ? heartbeatState(lastEventAt, now) : null;

	const transcript = (
		<div className="alog-main">
			<Err error={error ? errText(error) : null} />
			{!wide && narrowPicker}
			<div className="alog-toolbar">
				<div className="view-toggle mini" title={tr("Lasāms: darbības parastā valodā. Izejdati: neapstrādātie rīku nosaukumi un argumenti.")}>
					<button className={logMode === "readable" ? "on" : ""} onClick={() => setAndSaveLogMode("readable")}>{tr("Lasāms")}</button>
					<button className={logMode === "raw" ? "on" : ""} onClick={() => setAndSaveLogMode("raw")}>{tr("Izejdati")}</button>
				</div>
				<input className="alog-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={tr("Meklēt žurnālā…")} aria-label={tr("Meklēt žurnālā…")} />
				<div className="alog-groups" role="group" aria-label={tr("Ierakstu veidi")}>
					{LOG_GROUPS.map((g) => (
						<button key={g} className={`chip alog-chip g-${g} ${groups.has(g) ? "on" : "off"}`} aria-pressed={groups.has(g)} onClick={() => toggleGroup(g)}>
							{GROUP_LABEL[g]()}
						</button>
					))}
					{hasLanes && (
						<button className={`chip alog-chip ${lanesOnly ? "on" : "off"}`} aria-pressed={lanesOnly} onClick={() => setLanesOnly((v) => !v)} title={tr("Rādīt tikai palīgu gājienus")}>
							{tr("Palīgi")}
						</button>
					)}
					{hasLanes && (
						<button
							className={`chip alog-chip ${laneMode === "grouped" ? "on" : "off"}`}
							aria-pressed={laneMode === "grouped"}
							onClick={() => setLaneMode((m) => (m === "grouped" ? "chronological" : "grouped"))}
							title={laneMode === "grouped" ? tr("Katra palīga darbs vienā blokā. Nospied, lai rādītu laika secībā.") : tr("Laika secībā. Nospied, lai katra palīga darbu rādītu vienā blokā.")}
						>
							{laneMode === "grouped" ? tr("Grupēti") : tr("Laika secībā")}
						</button>
					)}
				</div>
				<button
					className={`chip alog-chip ${follow ? "on" : "off"}`}
					aria-pressed={follow}
					onClick={() => setFollow((v) => !v)}
					title={tr("Ritina līdz jaunākajam ierakstam, kamēr gājiens notiek")}
				>
					↓ {tr("Sekot")}
				</button>
				<div className="alog-menu-wrap" ref={menuRef}>
					<button className="small" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)} title={tr("Darbības un gājiena detaļas")}>
						⋯
					</button>
					{menuOpen && (
						<div className="alog-menu-pop">
							{run && (
								<div className="alog-menu-meta dim small">
									<div><b>{run.agent}</b> · {STATUS_LABEL[run.status]()} · {spanText((run.endedAt ?? now) - run.startedAt)}</div>
									{run.model && <div>{run.model}{run.effort ? ` (${run.effort})` : ""}</div>}
									<div>{tr("{shown} no {total} ierakstiem", { shown: visible.length, total: entries.length })}</div>
									{run.usage.turns > 0 && <div>{tr("ievade {i} · izvade {o} · kešatmiņa {c}", { i: fmtTokens(run.usage.input), o: fmtTokens(run.usage.output), c: fmtTokens(run.usage.cacheRead) })}{costOf(run.usage)}</div>}
								</div>
							)}
							<button className="small" onClick={() => (setMode("all"), setFlipped({}), setMenuOpen(false))}>{tr("Atvērt visu")}</button>
							<button className="small" onClick={() => (setMode("none"), setFlipped({}), setMenuOpen(false))}>{tr("Aizvērt visu")}</button>
							<button className="small" disabled={!run} onClick={() => (void copyAll(), setMenuOpen(false))}>{tr("Kopēt visu")}</button>
							<button className="small" disabled={!run} onClick={() => (saveAs("md"), setMenuOpen(false))}>{tr("Saglabāt .md")}</button>
							<button className="small" disabled={!run} onClick={() => (saveAs("jsonl"), setMenuOpen(false))}>{tr("Saglabāt .jsonl")}</button>
						</div>
					)}
				</div>
				{note && <span className="dim small">{note}</span>}
			</div>
			<div
				className="alog-scroll"
				ref={scrollRef}
				onWheel={(e) => {
					scrollBack.current = null;
					if (e.deltaY < 0 && follow) setFollow(false);
				}}
				onScroll={(e) => writeScroll(vkey, e.currentTarget.scrollTop)}
			>
				{!run && loaded && <Empty title={tr("Izvēlies gājienu")} />}
				{run && entries.length === 0 && <div className="dim small alog-pad">{tr("ielādē…")}</div>}
				{items.map((it) =>
					it.kind === "paired-tool" ? (
						<PairedToolRow key={it.key} item={it} t0={t0} now={now} open={isOpenKey(it.key, it.failed)} onToggle={toggle} onJump={jumpToMail} readable={logMode === "readable"} resolveSource={resolveSource} />
					) : it.kind === "lane-group" ? (
						<LaneGroupRow key={it.key} group={it} t0={t0} now={now} isOpenKey={isOpenKey} onToggle={toggle} onJump={jumpToMail} readable={logMode === "readable"} resolveSource={resolveSource} />
					) : (
						<Entry key={it.key} e={it.entry} t0={t0} open={isOpenKey(it.key, defaultEntryOpen(it.entry))} onToggle={toggle} />
					),
				)}
				{run && entries.length > 0 && visible.length === 0 && <div className="dim small alog-pad">{tr("Nekas neatbilst filtram.")}</div>}
			</div>
			{hb && (
				<div className={`alog-heartbeat ${hb.level}`}>
					<span className="alog-hb-what">
						<span className="pulse" />
						{runningTool ? (
							<>
								{tr("Rīks:")} <code>{runningTool.call.name ?? runningTool.call.title}</code> · {spanText(Math.max(0, now - runningTool.call.at))}
							</>
						) : (
							tr("Gaida modeli")
						)}
					</span>
					<span className="alog-hb-quiet">
						{hb.level === "ok"
							? tr("aktīvs pirms {t}", { t: spanText(hb.quietMs) })
							: hb.level === "warn"
								? tr("klusums {t}", { t: spanText(hb.quietMs) })
								: tr("klusums {t} · automātiska atkārtošana pie 5m", { t: spanText(hb.quietMs) })}
					</span>
				</div>
			)}
			<div className="dim small alog-foot">{tr("Atslēgas un paroles ir aizklātas ar [***]. Žurnāli, vecāki par 30 dienām, tiek dzēsti.")}</div>
		</div>
	);

	return (
		<div className={`alog ${wide ? "wide" : "narrow"}`} ref={rootRef}>
			{wide && list}
			{wide && <SplitHandle split={split} dir="row" />}
			{transcript}
		</div>
	);
}
