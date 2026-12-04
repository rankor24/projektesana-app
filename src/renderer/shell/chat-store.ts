// What this window knows of every conversation, kept outside the dock so that the dock being drawn again (a thread switch, a layout change, floating or moving it
// to another panel) loses nothing. Three kinds of input meet in `composeChat` (chat-lines.ts):
//   - the saved transcript of each conversation (`threads.history`), read again whenever the window learns that it changed, never cleared while it is read;
//   - every run this window has seen (`agent.event`), kept after its end until the transcript holds its answer, because the answer is written a moment after `done`;
//   - the messages this window sent that the transcript does not hold yet (a queued one is written only when its run starts).
// Plus the small things that belong to a conversation but not to the transcript: the window's own lines, the composer's files and edit in progress.
// One subscription for the window (`startChatStreams`, called from App.tsx), so a run is followed whether or not the dock is on screen.
import { useEffect, useSyncExternalStore } from "react";
import type { ChatAttachmentRef, ChatEntry } from "../../shared/api";
import type { CitationAttachment } from "../../shared/citations";
import type { Activity } from "../../shared/activity";
import type { QueueView } from "../../shared/thread-types";
import type { RunEvent } from "../../shared/types";
import type { Pending } from "../attach";
import { activityNow, onActivity } from "../activity";
import { call, errText, on } from "../bridge";
import { apply, composeChat, isCovered, stamp, type Composed, type Line, type LiveRun, type LocalLine, type PendingSend } from "./chat-lines";

// --- which conversation is which ------------------------------------------------------------------------------------------------------------

/** The lead thread of each project, as the window learned it: a click that names the lead's thread by id is the same conversation as the lead's chat (selection null). */
const leads = new Map<string, string>();

/** The thread list of a project told us its lead's current thread (useThreads). */
export function noteLead(projectId: string | null, leadId: string | null | undefined): void {
	if (leadId) leads.set(String(projectId), leadId);
	else leads.delete(String(projectId));
}

/** Is `threadId` the lead's current thread of this project, as far as the window knows? */
export const isKnownLead = (projectId: string | null, threadId: string | null): boolean => !!threadId && leads.get(String(projectId)) === threadId;

/**
 * The key of the conversation on screen: the project and the thread, with the lead's current thread written as null however it was named (the selection of the
 * lead is null, a click on its row used to say its id). Text drafts are kept under the same key, so "P|null" is what older drafts already use.
 */
export function convKey(projectId: string | null, selId: string | null, leadId?: string | null): string {
	const lead = selId === null || selId === leadId || isKnownLead(projectId, selId);
	return `${projectId}|${lead ? null : selId}`;
}

// --- the window's state --------------------------------------------------------------------------------------------------------------------

/** What the composer holds besides its words: files waiting to go, and the edit of the last message in progress (`prev`: what the box held before; `text`: the edit when it was left). */
export interface Extras {
	pending: Pending[];
	edit: { prev: string; text: string | null } | null;
}

export interface Bind {
	projectId: string | null;
	/** the selection (null = the lead's current chat) */
	selId: string | null;
	/** the thread on screen, once known (the lead's id is known only after the list is read) */
	threadId: string | null;
}

export interface ChatView extends Composed {
	key: string;
	/** the transcript has been read at least once */
	loaded: boolean;
	/** the last read of the transcript failed (the lines stay as they were) */
	error: string | null;
	extras: Extras;
	/** the messages this window sent that the transcript does not hold yet */
	sends: PendingSend[];
	/** quotes going with the next message: shared by all conversations (a quote can be carried to another agent) */
	citations: CitationAttachment[];
}

interface Conv {
	key: string;
	projectId: string | null;
	selId: string | null;
	threadId: string | null;
	entries: ChatEntry[] | null;
	/** the store's counter when the read that gave `entries` began */
	historySeq: number;
	/** reads started / the newest read applied */
	req: number;
	applied: number;
	error: string | null;
	sends: PendingSend[];
	locals: LocalLine[];
	extras: Extras;
	mounted: number;
	/** changes whenever what the view draws changes: the cache key of `snap` */
	rev: number;
	snap: { rev: number; view: ChatView } | null;
	/** when it was last used (LRU) and when the transcript was last read (ms) */
	usedAt: number;
	readAtMs: number;
}

