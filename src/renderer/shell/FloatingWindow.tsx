// A floating tab group: dragged by its strip, resized from eight handles, brought to the front on a click. Adapted from
// BIM Crew apps/client/src/components/FloatingWindow.tsx: the drag and resize math, the geometry held outside the store during
// a drag and committed once on pointer-up, the eight resize handles. Changed: plain CSS classes, our layout store, and a drag
// that ends on a screen edge docks the group, and on another strip joins it (shell/drag.ts).
//
// Smooth by construction: during a move or a resize nothing in React changes. The new geometry is written straight to the
// element (one write per animation frame), so the window's contents (a model viewer, a table of hundreds of rows) are not
// rendered again for every pixel the mouse travels; the store gets the final geometry once, on release. The component is
// memoised, so the drop hint that follows the pointer (a separate layer) never re-renders the windows either.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { clampGeo, drawMinWOf, minHOf, TOOLS, type FloatPlace, type Geo, type Group } from "../../shared/layout";
import { WINDOW_TITLE, windows } from "../windows";
import { dragActive, followMouse, track } from "./drag";
import { TabGroup } from "./TabGroup";

type Dir = "se" | "sw" | "ne" | "nw" | "e" | "w" | "s" | "n";
const DIRS: Dir[] = ["e", "w", "s", "n", "se", "sw", "ne", "nw"];
const vp = () => ({ w: window.innerWidth, h: window.innerHeight });
/** The comment tools window is as tall as its contents, but never past the bottom of the screen (then its icons scroll). */
const maxH = (top: number) => `calc(100vh - ${Math.round(top)}px - 8px)`;

