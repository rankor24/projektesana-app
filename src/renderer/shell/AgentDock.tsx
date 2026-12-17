// The agent dock: right half of the split view. Fokuss header, the conversation, the input.
// Events stream from main (agent.event); a `confirm` event shows the batch with Atļaut / Noraidīt.
// What the agent does between the question and the answer (thinking, tool calls, sources, facts) is the run card,
// drawn from the activity feed (main/activity.ts), not from the raw events.
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import type { Source } from "../../core/model";
import { addActivity, groupRuns, isRunning, type Activity } from "../../shared/activity";
import { useActivity } from "../activity";
import { PastRunCard, RunCard } from "./RunCard";
import { NoticePill, WorkStream } from "./WorkStream";
import { AnswerText, MailCard, type A2ACtx } from "./A2A";
import { apply, historyLines, placeSteered, runLines, stamp, startChatStreams, startsRun, streamedLines, type Line } from "./chat-lines";
import { fmtAt, splitNext } from "../../shared/chat-extras";
import { loadDraft, saveDraft } from "../drafts";
import { HeldMessage } from "./HeldMessage";
import { PlanBlock } from "./PlanBlock";
import { VoiceButton } from "./VoiceButton";
import { attachBus } from "../attach-bus";
import { Icon } from "../icons";
import { Markdown } from "./Markdown";
import { effectiveMode, focusForSend } from "../../shared/view-context";
import type { AgentStatus, ChatAttachmentRef, ContextInfo, RunRecord } from "../../shared/api";
import { fmtTokens } from "../../shared/tokens";
import { ACCEPT, pastedFiles, readAttachment, sizeText, type Pending } from "../attach";
import { call, errText, on } from "../bridge";
import { ui, useUi } from "../state";
import { useLoad } from "../ui";
import { windows, type PanelId } from "../windows";
import { readUi } from "../../shared/ui-instruction";
import { runUi } from "../run-ui";
import { bimcraft } from "../preview/IfcView";
import { mentionChoices, mentionQueryAt, mentionRanges, parseMention } from "../../shared/mention";
import { MentionMirror, MentionText } from "./MentionText";
import { parseEveryone } from "../../shared/everyone";
import { BPV_ID } from "../../shared/departments";
import { LaneHead, LaneRows, whyText } from "./Lane";
import { ProcessStrip } from "./ProcessStrip";
import { followMouse } from "./drag";
import { MentionPop, SentNotice, SlashPop, ThreadPanel } from "./ThreadList";
import { BURST, LEARN, SETUP, slashQueryAt } from "../../shared/slash";
import { GOAL, memberName } from "../../shared/room";
import { currentWave } from "../../shared/wave";
import { agentName, useThreads } from "./useThreads";
import { Waiting } from "./Waiting";
import { TeamOffer } from "./TeamOffer";
import { tr } from "../i18n";
import { confirmNotes } from "../../shared/confirm-text";
import { describeBatch, noticeModel, noticeTopic, splitNoticeParts } from "../../shared/work-view";
import type { NoticeTopic } from "../../shared/types";

/** A piece of an answer as the chat draws it: the agent's words, or an app notice inside them (an answer from before 2.39.0 carried them as "[lietotne]" lines). */
type Piece = { kind: "text"; text: string } | { kind: "notice"; text: string; topic?: NoticeTopic };
import { splitQuotes } from "../../shared/quote";
import { composeWithCitations, splitTranscriptCitations, type CitationAttachment } from "../../shared/citations";
import { findInChat, highlightQuote, isFindShortcut, showFinds } from "../quote-dom";
import { highlightCitationSource } from "../citations-dom";
import { CitationSelectionToolbar, ComposerCitations, SentCitations } from "./CitationUI";

const INPUT_H_KEY = "projektesana.chatInputHeight";
const DOCK_MODE_KEY = "projektesana:dock-mode";
/** the message box: never smaller than its two lines, never taller than most of the window (the chat above must stay in sight) */
const INPUT_H_MIN = 52;
const clampInputH = (h: number) => Math.round(Math.max(INPUT_H_MIN, Math.min(h, Math.max(INPUT_H_MIN, window.innerHeight * 0.7))));

function readDockMode(): "chat" | "work" {
	try {
		return localStorage.getItem(DOCK_MODE_KEY) === "work" ? "work" : "chat";
	} catch {
		return "chat";
	}
}

function readInputH(): number | null {
	try {
		const v = Number(localStorage.getItem(INPUT_H_KEY));
		return Number.isFinite(v) && v > 0 ? clampInputH(v) : null;
	} catch {
		return null;
	}
}

