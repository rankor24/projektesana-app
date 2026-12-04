// The pure part of the chat host (ChatHost.tsx): which pane shows the chat when several ask, and where a scrolled box ends up
// after the chat has been moved. No DOM here, so the rules are tested without a window.

/**
 * The panes that currently want to show the chat, oldest first. The newest one gets it; when it lets go, the one before it gets
 * it back. Nothing wants it: the chat waits out of sight.
 */
export class Claims<T> {
	private list: T[] = [];
	/** `who` asks to show the chat; asking twice moves it to the front of the line (the newest ask wins). */
	claim(who: T): void {
		this.list = this.list.filter((x) => x !== who);
		this.list.push(who);
	}
	release(who: T): void {
		this.list = this.list.filter((x) => x !== who);
	}
	/** the pane that shows the chat now, or undefined when none does */
	top(): T | undefined {
		return this.list[this.list.length - 1];
	}
	get size(): number {
		return this.list.length;
	}
}

/** How far a box was scrolled when the chat left its place. */
export interface ScrollSnap {
	top: number;
	left: number;
	/** it was at the end: after the move it goes to the end again, whatever the new width made of the text's height */
	atEnd: boolean;
}

/** The end of a box's content: within a couple of pixels counts (fractional scroll positions). */
export const AT_END_PX = 2;

export function snapScroll(scrollTop: number, scrollLeft: number, scrollHeight: number, clientHeight: number): ScrollSnap {
	return { top: scrollTop, left: scrollLeft, atEnd: scrollHeight - scrollTop - clientHeight <= AT_END_PX };
}

/** Where a box is scrolled to after the move: the end if it was at the end, else the pixel it was at (never past the end). */
export function scrollAfterMove(s: ScrollSnap, scrollHeight: number, clientHeight: number): number {
	const max = Math.max(0, scrollHeight - clientHeight);
	return s.atEnd ? max : Math.min(s.top, max);
}

/** Keyboard focus is given back only to a chat that comes back right away (a move); after a long wait it would steal focus. */
export const FOCUS_KEEP_MS = 1000;
export const focusStillWanted = (leftAt: number, now: number): boolean => now - leftAt <= FOCUS_KEEP_MS;