const NO_EXTRAS: Extras = { pending: [], edit: null };
const runs = new Map<string, LiveRun>();
/** the run ids that main's run table has listed at some time: one that was and is gone has ended */
const inTable = new Set<string>();
const settledAt = new Map<string, number>();
/** runs this window has forgotten (their answer is in the transcript): an event that still comes for one is a late note at most, never a run to follow again */
const gone = new Set<string>();
/** runs adopted while the activity feed was still empty (a window just reloaded): completed from the feed when it arrives */
const unseeded = new Set<string>();
const convs = new Map<string, Conv>();
const answers = new Map<string, boolean>();
let citations: CitationAttachment[] = [];
let queue: QueueView | null = null;
let seq = 0;
const subs = new Set<() => void>();
const eventSubs = new Set<(runId: string, threadId: string, event: RunEvent) => void>();

const CONV_MAX = 24;
const RUN_MAX = 160;
const SEND_MAX = 20;
const GONE_MAX = 400;
const ANSWERS_MAX = 400;
/** how long an ended, answered run stays for the app's late notes */
const LATE_MS = 90_000;
/** the transcript is read again this long after a run was settled: its answer is written a moment after `done`, and the app's late note a little later */
const RELOAD_AFTER = [0, 1800, 5000];

function notify() {
	for (const s of [...subs]) s();
}

function touch(c: Conv) {
	c.rev++;
	c.snap = null;
}

function touchThread(threadId: string, projectId: string | null) {
	for (const c of convs.values()) if (c.threadId === threadId && c.projectId === projectId) touch(c);
	notify();
}

function touchAll() {
	for (const c of convs.values()) touch(c);
	notify();
}

function conv(key: string): Conv {
	let c = convs.get(key);
	if (!c) {
		c = { key, projectId: null, selId: null, threadId: null, entries: null, historySeq: 0, req: 0, applied: 0, error: null, sends: [], locals: [], extras: NO_EXTRAS, mounted: 0, rev: 0, snap: null, usedAt: Date.now(), readAtMs: 0 };
		convs.set(key, c);
		trimConvs();
	}
	return c;
}

const hasExtras = (c: Conv) => c.extras.pending.length > 0 || c.extras.edit !== null;

/** Few conversations are kept: the least recently used go, unless something of the user's is in them (files waiting to go, an edit, a message not yet in the transcript). */
function trimConvs() {
	if (convs.size <= CONV_MAX) return;
	const order = [...convs.values()].filter((c) => c.mounted === 0 && !hasExtras(c) && c.sends.length === 0).sort((a, b) => a.usedAt - b.usedAt);
	for (const c of order) {
		if (convs.size <= CONV_MAX) break;
		convs.delete(c.key);
	}
}

/** Told on every draw of the dock: what the key means now. Quiet (no notification): the draw that asks reads the result at once. */
export function bindConv(key: string, b: Bind): void {
	const c = conv(key);
	c.usedAt = Date.now();
	if (c.projectId !== b.projectId || c.selId !== b.selId) {
		c.projectId = b.projectId;
		c.selId = b.selId;
		touch(c);
	}
	if (c.threadId !== b.threadId) {
		const was = c.threadId;
		c.threadId = b.threadId;
		// the lead's chat now means another thread (Jauna saruna): the old thread's lines are not this conversation's. Learning the lead's id for the first time keeps what was read.
		if (was !== null && b.threadId !== null) {
			c.entries = null;
			c.historySeq = 0;
			c.sends = [];
			c.locals = [];
		}
		touch(c);
	}
}

// --- composing -----------------------------------------------------------------------------------------------------------------------------

const byStart = (a: LiveRun, b: LiveRun) => a.startedMs - b.startedMs;