export function AgentDock() {
	startChatStreams();
	const { projectId, focus, view, viewChoice } = useUi();
	const T = useThreads(projectId, { markSeen: true });
	const { selId, viewId, viewThread, leadPath, viewKey } = T;
	// Auto adds one item built from the viewer to every message (the 3D tab); Manual sends only the Fokuss (documents)
	const mode = effectiveMode(viewChoice, view.kind);
	const sendFocus = useMemo(() => focusForSend(focus, mode, view), [focus, mode, view]);
	const status = useLoad<AgentStatus>(() => call("agent.status"), []);
	const tasks = useLoad(() => call("tasks.list"), []);
	const sourcesLoad = useLoad(() => (projectId ? call("sources.list", projectId) : Promise.resolve([] as Source[])), [projectId]);
	const sourceMap = useMemo(() => new Map((sourcesLoad.data ?? []).map((s) => [s.id, s.title] as const)), [sourcesLoad.data]);
	const resolveSource = useCallback((id: string) => sourceMap.get(id) ?? null, [sourceMap]);
	const [dockMode, setDockMode] = useState<"chat" | "work">(readDockMode);
	const setAndSaveDockMode = (m: "chat" | "work") => {
		setDockMode(m);
		try {
			localStorage.setItem(DOCK_MODE_KEY, m);
		} catch {
			// storage unavailable
		}
	};
	const [lines, setLines] = useState<Line[]>([]);
	const [runId, setRunId] = useState<string | null>(null);
	const [text, setText] = useState("");
	const [err, setErr] = useState<string | null>(null);
	const runRef = useRef<string | null>(null);
	/** the current run is still waiting in the queue (no event has come yet) */
	const queuedRef = useRef(false);
	const [chatEl, setChatEl] = useState<HTMLDivElement | null>(null);
	/** the chat follows the newest text while the user is at the bottom; scrolled up to read, it stays where they are */
	const stick = useRef(true);
	const fileRef = useRef<HTMLInputElement>(null);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	/** the message box's own height, set by dragging its top edge up (empty: the two-line default); kept per computer */
	const [inputH, setInputH] = useState<number | null>(readInputH);
	// files waiting to go with the next message: pasted screenshots, dropped or picked files
	const [pending, setPending] = useState<Pending[]>([]);
	/** citations of chat text ("Citēt"), each with the user's own answer to it, going with the next message; kept when another thread is opened, so a citation can be carried to another agent */
	const [citations, setCitations] = useState<CitationAttachment[]>([]);
	/** the cite card was closed with Ctrl+Enter: send once the citation is in */
	const sendAfterCite = useRef(false);
	/** scrolled up away from the newest line: the "Uz jaunāko" button shows */
	const [away, setAway] = useState(false);
	/** the message box holds an edit of the user's last message: Sūtīt resends it in a branch (threads.redo); `editPrev` is what the box held before */
	const [editing, setEditing] = useState(false);
	const editPrev = useRef("");
	/** the find bar (Ctrl+F): the words, and which find is current (any integer; shown modulo the count) */
	const [find, setFind] = useState<{ q: string; at: number } | null>(null);
	const [findCount, setFindCount] = useState(0);
	const findRef = useRef<HTMLInputElement>(null);
	const [dockEl, setDockEl] = useState<HTMLElement | null>(null);
	const [reading, setReading] = useState(0);
	const [dragging, setDragging] = useState(false);
	const [compacting, setCompacting] = useState(false);
	const acts = useActivity();
	/** the runs main's live feed still has (the last 600 lines of all runs): only these can still be going */
	const liveRuns = useMemo(() => new Map(groupRuns(acts).map((g) => [g.run, g.lines])), [acts]);
	/** the run lines saved for the thread on screen (threads.steps; after OpenMausBot's per-step chat rows): the run cards of this thread
	 *  after a thread switch, a page change, a moved or floated chat or a restart, when the live feed no longer has them */
	const [saved, setSaved] = useState<Activity[]>([]);
	// a run whole in the live feed (its start line is there) is drawn from it; any other run of this thread from its saved lines
	const runs = useMemo(() => {
		const m = new Map(groupRuns(saved).map((g) => [g.run, g.lines]));
		for (const [id, ls] of liveRuns) if (!m.has(id) || ls.some((l) => l.kind === "start")) m.set(id, ls);
		return m;
	}, [liveRuns, saved]);
	// the project whose history is on screen, and whether a send is under way (a run then belongs to that send)
	const [loadedFor, setLoadedFor] = useState<string | undefined>(undefined);
	/** bumps to read the shown thread again (the one on screen was closed) */
	const [viewN, setViewN] = useState(0);
	/** a message went to another agent's thread: where it is, one click away */
	const [notice, setNotice] = useState<{ agent: string } | null>(null);
	const [pick, setPick] = useState(0);
	/** where the cursor is in the message box: the "@" list is for the word under it */
	const [caret, setCaret] = useState(0);
	/** the "@" whose list Esc closed */
	const [dismissed, setDismissed] = useState<number | null>(null);
	/** Saruna = the thread on screen; Telpa = what the agents say to each other */
	const sending = useRef(false);

	// the text is measured a moment after typing stops, not on every key
	const [typed, setTyped] = useState("");
	// a task template chosen in the command palette lands in the message box, ready to send or edit
	const { draft } = useUi();
	useEffect(() => {
		if (draft === null) return;
		setText(draft);
		ui.draft(null);
		inputRef.current?.focus();
	}, [draft]);
	useEffect(() => {
		const t = setTimeout(() => setTyped(text), 400);
		return () => clearTimeout(t);
	}, [text]);
	// the unsent text of each conversation (drafts.ts): opening another thread keeps this one's words and brings back that one's
	const textRef = useRef(text);
	textRef.current = text;
	const draftKey = useRef(viewKey);
	/** the text just read from the drafts: putting it in the box is not a change to save */
	const draftLoaded = useRef<string | null>(null);
	useEffect(() => {
		if (draftKey.current !== viewKey) {
			saveDraft(draftKey.current, editing ? editPrev.current : textRef.current);
			draftKey.current = viewKey;
		}
		setEditing(false);
		const d = loadDraft(viewKey);
		draftLoaded.current = d;
		setText(d);
	}, [viewKey]);
	useEffect(() => {
		// an edit of the last message is not a draft (the draft is what the box held before it)
		if (text === draftLoaded.current || editing) return;
		draftLoaded.current = null;
		const key = draftKey.current;
		const t = setTimeout(() => saveDraft(key, text), 300);
		return () => clearTimeout(t);
	}, [text, editing]);
	// the context meter of the conversation on screen: the lead's current one, or any other agent's thread (each has its own text, tools and model)
	// the answer carries the conversation it is for: after a switch the ring shows nothing until the new thread's numbers come (not the old thread's)
	const ctxKey = `${projectId}|${leadPath ? "lead" : viewId}`;
	const ctxLoad = useLoad<{ key: string; info: ContextInfo }>(
		() => (viewId && !leadPath ? call("threads.context", viewId, projectId, { text: typed, focus: sendFocus }) : call("agent.context", projectId, { text: typed, focus: sendFocus })).then((info) => ({ key: ctxKey, info })),
		[projectId, typed, sendFocus, viewId, leadPath],
	);
	const ctx = { data: ctxLoad.data?.key === ctxKey ? ctxLoad.data.info : undefined, reload: ctxLoad.reload };

	// the limits of the chosen model, read by the paste handler below
	const limitsRef = useRef<AgentStatus["imageLimits"]>(null);
	limitsRef.current = status.data?.imageLimits ?? null;

	const addFiles = async (files: File[]) => {
		if (!files.length) return;
		setErr(null);
		setReading((r) => r + files.length);
		for (const f of files) {
			try {
				const a = await readAttachment(f, limitsRef.current);
				setPending((p) => [...p, a]);
			} catch (e) {
				setErr(errText(e));
			} finally {
				setReading((r) => r - 1);
			}
		}
		inputRef.current?.focus();
	};

	// Ctrl+V of a screenshot anywhere in the window goes to the chat, unless the paste lands in another text field
	useEffect(() => {
		const onPaste = (e: ClipboardEvent) => {
			const t = e.target as HTMLElement | null;
			if (t && t !== inputRef.current && (t.closest("input, textarea, select, [contenteditable='true']") || t.isContentEditable)) return;
			const files = e.clipboardData ? pastedFiles(e.clipboardData) : [];
			if (!files.length) return;
			e.preventDefault();
			void addFiles(files);
		};
		document.addEventListener("paste", onPaste);
		return () => document.removeEventListener("paste", onPaste);
	}, []);

	// conversation of the thread on screen: the lead's current one by `agent.history` as before, any other by `threads.history`
	useEffect(() => {
		let live = true;
		// what belongs to the thread that was on screen goes: its lines and its run (a run goes on in main; its lane stays)
		setLines([]);
		setLoadedFor(undefined);
		setErr(null);
		setNotice(null);
		runRef.current = null;
		queuedRef.current = false;
		setRunId(null);
		(selId ? call("threads.history", selId, projectId) : call("agent.history", projectId)).then((h) => {
			if (!live) return;
			// reading the lead's chat can make its thread in main (first use, or after Jauna saruna): the list learns of it now
			if (!selId) T.reload();
			// agent mail stays agent mail (a mail card), and an answer brings back the card of its run (its steps and helpers) from the transcript
			setLines(h.flatMap(historyLines));
			setLoadedFor(viewKey);
		});
		return () => {
			live = false;
		};
	}, [projectId, selId, viewN]);

	// the saved run lines of the thread on screen, and every line saved for it from now on (main sends each one as it saves it)
	const viewIdRef = useRef(viewId);
	viewIdRef.current = viewId;
	useEffect(() => {
		let live = true;
		setSaved([]);
		if (!viewId) return;
		call("threads.steps", viewId, projectId)
			.then((old) => {
				if (!live) return;
				// a line saved while the read was under way is in both: a stepped line replaces its copy, a stepless one is kept once
				setSaved((now) => now.reduce((list, a) => (a.step || !list.some((x) => sameLine(x, a)) ? addActivity(list, a, SAVED_MAX) : list), old));
			})
			.catch(() => undefined);
		return () => {
			live = false;
		};
	}, [projectId, viewId, viewN]);
	useEffect(
		() =>
			on("threads.step", ({ threadId, line }) => {
				if (threadId === viewIdRef.current) setSaved((s) => addActivity(s, line, SAVED_MAX));
			}),
		[],
	);

	// a group room: whose run is on screen, so its answer carries the name as it arrives
	const speakerRef = useRef<string | undefined>(undefined);
	useEffect(() => {
		const going = T.queue.running.find((r) => r.runId === runId);
		if (going) speakerRef.current = viewThread?.members ? going.agent : undefined;
	}, [T.queue.running, runId, viewThread]);

	// a run of this thread that is still going (the window reloaded, the thread was opened again mid-run, or a lane was clicked):
	// show its card and follow its events, so the answer arrives and Apturēt works. Only the live feed's runs: a saved run with no end
	// line was cut off (the app closed mid-run) and is not going.
	useEffect(() => {
		if (loadedFor !== viewKey || runRef.current || sending.current) return;
		const going = [...liveRuns].find(([, ls]) => ls.some((l) => l.kind === "start" && l.who === "agent" && l.thread === viewId) && isRunning(ls));
		if (!going) return;
		const [id] = going;
		runRef.current = id;
		setRunId(id);
		// what the run streamed while this conversation was not on screen comes back with its card. It is read here, in the same step that sets
		// `runRef`: an event after this point reaches the line list through `apply`, one before it is in the buffer, so no text is doubled or lost.
		const streamed = streamedLines(id);
		setLines((ls) => (ls.some((l) => l.kind === "run" && l.runId === id) ? ls : [...ls, ...runLines(id, streamed)]));
	}, [liveRuns, loadedFor, viewKey, viewId]);

	useEffect(
		() =>
			on("agent.event", ({ runId: id, event }) => {
				if (id !== runRef.current) return;
				queuedRef.current = false;
				// a run started to deliver a held message: its card is here already, the message goes above it
				// a message that streamed in gets the time it first showed (the hover); saved ones carry their own
				setLines((ls) => stamp(startsRun(event) ? placeSteered(ls, id, event) : apply(ls, event)));
				const by = speakerRef.current;
				if (by && event.type === "done")
					setLines((ls) => {
						const at = ls.findLastIndex((l) => l.kind === "assistant" && !l.by);
						return at < 0 ? ls : ls.map((l, i) => (i === at ? { ...l, by } : l));
					});
				if (event.type === "tool_result" && event.ok) runUi(readUi(event.output));
				if (event.type === "done" || event.type === "error") {
					runRef.current = null;
					setRunId(null);
					ui.bump();
				}
			}),
		[],
	);

	// Stick to the bottom: any growth (a new line, a run card filling with steps, streamed text) and any resize of the panel (the text
	// reflows) scrolls to the end while the user is there. One scroll up past ~60 px lets go; scrolling back down holds again.
	useEffect(() => {
		if (!chatEl) return;
		const toEnd = () => {
			if (stick.current) chatEl.scrollTop = chatEl.scrollHeight;
		};
		const onScroll = () => {
			stick.current = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 60;
			// far enough up to lose the newest line: the "Uz jaunāko" button
			setAway(chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight > 240);
		};
		const resized = new ResizeObserver(toEnd);
		resized.observe(chatEl);
		const changed = new MutationObserver(toEnd);
		changed.observe(chatEl, { childList: true, subtree: true, characterData: true });
		chatEl.addEventListener("scroll", onScroll, { passive: true });
		toEnd();
		return () => {
			resized.disconnect();
			changed.disconnect();
			chatEl.removeEventListener("scroll", onScroll);
		};
	}, [chatEl]);
	// another conversation opens at its newest line
	useEffect(() => {
		stick.current = true;
		setAway(false);
		if (chatEl) chatEl.scrollTop = chatEl.scrollHeight;
	}, [viewKey, chatEl]);
	const toNewest = () => {
		stick.current = true;
		setAway(false);
		if (chatEl) chatEl.scrollTo({ top: chatEl.scrollHeight, behavior: "smooth" });
	};

	// Find in this conversation (Ctrl+F while the dock has the focus): every find lit up, the current one stronger; Enter / Shift+Enter step, Esc closes.
	// The finds are read again when the lines change (a streamed answer), without jumping; only a new search or a step scrolls.
	const findShown = useRef<{ q: string; at: number } | null>(null);
	useEffect(() => {
		if (!find || !chatEl) {
			showFinds([], 0);
			setFindCount(0);
			findShown.current = null;
			return;
		}
		const rs = findInChat(chatEl, find.q);
		setFindCount(rs.length);
		const moved = findShown.current !== find;
		findShown.current = find;
		if (rs.length && moved) stick.current = false;
		showFinds(rs, ((find.at % (rs.length || 1)) + (rs.length || 1)) % (rs.length || 1), moved);
	}, [find, lines, chatEl]);
	useEffect(() => () => showFinds([], 0), []);
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (!isFindShortcut(e) || !dockEl) return;
			const a = document.activeElement;
			if (!a || !dockEl.contains(a)) return;
			e.preventDefault();
			// selected chat text starts the search
			const sel = window.getSelection()?.toString().replace(/\s+/g, " ").trim() ?? "";
			setFind((f) => (sel && sel.length <= 80 ? { q: sel, at: 0 } : (f ?? { q: "", at: 0 })));
			requestAnimationFrame(() => {
				findRef.current?.focus();
				findRef.current?.select();
			});
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [dockEl]);
	const stepFind = (d: number) => setFind((f) => (f ? { ...f, at: f.at + d } : f));
	const closeFind = () => {
		setFind(null);
		inputRef.current?.focus();
	};

	// "Citēt" (CitationUI.tsx, after OpenMausBot): each citation comes from the cite card with the user's answer to it; Ctrl+Enter there also sends
	const addCitation = (c: CitationAttachment, send: boolean) => {
		setCitations((cs) => [...cs, c]);
		if (send) sendAfterCite.current = true;
	};
	const changeCitation = (c: CitationAttachment) => setCitations((cs) => cs.map((x) => (x.id === c.id ? c : x)));
	/** Uz avotu: opens the cited thread when it is not on screen, then lights up the exact words */
	const goToCitation = (c: CitationAttachment) => {
		if (c.source.threadId !== viewId && T.threads.some((t) => t.id === c.source.threadId)) T.select(c.source.threadId);
		return highlightCitationSource(c);
	};

	// a picture from elsewhere in the window (the comment tools' screen grab) joins the attachments like a pasted screenshot
	const addRef = useRef(addFiles);
	addRef.current = addFiles;
	useEffect(() => attachBus.on((f) => void addRef.current(f)), []);

	const closedView = viewThread?.state === "closed";
	// the agent is answering in this chat (or its run waits in the queue): a message is held for it, not refused
	const workingHere = !!runId || (!!viewId && (T.queue.running.some((r) => r.threadId === viewId) || T.queue.queued.some((q) => q.threadId === viewId && q.state === "queued")));
	const held = viewId ? T.queue.steering.find((m) => m.threadId === viewId) : undefined;
	const canSend = (text.trim().length > 0 || pending.length > 0 || citations.length > 0) && reading === 0 && !closedView;
	// dictated words go where the caret was in the message box (the end if it was never clicked), with a space either side as needed;
	// nothing is sent: the user reads it and sends as always
	const insertDictation = (said: string) => {
		const el = inputRef.current;
		setText((cur) => {
			const a = el ? Math.min(el.selectionStart ?? cur.length, cur.length) : cur.length;
			const b = el ? Math.min(Math.max(el.selectionEnd ?? a, a), cur.length) : a;
			const before = cur.slice(0, a);
			const after = cur.slice(b);
			const lead = before && !/\s$/.test(before) ? " " : "";
			const trail = after && !/^\s/.test(after) ? " " : "";
			const next = before + lead + said + trail + after;
			const caret = (before + lead + said).length;
			requestAnimationFrame(() => {
				el?.focus();
				el?.setSelectionRange(caret, caret);
			});
			return next;
		});
		setErr(null);
	};
	const saveInputH = (h: number | null) => {
		setInputH(h);
		try {
			if (h) localStorage.setItem(INPUT_H_KEY, String(h));
			else localStorage.removeItem(INPUT_H_KEY);
		} catch {
			// not remembered: the box starts at two lines next time
		}
	};
	/** drag the box's top edge: up makes it taller, down smaller (BIM Crew's ResizeHandle pattern; the height is written while dragging, saved on release) */
	const startInputResize = (e: React.MouseEvent) => {
		e.preventDefault();
		const ta = inputRef.current;
		if (!ta) return;
		const y0 = e.clientY;
		const h0 = ta.getBoundingClientRect().height;
		let h = h0;
		let raf = 0;
		followMouse(
			(ev) => {
				h = clampInputH(h0 + (y0 - ev.clientY));
				cancelAnimationFrame(raf);
				raf = requestAnimationFrame(() => {
					ta.style.height = `${h}px`;
				});
			},
			() => {
				cancelAnimationFrame(raf);
				saveInputH(h);
			},
			{ cursor: "row-resize" },
		);
	};

	const send = async () => {
		if (!canSend) return;
		setErr(null);
		// each citation (quote + the user's own answer to it) goes after the user's words, so a routing "@agent" stays first and holding and the transcript carry them
		const t = composeWithCitations(text, citations);
		const files = pending;
		sending.current = true;
		// what the user just sent, and the answer to it, are followed again
		stick.current = true;
		try {
			// Auto in 3D: ask the viewer for the camera as it is now, so the message carries what the user is looking at
			if (mode === "auto" && view.kind === "ifc") {
				bimcraft.send({ pj: 1, type: "capture" });
				await ui.nextView();
			}
			const focus = focusForSend(ui.get().focus, mode, ui.get().view);
			const atts = files.map(({ name, mimeType, data, thumb }) => ({ name, mimeType, data, thumb }));
			// an edit of the last message: the conversation goes on in a branch made before it (the old thread is closed, Atjaunot brings it back)
			if (editing) {
				if (!viewId) throw new Error(tr("Nav sarunas, ko labot."));
				if (files.length) throw new Error(tr("Labotai ziņai pielikumus nevar pievienot: noņem tos vai sūti tos nākamajā ziņā."));
				const r = await call("threads.redo", viewId, projectId, t, focus);
				setEditing(false);
				// what the box held before the edit stays this thread's draft
				setText(editPrev.current);
				editPrev.current = "";
				setCitations([]);
				T.select(r.threadId);
				return;
			}
			// "@ar …" names an agent: for another agent than this thread's, main routes it (`agent.send`) and the answer shows in that agent's thread
			// "@visi …" (a line to everyone) goes to BPV alone, always through main (it adds BPV's instruction)
			const room = !!viewThread?.members;
			const everyone = room ? null : parseEveryone(t);
			const m = room ? null : everyone ? { agent: BPV_ID, text: everyone.text } : parseMention(t, T.specs);
			const here = !everyone && m && m.agent === (viewThread?.agent ?? "lead") ? m : null;
			if (m && !here) {
				await call("agent.send", projectId, t, focus, atts);
				setText("");
				setPending([]);
				setCitations([]);
				setNotice({ agent: m.agent });
				T.reload();
				return;
			}
			const body = here ? here.text : t;
			// the agent of this chat is answering: the message is held (it reaches the agent after its current step), not refused
			if (workingHere && viewId) {
				const h = await call("threads.hold", viewId, projectId, body, focus, atts);
				if (h) {
					setText("");
					setPending([]);
					setCitations([]);
					return;
				}
				// the run ended while the message was being prepared: it is sent the normal way below
			}
			if (runId) throw new Error(tr("Aģents vēl strādā: pagaidi mirkli vai aptur."));
			const r = leadPath ? await call("agent.send", projectId, t, focus, atts) : await call("threads.send", viewId!, projectId, body, focus, atts);
			const refs: ChatAttachmentRef[] = files.map((f) => ({ name: f.name, kind: f.kind, thumb: f.thumb }));
			const user = { kind: "user" as const, text: body, attachments: refs.length ? refs : undefined, at: new Date().toISOString() };
			// a queued start has the id its run will have; its card says "Gaida rindā" until the first event
			const id = r.runId!;
			runRef.current = id;
			queuedRef.current = r.queued;
			setRunId(id);
			setLines((ls) => [...ls, user, { kind: "run", runId: id, queued: r.queued }]);
			setText("");
			setPending([]);
			setCitations([]);
		} catch (e) {
			// refused (a file the model cannot take, the agent busy): text and files stay so nothing is lost
			setErr(errText(e));
		} finally {
			sending.current = false;
		}
	};
	// Ctrl+Enter in a cite card: the citation is in the list now, so the message goes with it (OpenMausBot sends on the next render too)
	useEffect(() => {
		if (!sendAfterCite.current) return;
		sendAfterCite.current = false;
		void send();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [citations]);

	// The message tools (2.37.0). Edit and Retry act on the user's last message, Atzarot on any answer; each opens the new branch thread.
	const retry = async () => {
		if (!viewId) return;
		setErr(null);
		try {
			const r = await call("threads.redo", viewId, projectId, null, focusForSend(ui.get().focus, mode, ui.get().view));
			T.select(r.threadId);
		} catch (e) {
			setErr(errText(e));
		}
	};
	/** `beforeUser`: the branch keeps the conversation up to (not including) that user message, 1-based; past the end it keeps all */
	const branch = async (beforeUser: number) => {
		if (!viewId) return;
		setErr(null);
		try {
			const t = await call("threads.fork", viewId, projectId, beforeUser);
			T.select(t.id);
		} catch (e) {
			setErr(errText(e));
		}
	};
	const startEdit = (t: string) => {
		if (!editing) editPrev.current = text;
		setEditing(true);
		setText(t);
		setErr(null);
		requestAnimationFrame(() => {
			const el = inputRef.current;
			el?.focus();
			el?.setSelectionRange(t.length, t.length);
		});
	};
	const cancelEdit = () => {
		setEditing(false);
		setText(editPrev.current);
		editPrev.current = "";
	};
	const fillComposer = (t: string) => {
		setText(t);
		inputRef.current?.focus();
	};

	/** a queued start has no events that would end it: clear it here */
	const dropQueued = () => {
		if (!queuedRef.current) return;
		queuedRef.current = false;
		setRunId(null);
		const id = runRef.current;
		runRef.current = null;
		setLines((ls) => ls.filter((l) => !(l.kind === "run" && l.runId === id)));
	};
	// this thread only; the lanes' Apturēt visu stops everything
	const stop = () => {
		void (viewId ? call("threads.stop", viewId) : call("agent.stop"));
		dropQueued();
	};
	const stopAll = () => {
		void call("agent.stop");
		dropQueued();
	};
	const stopLane = (id: string) => {
		void call("threads.stop", id);
		if (id === viewId) dropQueued();
	};

	const compactNow = async () => {
		if (runId || compacting) return;
		setErr(null);
		setCompacting(true);
		try {
			const r = viewId && !leadPath ? await call("threads.compact", viewId, projectId) : await call("agent.compact", projectId);
			setLines((ls) => [...ls, { kind: "compact", phase: "done", text: `Saruna saspiesta: ${fmtTokens(r.before)} → ${fmtTokens(r.after)} tokeni` }]);
		} catch (e) {
			setErr(errText(e));
		} finally {
			setCompacting(false);
			ctx.reload();
		}
	};

	const answer = async (id: string, allow: boolean) => {
		try {
			await T.confirm(id, allow);
			setLines((ls) => ls.map((l) => (l.kind === "confirm" && l.id === id ? { ...l, answered: true, allow } : l)));
		} catch (e) {
			setErr(errText(e));
		}
	};

	const closeThread = async (id: string) => {
		try {
			await T.close(id);
			// the thread on screen is gone: back to the lead's current one
			if (id === viewId) {
				ui.selectThread(null);
				setViewN((n) => n + 1);
			}
		} catch (e) {
			setErr(errText(e));
		}
	};
	// "@" anywhere offers the agents and departments; picking one writes "@id " where the cursor is (OpenMausBot Composer pickMention)
	const mention = mentionQueryAt(text, caret);
	const asked = mention && mention.start !== dismissed ? mention : null;
	const options = asked ? mentionChoices(T.specs, T.departments, asked.query, { self: viewThread?.agent ?? "lead", atStart: !text.slice(0, asked.start).trim() }) : [];
	// a typed word that names nobody says so; a space ends it
	const unmatched = asked && !options.length && T.specs.length && /^[\p{L}\p{N}_-]+$/u.test(asked.query) && !mentionRanges(`@${asked.query}`, T.specs, T.departments).length ? asked.query : null;
	// "/" at the start lists the ready skills; picking one writes "/name "
	const slash = slashQueryAt(text, caret);
	const skills = useLoad(() => call("skills.list"), [!!slash]);
	const commands =
		slash && slash.start !== dismissed
			? [...(viewThread?.members ? [{ name: GOAL, description: tr("Grupa strādā, nododot gājienu viens otram, līdz mērķis sasniegts") }] : []), { name: LEARN, description: tr("Sagatavot prasmes melnrakstu no šīs sarunas") }, { name: SETUP, description: tr("Aģents iztaujā tevi un iekārto sevi šim darbam") }, { name: BURST, description: tr("Sadalīt darbu daļās un darīt tās vienlaikus") }, ...(skills.data ?? []).filter((s) => s.state === "ready")].filter((s) => s.name.toLowerCase().includes(slash.query.toLowerCase())).slice(0, 60)
			: [];
	const chooseSkill = (name: string) => {
		if (!slash) return;
		const after = text.slice(caret);
		const next = `${text.slice(0, slash.start)}/${name}${/^\s/.test(after) ? "" : " "}${after}`;
		const at = slash.start + name.length + 2;
		setText(next);
		setCaret(at);
		requestAnimationFrame(() => {
			inputRef.current?.focus();
			inputRef.current?.setSelectionRange(at, at);
		});
	};
	const choose = (id: string) => {
		if (!mention) return;
		const after = text.slice(caret);
		const next = `${text.slice(0, mention.start)}@${id}${/^\s/.test(after) ? "" : " "}${after}`;
		const at = mention.start + id.length + 2;
		setText(next);
		setCaret(at);
		requestAnimationFrame(() => {
			inputRef.current?.focus();
			inputRef.current?.setSelectionRange(at, at);
		});
	};

	const st = status.data;
	const blind = st?.images === false && pending.some((p) => p.kind === "image");
	// what the message being typed adds: the main process measures text, Fokuss and pins; the files were measured when attached
	const c = ctx.data;
	const draftCost =
		c?.draft && (text.trim() || pending.length)
			? (() => {
					const files = pending.reduce((n, p) => n + p.cost.tokens, 0);
					const total = c.draft.text + c.draft.focus + c.draft.pins + c.draft.plan + files;
					return { ...c.draft, files, total, over: (c.used ?? c.fixedEstimate) + total > c.compactAt };
				})()
			: null;
	const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files");
	// Darbi and the wave: the right end of the Uzdevumi row (there only while something runs, waits or is paused)
	const jobsHead = <LaneHead count={T.lanes.length} paused={T.queue.paused} wave={currentWave(T.queue.waves, T.queue.running, projectId)} elsewhere={T.elsewhere} />;
	// the queue's buttons sit in the composer bar beside this chat's Apturēt: one row, one style
	const queueOn = T.lanes.length > 0 || T.elsewhere > 0 || T.queue.paused;
	// why the conversation on screen waits (its own lane carries the reason); null reads as plain "queued"
	const queuedWhy = T.lanes.find((l) => l.threadId === viewId && l.state === "queued")?.why ?? null;
	// what the chat needs to show agent mail and handoffs: names, the queue (a chip's "working"), and a way to open a thread
	const a2a: A2ACtx = { projectId, specs: T.specs, departments: T.departments, queue: T.queue, here: viewThread?.agent ?? "lead", open: T.select };
	const lastRun = [...lines].reverse().find((l): l is Extract<Line, { kind: "run" }> => l.kind === "run")?.runId ?? null;
	// which lines get which message tools: Edit on the user's last message, Retry on what came after it (an answer or an error), chips under the last answer.
	// The transcript counts every user line (agent mail too) when a branch is cut, so the count here does the same.
	const idle = !workingHere && !closedView && !!viewId;
	const lastUser = lines.findLastIndex((l) => l.kind === "user");
	const ownLast = lastUser >= 0 && !(lines[lastUser] as Extract<Line, { kind: "user" }>).mail?.length;
	const retryAt = ownLast ? lines.findLastIndex((l, i) => i > lastUser && (l.kind === "assistant" || l.kind === "error")) : -1;
	const lastAnswer = lines.findLastIndex((l) => l.kind === "assistant");
	const usersBefore: number[] = [];
	lines.reduce((n, l, i) => ((usersBefore[i] = n), l.kind === "user" ? n + 1 : n), 0);
	// the pieces of each answer line: its words, and the app's old "[lietotne]" notices as pills. The open model is named once per stretch in it.
	const assistantParts = useMemo(() => {
		let activeOpenModel: string | null = null;
		const seen = (text: string, topic?: NoticeTopic): boolean => {
			if ((topic ?? noticeTopic(text)) !== "open-model") return false;
			const model = noticeModel(text);
			if (!model) return false;
			if (model === activeOpenModel) return true;
			activeOpenModel = model;
			return false;
		};
		return lines.map((l) => {
			if (l.kind === "notice") {
				seen(l.text, l.topic);
				return null;
			}
			if (l.kind !== "assistant") return null;
			const cut = (t: string): Piece[] => splitNoticeParts(t).filter((p) => p.kind === "text" || !seen(p.text));
			return { notes: (l.notes ?? []).map(cut), parts: cut(splitNext(l.text).text) };
		});
	}, [lines]);
	// Darbs: a live run's stream draws every message, notice and approval of the run in its place; only the message being written now stays under it as the answer
	const workHidden = useMemo(() => {
		const hidden = new Set<number>();
		const answerOf = new Map<number, number>();
		if (dockMode !== "work") return { hidden, answerOf };
		lines.forEach((l, i) => {
			if (l.kind !== "run" && l.kind !== "pastRun") return;
			let answer = -1;
			for (let j = i + 1; j < lines.length; j++) {
				const n = lines[j]!;
				if (n.kind === "user" || n.kind === "run" || n.kind === "pastRun" || n.kind === "compact") break;
				if (n.kind === "assistant") {
					if (answer >= 0) hidden.add(answer);
					answer = j;
				} else if (n.kind === "notice" || n.kind === "confirm") hidden.add(j);
			}
			if (answer >= 0) answerOf.set(i, answer);
		});
		return { hidden, answerOf };
	}, [lines, dockMode]);
	const answerTextOf = (i: number): string | undefined => {
		const at = workHidden.answerOf.get(i);
		return at === undefined ? undefined : (lines[at] as Extract<Line, { kind: "assistant" }>).text || undefined;
	};
	const toolsFor = (l: Line, i: number): LineTools | undefined => {
		if (l.kind === "user" && !l.mail?.length) return { at: l.at, ...(idle && i === lastUser ? { edit: () => startEdit(l.text) } : {}) };
		if (l.kind === "assistant") {
			const { next } = splitNext(l.text);
			return {
				at: l.at,
				copy: true,
				...(idle ? { branch: () => void branch(usersBefore[i] + 1) } : {}),
				...(idle && i === retryAt ? { retry: () => void retry() } : {}),
				...(idle && i === lastAnswer && i > lastUser ? { second: () => fillComposer(tr("Dabū otru viedokli no cita modeļa par savu pēdējo atbildi.")) } : {}),
				...(idle && i === lastAnswer && i > lastUser && next.length ? { next, onNext: fillComposer } : {}),
			};
		}
		if (l.kind === "error" && idle && i === retryAt) return { retry: () => void retry() };
		return undefined;
	};
	return (
		<aside
			ref={setDockEl}
			className={`agent-dock ${dragging ? "dropping" : ""}`}
			onDragOver={(e) => {
				if (!hasFiles(e)) return;
				e.preventDefault();
				e.dataTransfer.dropEffect = "copy";
				setDragging(true);
			}}
			onDragLeave={(e) => {
				// leaving into a child is not leaving the dock
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
			}}
			onDrop={(e) => {
				if (!hasFiles(e)) return;
				e.preventDefault();
				setDragging(false);
				void addFiles([...e.dataTransfer.files]);
			}}
		>
			<div className="agent-head">
				<div className="row">
					<b>{tr("Aģents")}</b>
					<span className="badge dim" title={tr("Revit MCP")}>{tr("Revit:")} {st?.revit ?? "…"}</span>
					<span className="grow" />
					<div className="view-toggle mini" title={tr("Saruna: tikai saruna un kopsavilkums. Darbs: arī domāšana, plāns un saprotamas darbības.")}>
						<button className={dockMode === "chat" ? "on" : ""} onClick={() => setAndSaveDockMode("chat")}>{tr("Saruna")}</button>
						<button className={dockMode === "work" ? "on" : ""} onClick={() => setAndSaveDockMode("work")}>{tr("Darbs")}</button>
					</div>
					{/* Auto adds what is open in the viewer to every message; Manuāli sends only pinned Fokuss chips */}
					<div className="view-toggle mini" title={tr("Auto: katrai ziņai līdzi iet atvērtais fails, lapa, iezīmētie elementi un kamera (3D). Manuāli: tikai Fokuss, ko tu esi izvēlējies.")}>
						<button className={mode === "auto" ? "on" : ""} onClick={() => ui.setViewMode("auto")}>{tr("Auto")}</button>
						<button className={mode === "manual" ? "on" : ""} onClick={() => ui.setViewMode("manual")}>{tr("Manuāli")}</button>
					</div>
					<AutoMode />
					<button className="icon-btn" title={tr("Atvērt aģenta žurnālu: viss, ko aģents dara un saņem")} aria-label={tr("Žurnāls")} onClick={() => windows.openLog(viewId ? `thread:${viewId}` : undefined)}>
						<Icon name="terminal" />
					</button>
					{/* the ring and compaction of the conversation on screen: the lead's, or any specialist's thread */}
					{ctx.data && <ContextRing c={ctx.data} busy={!!runId || compacting} compacting={compacting} onCompact={compactNow} draft={draftCost} />}
					{leadPath && (
						<button
							className="icon-btn"
							title={tr("Sākt jaunu sarunu ar vadošo aģentu (pieraksts paliek)")}
							aria-label={tr("jauna saruna")}
							onClick={() =>
								call("agent.reset", projectId).then(() => {
									ui.selectThread(null);
									setViewN((n) => n + 1);
								})
							}
						>
							<Icon name="plus" />
						</button>
					)}
				</div>
				{focus.length > 0 && (
					<div className="focus-head">
						<span className="dim">{tr("Fokuss:")}</span>
						{focus.map((f) => (
							<span key={`${f.kind}:${f.id}`} className="chip" title={JSON.stringify(f.data ?? {})}>
								{f.label}
								<button className="x" onClick={() => ui.focusRemove(f.kind, f.id)}>×</button>
							</span>
						))}
						<button className="ghost small" onClick={() => ui.focusClear()}>{tr("notīrīt")}</button>
					</div>
				)}
				{/* the lead's chat needs no name line (its name is on every run card); another agent's thread says whose it is */}
				{viewThread && viewThread.agent !== "lead" && <ThreadPanel threads={T.threads} specs={T.specs} queue={T.queue} current={viewId} />}
			</div>
			<ProcessStrip projectId={projectId} />
			<TeamOffer specs={T.specs} onDone={T.reload} />
			<Waiting items={T.waiting} specs={T.specs} projectId={projectId} onConfirm={T.confirm} onOpen={T.select} />
			{find && (
				<div className="find-bar" role="search">
					<Icon name="search" size={13} />
					<input
						ref={findRef}
						value={find.q}
						placeholder={tr("Meklēt šajā sarunā…")}
						aria-label={tr("Meklēt šajā sarunā…")}
						onChange={(e) => setFind({ q: e.target.value, at: 0 })}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								stepFind(e.shiftKey ? -1 : 1);
							} else if (e.key === "Escape") {
								e.preventDefault();
								closeFind();
							}
						}}
					/>
					<span className="dim small find-count">{findCount ? `${(((find.at % findCount) + findCount) % findCount) + 1}/${findCount}` : find.q.trim().length >= 2 ? tr("nav atrasts") : ""}</span>
					<button className="icon-btn" disabled={findCount < 2} onClick={() => stepFind(-1)} title={tr("Iepriekšējais (Shift+Enter)")} aria-label={tr("Iepriekšējais (Shift+Enter)")}>
						<Icon name="chevronUp" size={14} />
					</button>
					<button className="icon-btn" disabled={findCount < 2} onClick={() => stepFind(1)} title={tr("Nākamais (Enter)")} aria-label={tr("Nākamais (Enter)")}>
						<Icon name="chevronDown" size={14} />
					</button>
					<button className="icon-btn" onClick={closeFind} title={tr("Aizvērt meklēšanu (Esc)")} aria-label={tr("Aizvērt meklēšanu (Esc)")}>
						<Icon name="x" size={14} />
					</button>
				</div>
			)}
			<div className="chat" ref={setChatEl} tabIndex={-1}>
				{lines.length === 0 && loadedFor === viewKey && (
					<div className="chat-empty-wrap">
						<div className="dim small chat-empty">{viewThread && viewThread.agent !== "lead" ? tr("Saruna vēl nav sākta.") : projectId ? tr("Saruna par šo projektu vēl nav sākta.") : tr("nav projekta — saruna bez projekta datiem.")}</div>
						{(tasks.data ?? []).length > 0 && (
							<div>
								<div className="suggest-title">{tr("Ieteiktās darbības")}</div>
								<div className="suggest-list">
									{(tasks.data ?? []).map((t) => (
										<button
											key={t.id}
											className="suggest"
											title={t.text}
											onClick={() => {
												setText(t.text);
												inputRef.current?.focus();
											}}
										>
											<span className="grow">{t.label}</span>
											<Icon name="arrowRight" size={14} />
										</button>
									))}
								</div>
							</div>
						)}
					</div>
				)}
				{lines.map((l, i) =>
					l.kind === "run" ? (
						dockMode === "work" && !(l.queued && !runs.get(l.runId)) ? (
							<WorkStream
								key={l.runId}
								runId={l.runId}
								resolveSource={resolveSource}
								activityLines={runs.get(l.runId)}
								answerText={answerTextOf(i)}
								a2a={a2a}
							/>
						) : runs.get(l.runId) ? (
							<RunCard key={l.runId} lines={runs.get(l.runId)!} latest={l.runId === lastRun} />
						) : (
							<div key={l.runId} className="dim small">{l.queued ? whyText(queuedWhy) : tr("strādā…")}</div>
						)
					) : l.kind === "pastRun" && dockMode === "work" ? (
						<WorkStream
							key={`past-${l.run.runId}-${i}`}
							runId={l.run.runId}
							resolveSource={resolveSource}
							pastRun={l.run}
							answerText={answerTextOf(i)}
							a2a={a2a}
						/>
					) : l.kind === "pastRun" && runs.get(l.run.runId)?.length ? (
						// a finished run of this thread: the same card the run had while it went, from its saved lines
						<RunCard key={`past-${l.run.runId}-${i}`} lines={endedRun(runs.get(l.run.runId)!, l.run)} />
					) : workHidden.hidden.has(i) ? null : l.kind === "confirm" && !l.answered && T.pending(l.id) ? null : (
						// a card that waits for an answer shows once, in Gaida tevi above the chat; it joins the chat when answered
						<Fragment key={i}>
						{l.kind === "assistant" && l.by && <div className="small dim msg-by"><b>{memberName(l.by, T.specs)}</b></div>}
						<ChatLine line={l.kind === "confirm" && !l.answered && T.settled(l.id) ? { ...l, answered: true } : l} onAnswer={answer} thread={viewId ?? undefined} projectId={projectId} a2a={a2a} tools={toolsFor(l, i)} assistantParts={assistantParts[i] ?? undefined} showNotes={dockMode !== "work"} resolveSource={resolveSource} index={i} onCite={goToCitation} />
						</Fragment>
					),
				)}
				{held && viewId && (
					<HeldMessage
						key={held.at}
						held={held}
						act={{
							edit: async (t) => (await call("threads.holdEdit", viewId, projectId, t)) !== null,
							cancel: () => call("threads.unhold", viewId, projectId),
							send: async () => {
								const r = await call("threads.holdSend", viewId, projectId);
								// the run this starts is picked up by the card effect above (it is going in the run table); a queued start has its card too
								if (r.queued) setErr(null);
							},
						}}
					/>
				)}
				{away && (
					<button className="jump-newest" onClick={toNewest} title={tr("Ritināt uz jaunāko ziņu")}>
						<Icon name="arrowDown" size={13} /> {tr("Uz jaunāko")}
					</button>
				)}
			</div>
			{/* Citēt (OpenMausBot): select words in a message, the button under them opens a card for the quote and your answer to it */}
			<CitationSelectionToolbar viewport={chatEl} threadId={viewId ?? null} composer={() => inputRef.current} onAdd={addCitation} />
			{err && <div className="err">{err}</div>}
			{notice && (
				<SentNotice
					name={agentName(notice.agent, T.specs)}
					onOpen={() => {
						const t = T.threads.find((x) => x.agent === notice.agent && x.state !== "closed");
						if (t) T.select(t.id);
					}}
					onClose={() => setNotice(null)}
				/>
			)}
			{/* the thread on screen is not a row: its run card, Gaida tevi and the composer's Apturēt already say it */}
			<LaneRows lanes={T.lanes.filter((l) => l.threadId !== viewId)} specs={T.specs} onOpen={T.select} onStop={stopLane} />
			<div className="chat-input">
				{/* only the warning stays by the message; the full count of what it adds is in the context popover */}
				{draftCost?.over && (
					<div className="draft-cost small warn" title={tr("Aptuvens: teksts + Fokuss + atvērtās piezīmes + pielikumi. Precīzu skaitu pēc atbildes dod modelis.")}>
						{tr("Šī ziņa pievienos ≈{total}: teksts {text} · fokuss {focus} · piezīmes {pins}", { total: fmtTokens(draftCost.total), text: fmtTokens(draftCost.text), focus: fmtTokens(draftCost.focus), pins: fmtTokens(draftCost.pins) })}
						{tr(" — pārsniegs saspiešanas robežu: saruna tiks saspiesta pirms atbildes")}
					</div>
				)}
				{blind && <div className="attach-warn small">{tr("Modelis {model} neredz attēlus — Iestatījumos izvēlies citu modeli vai noņem attēlu.", { model: st?.model })}</div>}
				<SlashPop options={commands} active={Math.min(pick, commands.length - 1)} onPick={chooseSkill} onActive={setPick} />
				<MentionPop options={options} active={Math.min(pick, options.length - 1)} unmatched={unmatched} onPick={choose} onActive={setPick} specs={T.specs} departments={T.departments} />
				<div className="composer">
					<PlanBlock projectId={projectId} aside={jobsHead} />
					{editing && (
						<div className="edit-banner small">
							<Icon name="pencil" size={12} />
							<span className="grow">{tr("Labo savu pēdējo ziņu. Sūtīt to nosūtīs no jauna jaunā zarā; vecā saruna tiek slēgta (to var atjaunot).")}</span>
							<button className="ghost small" onClick={cancelEdit}>{tr("Atcelt")}</button>
						</div>
					)}
					<ComposerCitations citations={citations} composer={() => inputRef.current} onChange={changeCitation} onRemove={(id) => setCitations((cs) => cs.filter((c) => c.id !== id))} />
					{(pending.length > 0 || reading > 0) && (
						<div className="attach-strip composer-attach">
							{pending.map((p) => (
								<div key={p.key} className={`attach ${p.kind}`} title={`${p.name} · ${sizeText(p.size)}${p.cost.pages ? ` · ${p.cost.pages} lpp.` : ""}${p.cost.cut ? " · garāks par limitu, iet tikai sākums" : ""}`}>
									{p.thumb ? <img src={p.thumb} alt={p.name} /> : <span className="attach-doc">{p.name.split(".").pop()?.toUpperCase()}</span>}
									<span className="attach-name">{p.name}</span>
									<span className={`attach-cost ${p.cost.cut ? "warn" : ""}`}>
										{p.cost.pages ? tr("{pages} lpp. · ", { pages: p.cost.pages }) : ""}≈{fmtTokens(p.cost.tokens)}
										{p.cost.cut ? tr(" (sākums)") : ""}
									</span>
									<button className="x" title={tr("Noņemt")} onClick={() => setPending((ps) => ps.filter((x) => x.key !== p.key))}>×</button>
								</div>
							))}
							{reading > 0 && <span className="dim small">{tr("sagatavo {reading} …", { reading: reading })}</span>}
						</div>
					)}
					<div className="composer-field">
						<div
							className="composer-grip"
							role="separator"
							aria-orientation="horizontal"
							title={tr("Velc uz augšu, lai ziņas lauks būtu lielāks (dubultklikšķis: atpakaļ uz parasto)")}
							onMouseDown={startInputResize}
							onDoubleClick={() => saveInputH(null)}
						/>
						<MentionMirror text={text} ranges={mentionRanges(text, T.specs, T.departments)} inputRef={inputRef} />
						<textarea
							ref={inputRef}
							rows={2}
							style={inputH ? { height: inputH } : undefined}
							value={text}
							placeholder={closedView ? tr("Saruna ir slēgta") : st && !st.signedIn ? tr("nav pieslēgts — atver Iestatījumi") : workingHere ? tr("Aģents strādā — raksti tālāk, ziņa nonāks pie viņa pēc tekošā soļa (Ctrl+Enter)") : tr("Raksti aģentam… @ izvēlas speciālistu (Ctrl+Enter) · Ctrl+V ielīmē ekrānuzņēmumu")}
							onChange={(e) => {
								setText(e.target.value);
								setCaret(e.target.selectionStart);
								if ((mentionQueryAt(e.target.value, e.target.selectionStart) ?? slashQueryAt(e.target.value, e.target.selectionStart))?.start !== dismissed) setDismissed(null);
								setPick(0);
							}}
							onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
							onKeyDown={(e) => {
								if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) return void send();
								// an input method's own Enter and arrows pick its candidates, not a tag
								if (e.nativeEvent.isComposing) return;
								if (e.key === "Escape" && asked && (options.length || unmatched)) {
									e.preventDefault();
									return setDismissed(asked.start);
								}
								if (e.key === "Escape" && slash && commands.length) {
									e.preventDefault();
									return setDismissed(slash.start);
								}
								if (e.key === "Escape" && editing) return cancelEdit();
								const count = options.length || commands.length;
								if (count === 0) return;
								const at = Math.min(pick, count - 1);
								if (e.key === "ArrowDown" || e.key === "ArrowUp") {
									e.preventDefault();
									setPick((at + (e.key === "ArrowDown" ? 1 : count - 1)) % count);
								} else if (e.key === "Tab" || e.key === "Enter") {
									e.preventDefault();
									if (options.length) choose(options[at].id);
									else chooseSkill(commands[at].name);
								}
							}}
						/>
					</div>
					<div className="composer-bar">
						<button className="icon-btn" title={tr("Pievienot failu vai attēlu (arī: Ctrl+V, ievilkt)")} aria-label={tr("Pievienot failu vai attēlu (arī: Ctrl+V, ievilkt)")} onClick={() => fileRef.current?.click()}>
							<Icon name="paperclip" />
						</button>
						<input
							ref={fileRef}
							type="file"
							multiple
							accept={ACCEPT}
							hidden
							onChange={(e) => {
								void addFiles([...(e.target.files ?? [])]);
								e.target.value = "";
							}}
						/>
						<VoiceButton onText={insertDictation} onError={setErr} disabled={closedView} />
						{st ? (
							<button
								className={`chip model-chip ${st.signedIn ? "" : "bad"}`}
								onClick={() => windows.open("iestatijumi")}
								title={`${st.providerLabel} · ${st.model} · ${st.signedIn ? tr("pieslēgts") : tr("nav pieslēgts")}${st.reason ? `\n${st.reason}` : ""}`}
							>
								{st.model}
								{st.signedIn ? "" : ` · ${tr("nav pieslēgts")}`}
							</button>
						) : null}
						<span className="grow" />
						{/* the run buttons: one size, one style, one row; a narrow dock keeps only their icons (styles.css, .composer-bar container) */}
						{queueOn && (
							<button className="run-btn" onClick={() => void call(T.queue.paused ? "queue.resume" : "queue.pause")} title={T.queue.paused ? tr("Rindā gaidošie darbi sāks darbu") : tr("Kas jau strādā, turpina; jauni darbi gaida")}>
								<Icon name={T.queue.paused ? "play" : "pause"} size={13} />
								<span className="lbl">{T.queue.paused ? tr("Turpināt") : tr("Pauzēt")}</span>
							</button>
						)}
						{runId && (
							<button className="run-btn" onClick={stop} title={tr("Apturēt šo sarunu")}>
								<Icon name="square" size={13} />
								<span className="lbl">{tr("Apturēt")}</span>
							</button>
						)}
						{queueOn && (
							<button className="run-btn danger" onClick={stopAll} disabled={T.lanes.length === 0 && T.elsewhere === 0} title={tr("Aptur visus darbus, arī citos projektos")}>
								<Icon name="octagonX" size={13} />
								<span className="lbl">{tr("Apturēt visu")}</span>
							</button>
						)}
						<button className="send-btn" title={workingHere ? tr("Sūtīt: ziņa nonāks pie aģenta pēc tekošā soļa") : tr("Sūtīt")} aria-label={tr("Sūtīt")} disabled={!canSend || blind} onClick={send}>
							<Icon name="send" />
						</button>
					</div>
				</div>
			</div>
		</aside>
	);
}

