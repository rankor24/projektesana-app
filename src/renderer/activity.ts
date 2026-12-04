// The activity lines in the window: what main still keeps (activity.recent) plus every line since, in one list that the
// dock's run cards and the status strip read. One subscription for the whole window.
import { useSyncExternalStore } from "react";
import { addActivity, type Activity } from "../shared/activity";
import { call, on } from "./bridge";

let list: Activity[] = [];
const subs = new Set<() => void>();
let started = false;

function set(next: Activity[]) {
	list = next;
	for (const s of [...subs]) s();
}

const sameKey = (a: Activity) => `${a.run}|${a.at}|${a.kind}|${a.text}`;

/** The lines as they are now, for code outside a component (the chat store adopts a run it did not see begin from them). */
export function activityNow(): Activity[] {
	start();
	return list;
}

/** Told whenever the lines change (code outside a component: the chat store completes a run it adopted before the feed had been read). */
export function onActivity(cb: () => void): () => void {
	start();
	subs.add(cb);
	return () => void subs.delete(cb);
}

function start() {
	if (started) return;
	started = true;
	// subscribe first, then fetch: a line that arrives while the fetch is under way is in both, and is kept once
	on("activity", (a) => set(addActivity(list, a)));
	call("activity.recent")
		.then((old) => {
			// a line pushed while the read was under way is in both: kept once (a step line replaces its earlier self, a plain line is matched by its key)
			const have = new Set(old.map(sameKey));
			let merged = old;
			for (const a of list) if (a.step || !have.has(sameKey(a))) merged = addActivity(merged, a);
			set(merged);
		})
		.catch(() => undefined);
}

export function useActivity(): Activity[] {
	start();
	return useSyncExternalStore(
		(cb) => {
			subs.add(cb);
			return () => void subs.delete(cb);
		},
		() => list,
	);
}
