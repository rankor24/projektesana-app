// The agents and their conversations: the lead first, then departments → agents → threads (fold, drag, search, rename, archive, pin, take back). One dot shows what a thread is doing.
// Phase C adds, at the top and in the menus: the Incidenti list (runs that failed, stalled or could not start, with Retry and Dismiss), a Full stop button, Pause / Resume in the
// menu of every agent and department with a "paused" badge, and pinned threads first with a pin mark. The pause and incident rules are the coordinator's (agent/coordinator.ts);
// this file only shows them and asks (OpenMausBot docs/pausing-bots.md puts the same switches in a bot's and a department's sidebar menu).
// Unread: a thread with messages the user has not had open shows its title in bold with a small count, its agent a badge with the sum beside the dot, and a folded department
// the sum of its agents (OpenMausBot src/components/SidebarThreadRow.tsx marks an unread thread with a bold title and a dot, SidebarSections.tsx the agent and section roll-ups).
// The count is main's (threads-db.ts counts it, the seen mark is set by the chat when the thread is on screen); here it is only drawn.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ROOM_MAX, ROOM_MIN } from "../../shared/room";
import type { MentionChoice } from "../../shared/mention";
import type { AgentSpec } from "../../shared/agent-types";
import { DEPARTMENT_NAME_MAX, departmentOf, type Department } from "../../shared/departments";
import { markaPill, markasOf } from "../../shared/markas";
import { LEAD_ID, type HeldView, type PauseTarget, type QueueView, type Thread, type ThreadState, type WaitingItem } from "../../shared/thread-types";
import { agentName, liveState, useThreads } from "./useThreads";
import { AGENT_DRAG_TYPE, DEPARTMENT_DRAG_TYPE, NO_DEPARTMENT, activityGroups, buildTree, dropPlace, interactive, matches, moveDepartment, placeDepartment, planAgentDrop, sameDrop, shortTitle, shortWhen, stepAgent, unusedName, type ActivityGroupId, type AgentDrop, type AgentNode, type DropPlace } from "./sidebar-tree";
import { useThreadView, useTreeState } from "./sidebar-state";
import { agentCode, agentColor, departmentColor } from "./agent-mark";
import { THREADS } from "../../shared/layout";
import { call, errText } from "../bridge";
import { ui, useUi } from "../state";
import { IncidentRow } from "./Waiting";
import { useMailbox } from "./useMailbox";
import { waitingOn } from "../../shared/a2a";
import { locale, tr } from "../i18n";

export const STATE_TEXT: Record<ThreadState, string> = {
	idle: tr("brīva"),
	queued: tr("gaida rindā"),
	running: tr("strādā"),
	"waiting-confirm": tr("gaida tavu apstiprinājumu"),
	"waiting-reply": tr("gaida atbildi"),
	interrupted: tr("pārtraukta"),
	closed: tr("slēgta"),
};

/** Five dots: idle, running, queued, waiting (both kinds), interrupted. */
const DOT: Record<ThreadState, string> = { idle: "idle", queued: "queued", running: "running", "waiting-confirm": "waiting", "waiting-reply": "waiting", interrupted: "interrupted", closed: "closed" };

export function StateDot({ state }: { state: ThreadState }) {
	return <span className={`tdot ${DOT[state]}`} title={STATE_TEXT[state]} />;
}

/** The count of unread messages: a small round badge. Nothing for none. */
export function UnreadBadge({ n, what }: { n: number; what: string }) {
	if (n <= 0) return null;
	return (
		<span className="tl-unread" title={what} aria-label={what}>
			{n > 99 ? "99+" : n}
		</span>
	);
}

const when = (iso: string) => new Date(iso).toLocaleString(locale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

interface MenuItem {
	label: string;
	run: () => void;
	disabled?: boolean;
	title?: string;
}

/** The ⋯ button of a row and its small menu: one for a thread (rename, archive) and one for a department (rename, move, delete). Closes on a click outside or Escape.
 *  (OpenMausBot draws these as two portal menus; here a row's menu is two or four lines, so it opens in place.) */
function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
	const [open, setOpen] = useState(false);
	const box = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		if (!open) return;
		const away = (e: MouseEvent) => {
			if (!box.current?.contains(e.target as Node)) setOpen(false);
		};
		const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		window.addEventListener("mousedown", away);
		window.addEventListener("keydown", key);
		return () => {
			window.removeEventListener("mousedown", away);
			window.removeEventListener("keydown", key);
		};
	}, [open]);
	return (
		<span className="tl-menu-wrap" ref={box} onClick={(e) => e.stopPropagation()}>
			<button className="ghost small tl-more" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
				⋯
			</button>
			{open && (
				<div className="tl-menu" role="menu">
					{items.map((it) => (
						<button
							key={it.label}
							role="menuitem"
							className="ghost small"
							disabled={it.disabled}
							title={it.title}
							onClick={() => {
								setOpen(false);
								it.run();
							}}
						>
							{it.label}
						</button>
					))}
				</div>
			)}
		</span>
	);
}

/** A name typed in place: Enter or leaving the field keeps it, Escape drops it (OpenMausBot's `SectionNameField` and the thread row's rename input). */
function NameField({ value, label, max, onCommit, onCancel }: { value: string; label: string; max: number; onCommit: (v: string) => void; onCancel: () => void }) {
	const [draft, setDraft] = useState(value);
	const field = useRef<HTMLInputElement>(null);
	const settled = useRef(false);
	useEffect(() => {
		field.current?.focus();
		field.current?.select();
	}, []);
	// Enter and the blur it causes must not both commit
	const settle = (save: boolean) => {
		if (settled.current) return;
		settled.current = true;
		if (save) onCommit(draft);
		else onCancel();
	};
	return (
		<input
			ref={field}
			className="tl-name-field"
			value={draft}
			maxLength={max}
			aria-label={label}
			onClick={(e) => e.stopPropagation()}
			onChange={(e) => setDraft(e.target.value)}
			onBlur={() => settle(true)}
			onKeyDown={(e) => {
				if (e.key === "Enter" && !e.nativeEvent.isComposing) {
					e.preventDefault();
					settle(true);
				} else if (e.key === "Escape") {
					e.preventDefault();
					e.stopPropagation();
					settle(false);
				}
			}}
		/>
	);
}