/** What a chat line offers on hover (2.37.0): its time, Kopēt, Labot, Atkārtot, Atzarot, and the follow-up chips under the last answer. */
type LineTools = { at?: string; copy?: boolean; edit?: () => void; retry?: () => void; branch?: () => void; second?: () => void; next?: string[]; onNext?: (s: string) => void };

/** The row under a message: shown on hover (always for the newest answer's chips). Kopēt copies the answer as written, without the hidden follow-up line. */
function MsgTools({ tools: t, text }: { tools: LineTools; text?: string }) {
	const [copied, setCopied] = useState(false);
	const time = fmtAt(t.at);
	if (!time && !t.copy && !t.edit && !t.retry && !t.branch) return null;
	const copy = () => {
		if (text === undefined) return;
		void navigator.clipboard.writeText(splitNext(text).text).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		});
	};
	return (
		<div className="msg-tools">
			{time && (
				<span className="msg-time" title={t.at ? new Date(t.at).toLocaleString("lv") : undefined}>
					{time}
				</span>
			)}
			{t.copy && (
				<button className="icon-btn" onClick={copy} title={copied ? tr("Nokopēts") : tr("Kopēt atbildi")} aria-label={tr("Kopēt atbildi")}>
					<Icon name={copied ? "circleCheck" : "copy"} size={13} />
				</button>
			)}
			{t.edit && (
				<button className="icon-btn" onClick={t.edit} title={tr("Labot un sūtīt no jauna (jaunā zarā)")} aria-label={tr("Labot un sūtīt no jauna (jaunā zarā)")}>
					<Icon name="pencil" size={13} />
				</button>
			)}
			{t.retry && (
				<button className="icon-btn" onClick={t.retry} title={tr("Atkārtot: tava pēdējā ziņa tiek sūtīta vēlreiz jaunā zarā")} aria-label={tr("Atkārtot atbildi")}>
					<Icon name="retry" size={13} />
				</button>
			)}
			{t.second && (
				<button className="icon-btn" onClick={t.second} title={tr("Otrs viedoklis: cits modelis pārbauda šo atbildi (ziņa tiek ielikta laukā, nosūti pats)")} aria-label={tr("Otrs viedoklis")}>
					<Icon name="messages" size={13} />
				</button>
			)}
			{t.branch && (
				<button className="icon-btn" onClick={t.branch} title={tr("Atzarot: jauna saruna ar visu līdz šai atbildei; šī paliek, kā ir")} aria-label={tr("Atzarot sarunu")}>
					<Icon name="branch" size={13} />
				</button>
			)}
		</div>
	);
}

