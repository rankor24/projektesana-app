// One line above the panel bar for every run that is going, the agents' and the app's own folder scan, in any project, so
// background work stays visible when a floating panel covers the dock or another project is open. Gone when nothing runs.
// Each run reads project · department · agent · conversation · task · what it does now (Boris 2026-12-03: "1 line per agent
// is overkill"). When the runs do not fit the width, the line rolls; it stops while the pointer is on it. A run that ended
// stays for a few seconds with how it ended and what it changed. A click on a run opens its conversation.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { changesText, groupRuns, isRunning, runAgent, runThread, type Activity } from "../../shared/activity";
import type { ProjectRow } from "../../shared/api";
import type { AgentSpec } from "../../shared/agent-types";
import { departmentOf, type Department } from "../../shared/departments";
import { mustRoll, rollSeconds, stripSegments } from "../../shared/project-cards";
import { useActivity } from "../activity";
import { call, on } from "../bridge";
import { ui, useUi } from "../state";
import { windows } from "../windows";
import { duration, summaryOf } from "./RunCard";
import { agentName, openThread } from "./useThreads";
import { tr } from "../i18n";

const LINGER_MS = 8000;

/** The project as the line names it: its folder name with the underscores read as spaces ("BD424-2026 Riga Duntes 8"); the id in front when the name does not start with it. */
function projectLabel(p: ProjectRow): string {
	const name = p.name.replace(/_/g, " ").replace(/\s+/g, " ").trim();
	return name.toUpperCase().startsWith(p.id.toUpperCase()) ? name : `${p.id} ${name}`.trim();
}

/** The user asked the system for less motion: the line does not roll, it is cut at the edge (the whole run is in the tooltip). */
const lessMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** What the run is doing now: its newest step that says something. */
function nowLine(lines: Activity[]): Activity | null {
	for (let i = lines.length - 1; i >= 0; i--) {
		const l = lines[i];
		if (l.kind === "tool" || l.kind === "thinking" || l.kind === "note" || l.kind === "confirm" || l.kind === "answer") return l;
	}
	return null;
}

