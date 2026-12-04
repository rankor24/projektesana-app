// The chat is drawn ONCE, for the life of the window, and is only moved. A layout action (float, dock, another side, a tab dragged
// into or out of a group, minimise and restore, reset, a saved layout that differs from the default) used to unmount the dock
// where it was and mount a new one where it went, and a new dock starts with no lines, no run card, no composer. Now:
//   - ChatPortal (once, in App) renders <AgentDock/> into ONE detached host element (a reverse portal: the content belongs to
//     this one place in the React tree, the element it lives in is moved by hand);
//   - ChatSlot is what a layout pane draws where the chat tab is: an empty box that, while it is on screen, takes the host into itself;
//   - when no pane shows the chat (minimised, a tab behind another, a collapsed side) the host waits in a hidden holder, still in the
//     document, so the dock stays mounted and keeps receiving the run's events.
// A plain createPortal into each pane would not do: React reuses a portal only for the same container node, so a new pane remounts.
// Pattern: the "reverse portal" (react-reverse-portal), written small here because the app needs three extra things of it:
// scroll kept, keyboard focus kept, and the window-moving mouse events of a floating window passed on (see ChatSlot).
import { createContext, memo, useContext, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CHAT, groupOf } from "../../shared/layout";
import { tr } from "../i18n";
import { useWindows, windows } from "../windows";
import { AgentDock } from "./AgentDock";
import { Claims, focusStillWanted, scrollAfterMove, snapScroll, type ScrollSnap } from "./chat-host-logic";
import { PaneBoundary } from "./PaneBoundary";

/**
 * True for a pane that is kept in the page but not shown (a collapsed dock side keeps its group mounted with display:none). The chat
 * then goes to the holder instead of staying in a hidden box, so its scroll is kept the same way as on any other move.
 */
export const PaneHidden = createContext(false);

interface FocusSnap {
	el: HTMLElement;
	start: number | null;
	end: number | null;
}
interface Kept {
	scroll: Map<HTMLElement, ScrollSnap>;
	focus: FocusSnap | null;
	at: number;
}

const claims = new Claims<HTMLElement>();
let hostEl: HTMLDivElement | null = null;
let holderEl: HTMLDivElement | null = null;
/** what the chat looked like when it last left a place that was on screen: put back when it is shown again */
let kept: Kept | null = null;
let moves = 0;

/** The host and its hidden holder, made on first use. The holder is in the document (so the dock is "mounted" for the browser) but display:none. */
function elements() {
	if (!hostEl || !holderEl) {
		holderEl = document.createElement("div");
		holderEl.className = "chat-holder";
		holderEl.style.display = "none";
		document.body.appendChild(holderEl);
		hostEl = document.createElement("div");
		hostEl.className = "chat-host";
		holderEl.appendChild(hostEl);
	}
	return { host: hostEl, holder: holderEl };
}

/** Every scrolled box inside the chat (the message list, a run card's step box, the composer) and the focused field. */
function take(host: HTMLElement): Kept {
	const scroll = new Map<HTMLElement, ScrollSnap>();
	for (const el of host.querySelectorAll<HTMLElement>("*")) {
		if (el.scrollTop > 0 || el.scrollLeft > 0) scroll.set(el, snapScroll(el.scrollTop, el.scrollLeft, el.scrollHeight, el.clientHeight));
	}
	const a = document.activeElement;
	let focus: FocusSnap | null = null;
	if (a instanceof HTMLElement && host.contains(a)) {
		const text = a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement;
		focus = { el: a, start: text ? a.selectionStart : null, end: text ? a.selectionEnd : null };
	}
	return { scroll, focus, at: performance.now() };
}

function applyScroll(host: HTMLElement, k: Kept) {
	for (const [el, s] of k.scroll) {
		if (!host.contains(el)) continue;
		el.scrollLeft = s.left;
		el.scrollTop = scrollAfterMove(s, el.scrollHeight, el.clientHeight);
	}
}