/** Follow-up chips under the newest answer: a click puts the words in the message box (nothing is sent). */
function NextChips({ next, onNext }: { next: string[]; onNext: (s: string) => void }) {
	return (
		<div className="next-chips">
			{next.map((s) => (
				<button key={s} className="next-chip" onClick={() => onNext(s)} title={tr("Ielikt ziņas laukā")}>
					{s}
				</button>
			))}
		</div>
	);
}

function ChatLine({
	line: l,
	onAnswer,
	thread,
	projectId,
	a2a,
	tools,
	assistantParts,
	showNotes,
	resolveSource,
	index = 0,
	onCite,
}: {
	line: Line;
	onAnswer: (id: string, allow: boolean) => void;
	thread?: string;
	projectId: string | null;
	a2a: A2ACtx;
	tools?: LineTools;
	assistantParts?: { notes: Piece[][]; parts: Piece[] };
	/** Saruna: the run's earlier messages are rows of the bubble; in Darbs the stream above draws them */
	showNotes?: boolean;
	resolveSource?: (id: string) => string | null;
	/** the line's place in the chat: its citation id when it has no time stamp */
	index?: number;
	/** Uz avotu on a sent citation */
	onCite?: (c: CitationAttachment) => Promise<boolean>;
}) {
	// what a citation of this message points at: its time stamp, else its place (OpenMausBot's message id)
	const citeId = ("at" in l && l.at) || `i${index}`;
	// other agents' mail that started a run: a mail card, never a bubble that looks typed by the user
	if (l.kind === "user" && l.mail?.length) return <MailCard text={l.text} mail={l.mail} ctx={a2a} />;
	if (l.kind === "pastRun") return <PastRunCard run={l.run} />;
	if (l.kind === "user")
		return (
			<div className="msg user">
				{l.attachments?.length ? (
					<div className="msg-attach">
						{l.attachments.map((a, i) =>
							a.thumb ? (
								<img key={i} src={a.thumb} alt={a.name} title={a.name} />
							) : (
								<span key={i} className="chip" title={a.name}>
									{a.kind === "image" ? "🖼" : "📄"} {a.name}
								</span>
							),
						)}
					</div>
				) : null}
				<UserText text={l.text} citeId={citeId} thread={thread} onCite={onCite} tags={a2a} />
				{tools && <MsgTools tools={tools} />}
			</div>
		);
	if (l.kind === "notice") return <NoticePill text={l.text} topic={l.topic} />;
	if (l.kind === "assistant") {
		const body = splitNext(l.text).text;
		const split = assistantParts?.parts ?? splitNoticeParts(body);
		const notes = showNotes ? (assistantParts?.notes ?? (l.notes ?? []).map((n) => splitNoticeParts(n))) : [];
		const draw = (p: Piece, key: string) => (p.kind === "notice" ? <NoticePill key={key} text={p.text} topic={p.topic} /> : <AnswerText key={key} text={p.text} ctx={a2a} />);
		const hasProse = split.some((p) => p.kind === "text");
		const hasNotes = notes.some((n) => n.length > 0);
		if (!hasProse && !l.thinking && !hasNotes) {
			const pills = split.map((p, idx) => (p.kind === "notice" ? draw(p, String(idx)) : null));
			return pills.some(Boolean) ? <>{pills}</> : null;
		}
		return (
			<div className="msg assistant">
				{l.thinking && (
					<details className="thinking">
						<summary>{tr("domāšana")}</summary>
						{l.thinking}
					</details>
				)}
				{/* what the agent wrote earlier in the run, one row per message, the app's notices in their place: display only, the copied and branched text is the answer */}
				{hasNotes && (
					<div className="msg-notes">
						{notes.flatMap((n, idx) => n.map((p, k) => draw(p, `n${idx}:${k}`)))}
					</div>
				)}
				{/* the answer's words are what Citēt reads and Uz avotu finds again */}
				<div className="cite-source" data-citation-source={citeId} data-citation-thread={thread ?? ""}>
					{split.map((p, idx) => draw(p, String(idx)))}
				</div>
				{hasProse && tools && <MsgTools tools={tools} text={l.text} />}
				{hasProse && tools?.next && tools.onNext && <NextChips next={tools.next} onNext={tools.onNext} />}
			</div>
		);
	}
	if (l.kind === "run") return null;
	if (l.kind === "compact")
		return (
			<details className={`compact-line ${l.phase}`}>
				<summary>{l.text}</summary>
				{l.summary ? <pre>{l.summary}</pre> : null}
				{l.archive !== undefined && thread ? <ArchiveView thread={thread} projectId={projectId} id={l.archive} /> : null}
			</details>
		);
	if (l.kind === "confirm") return <ConfirmLine l={l} onAnswer={onAnswer} resolveSource={resolveSource} />;
	if (l.kind === "retry") return <div className="retry">{l.text}</div>;
	if (tools?.retry)
		return (
			<div className="err err-retry">
				<span className="grow">{l.text}</span>
				<button className="ghost small" onClick={tools.retry} title={tr("Atkārtot: tava pēdējā ziņa tiek sūtīta vēlreiz jaunā zarā")}>
					<Icon name="retry" size={12} /> {tr("Atkārtot")}
				</button>
			</div>
		);
	return <div className="err">{l.text}</div>;
}