function FloatingWindowView({ group, focused, render }: { group: Group; focused: boolean; render: (id: string, filter?: string) => ReactNode }) {
	const p = group.place as FloatPlace;
	const id = group.active;
	const root = useRef<HTMLDivElement>(null);
	// `group` is the group as shown on this page (hidden tabs left out): the minimum is the one of what is on screen
	const minW = drawMinWOf(group.tabs);
	const minH = minHOf(minW);
	const slimTools = group.tabs.length === 1 && group.tabs[0] === TOOLS;
	const frame = useRef(0);
	// what is drawn: the stored size, never under what the shown tabs need (the store may hold a slimmer size given on another page)
	const shown: Geo = { x: p.x, y: p.y, w: Math.max(p.w, minW), h: slimTools ? p.h : Math.max(p.h, minH) };
	// The comment tools alone in a window: the width is the one the user drags to, the height is never set by code. The browser
	// makes the window exactly as tall as its icons at that width (CSS height: auto), live while the width is dragged, so nothing
	// changes after the mouse is let go. Measuring the icons and storing a fitted size (2.13.2 to 2.18.2) fought the user: it
	// measured under one header layout and the header switched layout after the store write, so the window grew.
	// The stored height only records what the browser drew (it keeps the window on the screen when moved).
	const measured = () => root.current?.offsetHeight ?? p.h;
	useEffect(() => {
		const el = root.current;
		if (!slimTools || !el || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(() => {
			if (!dragActive()) windows.recordHeight(id, el.offsetHeight);
		});
		ro.observe(el);
		return () => ro.disconnect();
	}, [slimTools, id]);

	/** Writes a geometry to the element now. */
	const write = useCallback(
		(g: Geo) => {
			const el = root.current;
			if (!el) return;
			el.style.left = `${g.x}px`;
			el.style.top = `${g.y}px`;
			el.style.width = `${g.w}px`;
			if (slimTools) {
				el.style.height = "";
				el.style.maxHeight = maxH(g.y);
			} else el.style.height = `${g.h}px`;
		},
		[slimTools],
	);
	/** Writes a geometry to the element, at most once per animation frame (while the mouse drags). */
	const apply = useCallback(
		(g: Geo) => {
			cancelAnimationFrame(frame.current);
			frame.current = requestAnimationFrame(() => write(g));
		},
		[write],
	);
	/** The element shows `g` now (a drag that ends), with no frame still waiting to write an older one. */
	const settle = useCallback(
		(g: Geo) => {
			cancelAnimationFrame(frame.current);
			write(g);
		},
		[write],
	);
	// The element always ends up showing what the store holds. A drag writes to the element directly; React only touches the style
	// when its own value changes, so a store value equal to the one React drew before (a clamp that undid the drag) was never put
	// back on screen, and the next move jumped to it. Not while a drag runs: then the element follows the mouse.
	useLayoutEffect(() => {
		if (dragActive()) return;
		cancelAnimationFrame(frame.current);
		write(shown);
	});

	const onMove = (e: React.MouseEvent) => {
		if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
		windows.focus(id);
		const o = { x: p.x, y: p.y, w: shown.w, h: slimTools ? measured() : shown.h };
		let final: Geo = o;
		track(e, id, group.tabs.length > 1 ? `${group.tabs.length} logi` : id, {
			onMove: (_x, _y, dx, dy) => {
				final = clampGeo({ ...o, x: o.x + dx, y: o.y + dy }, vp(), minW);
				apply(final);
			},
			onEnd(_x, _y, moved, target) {
				if (!moved) return;
				if (target?.kind === "ear") return windows.attachEar(id, target.host, target.side, target.offset);
				if (target?.kind === "tabs") return windows.mergeGroup(id, target.targetId);
				if (target?.kind === "side") return windows.dock(id, target.side, { whole: true });
				settle(final);
				// a move keeps the size: only the place is stored (the tools window also records the height it draws)
				if (slimTools) windows.resize(id, { ...final, w: p.w });
				else windows.move(id, final.x, final.y);
			},
		});
	};

	const onResize = useCallback(
		(e: React.MouseEvent, dir: Dir) => {
			e.preventDefault();
			e.stopPropagation();
			windows.focus(id);
			const o = { x: p.x, y: p.y, w: shown.w, h: slimTools ? measured() : shown.h };
			const sx = e.clientX;
			const sy = e.clientY;
			let final: Geo = o;
			const move = (ev: MouseEvent) => {
				const dx = ev.clientX - sx;
				const dy = ev.clientY - sy;
				let { x, y, w, h } = o;
				if (dir.includes("e")) w = Math.max(minW, o.w + dx);
				// the comment tools' height is their contents: a drag changes the width only
				if (dir.includes("s") && !slimTools) h = Math.max(minH, o.h + dy);
				if (dir.includes("w")) {
					w = Math.max(minW, o.w - dx);
					x = o.x + (o.w - w);
				}
				if (dir.includes("n") && !slimTools) {
					h = Math.max(minH, o.h - dy);
					y = o.y + (o.h - h);
				}
				final = clampGeo({ x, y, w, h }, vp(), minW);
				apply(final);
			};
			const up = () => {
				settle(final);
				windows.resize(id, slimTools ? { ...final, h: measured() } : final);
			};
			followMouse(move, up, { cursor: `${dir}-resize` });
		},
		[id, p.x, p.y, shown.w, shown.h, minW, minH, slimTools, apply, settle],
	);

	return (
		<div
			ref={root}
			className={`fw ${focused ? "fw-focused" : ""}`}
			{...(!slimTools ? { "data-ear-host": id, "data-ear-tabs": group.tabs.join(","), "data-ear-label": WINDOW_TITLE[id] ?? id } : {})}
			style={slimTools ? { left: shown.x, top: shown.y, width: shown.w, maxHeight: maxH(shown.y), zIndex: 200 + p.z } : { left: shown.x, top: shown.y, width: shown.w, height: shown.h, zIndex: 200 + p.z }}
			onMouseDown={() => windows.focus(id)}
			// Alt + drag anywhere on the window moves it (BIM Crew), not only by the title strip
			onMouseDownCapture={(e) => {
				if (!e.altKey || e.button !== 0) return;
				e.preventDefault();
				e.stopPropagation();
				onMove(e);
			}}
		>
			<TabGroup group={group} render={render} mode="float" onStripDown={onMove} />
			{DIRS.map((d) => (
				<div key={d} className={`fw-rz fw-rz-${d}`} onMouseDown={(e) => onResize(e, d)} />
			))}
		</div>
	);
}

export const FloatingWindow = memo(FloatingWindowView);
