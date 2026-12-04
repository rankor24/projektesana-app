// What the agent log panel (Žurnāls) shows, kept OUTSIDE the panel: the run the user picked, the search words, the kinds shown, the
// rows they opened and where they scrolled to. The panel is drawn only while its tab is in front (a tab behind another, a window
// moved to another dock or floated, a closed and reopened tab all draw it again from nothing), so what lived in its own state was
// lost each time. It is read when the panel starts and written when anything in it changes. One view per project (the run list
// and the rows are that project's).
import type { LogGroup } from "../../shared/agent-log";
import type { LaneMode } from "../../shared/log-view";

export interface LogView {
	runId: string | null;
	scope: "project" | "all";
	groups: LogGroup[];
	lanesOnly: boolean;
	laneMode: LaneMode;
	query: string;
	follow: boolean;
	mode: "default" | "all" | "none";
	/** rows the user opened or closed, by row key (only meaningful for `runId`) */
	flipped: Record<string, boolean>;
	/** the scroll position of the entries; when `follow` is on the panel goes to the end anyway */
	scrollTop: number;
}

/** Few projects are in use at a time; the oldest view goes when more than this are held. */
const MAX_VIEWS = 24;
const views = new Map<string, LogView>();
/** The last `filter` the panel acted on. The layout keeps a filter for as long as the panel is open, so a panel that starts again sees the old one. */
let lastAsked: string | undefined;

export const viewKey = (projectId: string | null | undefined): string => projectId ?? "";

export function readView(key: string): LogView | undefined {
	return views.get(key);
}

export function writeView(key: string, view: LogView): void {
	views.delete(key);
	views.set(key, view);
	while (views.size > MAX_VIEWS) {
		const oldest = views.keys().next().value;
		if (oldest === undefined) break;
		views.delete(oldest);
	}
}

/** The scroll alone changes often: it is written into the view that is held, without making a new one. */
export function writeScroll(key: string, scrollTop: number): void {
	const v = views.get(key);
	if (v) v.scrollTop = scrollTop;
}

/**
 * Is this `filter` a request the panel has not acted on yet? A run id or `thread:<id>` with an `@<time>` suffix: the chat's button
 * writes a new time on every click, so a second click counts again, while the same value seen again (the panel started once more
 * with the layout's old filter) does not override the run the user picked since.
 */
export const isNewAsk = (filter: string | undefined, asked: string | undefined): boolean => !!filter && filter !== asked;
export const askedFilter = (): string | undefined => lastAsked;
export function markAsked(filter: string | undefined): void {
	lastAsked = filter;
}

/** Tests only. */
export function resetLogViews(): void {
	views.clear();
	lastAsked = undefined;
}