/** A user's message: the user's own words (citable, like an answer), then each citation it carries with the user's answer to it (OpenMausBot).
 *  Pill → Uz avotu scrolls to the cited words and lights them up. A message from 2.37.0 starts with plain "> " quotes: those stay quote cards. */
function UserText({ text, citeId, thread, onCite, tags }: { text: string; citeId: string; thread?: string; onCite?: (c: CitationAttachment) => Promise<boolean>; tags: A2ACtx }) {
	const words = (s: string) => <MentionText text={s} ranges={mentionRanges(s, tags.specs, tags.departments ?? [])} team={{ specs: tags.specs, departments: tags.departments ?? [] }} />;
	const cited = splitTranscriptCitations(text);
	const { head, quotes, rest } = splitQuotes(cited.display);
	return (
		<>
			<div className="cite-source" data-citation-source={citeId} data-citation-thread={thread ?? ""}>
				{quotes.length ? (
					<>
						{head.trim() && <div className="dim small">{head.trim()}</div>}
						{quotes.map((q, i) => (
							<blockquote
								key={i}
								className="msg-quote"
								title={tr("Parādīt, no kurienes citāts")}
								onClick={(e) => highlightQuote(e.currentTarget.closest<HTMLElement>(".chat"), q, e.currentTarget.closest("[data-citation-source]"))}
							>
								{q}
							</blockquote>
						))}
						{words(rest)}
					</>
				) : (
					words(cited.display)
				)}
			</div>
			<SentCitations citations={cited.citations} onNavigate={onCite} />
		</>
	);
}

