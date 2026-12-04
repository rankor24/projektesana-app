// The run lines of each thread, saved as main's activity feed sends them (after OpenMausBot: a step is a chat row written when it starts and
// updated in place when it ends), so a chat drawn again (another thread and back, a page change, a moved or floated chat, a restart)
// shows the same run card. The live feed keeps only the last 600 lines of all runs; this keeps each thread's own.
import type { Activity } from "../shared/activity.js";

/** A tool's input and result, a thought: the card shows the start of them; a saved line keeps this much. */
export const DETAIL_MAX = 4000;

export interface RunLineDeps {
	/** writes the line under its run and item (same item: replaced in place); false when it could not be saved */
	save: (projectId: string | null, threadId: string, item: string, a: Activity) => boolean;
	/** the line was saved: the windows showing that thread add it */
	saved: (projectId: string | null, threadId: string, a: Activity) => void;
}

export class RunLineSaver {
	private seq = 0;
	constructor(private d: RunLineDeps) {}

	/** One line of the activity feed. Saved: an agent's line of a thread, except the answer (the chat keeps the answer as its message). */
	line(a: Activity): void {
		if (a.who !== "agent" || !a.thread || a.kind === "answer") return;
		// a line with a step replaces the line saved under it; a line without one is a line of its own
		const item = a.step ?? `n${(++this.seq).toString(36)}`;
		const kept = a.detail && a.detail.length > DETAIL_MAX ? { ...a, detail: `${a.detail.slice(0, DETAIL_MAX - 1)}…` } : a;
		// saving is beside the feed: a failure here never stops the line reaching the windows
		try {
			if (this.d.save(a.project, a.thread, item, kept)) this.d.saved(a.project, a.thread, kept);
		} catch {
			// not saved: the live card still has it
		}
	}
}