/** A browser resets the scroll of an element that is taken out of the page and put back, and drops the keyboard focus: both are given back. */
function put(host: HTMLElement, k: Kept) {
	applyScroll(host, k);
	const f = k.focus;
	if (f && f.el.isConnected && focusStillWanted(k.at, performance.now())) {
		f.el.focus({ preventScroll: true });
		if (f.start !== null && f.end !== null && (f.el instanceof HTMLInputElement || f.el instanceof HTMLTextAreaElement)) {
			try {
				f.el.setSelectionRange(f.start, f.end);
			} catch {
				// an input type that has no caret
			}
		}
	}
	// the new place may still be settling its size (a floating window sets it in its own layout effect): once more next frame
	const mine = ++moves;
	requestAnimationFrame(() => {
		if (mine === moves) applyScroll(host, k);
	});
}

/** Puts the host where the newest ask wants it (the holder when none does). */
function place() {
	const { host, holder } = elements();
	const want = claims.top() ?? holder;
	if (host.parentNode === want) return;
	// only a chat that was drawn has a scroll and a focus to keep; one coming out of the holder brings what it left with
	if (host.parentNode !== holder && host.parentNode !== null && host.getClientRects().length > 0) kept = take(host);
	want.appendChild(host);
	if (want !== holder && kept) {
		const k = kept;
		kept = null;
		put(host, k);
	}
}

/**
 * Where a layout pane shows the chat. It is an empty box; the host (with the live dock) is moved into it while it is on screen. If two
 * panes ask at once the newest wins and the older one gets it back when the newer lets go.
 */
export function ChatSlot() {
	const hidden = useContext(PaneHidden);
	const ref = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el || hidden) return;
		claims.claim(el);
		place();
		return () => {
			claims.release(el);
			place();
		};
	}, [hidden]);
	// The dock is a child of the App in the React tree, not of the floating window it is shown in, so the window's own mouse
	// handlers (a click brings it to the front; Alt + drag anywhere moves it) no longer see events from inside the chat. The slot is
	// in the window's tree: it takes the mouse-down in the capture phase and does the same.
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let again = false;
		const down = (e: MouseEvent) => {
			if (again || e.button !== 0) return;
			const floating = !!el.closest(".fw");
			if (!e.altKey) {
				if (floating) windows.focus(CHAT);
				return;
			}
			// docked there is no window to move: Alt + click keeps working in the composer (caret, selection)
			if (!floating) return;
			// the window moves instead of the chat reacting: the same press is sent again from the slot, where the window's handler is
			e.preventDefault();
			e.stopPropagation();
			again = true;
			try {
				el.dispatchEvent(
					new MouseEvent("mousedown", {
						bubbles: true,
						cancelable: true,
						view: window,
						button: 0,
						buttons: e.buttons,
						clientX: e.clientX,
						clientY: e.clientY,
						screenX: e.screenX,
						screenY: e.screenY,
						altKey: true,
						ctrlKey: e.ctrlKey,
						shiftKey: e.shiftKey,
						metaKey: e.metaKey,
					}),
				);
			} finally {
				again = false;
			}
		};
		el.addEventListener("mousedown", down, true);
		return () => el.removeEventListener("mousedown", down, true);
	}, []);
	return <div ref={ref} className="chat-slot" />;
}

/** The dock itself: no props, so a layout change (which renders the portal again) does not render the chat again. */
const ChatInstance = memo(function ChatInstance() {
	return (
		<PaneBoundary label={tr("Aģents")}>
			<AgentDock />
		</PaneBoundary>
	);
});

/**
 * Rendered once, at the App level, for as long as the chat is in this window. A chat popped out to its own OS window has a dock of
 * its own there, so this one is not kept (two docks would both run the viewer's actions from a tool result).
 */
export function ChatPortal() {
	const { layout } = useWindows();
	if (groupOf(layout, CHAT)?.place.kind === "pop") return null;
	return createPortal(<ChatInstance />, elements().host);
}