/** The conversation as it was before this compaction replaced it by its summary: kept in the threads database, read here on a click (it can be long). */
function ArchiveView({ thread, projectId, id }: { thread: string; projectId: string | null; id: number }) {
	const [a, setA] = useState<{ text: string; at: string; engine: string; sessionId: string | null } | null>(null);
	const [err, setErr] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const open = async () => {
		setBusy(true);
		setErr(null);
		try {
			setA(await call("threads.archive", thread, projectId, id));
		} catch (e) {
			setErr(errText(e));
		} finally {
			setBusy(false);
		}
	};
	if (a)
		return (
			<>
				<div className="dim">
					{tr("Oriģināls, saglabāts {at} ({engine})", { at: a.at.slice(0, 16).replace("T", " "), engine: a.engine })}
					{a.sessionId ? ` · ${tr("dzinēja sesija {id}", { id: a.sessionId })}` : ""}
				</div>
				<pre>{a.text}</pre>
			</>
		);
	return (
		<div>
			<button className="ghost small" disabled={busy} onClick={open} title={tr("Saspiešanas brīdī saglabātā pilnā saruna: nekas no tās nav zaudēts")}>
				{busy ? tr("ielādē…") : tr("Atvērt oriģinālo sarunu")}
			</button>
			{err ? <div className="err">{err}</div> : null}
		</div>
	);
}