/** A small drawn pin: the mark of a pinned thread. */
function PinMark() {
	return (
		<svg className="tl-pin" viewBox="0 0 24 24" width="12" height="12" aria-label={tr("Piesprausta")} role="img">
			<path d="M9 3h6l-1 6 3 3v2h-5v7l-1 1-1-1v-7H5v-2l3-3z" fill="currentColor" />
		</svg>
	);
}

/** One thread: its dot, pin mark, title and time; double-click or the menu renames it, the menu pins it and archives it (closes it: the transcript stays, "Rādīt arhivētās" lists it,
 *  and "Atjaunot" takes it back). */
/** Who opened a thread, for the sidebar: the user or the app itself (no tag), or the agent that sent it work ("← BPV"). */
export type Origin = "all" | "direct" | "a2a";
export const fromAgent = (t: Thread): string | null => (t.startedBy && t.startedBy !== "user" && t.startedBy !== "app" ? t.startedBy : null);
/** The threads an origin filter keeps: direct = the user opened them, a2a = another agent did. */
export const byOrigin = (threads: readonly Thread[], o: Origin): Thread[] => (o === "all" ? [...threads] : threads.filter((t) => (o === "a2a") === (fromAgent(t) !== null)));

/** An agent as a row shows it: its full name (tooltips) and its short code (the marks). */
export interface AgentMark {
	name: string;
	code: string;
}

/** One thread in one line, the title first (2.44.0): it is the only part that shrinks, and nothing beside it is long. The project code and a "UD→AR:" prefix the
 *  row already says are left out of the title (`shortTitle`), the sender is a short mark ("← UD", none when the lead sent it), the time is five characters, the
 *  ⋯ menu floats over the end of the row on hover instead of holding a place. Only a thread that waits on other agents gets a second line, naming them.
 *  `owner`: the activity view, which has no agent rows, shows the thread's agent at the front in its department's colour. */
function ThreadRow({ t, state, current, onSelect, onRename, onClose, onPin, onReopen, onRead, project, opener, from, waits, owner }: { t: Thread; state: ThreadState; current: boolean; onSelect: () => void; onRename: (title: string) => void; onClose: () => void; onPin: (pinned: boolean) => void; onReopen: () => void; /** marks it read without opening it */ onRead: () => void; /** the open project's id, left out of the front of the title */ project: string | null; /** the agent that opened it (none: the user or the app did), for the tooltip */ opener?: AgentMark; /** the same agent when the row marks it: not when it is the lead, who opens most threads */ from?: AgentMark; /** whom it waits on (its unanswered tasks and asks) */ waits?: AgentMark[]; owner?: AgentMark & { color: string } }) {
	const [renaming, setRenaming] = useState(false);
	const busy = state === "running" || state === "queued" || state === "waiting-confirm";
	// an archived thread does not nag
	const unread = t.state === "closed" ? 0 : (t.unread ?? 0);
	if (renaming) {
		return (
			<div className="tl-thread on">
				<div className="tl-line">
					<StateDot state={state} />
					<NameField
						value={t.title}
						label={tr("Sarunas nosaukums")}
						max={80}
						onCommit={(v) => {
							setRenaming(false);
							if (v.trim() && v.trim() !== t.title) onRename(v.trim());
						}}
						onCancel={() => setRenaming(false)}
					/>
				</div>
			</div>
		);
	}
	const items: MenuItem[] = [{ label: tr("Pārdēvēt"), run: () => setRenaming(true) }];
	if (unread > 0) items.push({ label: tr("Atzīmēt kā izlasītu"), run: onRead, title: tr("Nelasīto ziņu skaits pazūd; sarunu neatver") });
	if (t.state !== "closed") items.push({ label: t.pinned ? tr("Atspraust") : tr("Piespraust"), run: () => onPin(!t.pinned), title: tr("Piespraustās sarunas ir aģenta sarakstā pirmās") });
	if (t.state !== "closed") items.push({ label: tr("Arhivēt"), run: onClose, disabled: busy, title: busy ? tr("Nevar arhivēt, kamēr saruna strādā") : tr("Slēdz sarunu; pieraksts paliek") });
	else items.push({ label: tr("Atjaunot"), run: onReopen, title: tr("Atver arhivēto sarunu atkal") });
	const waiting = !!waits && waits.length > 0 && t.state !== "closed";
	// the tooltip keeps all that the line leaves out: the whole title, whose thread it is, who opened it, its state and unread count
	const tip = [
		t.title,
		owner ? owner.name : null,
		opener ? tr("Šo sarunu atvēra aģents: {name}", { name: opener.name }) : null,
		waiting ? tr("Gaida atbildi no: {names}", { names: waits!.map((w) => w.name).join(", ") }) : null,
		unread > 0 ? `${STATE_TEXT[state]} · ${tr("nelasītas ziņas: {n}", { n: unread })}` : STATE_TEXT[state],
	]
		.filter(Boolean)
		.join("\n");
	return (
		<div className={`tl-thread ${current ? "on" : ""} ${t.state === "closed" ? "closed" : ""} ${unread > 0 ? "unread" : ""}`} onClick={onSelect} onDoubleClick={() => setRenaming(true)} title={tip}>
			<div className="tl-line">
				<StateDot state={state} />
				{owner && (
					<span className="tl-owner" style={{ color: owner.color }}>
						{owner.code}
					</span>
				)}
				{t.pinned && t.state !== "closed" && <PinMark />}
				<span className="tl-title">{shortTitle(t.title, { project, owner: t.agent, from: fromAgent(t) })}</span>
				{from && <span className="tl-from">← {from.code}</span>}
				<UnreadBadge n={unread} what={tr("nelasītas ziņas: {n}", { n: unread })} />
				{t.state === "closed" ? (
					<button className="ghost small tl-restore" onClick={(e) => (e.stopPropagation(), onReopen())} title={tr("Atver arhivēto sarunu atkal")}>
						{tr("Atjaunot")}
					</button>
				) : (
					<span className="tl-when" title={when(t.lastAt)}>
						{shortWhen(t.lastAt)}
					</span>
				)}
				<RowMenu label={tr("Sarunas darbības")} items={items} />
			</div>
			{waiting && <div className="tl-sub">{tr("gaida: {names}", { names: waits!.map((w) => w.code).join(", ") })}</div>}
		</div>
	);
}

