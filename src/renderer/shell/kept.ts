// State of small cards (a fold, a half-typed answer, "later" on an offer) that must outlive the card's own component: the dock is drawn again when the thread
// changes, the window is reloaded into a pop-out or the card scrolls out of a list, and a plain useState then starts over (an opened card closes, a typed answer
// is gone). The value lives in a module map under a key the card chooses (its item id, its run id), so the same card finds it again. Nothing is persisted:
// a restart starts the cards fresh, which is what a card that is gone should do.
import { useCallback, useState } from "react";

const MAX = 400;
const kept = new Map<string, unknown>();

/** What was kept under `key`, or `fallback`. Plain read, for code outside a component. */
export function keptGet<T>(key: string, fallback: T): T {
	return kept.has(key) ? (kept.get(key) as T) : fallback;
}

/** Keep `value` under `key`. The oldest keys go past MAX (a Map remembers the order they were written). */
export function keptSet<T>(key: string, value: T): void {
	kept.delete(key);
	kept.set(key, value);
	while (kept.size > MAX) {
		const oldest = kept.keys().next().value;
		if (oldest === undefined) break;
		kept.delete(oldest);
	}
}

/** Forget a key (the card's thing is finished for good). */
export function keptDrop(key: string): void {
	kept.delete(key);
}

/**
 * `useState` whose value is kept under `key`. Same key = same value after the component is gone and back. Use a key that names the thing the card is about
 * (not its place in a list), with the card's own part as a suffix: `${item.id}:fold`.
 */
export function useKept<T>(key: string, initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] {
	const [, bump] = useState(0);
	const value = kept.has(key) ? (kept.get(key) as T) : (typeof initial === "function" ? (initial as () => T)() : initial);
	const set = useCallback(
		(next: T | ((prev: T) => T)) => {
			const prev = kept.has(key) ? (kept.get(key) as T) : value;
			keptSet(key, typeof next === "function" ? (next as (p: T) => T)(prev) : next);
			bump((n) => n + 1);
		},
		// `value` is only the fallback for a key that was never set
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[key],
	);
	return [value, set];
}