/**
 * The batch approval card. Waiting for an answer it is open (the batch and Atļaut / Noraidīt); once answered it shrinks to one line,
 * the tool and the answer, so old approvals do not fill the chat. The chevron opens or closes it either way; a choice made by hand stays.
 */
/** The Auto mode button (Settings.autoApprove): while it is on, the app answers every approval card with yes, except what stays with the user (agent changes, the delivery copy into the office folder). */
function AutoMode() {
	const settings = useLoad(() => call("settings.get"), []);
	const [on, setOn] = useState<boolean | null>(null);
	const [err, setErr] = useState<string | null>(null);
	const value = on ?? settings.data?.autoApprove === true;
	const flip = () => {
		const next = !value;
		setOn(next);
		setErr(null);
		call("settings.set", { autoApprove: next }).then((s) => setOn(s.autoApprove === true)).catch((e) => (setOn(!next), setErr(errText(e))));
	};
	return (
		<button
			className={`auto-btn${value ? " on" : ""}`}
			title={err ?? (value ? tr("Auto režīms ir ieslēgts: aģenta jautājumi tiek atļauti bez klikšķa. Nospied, lai izslēgtu.") : tr("Auto režīms: atļaut visu, ko aģents jautā, bez klikšķa. Nemainās: biroja mapes, darba kopijas pārbaude."))}
			aria-pressed={value}
			onClick={flip}
		>
			<Icon name="zap" /> {tr("Auto")}
		</button>
	);
}