type DeptDrop = { id: string; place: DropPlace };

interface Props {
	threads: Thread[];
	specs: AgentSpec[];
	departments: Department[];
	queue: QueueView;
	/** the thread the chat shows */
	current: string | null;
	onSelect: (id: string) => void;
	onNew: (agent: string) => void;
	onClose: (id: string) => void;
	onRename: (id: string, title: string) => Promise<unknown>;
	/** a dragged (or Alt+arrow) agent: its department (null = none) and the agent it goes before (null = last) */
	onMoveAgent: (agent: string, department: string | null, before: string | null) => Promise<unknown>;
	/** the whole department list after an add, rename, reorder or removal */
	onSaveDepartments: (list: Department[]) => Promise<unknown>;
	onError: (message: string) => void;
	/** pin or unpin a thread */
	onPin: (id: string, pinned: boolean) => Promise<unknown>;
	/** take an archived thread back */
	onReopen: (id: string) => Promise<unknown>;
	/** what the user paused, and the switches (an agent, a department, everything) */
	held: HeldView;
	onPause: (target: PauseTarget, paused: boolean) => Promise<unknown>;
	/** the runs that failed, stalled or could not start, with Retry and Dismiss */
	incidents: Extract<WaitingItem, { kind: "incident" }>[];
	projectId: string | null;
	onRetry: (id: string) => Promise<unknown>;
	onDismiss: (id: string) => Promise<unknown>;
	/** the group button in the panel's bar: opens or closes the form for a conversation with several agents */
	onNewGroup?: () => void;
	/** the group form, drawn under the bar while it is open */
	groupForm?: ReactNode;
	/** after "Atzīmēt kā izlasītu": read the list again, so the counts never wait for main's push */
	onSeen?: () => void;
}

/** The activity view's group headings. */
const GROUP_TEXT: Record<ActivityGroupId, () => string> = {
	working: () => tr("Strādā"),
	waiting: () => tr("Gaida"),
	today: () => tr("Šodien"),
	yesterday: () => tr("Vakar"),
	earlier: () => tr("Agrāk"),
	archived: () => tr("Arhivētās"),
};

/** The bar's small drawn icons (stroke, the text colour). */
const Icon = ({ d }: { d: string }) => (
	<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<path d={d} />
	</svg>
);
const ICON_GROUP = "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.7-5 6-5s6 2 6 5M19 8v6M16 11h6";
const ICON_STOP = "M7 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z";
const ICON_TREE = "M5 4v16M5 8h4M5 16h4M12 5h8v6h-8zM12 13h8v6h-8z";
const ICON_ACTIVITY = "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2";

/** The conversations panel: departments (fold, remembered) → agents (fold, activity dot, "+" for a new conversation) → threads newest first (rename, archive), a search that narrows
 *  the tree, and drag: an agent to another department or place, a department to another place (Alt+Up / Alt+Down move one place from the keyboard).
 *  Ported from OpenMausBot (Apache-2.0) src/components/SidebarSections.tsx, SidebarSectionHeader.tsx, SidebarBotDrag.tsx, SidebarThreadRow.tsx; the rules are in sidebar-tree.ts, the
 *  remembered folds in sidebar-state.ts. */