function viewOf(key: string): ChatView {
	const c = conv(key);
	if (c.snap && c.snap.rev === c.rev) return c.snap.view;
	const mine = c.threadId === null ? [] : [...runs.values()].filter((r) => r.threadId === c.threadId && r.projectId === c.projectId).sort(byStart);
	const composed = composeChat({ entries: c.entries, historySeq: c.historySeq, runs: mine, sends: c.sends, locals: c.locals });
	const view: ChatView = { ...composed, key, loaded: c.entries !== null, error: c.error, extras: c.extras, sends: c.sends, citations };
	c.snap = { rev: c.rev, view };
	return view;
}

function subscribe(cb: () => void): () => void {
	subs.add(cb);
	return () => void subs.delete(cb);
}

/**
 * The conversation `key` on screen: lines, the run it follows, the queued message, the read state and the composer's extras. Reads the transcript when the conversation is
 * opened (what was kept shows at once and is refreshed, never emptied first).
 */
export function useChat(key: string, bind: Bind): ChatView {
	bindConv(key, bind);
	const view = useSyncExternalStore(subscribe, () => viewOf(key));
	const { projectId, selId } = bind;
	useEffect(() => {
		const c = conv(key);
		c.mounted++;
		void loadHistory(key);
		return () => {
			c.mounted--;
		};
		// the thread is in the list too: the lead's chat that now means another thread (Jauna saruna) is read again
	}, [key, projectId, selId, bind.threadId]);
	return view;
}

// --- the transcript ------------------------------------------------------------------------------------------------------------------------

/** Read the transcript of conversation `key` again. A newer read wins over an older one that arrives later; a failed read leaves the lines as they are and says so. */
export async function loadHistory(key: string): Promise<boolean> {
	const c = convs.get(key);
	if (!c) return false;
	const start = ++seq;
	const n = ++c.req;
	const { projectId, selId } = c;
	try {
		const h = await (selId ? call("threads.history", selId, projectId) : call("agent.history", projectId));
		if (n < c.applied) return true;
		c.applied = n;
		c.entries = h;
		c.historySeq = start;
		c.error = null;
		c.readAtMs = Date.now();
		// a message the transcript holds as a run record is no longer waiting
		c.sends = c.sends.filter((s) => !h.some((e) => e.run?.runId === s.runId));
	} catch (e) {
		if (n <= c.applied) return false;
		c.error = errText(e);
		touch(c);
		notify();
		return false;
	}
	touch(c);
	prune();
	notify();
	return true;
}

/** Do the lines of this conversation still wait for the transcript (a run whose answer is not saved yet, a message not saved yet)? */
function waitsForTranscript(c: Conv): boolean {
	if (c.entries === null || c.sends.length > 0) return true;
	return [...runs.values()].some((r) => r.threadId === c.threadId && r.projectId === c.projectId && !isCovered(r, c.entries!, c.historySeq));
}

/** Read the conversations of a thread again, now and a little later (the answer line and the app's late note are written after the run says done). */
function reloadThread(threadId: string, projectId: string | null, delays: readonly number[] = [0]) {
	for (const ms of delays) {
		const t = setTimeout(() => {
			for (const c of convs.values()) if (c.threadId === threadId && c.projectId === projectId) void loadHistory(c.key);
		}, ms) as unknown as { unref?: () => void };
		// (a test process must not wait for it; in the window this is a number)
		t.unref?.();
	}
}

// --- a message that waits in the queue ------------------------------------------------------------------------------------------------------

/** a queue item is the send's when it was queued up to this long before the send was made (the two clocks are one machine's; this is only slack) */
const QUEUE_SLACK = 5000;

/**
 * Is there a queue item in `state` that is this send's? The queue's item id is the queue's own (`q…`); the run id the send carries lives only in main (it is the id the run
 * will have), so the two are matched by what they share: the conversation, the user as the cause, and the time (the item is made right after the send).
 */
function queueHas(c: Conv, s: PendingSend, state: "queued" | "stopped"): boolean {
	if (!queue || c.threadId === null) return false;
	const from = Date.parse(s.at) - QUEUE_SLACK;
	return queue.queued.some((q) => q.state === state && q.threadId === c.threadId && q.projectId === c.projectId && q.input.cause.by !== "message" && !(Date.parse(q.at) < from));
}

// --- runs ----------------------------------------------------------------------------------------------------------------------------------