function ConfirmLine({
	l,
	onAnswer,
	resolveSource,
}: {
	l: Extract<Line, { kind: "confirm" }>;
	onAnswer: (id: string, allow: boolean) => void;
	resolveSource?: (id: string) => string | null;
}) {
	const [pick, setPick] = useState<boolean | null>(null);
	const open = pick ?? !l.answered;
	const batchDesc = useMemo(() => describeBatch(l.tool, l.batch, resolveSource), [l.tool, l.batch, resolveSource]);
	const badge = l.answered ? (
		<span className={`badge ${l.allow === undefined ? "dim" : l.allow ? "ok" : "bad"}`}>{l.allow === undefined ? tr("atbildēts") : l.allow ? tr("atļauts") : tr("noraidīts")}</span>
	) : null;
	return (
		<div className={`confirm${open ? "" : " folded"}`}>
			<div className="confirm-head">
				<span className="confirm-title" title={l.tool}>
					<b>{tr("Apstiprini partiju:")}</b> {batchDesc.summary}
				</span>
				{!open && badge}
				<button className="confirm-fold" title={open ? tr("Sakļaut") : tr("Izvērst")} aria-label={open ? tr("Sakļaut") : tr("Izvērst")} aria-expanded={open} onClick={() => setPick(!open)}>
					{open ? "▾" : "▸"}
				</button>
			</div>
			{open && confirmNotes(l.batch).map((n, i) => <div key={i} className="confirm-note">{tr(n.text, n.vars)}</div>)}
			{open && batchDesc.items.length > 0 && (
				<ul className="confirm-actions">
					{batchDesc.items.map((it, i) => (
						<li key={i} title={it.tool}>
							<span>{it.desc.label}</span>
							{it.desc.where && <span className="dim small"> · {it.desc.where}</span>}
						</li>
					))}
				</ul>
			)}
			{open && (
				<details className="confirm-raw">
					<summary className="dim small">{tr("Tehniskās detaļas")}</summary>
					<pre>{l.batch}</pre>
				</details>
			)}
			{open && (l.answered ? badge : (
				<div className="row">
					<button className="primary" onClick={() => onAnswer(l.id, true)}>{tr("Atļaut")}</button>
					<button onClick={() => onAnswer(l.id, false)}>{tr("Noraidīt")}</button>
				</div>
			))}
		</div>
	);
}

type Draft = NonNullable<ContextInfo["draft"]> & { files: number; total: number; over: boolean };

/**
 * The context in the dock header is a small ring (the share of the model's window in use); a click opens the detail: the bar,
 * where it goes, Saspiest, and what the message being typed will add. The ring turns amber near the compaction mark and red past it.
 */
function ContextRing({ c, busy, compacting, onCompact, draft }: { c: ContextInfo; busy: boolean; compacting: boolean; onCompact: () => void; draft: Draft | null }) {
	const [open, setOpen] = useState(false);
	const btnRef = useRef<HTMLButtonElement>(null);
	const popRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!open) return;
		const down = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!popRef.current?.contains(t) && !btnRef.current?.contains(t)) setOpen(false);
		};
		const key = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("pointerdown", down);
		document.addEventListener("keydown", key);
		return () => {
			document.removeEventListener("pointerdown", down);
			document.removeEventListener("keydown", key);
		};
	}, [open]);
	const used = c.used ?? c.fixedEstimate;
	const frac = Math.min(1, used / c.window);
	const pct = Math.round(frac * 100);
	const color = used >= c.compactAt ? "var(--bad)" : used >= c.compactAt * 0.8 ? "var(--warn)" : "var(--accent)";
	const R = 8;
	const len = 2 * Math.PI * R;
	return (
		<>
			<button ref={btnRef} className="icon-btn" aria-expanded={open} aria-label={`${tr("Konteksts")} ${pct}%`} title={`${tr("Konteksts")} ${pct}% · ${fmtTokens(used)} / ${fmtTokens(c.window)}`} onClick={() => setOpen(!open)}>
				<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
					<circle cx="11" cy="11" r={R} fill="none" stroke="var(--elev2)" strokeWidth="2.5" />
					<circle cx="11" cy="11" r={R} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${Math.max(frac, 0.012) * len} ${len}`} transform="rotate(-90 11 11)" />
				</svg>
			</button>
			{open && (
				<div ref={popRef} className="ctx-pop" role="dialog" aria-label={tr("Konteksts")}>
					<ContextMeter c={c} busy={busy} compacting={compacting} onCompact={onCompact} />
					{draft && (
						<div className={`small ${draft.over ? "warn" : "dim"}`} title={tr("Aptuvens: teksts + Fokuss + atvērtās piezīmes + pielikumi. Precīzu skaitu pēc atbildes dod modelis.")}>
							{tr("Šī ziņa pievienos ≈{total}: teksts {text} · fokuss {focus} · piezīmes {pins}", { total: fmtTokens(draft.total), text: fmtTokens(draft.text), focus: fmtTokens(draft.focus), pins: fmtTokens(draft.pins) })}
							{draft.plan > 0 && tr(" · plāns {plan}", { plan: fmtTokens(draft.plan) })}
							{draft.files > 0 && tr(" · pielikumi {files}", { files: fmtTokens(draft.files) })}
							{draft.over && tr(" — pārsniegs saspiešanas robežu: saruna tiks saspiesta pirms atbildes")}
						</div>
					)}
				</div>
			)}
		</>
	);
}

const PART_COLOR = { fixed: "#888780", chat: "#7F77DD", docs: "#1D9E75", tools: "#D4537E", images: "#D85A30" } as const;
const PART_LABEL = { fixed: tr("pamats (noteikumi, rīki)"), chat: tr("saruna"), docs: tr("dokumentu teksts"), tools: tr("rīku atbildes"), images: tr("attēli") } as const;

/** How full the model's context is: the bar is the model's window, the red mark is where compaction starts. */
function ContextMeter({ c, busy, compacting, onCompact }: { c: ContextInfo; busy: boolean; compacting: boolean; onCompact: () => void }) {
	const used = c.used ?? c.fixedEstimate;
	const parts = c.parts ?? { fixed: c.fixedEstimate, chat: 0, docs: 0, tools: 0, images: 0 };
	// the segments are sizes; when the provider's own count is known they are scaled to it
	const sum = Object.values(parts).reduce((a, b) => a + b, 0) || 1;
	const k = used / sum;
	const pct = Math.round((used / c.window) * 100);
	const hot = used >= c.compactAt;
	const label = c.source === "usage" ? tr("provaidera skaits") : c.source === "estimate" ? tr("aptuveni") : tr("tikai pamats, saruna vēl nav sākta");
	return (
		<div className="ctx">
			<div className="ctx-bar" title={tr("Konteksta logs {v} tokenu; saspiešana sākas pie {v2}", { v: c.window.toLocaleString("lv"), v2: c.compactAt.toLocaleString("lv") })}>
				{(Object.keys(PART_COLOR) as (keyof typeof PART_COLOR)[]).map((key) => (parts[key] > 0 ? <div key={key} style={{ width: `${((parts[key] * k) / c.window) * 100}%`, background: PART_COLOR[key] }} title={`${PART_LABEL[key]}: ≈${fmtTokens(parts[key] * k)}`} /> : null))}
				<div className="ctx-line" style={{ left: `${(c.compactAt / c.window) * 100}%` }} />
			</div>
			<div className="row ctx-text small">
				<span className={hot ? "warn" : ""} title={label}>
					{tr("Konteksts")} {c.used === null ? "≈" : ""}
					{fmtTokens(used)} / {fmtTokens(c.window)} ({pct}%)
				</span>
				{c.lastAdded ? <span className="dim" title={tr("Cik pēdējā ziņa kopā ar atbildi un rīkiem pievienoja kontekstam")}>{tr("· pēdējā +{lastAdded}", { lastAdded: fmtTokens(c.lastAdded) })}</span> : null}
				{c.imageCount > 0 ? <span className="dim">{tr("· {imageCount} att.", { imageCount: c.imageCount })}</span> : null}
				{c.compactions > 0 ? <span className="dim">{tr("· saspiests {compactions}×", { compactions: c.compactions })}</span> : null}
				<span className="grow" />
				<button className="ghost small" disabled={busy || c.used === null} onClick={onCompact} title={tr("Aizstāt vecāko sarunu ar kopsavilkumu tagad (pats notiek pie sarkanās atzīmes)")}>
					{compacting ? tr("saspiež…") : tr("saspiest")}
				</button>
			</div>
			<details className="small ctx-more">
				<summary className="dim">{tr("kur paliek konteksts")}</summary>
				<table>
					<tbody>
						{(Object.keys(PART_COLOR) as (keyof typeof PART_COLOR)[]).map((key) => (
							<tr key={key}>
								<td>
									<i style={{ background: PART_COLOR[key] }} />
									{PART_LABEL[key]}
								</td>
								<td className="num">≈{fmtTokens(parts[key] * k)}</td>
							</tr>
						))}
						<tr>
							<td className="dim">{tr("saspiešana sākas pie")}</td>
							<td className="num">{fmtTokens(c.compactAt)}</td>
						</tr>
					</tbody>
				</table>
				<div className="dim">{tr("Pamatā ir noteikumi, prasmes un lietotnes rīku apraksti. Revit rīki nāk klāt, kad Revit ir savienots. Vecie ekrānuzņēmumi sarunā tiek aizstāti ar īsu piezīmi, kad to ir vairāk par 6 (paliek jaunākie 3).")}</div>
			</details>
		</div>
	);
}

/** the saved run lines kept for the thread on screen */
const SAVED_MAX = 20000;

const sameLine = (a: Activity, b: Activity) => a.run === b.run && a.at === b.at && a.kind === b.kind && a.text === b.text;

/** A finished run's saved lines: the transcript says it ended, so lines cut off before their end line (the app closed mid-run) get the end
 *  the transcript recorded (its time and whether it went well), and the card does not show it running. */
function endedRun(lines: Activity[], run: RunRecord): Activity[] {
	if (!isRunning(lines)) return lines;
	const first = lines.find((l) => l.kind === "start") ?? lines[0]!;
	const at = new Date(Date.parse(first.at) + run.ms).toISOString();
	const closed = lines.map((l) => (l.status === "running" ? { ...l, status: "stopped" as const } : l));
	return [...closed, { run: first.run, project: first.project, who: first.who, ...(first.agent ? { agent: first.agent } : {}), ...(first.thread ? { thread: first.thread } : {}), at, kind: run.ok ? "done" : "error", text: run.ok ? "Pabeigts" : "" }];
}