/** The names the line needs and the runs carry only as ids: projects, agents, departments, conversation titles. */
function useNames(projectIds: string[], threadKey: string) {
	const [projects, setProjects] = useState<ProjectRow[]>([]);
	const [specs, setSpecs] = useState<AgentSpec[]>([]);
	const [departments, setDepartments] = useState<Department[]>([]);
	const [titles, setTitles] = useState<Record<string, string>>({});
	useEffect(() => {
		const load = () => {
			call("projects.list").then(setProjects).catch(() => undefined);
			call("agents.list").then((v) => setSpecs(v.specs)).catch(() => undefined);
			call("departments.list").then((d) => setDepartments(d.departments)).catch(() => undefined);
		};
		load();
		// an agent edit (name, department) is "agent"; the departments are saved with the settings
		const offData = on("data.changed", (e) => {
			if (e.what.includes("projects") || e.what.includes("agent") || e.what.includes("settings")) load();
		});
		// a thread renamed or titled after its run started: the line follows
		const offThread = on("threads.changed", (e) => setTitles((t) => (t[e.thread.id] === e.thread.title ? t : { ...t, [e.thread.id]: e.thread.title })));
		return () => {
			offData();
			offThread();
		};
	}, []);
	// the conversations of the projects that have a run: read again when the set of projects or threads with a run changes
	const key = `${projectIds.join("|")}#${threadKey}`;
	useEffect(() => {
		for (const pid of projectIds) {
			call("threads.list", pid === "_" ? null : pid)
				.then((list) => setTitles((t) => ({ ...t, ...Object.fromEntries(list.map((x) => [x.id, x.title])) })))
				.catch(() => undefined);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key]);
	return { projects, specs, departments, titles };
}

export function StatusStrip() {
	const acts = useActivity();
	const { projectId } = useUi();
	// the state only makes the strip draw again each second; the time is read now, as the state is stale after an idle spell
	const [, setTick] = useState(0);
	const now = Date.now();
	const runs = groupRuns(acts)
		.map((g) => ({ ...g, end: g.lines.find((l) => l.kind === "done" || l.kind === "error") ?? null }))
		.filter((g) => isRunning(g.lines) || (g.end && now - Date.parse(g.end.at) < LINGER_MS));
	const shown = runs.length > 0;
	// the projects of the agents' runs, and their threads: a thread not seen before makes the titles read again
	const agentRuns = runs.filter((g) => g.lines[0].who === "agent");
	const pids = [...new Set(agentRuns.map((g) => g.lines[0].project ?? "_"))].sort();
	const threadKey = [...new Set(agentRuns.map((g) => runThread(g.lines) ?? ""))].sort().join(",");
	const names = useNames(pids, threadKey);
	// tick while something is shown: elapsed time moves and finished runs leave on time
	useEffect(() => {
		if (!shown) return;
		const t = setInterval(() => setTick((n) => n + 1), 1000);
		return () => clearInterval(t);
	}, [shown]);

	const box = useRef<HTMLDivElement>(null);
	const copy = useRef<HTMLSpanElement>(null);
	const [roll, setRoll] = useState<number | null>(null);
	// measured after every draw (the text changes each second) and when the window is resized; set only on a change, so no loop
	useLayoutEffect(() => {
		const b = box.current;
		const c = copy.current;
		if (!b || !c) return;
		const w = c.scrollWidth;
		const next = !lessMotion() && mustRoll(w, b.clientWidth, roll !== null) ? rollSeconds(w) : null;
		if (next !== roll) setRoll(next);
	});
	useEffect(() => {
		const b = box.current;
		if (!b || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => setTick((n) => n + 1));
		ro.observe(b);
		return () => ro.disconnect();
	}, [shown]);

	if (!shown) return null;

	const items = runs.map(({ run, lines, end }) => {
		const first = lines[0];
		// a run the user started opens before its first event: its first line has no agent and no thread yet, a later one does (never read `lines[0]` alone for them)
		const agent = runAgent(lines);
		const thread = runThread(lines);
		const start = lines.find((l) => l.kind === "start");
		const cur = nowLine(lines);
		const app = first.who === "app";
		const spec = agent ? names.specs.find((s) => s.id === agent) : undefined;
		const deptId = spec ? departmentOf(spec) : undefined;
		const department = app ? tr("Lietotne") : deptId ? (names.departments.find((d) => d.id === deptId)?.name ?? deptId) : null;
		const proj = first.project ? names.projects.find((p) => p.id === first.project) : undefined;
		const segs = stripSegments({
			project: proj ? projectLabel(proj) : first.project,
			department,
			agent: app ? tr("Nolasīšana") : agent ? agentName(agent, names.specs) : tr("Aģents"),
			conversation: thread ? (names.titles[thread] ?? null) : null,
			task: start?.text ?? null,
		});
		const took = (end ? Date.parse(end.at) : now) - Date.parse(first.at);
		const progress = cur?.progress && cur.progress.total ? cur.progress.done / cur.progress.total : null;
		const s = end ? summaryOf(lines) : null;
		const action = end ? (end.kind === "error" ? end.text : (s && changesText(s.changes)) || tr("Pabeigts")) : (cur?.text ?? tr("sāk…"));
		const open = () => {
			if (app) return windows.open("projekts");
			if (thread) openThread(first.project, thread);
			else if (first.project && first.project !== projectId) ui.setProject(first.project);
		};
		const title = [...segs.map((g) => g.text), action].filter(Boolean).join("\n");
		return { run, first, thread, end, app, segs, action, took, progress, open, title };
	});

	const row = (hidden: boolean) =>
		items.map((x) => (
			<span key={x.run} className={`strip-item ${x.end ? (x.end.kind === "error" ? "failed" : "done") : "running"}`} title={x.title}>
				{x.end ? <span className={x.end.kind === "error" ? "bad-mark" : "ok-mark"}>{x.end.kind === "error" ? "✗" : "✓"}</span> : <span className="pulse" />}
				<button className="strip-open" tabIndex={hidden ? -1 : 0} onClick={x.open}>
					{x.segs.map((g) => (
						<span key={g.part} className={`strip-part sp-${g.part}`}>
							{g.text}
						</span>
					))}
					<span className="strip-now">{x.action}</span>
				</button>
				{x.progress !== null && !x.end && (
					<span className="strip-bar" aria-hidden>
						<span style={{ width: `${Math.round(x.progress * 100)}%` }} />
					</span>
				)}
				<span className="dim small" aria-hidden>{duration(x.took)}</span>
				{!x.app && !x.end && x.thread && (
					<button className="strip-stop" tabIndex={hidden ? -1 : 0} title={tr("Apturēt")} aria-label={tr("Apturēt")} onClick={() => void call("threads.stop", x.thread!)}>
						■
					</button>
				)}
			</span>
		));

	return (
		<div ref={box} className={`status-strip ${roll ? "rolling" : ""}`} role="status" aria-live="polite">
			<div className="strip-track" style={roll ? { animationDuration: `${roll}s` } : undefined}>
				<span ref={copy} className="strip-copy">
					{row(false)}
				</span>
				{roll && (
					<span className="strip-copy" aria-hidden>
						{row(true)}
					</span>
				)}
			</div>
		</div>
	);
}