function newRun(id: string, threadId: string, projectId: string | null, feed: Activity[] = []): LiveRun {
	const first = feed.find((l) => l.run === id);
	const startedMs = first && !Number.isNaN(Date.parse(first.at)) ? Date.parse(first.at) : Date.now();
	return { id, threadId, projectId, lines: [], lateText: "", lateErrors: [], startedAt: new Date(startedMs).toISOString(), startedMs, ended: false, settledSeq: null };
}

/** What the feed knows of a run the window did not see begin: when it began, and the text it streamed so far (its answer lines). Fills only what the run does not have. */
function seedFromFeed(r: LiveRun, feed: readonly Activity[]) {
	const first = feed.reduce<number>((m, l) => (l.run === r.id && !Number.isNaN(Date.parse(l.at)) ? Math.min(m, Date.parse(l.at)) : m), Infinity);
	if (first !== Infinity && first < r.startedMs) {
		r.startedMs = first;
		r.startedAt = new Date(first).toISOString();
	}
	const said = feed.filter((l) => l.run === r.id && l.kind === "answer" && l.detail).map((l) => l.detail!).join("");
	if (said.trim()) {
		const last = r.lines[r.lines.length - 1];
		if (!last || last.kind !== "assistant") r.lines = stamp([...r.lines, { kind: "assistant", text: said }], r.startedAt);
		// (events that came since the adoption are in the feed too: the feed's text is the whole of it)
		else if (said.length > last.text.length && said.includes(last.text.trim())) r.lines = [...r.lines.slice(0, -1), { ...last, text: said }];
	}
	if (!r.ended && feed.some((l) => l.run === r.id && (l.kind === "done" || l.kind === "error"))) r.ended = true;
}

/** A run the window did not see begin (it was reloaded, or opened mid-run): its run card comes from the feed; the text it streamed so far is the feed's answer lines. */
function adoptRun(id: string, threadId: string, projectId: string | null) {
	const feed = activityNow().filter((l) => l.run === id);
	const r = newRun(id, threadId, projectId, feed);
	seedFromFeed(r, feed);
	// right after a reload the feed may not have been read yet: the run is completed when it comes
	if (feed.length === 0) unseeded.add(id);
	runs.set(id, r);
	touchThread(threadId, projectId);
}

/** The feed changed: runs adopted before it had anything take what it says of them (once). */
function seedAdopted() {
	if (unseeded.size === 0) return;
	const feed = activityNow();
	for (const id of [...unseeded]) {
		const r = runs.get(id);
		if (!r) {
			unseeded.delete(id);
			continue;
		}
		if (!feed.some((l) => l.run === id)) continue;
		unseeded.delete(id);
		seedFromFeed(r, feed);
		touchThread(r.threadId, r.projectId);
	}
}

/** Main says the run is over (it left the run table): from here the transcript's answer is the one to show, and the transcript is read for it. */
function settle(r: LiveRun) {
	if (r.settledSeq !== null) return;
	r.ended = true;
	r.settledSeq = ++seq;
	settledAt.set(r.id, Date.now());
	touchThread(r.threadId, r.projectId);
	reloadThread(r.threadId, r.projectId, RELOAD_AFTER);
}

function onAgentEvent(p: { runId: string; event: RunEvent; threadId: string; projectId: string | null }) {
	const { runId, event, threadId, projectId } = p;
	let r = runs.get(runId);
	if (!r) {
		r = newRun(runId, threadId, projectId);
		if (gone.has(runId)) {
			// a run this window has forgotten (90 s after it was settled): what still comes is a late note, shown under its answer; it is not a run to follow
			r.ended = true;
			r.settledSeq = ++seq;
			settledAt.set(runId, Date.now());
		}
		runs.set(runId, r);
		trimRuns();
	}
	if (!r.ended) {
		r.lines = stamp(apply(r.lines, event));
		if (event.type === "done" || event.type === "error") r.ended = true;
	} else if (event.type === "done" && !gone.has(runId)) {
		// the full answer after a late join (apply keeps what was streamed when it is the same text)
		r.lines = stamp(apply(r.lines, event));
	} else if (event.type === "text") {
		// after the end only the app writes ("[lietotne] …"); the tail of a stopped model's stream is not a note
		if (r.lateText || /\[lietotne\]/i.test(event.text)) r.lateText += event.text;
	} else if (event.type === "error") {
		const had = r.lateErrors.includes(event.message) || r.lines.some((l) => l.kind === "error" && l.text === event.message);
		if (!had) r.lateErrors = [...r.lateErrors, event.message];
	}
	touchThread(threadId, projectId);
	for (const cb of [...eventSubs]) cb(runId, threadId, event);
	// the run table may already have dropped it (the event came last)
	if (r.ended && queue && r.settledSeq === null && !queue.running.some((x) => x.runId === runId)) settle(r);
}