export function ThreadList({ threads, specs, departments, queue, current, onSelect, onNew, onClose, onRename, onMoveAgent, onSaveDepartments, onError, onPin, onReopen, held, onPause, incidents, projectId, onRetry, onDismiss, onNewGroup, groupForm, onSeen }: Props) {
	const [query, setQuery] = useState("");
	const [showClosed, setShowClosed] = useState(false);
	// all threads, only the ones the user opened, or only the ones another agent opened (agent-to-agent work)
	const [origin, setOrigin] = useState<Origin>("all");
	const [listView, setListView] = useThreadView();
	const mb = useMailbox(projectId);
	const [naming, setNaming] = useState<{ kind: "new"; name: string } | { kind: "rename"; id: string } | null>(null);
	const [drag, setDrag] = useState<{ kind: "agent" | "department"; id: string } | null>(null);
	const [agentDrop, setAgentDrop] = useState<AgentDrop | null>(null);
	const [deptDrop, setDeptDrop] = useState<DeptDrop | null>(null);
	const tree = useTreeState();
	const live = interactive(query);
	const searching = !live;

	const shownThreads = useMemo(() => byOrigin(threads, origin), [threads, origin]);
	const view = useMemo(() => buildTree({ specs, departments, threads: shownThreads, queue, showClosed, query, leadName: agentName(LEAD_ID, specs) }), [specs, departments, shownThreads, queue, showClosed, query]);
	const mark = (id: string): AgentMark => {
		const name = agentName(id, specs);
		return { name, code: agentCode(id, name) };
	};
	// whom each waiting thread waits on, from the mailbox
	const waitsOf = (t: Thread): AgentMark[] | undefined => (t.state === "waiting-reply" ? waitingOn(t.id, mb.messages).map(mark) : undefined);
	/** The colour of an agent's code in the activity view (agent-mark.ts: its department's). */
	const colorOf = (id: string): string => agentColor(id, specs, departments);
	/** "Atzīmēt kā izlasītu": the seen mark of each thread that has unread messages moves to its newest message (main pushes the thread back, so every count updates). */
	const markRead = (list: readonly Thread[]) => {
		const due = list.filter((t) => t.state !== "closed" && (t.unread ?? 0) > 0);
		if (due.length) void run(Promise.all(due.map((t) => call("threads.seen", t.id, projectId))).then(() => onSeen?.()));
	};
	/** The open threads of these agents under the Visas / Tiešās / Aģentu filter (what their unread count counts; a search does not narrow it). */
	const openOf = (agents: readonly string[]) => shownThreads.filter((t) => agents.includes(t.agent) && t.state !== "closed");
	const readItem = (agents: readonly string[], unread: number): MenuItem[] => (unread > 0 ? [{ label: tr("Atzīmēt visas kā izlasītas"), run: () => markRead(openOf(agents)), title: tr("Nelasīto ziņu skaits pazūd visām šīm sarunām") }] : []);
	const threadRow = (t: Thread, flat: boolean) => {
		const by = fromAgent(t);
		return (
			<ThreadRow
				key={t.id}
				t={t}
				state={liveState(t, queue)}
				current={t.id === current}
				onSelect={() => onSelect(t.id)}
				onRename={(title) => void run(onRename(t.id, title))}
				onClose={() => onClose(t.id)}
				onPin={(pinned) => void run(onPin(t.id, pinned))}
				onReopen={() => void run(onReopen(t.id))}
				onRead={() => markRead([t])}
				project={projectId}
				opener={by ? mark(by) : undefined}
				from={by && by !== LEAD_ID ? mark(by) : undefined}
				waits={waitsOf(t)}
				owner={flat ? { ...mark(t.agent), color: colorOf(t.agent) } : undefined}
			/>
		);
	};
	// the activity view: the threads of the origin filter (and the archive when shown) that the search finds by title or by agent, in groups
	const groups = useMemo(
		() => (listView === "activity" ? activityGroups(shownThreads.filter((t) => (showClosed || t.state !== "closed") && (matches(t.title, query) || matches(agentName(t.agent, specs), query) || matches(t.agent, query))), queue) : []),
		[listView, shownThreads, showClosed, query, queue, specs],
	);
	// the agents of each list, for the drop rules; "" = the group of agents in none (always a place to drop, even when empty)
	const lists = useMemo(() => {
		const m = new Map<string, string[]>(view.departments.map((d) => [d.id ?? "", d.agents.map((a) => a.id)]));
		if (!m.has("")) m.set("", []);
		return m;
	}, [view]);
	const run = (p: Promise<unknown>) => p.catch((e) => onError(errText(e)));

	// the conversation on screen opens its agent and unfolds its department, once each time it changes (a message sent to another agent, the "@" notice)
	const revealed = useRef<string | null>(null);
	useEffect(() => {
		if (!current || revealed.current === current) return;
		const t = threads.find((x) => x.id === current);
		if (!t) return;
		revealed.current = current;
		if (t.agent === LEAD_ID) return;
		tree.reveal(t.agent, view.departments.find((d) => d.agents.some((a) => a.id === t.agent))?.id ?? "");
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [current, threads]);

	const endDrag = () => {
		setDrag(null);
		setAgentDrop(null);
		setDeptDrop(null);
	};
	const dropAgent = (d: AgentDrop) => {
		const id = drag?.kind === "agent" ? drag.id : null;
		endDrag();
		const mv = id ? planAgentDrop(lists, id, d) : null;
		if (id && mv) void run(onMoveAgent(id, mv.department, mv.before));
	};
	const step = (agent: string, dir: -1 | 1) => {
		const mv = stepAgent(lists, agent, dir);
		if (mv) void run(onMoveAgent(agent, mv.department, mv.before));
	};
	const ids = departments.map((d) => d.id);
	const reorderDepartments = (next: string[]) => {
		if (next.length === ids.length && next.every((id, k) => id === ids[k])) return;
		void run(onSaveDepartments(next.map((id) => departments.find((d) => d.id === id)!)));
	};

	const names = departments.map((d) => d.name);
	const commitDepartment = (n: NonNullable<typeof naming>, draft: string) => {
		setNaming(null);
		const name = draft.replace(/\s+/g, " ").trim();
		if (!name) return;
		if (n.kind === "new") void run(onSaveDepartments([...departments, { id: "", name }]));
		else if (departments.find((d) => d.id === n.id)?.name !== name) void run(onSaveDepartments(departments.map((d) => (d.id === n.id ? { ...d, name } : d))));
	};

	/** The LBN 202-18 marka pill of a specialist (nothing for the lead, an agent with none, or a removed one). */
	const markaPillOf = (id: string) => {
		const spec = specs.find((s) => s.id === id);
		const pill = spec ? markaPill(markasOf(spec), tr("papildu marka")) : null;
		return pill ? (
			<span className="badge info tl-marka" title={pill.title}>
				{pill.text}
			</span>
		) : null;
	};

	/** One agent: its row (fold, dot, name, count, "+") and, opened, its threads. `movable`: the row may be dragged (an agent of a department; not the lead, not a removed one). */
	const agentRow = (a: AgentNode, movable: boolean) => {
		const opened = searching || tree.state.opened.includes(a.id);
		const drags = live && movable;
		const openN = a.threads.filter((t) => t.state !== "closed").length;
		const mark = agentDrop?.kind === "row" && agentDrop.agentId === a.id ? `drop-${agentDrop.place}` : "";
		// paused by itself, or by its department (a full stop is the banner at the top, not a badge on every row)
		const own = held.agents.includes(a.id);
		const byDept = !own && specs.some((s) => s.id === a.id && departmentOf(s) !== undefined && held.departments.includes(departmentOf(s)!));
		const paused = own || byDept;
		return (
			<div key={a.id} className="tl-agent">
				<div
					className={`tl-agent-row ${mark} ${drag?.kind === "agent" && drag.id === a.id ? "dragging" : ""}`}
					draggable={drags || undefined}
					onDragStart={
						drags
							? (e) => {
									e.stopPropagation();
									e.dataTransfer.effectAllowed = "move";
									e.dataTransfer.setData(AGENT_DRAG_TYPE, a.id);
									setDrag({ kind: "agent", id: a.id });
								}
							: undefined
					}
					onDragEnd={drags ? endDrag : undefined}
					onDragOver={(e) => {
						if (drag?.kind !== "agent") return;
						e.preventDefault();
						e.stopPropagation();
						const r = e.currentTarget.getBoundingClientRect();
						const next: AgentDrop | null = a.id === drag.id || !movable ? null : { kind: "row", agentId: a.id, place: dropPlace(e.clientY - r.top, r.height) };
						setAgentDrop((prev) => (sameDrop(prev, next) ? prev : next));
					}}
					onDrop={(e) => {
						if (drag?.kind !== "agent") return;
						e.preventDefault();
						e.stopPropagation();
						const r = e.currentTarget.getBoundingClientRect();
						if (a.id === drag.id || !movable) return endDrag();
						dropAgent({ kind: "row", agentId: a.id, place: dropPlace(e.clientY - r.top, r.height) });
					}}
				>
					<button
						className="ghost small tl-fold"
						aria-expanded={opened}
						title={opened ? tr("Sakļaut sarunas") : tr("Rādīt sarunas")}
						disabled={searching}
						onClick={() => tree.toggleOpened(a.id)}
						onKeyDown={(e) => {
							if (!drags || !e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
							e.preventDefault();
							step(a.id, e.key === "ArrowUp" ? -1 : 1);
						}}
					>
						{opened ? "▾" : "▸"}
					</button>
					<StateDot state={a.state} />
					{/* opened, each thread has its own count: the sum only for a closed agent */}
					{!opened && <UnreadBadge n={a.unread} what={tr("nelasītas ziņas: {n}", { n: a.unread })} />}
					<b className="tl-agent-name" onClick={() => !searching && tree.toggleOpened(a.id)} title={a.id}>
						{a.name}
					</b>
					{markaPillOf(a.id)}
					{openN > 0 && <span className="dim small">{openN}</span>}
					{a.gone && (
						<span className="badge dim" title={tr("Speciālists ir noņemts Iestatījumos")}>
							{tr("noņemts")}
						</span>
					)}
					{paused && (
						<span className="badge warn tl-paused" title={byDept ? tr("Nodaļa ir apturēta: aģents nesāk jaunu darbu") : tr("Aģents ir apturēts: tas nesāk jaunu darbu, kamēr neatsāc")}>
							{tr("apturēts")}
						</span>
					)}
					<span className="grow" />
					{/* the lead cannot be paused alone, so its menu is only there when it has something to mark read */}
					{(a.gone || a.id === LEAD_ID ? a.unread > 0 : true) && (
						<RowMenu
							label={tr("Aģenta darbības")}
							items={[
								...readItem([a.id], a.unread),
								...(a.gone || a.id === LEAD_ID
									? []
									: [
											own
												? { label: tr("Atsākt aģentu"), run: () => void run(onPause({ kind: "agent", id: a.id }, false)), title: tr("Aģents atkal sāk darbu") }
												: { label: tr("Apturēt aģentu"), run: () => void run(onPause({ kind: "agent", id: a.id }, true)), title: tr("Aptur tā darbu tūlīt un neļauj sākt jaunu, kamēr neatsāc") },
										]),
							]}
						/>
					)}
					{!a.gone && (
						<button className="ghost small tl-new" title={tr("Jauna saruna")} aria-label={tr("Jauna saruna")} onClick={() => onNew(a.id)}>
							+
						</button>
					)}
				</div>
				{opened && (
					<div className="tl-threads">
						{a.threads.map((t) => threadRow(t, false))}
						{a.threads.length === 0 && <div className="dim small tl-none">{tr("nav sarunu")}</div>}
					</div>
				)}
			</div>
		);
	};

	return (
		<div className="thread-list tl-tree">
			{/* two lines of controls (2.44.0, were four): search with the group and full-stop buttons; the origin filter with the view switch */}
			<div className="tl-bar">
				<input
					type="search"
					className="grow"
					value={query}
					placeholder={tr("Meklēt")}
					title={tr("Meklēt sarunās, aģentos un nodaļās")}
					aria-label={tr("Meklēt sarunās, aģentos un nodaļās")}
					onChange={(e) => setQuery(e.target.value)}
					onKeyDown={(e) => e.key === "Escape" && setQuery("")}
				/>
				{onNewGroup && (
					<button className="ghost tl-icon" title={tr("Viena saruna ar vairākiem aģentiem")} aria-label={tr("Jauna grupa")} onClick={onNewGroup}>
						<Icon d={ICON_GROUP} />
					</button>
				)}
				{!held.all && (
					<button className="ghost tl-icon tl-fullstop" onClick={() => void run(onPause({ kind: "all" }, true))} aria-label={tr("Pilna apturēšana")} title={tr("Pilna apturēšana: aptur visus darbus, rindu, palīgus un apakšaģentus; nekas nesākas, kamēr neatsāc")}>
						<Icon d={ICON_STOP} />
					</button>
				)}
			</div>
			<div className="tl-bar">
				<div className="tl-seg" role="group" aria-label={tr("Kuras sarunas rādīt")}>
					{(
						[
							["all", tr("Visas"), tr("Visas sarunas")],
							["direct", tr("Tiešās"), tr("Sarunas, ko atvēri tu")],
							["a2a", tr("Aģentu"), tr("Sarunas, ko atvēra cits aģents (uzdevumi, jautājumi)")],
						] as const
					).map(([id, label, title]) => (
						<button key={id} className={origin === id ? "on" : ""} aria-pressed={origin === id} title={title} onClick={() => setOrigin(id)}>
							{label}
						</button>
					))}
				</div>
				<span className="grow" />
				<div className="tl-seg" role="group" aria-label={tr("Skats")}>
					<button className={listView === "tree" ? "on" : ""} aria-pressed={listView === "tree"} aria-label={tr("Koks")} title={tr("Koks: nodaļas, aģenti, sarunas")} onClick={() => setListView("tree")}>
						<Icon d={ICON_TREE} />
					</button>
					<button className={listView === "activity" ? "on" : ""} aria-pressed={listView === "activity"} aria-label={tr("Pēc aktivitātes")} title={tr("Pēc aktivitātes: visas sarunas vienā sarakstā, jaunākās augšā")} onClick={() => setListView("activity")}>
						<Icon d={ICON_ACTIVITY} />
					</button>
				</div>
			</div>
			{groupForm}
			{held.all && (
				<div className="tl-banner" role="status">
					<b>{tr("Viss apturēts")}</b>
					<span className="dim small">{tr("Nekas nesāk darbu, kamēr neatsāc.")}</span>
					<span className="grow" />
					<button className="primary small" onClick={() => void run(onPause({ kind: "all" }, false))}>
						{tr("Atsākt visu")}
					</button>
				</div>
			)}
			{incidents.length > 0 && (
				<div className="tl-incidents">
					<div className="row small">
						<b>{tr("Incidenti")}</b>
						<span className="badge warn">{incidents.length}</span>
					</div>
					{incidents.map((i) => (
						<IncidentRow key={i.id} i={i} specs={specs} projectId={projectId} onOpen={(id) => onSelect(id)} onRetry={(id) => void run(onRetry(id))} onDismiss={(id) => void run(onDismiss(id))} />
					))}
				</div>
			)}
			{listView === "activity" ? (
				<>
					{groups.map((g) => (
						<div key={g.id} className="tl-group">
							<div className="tl-group-head">
								<span>{GROUP_TEXT[g.id]()}</span>
								<span className="tl-group-n">{g.threads.length}</span>
							</div>
							{g.threads.map((t) => threadRow(t, true))}
						</div>
					))}
					{groups.length === 0 && <div className="dim small tl-none">{searching ? tr("Nekas nav atrasts.") : tr("nav sarunu")}</div>}
				</>
			) : (
			<>
			{view.lead && agentRow(view.lead, false)}
			{view.departments.map((d) => {
				const key = d.id ?? "";
				const folded = live && tree.state.folded.includes(key);
				const own = d.id !== null;
				const renaming = naming?.kind === "rename" && naming.id === d.id;
				const headDrop = deptDrop?.id === d.id ? `drop-${deptDrop.place}` : "";
				const into = agentDrop?.kind === "end" && agentDrop.list === key;
				const at = own ? ids.indexOf(d.id!) : -1;
				return (
					<div
						key={key || "none"}
						className={`tl-dept ${into ? "drop-into" : ""}`}
						onDragOver={(e) => {
							if (drag?.kind !== "agent") return;
							e.preventDefault();
							setAgentDrop((prev) => (prev?.kind === "end" && prev.list === key ? prev : { kind: "end", list: key }));
						}}
						onDrop={(e) => {
							if (drag?.kind !== "agent") return;
							e.preventDefault();
							dropAgent({ kind: "end", list: key });
						}}
					>
						<div
							className={`tl-dept-head ${headDrop} ${drag?.kind === "department" && drag.id === d.id ? "dragging" : ""}`}
							draggable={(live && own && !renaming) || undefined}
							onDragStart={
								live && own
									? (e) => {
											e.dataTransfer.effectAllowed = "move";
											e.dataTransfer.setData(DEPARTMENT_DRAG_TYPE, d.id!);
											setDrag({ kind: "department", id: d.id! });
										}
									: undefined
							}
							onDragEnd={endDrag}
							onDragOver={(e) => {
								if (drag?.kind !== "department" || !own) return;
								e.preventDefault();
								e.stopPropagation();
								const r = e.currentTarget.getBoundingClientRect();
								const next: DeptDrop | null = d.id === drag.id ? null : { id: d.id!, place: dropPlace(e.clientY - r.top, r.height) };
								setDeptDrop((prev) => (prev?.id === next?.id && prev?.place === next?.place ? prev : next));
							}}
							onDrop={(e) => {
								if (drag?.kind !== "department" || !own) return;
								e.preventDefault();
								e.stopPropagation();
								const r = e.currentTarget.getBoundingClientRect();
								const from = drag.id;
								endDrag();
								if (from !== d.id) reorderDepartments(placeDepartment(ids, from, d.id!, dropPlace(e.clientY - r.top, r.height)));
							}}
						>
							{renaming ? (
								<NameField value={d.name} label={tr("Nodaļas nosaukums")} max={DEPARTMENT_NAME_MAX} onCommit={(v) => commitDepartment(naming!, v)} onCancel={() => setNaming(null)} />
							) : (
								<button
									className="ghost tl-dept-toggle"
									aria-expanded={!folded}
									title={folded ? tr("Atvērt nodaļu") : tr("Sakļaut nodaļu")}
									disabled={searching}
									onClick={() => tree.toggleFolded(key)}
									onKeyDown={(e) => {
										if (!live || !own || !e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
										e.preventDefault();
										reorderDepartments(moveDepartment(ids, d.id!, e.key === "ArrowUp" ? -1 : 1));
									}}
								>
									<span className="tl-chev">{folded ? "▸" : "▾"}</span>
									<span className="tl-dept-name">{d.name}</span>
									{own && held.departments.includes(d.id!) && (
										<span className="badge warn tl-paused" title={tr("Nodaļa ir apturēta: tās aģenti nesāk jaunu darbu")}>
											{tr("apturēta")}
										</span>
									)}
									{folded && <UnreadBadge n={d.unread} what={tr("nelasītas ziņas: {n}", { n: d.unread })} />}
									{folded && d.active > 0 && (
										<>
											<StateDot state={d.state} />
											<span className="dim small">{d.active}</span>
										</>
									)}
								</button>
							)}
							{live && own && !renaming && (
								<RowMenu
									label={tr("Nodaļas darbības")}
									items={[
										...readItem(
											d.agents.map((a) => a.id),
											d.unread,
										),
										{ label: tr("Pārdēvēt"), run: () => setNaming({ kind: "rename", id: d.id! }) },
										held.departments.includes(d.id!)
											? { label: tr("Atsākt nodaļu"), run: () => void run(onPause({ kind: "department", id: d.id! }, false)), title: tr("Nodaļas aģenti atkal sāk darbu") }
											: { label: tr("Apturēt nodaļu"), run: () => void run(onPause({ kind: "department", id: d.id! }, true)), title: tr("Aptur visu nodaļas darbu tūlīt un neļauj sākt jaunu, kamēr neatsāc") },
										{ label: tr("Uz augšu"), run: () => reorderDepartments(moveDepartment(ids, d.id!, -1)), disabled: at <= 0 },
										{ label: tr("Uz leju"), run: () => reorderDepartments(moveDepartment(ids, d.id!, 1)), disabled: at < 0 || at >= ids.length - 1 },
										{
											label: tr("Dzēst nodaļu"),
											run: () => {
												tree.forget(d.id!);
												void run(onSaveDepartments(departments.filter((x) => x.id !== d.id)));
											},
											disabled: d.agents.length > 0,
											title: d.agents.length > 0 ? tr("Nodaļā ir aģenti: vispirms pārvieto tos citur") : tr("Noņem tukšo nodaļu"),
										},
									]}
								/>
							)}
						</div>
						{!folded && (
							<div className="tl-dept-body">
								{d.agents.map((a) => agentRow(a, true))}
								{d.agents.length === 0 && !searching && <div className="dim small tl-none">{drag?.kind === "agent" ? tr("Atlaid šeit") : tr("nav aģentu")}</div>}
							</div>
						)}
					</div>
				);
			})}
			{live && drag?.kind === "agent" && !view.departments.some((d) => d.id === null) && (
				<div
					className={`tl-dept tl-slot ${agentDrop?.kind === "end" && agentDrop.list === "" ? "drop-into" : ""}`}
					onDragOver={(e) => {
						e.preventDefault();
						setAgentDrop((prev) => (prev?.kind === "end" && prev.list === "" ? prev : { kind: "end", list: "" }));
					}}
					onDrop={(e) => {
						e.preventDefault();
						dropAgent({ kind: "end", list: "" });
					}}
				>
					{NO_DEPARTMENT()}: {tr("atlaid šeit, lai izņemtu no nodaļas")}
				</div>
			)}
			{view.removed.length > 0 && (
				<div className="tl-dept">
					<div className="tl-dept-head">
						<span className="tl-dept-name dim">{tr("Noņemtie aģenti")}</span>
					</div>
					<div className="tl-dept-body">{view.removed.map((a) => agentRow(a, false))}</div>
				</div>
			)}
			{searching && !view.lead && view.departments.length === 0 && view.removed.length === 0 && <div className="dim small tl-none">{tr("Nekas nav atrasts.")}</div>}
			{live &&
				(naming?.kind === "new" ? (
					<div className="tl-dept-head">
						<NameField value={naming.name} label={tr("Nodaļas nosaukums")} max={DEPARTMENT_NAME_MAX} onCommit={(v) => commitDepartment(naming, v)} onCancel={() => setNaming(null)} />
					</div>
				) : (
					<button className="ghost small tl-add" onClick={() => setNaming({ kind: "new", name: unusedName(tr("Jauna nodaļa"), names) })}>
						{tr("+ nodaļa")}
					</button>
				))}
			</>
			)}
			<label className="small dim tl-closed">
				<input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} /> {tr("Rādīt arhivētās")}
			</label>
		</div>
	);
}

/**
 * The chat's header line for another agent's conversation: whose it is and its title. The lead's chat has no such line, and the
 * list of conversations is the sidebar's (Sarunas), not a button here. This line never grows.
 */
export function ThreadPanel({ current, threads, specs, queue }: { threads: Thread[]; specs: AgentSpec[]; queue: QueueView; current: string | null }) {
	const t = threads.find((x) => x.id === current);
	if (!t) return null;
	return (
		<div className="threads-line">
			<StateDot state={liveState(t, queue)} />
			<span className="threads-now" title={`${agentName(t.agent, specs)} · ${t.title}`}>
				{agentName(t.agent, specs)} · {t.title}
			</span>
		</div>
	);
}

/** The app's departments, in their order; reloaded when main says data changed and when the window gets focus again (the Aģenti page may be in another window). */
function useDepartments() {
	const { tick } = useUi();
	const [list, setList] = useState<Department[] | null>(null);
	const reload = useCallback(() => {
		call("departments.list")
			.then((v) => setList(v.departments))
			.catch(() => undefined);
	}, []);
	useEffect(reload, [tick, reload]);
	useEffect(() => {
		window.addEventListener("focus", reload);
		return () => window.removeEventListener("focus", reload);
	}, [reload]);
	return { list, setList };
}

/** The list of conversations as a window: departments, their agents and threads, a new conversation, rename, archive, the archived ones. */
export function ThreadsWindow() {
	const { projectId, thread: selId } = useUi();
	const T = useThreads(projectId);
	const D = useDepartments();
	const [err, setErr] = useState<string | null>(null);
	const [grouping, setGrouping] = useState(false);
	if (!projectId) return <div className="threads-win dim">{tr("Atver projektu, lai redzētu sarunas.")}</div>;
	return (
		<div className="threads-win">
			{err && <div className="err small">{err}</div>}
			{D.list && (
				<ThreadList
					threads={T.threads}
					specs={T.specs}
					departments={D.list}
					queue={T.queue}
					current={T.viewId}
					onSelect={(id) => {
						T.select(id);
						// a click on a thread opens it: it is read, whatever the chat's idea of the window being in front (2.44.0)
						if ((T.threads.find((t) => t.id === id)?.unread ?? 0) > 0) void call("threads.seen", id, projectId)
								.then(() => T.reload())
								.catch((e) => setErr(errText(e)));
					}}
					onNew={(a) => void T.open(a).catch((e) => setErr(errText(e)))}
					onClose={(id) =>
						void T.close(id)
							.then(() => id === selId && ui.selectThread(null))
							.catch((e) => setErr(errText(e)))
					}
					onRename={(id, title) => T.rename(id, title)}
					// the agents and departments are saved in main; the bump makes every panel of this window (Aģenti, the chat's roster) read them again
					onMoveAgent={(agent, department, before) => call("agents.move", agent, department, before).then(() => ui.bump())}
					onSaveDepartments={(list) =>
						call("departments.save", list).then((saved) => {
							D.setList(saved);
							ui.bump();
						})
					}
					onError={setErr}
					onPin={T.pin}
					onReopen={T.reopen}
					held={T.queue.held}
					onPause={T.pause}
					incidents={T.incidents}
					projectId={projectId}
					onRetry={T.retry}
					onDismiss={T.dismiss}
					onNewGroup={() => setGrouping((g) => !g)}
					groupForm={grouping && <NewRoom specs={T.specs} onMake={(members) => void T.open(members[0], members).catch((e) => setErr(errText(e)))} onClose={() => setGrouping(false)} />}
					onSeen={T.reload}
				/>
			)}
		</div>
	);
}

/** The "@" list above the message box (OpenMausBot MentionMenu): agents, then departments, then everyone, each under its heading once there is more than one kind.
 *  `unmatched`: the name typed when nothing fits it. */
export function MentionPop({ options, active, unmatched, onPick, onActive, specs, departments }: { options: MentionChoice[]; active: number; unmatched: string | null; onPick: (id: string) => void; onActive: (i: number) => void; /** for the agents' coloured codes (agent-mark.ts) */ specs: readonly AgentSpec[]; departments: readonly Department[] }) {
	const list = useRef<HTMLDivElement>(null);
	useEffect(() => {
		list.current?.querySelector(`[data-mention="${active}"]`)?.scrollIntoView({ block: "nearest" });
	}, [active, options.length]);
	if (options.length === 0) return unmatched ? <div className="mention-pop mention-none small dim" role="status">{tr("Nav aģenta «{name}».", { name: unmatched })}</div> : null;
	const headed = new Set(options.map((o) => o.kind)).size > 1;
	const heading = { agent: tr("Aģenti"), department: tr("Nodaļas"), everyone: tr("Visiem") };
	return (
		<div className="mention-pop" role="listbox" ref={list}>
			{options.map((o, i) => (
				<Fragment key={`${o.kind}:${o.id}`}>
					{headed && o.kind !== options[i - 1]?.kind && <div className="mention-head small dim" role="presentation">{heading[o.kind]}</div>}
					<button data-mention={i} role="option" aria-selected={i === active} className={`ghost ${i === active ? "on" : ""}`} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => onActive(i)} onClick={() => onPick(o.id)} title={o.kind === "everyone" ? tr("Rinda visiem nonāk pie BPV vienīgā: viņš izlemj, kam to nodot.") : o.description}>
						{/* an agent as the conversation list and the chat mark it: "@AR" in its department's colour (2.45.0) */}
						{o.kind === "agent" ? (
							<span className="agent-tag" style={{ color: agentColor(o.id, specs, departments) }}>
								@{agentCode(o.id, o.name)}
							</span>
						) : (
							<b style={o.kind === "department" ? { color: departmentColor(o.id, departments) ?? undefined } : undefined}>@{o.id}</b>
						)}{" "}
						<span className="dim">{o.kind === "everyone" ? tr("Visi — nonāk pie BPV") : o.kind === "department" ? `${o.name} · ${o.members!.join(", ")}` : o.id === LEAD_ID ? tr("Vadošais aģents") : o.name}</span>
					</button>
				</Fragment>
			))}
		</div>
	);
}

/** The group form, opened by the group button in the panel's bar: tick the members, in the order they should stand (the first is the room's lead). */
function NewRoom({ specs, onMake, onClose }: { specs: readonly { id: string; name: string }[]; onMake: (members: string[]) => void; onClose: () => void }) {
	const [picked, setPicked] = useState<string[]>([]);
	const close = () => {
		setPicked([]);
		onClose();
	};
	return (
		<div className="confirm">
			<div className="small dim">{tr("Atzīmē {min}–{max} aģentus. Pirmais ir grupas vadītājs: viņš atbild, ja nevienu nepiemini.", { min: ROOM_MIN, max: ROOM_MAX })}</div>
			<div style={{ maxHeight: 220, overflow: "auto" }}>
				{specs.map((s) => {
					const at = picked.indexOf(s.id);
					return (
						<label key={s.id} className="row small">
							<input type="checkbox" checked={at >= 0} disabled={at < 0 && picked.length >= ROOM_MAX} onChange={() => setPicked(at >= 0 ? picked.filter((x) => x !== s.id) : [...picked, s.id])} />
							<span className="grow">{s.name}</span>
							{at === 0 && <span className="badge">{tr("vadītājs")}</span>}
						</label>
					);
				})}
			</div>
			<div className="row">
				<span className="grow" />
				<button className="ghost small" onClick={close}>{tr("Atcelt")}</button>
				<button className="primary small" disabled={picked.length < ROOM_MIN} onClick={() => (onMake(picked), close())}>{tr("Izveidot grupu")}</button>
			</div>
		</div>
	);
}

/** The list "/" opens: the ready skills, drawn like the "@" list. */
export function SlashPop({ options, active, onPick, onActive }: { options: { name: string; description: string }[]; active: number; onPick: (name: string) => void; onActive: (i: number) => void }) {
	const list = useRef<HTMLDivElement>(null);
	useEffect(() => {
		list.current?.querySelector(`[data-slash="${active}"]`)?.scrollIntoView({ block: "nearest" });
	}, [active, options.length]);
	if (options.length === 0) return null;
	return (
		<div className="mention-pop" role="listbox" ref={list}>
			<div className="mention-head small dim" role="presentation">{tr("Prasmes")}</div>
			{options.map((o, i) => (
				<button key={o.name} data-slash={i} role="option" aria-selected={i === active} className={`ghost ${i === active ? "on" : ""}`} title={o.description} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => onActive(i)} onClick={() => onPick(o.name)}>
					<b>/{o.name}</b> <span className="dim">{o.description.slice(0, 80)}</span>
				</button>
			))}
		</div>
	);
}

/** A message went to another agent's thread: it does not show in this chat, so say where it went. */
export function SentNotice({ name, onOpen, onClose }: { name: string; onOpen: () => void; onClose: () => void }) {
	return (
		<div className="row small notice">
			<span>{tr("Nosūtīts: {name}.", { name: name })}</span>
			<button className="ghost small" onClick={onOpen}>
				{tr("Atvērt sarunu")}</button>
			<button className="ghost small x" onClick={onClose}>
				×
			</button>
		</div>
	);
}