function onQueue(v: QueueView) {
	queue = v;
	const table = new Set<string>();
	for (const x of v.running) {
		table.add(x.runId);
		inTable.add(x.runId);
		if (!runs.has(x.runId) && !gone.has(x.runId)) adoptRun(x.runId, x.threadId, x.projectId);
	}
	const now = Date.now();
	for (const r of [...runs.values()]) {
		// (a run that has events has begun: it is not one of the queued items)
		if (r.settledSeq !== null || table.has(r.id)) continue;
		// gone from the table: it ended (a run never seen in the table is given a moment: this list may be older than its first event)
		if (inTable.has(r.id) || r.ended || now - r.startedMs > 15_000) settle(r);
	}
	// a queued message that was stopped is not going to run: it is not in the chat any more (unless another item of the same message still waits)
	let dropped = false;
	for (const c of convs.values()) {
		const keep = c.sends.filter((s) => !(s.queued && !runs.has(s.runId) && queueHas(c, s, "stopped") && !queueHas(c, s, "queued")));
		if (keep.length !== c.sends.length) {
			c.sends = keep;
			touch(c);
			dropped = true;
		}
	}
	prune();
	if (dropped) notify();
}

/** Old runs go: those the transcript holds and whose late notes are in, then (past the limit) the oldest ended ones. Sends nothing will ever run go too. */
function prune() {
	const now = Date.now();
	for (const [id, r] of [...runs]) {
		if (!r.ended || r.settledSeq === null || now - (settledAt.get(id) ?? now) < LATE_MS) continue;
		const cs = [...convs.values()].filter((c) => c.threadId === r.threadId && c.projectId === r.projectId);
		if (cs.every((c) => c.entries !== null && isCovered(r, c.entries, c.historySeq))) forget(id);
	}
	trimRuns();
	if (!queue) return;
	for (const c of convs.values()) {
		// a send stays while its run is known, while it is young (main may not have told yet), and while the queue holds an item that is its own (a wait of minutes is normal)
		const keep = c.sends.filter((s) => runs.has(s.runId) || now - Date.parse(s.at) < 8000 || queueHas(c, s, "queued") || queue!.running.some((x) => x.runId === s.runId));
		if (keep.length !== c.sends.length) {
			c.sends = keep;
			touch(c);
		}
	}
}

function forget(id: string) {
	const r = runs.get(id);
	runs.delete(id);
	inTable.delete(id);
	settledAt.delete(id);
	unseeded.delete(id);
	gone.add(id);
	if (gone.size > GONE_MAX) gone.delete(gone.values().next().value as string);
	if (r) touchThread(r.threadId, r.projectId);
}

function trimRuns() {
	if (runs.size <= RUN_MAX) return;
	const ended = [...runs.values()].filter((r) => r.ended).sort(byStart);
	for (const r of ended) {
		if (runs.size <= RUN_MAX) break;
		forget(r.id);
	}
}

let started = false;

/** One subscription for the whole window; safe to call from anywhere, any number of times. */
export function startChatStreams(): void {
	if (started) return;
	started = true;
	onActivity(seedAdopted);
	on("agent.event", onAgentEvent);
	on("queue.changed", onQueue);
	on("threads.changed", ({ projectId, thread }) => {
		// a thread file may say what it said last; this only asks "is there something new to read?" for the conversations that wait for it or are on screen
		for (const c of convs.values()) {
			if (c.threadId !== thread.id || c.projectId !== projectId) continue;
			const newer = Date.parse(thread.lastAt) > c.readAtMs - 1000;
			if (waitsForTranscript(c) || (c.mounted > 0 && newer)) void loadHistory(c.key);
		}
	});
	// push first, then read: a run that began while the list was read is kept by the push
	call("queue.view")
		.then((v) => onQueue(v))
		.catch(() => undefined);
}

// --- what the window itself adds ------------------------------------------------------------------------------------------------------------

/** A message this window just sent: it is in the chat before the transcript has it. `queued`: the agent is busy, so it waits in the queue under the id its run will have. */
export function addSend(key: string, s: PendingSend): void {
	const c = conv(key);
	c.sends = [...c.sends.filter((x) => x.runId !== s.runId), s].slice(-SEND_MAX);
	touch(c);
	notify();
}

/**
 * A redo from the lead's chat made a branch that becomes the lead's current thread once the list reloads. The queued message goes to the lead's key now and the key
 * means the branch from here on (bindConv would otherwise take the thread change for "Jauna saruna" and empty the sends).
 */
export function addSendToNewLead(projectId: string | null, threadId: string, s: PendingSend): void {
	noteLead(projectId, threadId);
	const key = convKey(projectId, null);
	const c = conv(key);
	if (c.threadId !== null && c.threadId !== threadId) {
		c.threadId = threadId;
		c.entries = null;
		c.historySeq = 0;
		c.locals = [];
	}
	addSend(key, s);
}

/** The run of a send is not going to happen (stopped while it waited, refused): its message and card leave the chat. */
export function dropSend(key: string, runId: string): void {
	const c = convs.get(key);
	if (!c || !c.sends.some((s) => s.runId === runId)) return;
	c.sends = c.sends.filter((s) => s.runId !== runId);
	touch(c);
	notify();
}

/** A line only this window has (the compaction it asked for): shown until the transcript holds its own. */
export function addLocal(key: string, line: Line): void {
	const c = conv(key);
	c.locals = [...c.locals, { line, at: new Date().toISOString() }].slice(-10);
	touch(c);
	notify();
}

/** The composer extras of a conversation as they are now (for code that must read them outside a draw). */
export const extrasOf = (key: string): Extras => convs.get(key)?.extras ?? NO_EXTRAS;

export function patchExtras(key: string, fn: (e: Extras) => Extras): void {
	const c = conv(key);
	c.extras = fn(c.extras);
	touch(c);
	notify();
}

export function setCitations(fn: (cs: CitationAttachment[]) => CitationAttachment[]): void {
	citations = fn(citations);
	touchAll();
}

/** The user answered an approval card here: it shows as answered at once, and stays so (the run's own line takes over when main marks it). */
export function noteAnswered(id: string, allow: boolean): void {
	answers.delete(id);
	answers.set(id, allow);
	// few are kept: an answer this old has long been taken over by the run's own line and its record
	if (answers.size > ANSWERS_MAX) answers.delete(answers.keys().next().value as string);
	touchAll();
}

export const answeredOf = (id: string): boolean | undefined => answers.get(id);

/** Run events as they come (the dock runs what a tool asked of the window, and tells the lists that a run ended). */
export function onRunEvent(cb: (runId: string, threadId: string, event: RunEvent) => void): () => void {
	eventSubs.add(cb);
	return () => void eventSubs.delete(cb);
}

/** The attachments of a send in the form the chat line shows them (no data, a thumbnail). */
export const refsOf = (files: readonly Pending[]): ChatAttachmentRef[] => files.map((f) => ({ name: f.name, kind: f.kind, thumb: f.thumb }));

// --- for tests --------------------------------------------------------------------------------------------------------------------------------

/** Forget everything (tests only). */
export function resetChatStore(): void {
	runs.clear();
	inTable.clear();
	settledAt.clear();
	gone.clear();
	unseeded.clear();
	convs.clear();
	answers.clear();
	leads.clear();
	citations = [];
	queue = null;
	seq = 0;
}

export const __test = { onAgentEvent, onQueue, conv, viewOf, settle, runs, convs, gone, seedFromFeed, bump: () => ++seq };
