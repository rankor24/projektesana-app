// Everything that floats: the floating tab groups, the comment-tools sticker / ear, the strip of minimised windows, and the
// drop hint while a window is dragged. Docked groups are drawn by the dock areas, not here. Adapted from BIM Crew WindowLayer.tsx.
import { memo, useLayoutEffect, useRef, type ReactNode } from "react";
import { earGroup, floatGroupsStable, floatKey, groupOf, snapZones, TOOLS, WORKSPACE_HOST, type EarPlace, type Group, type Side } from "../../shared/layout";
import { WINDOW_TITLE, useWindows, windows } from "../windows";
import { track, useDragHint, workZone } from "./drag";
import { FloatingWindow } from "./FloatingWindow";
import { TabGroup } from "./TabGroup";
import { useShownLayout } from "./visible";
import { tr } from "../i18n";

const SIDE_TEXT: Record<Side, string> = {
	left: tr("Piespraust pa kreisi"),
	right: tr("Piespraust pa labi"),
	top: tr("Piespraust augšā"),
	bottom: tr("Piespraust apakšā"),
};

/** The drop hint that follows the pointer while a window is dragged. Its own component: the windows do not render again with it. */
function DragHintLayer() {
	const hint = useDragHint();
	// while a window is dragged, every place it can dock in is drawn; the one under the pointer is lit
	const zone = hint && !hint.free ? workZone() : undefined;
	const lit = hint?.target?.kind === "side" ? hint.target.side : null;
	const ear = hint?.target?.kind === "ear" ? hint.target : null;
	return (
		<>
			{zone &&
				snapZones(zone).map((r) => (
					<div key={r.side} className={`snap-zone ${lit === r.side ? "on" : ""}`} style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
						<span>{SIDE_TEXT[r.side]}</span>
					</div>
				))}
			{ear && (
				<>
					<div className="ear-snap-line" style={{ left: ear.line.x, top: ear.line.y, width: ear.line.w, height: ear.line.h }} />
					<div className="drop-tabs-note" style={{ left: hint!.x + 14, top: hint!.y + 14 }}>
						{tr("Pielīmēt pie: {label}", { label: ear.label })}
					</div>
				</>
			)}
			{hint?.target?.kind === "tabs" && <div className="drop-tabs-note" style={{ left: hint.x + 14, top: hint.y + 14 }}>{tr("kļūs par cilni")}</div>}
			{hint && !hint.free && <div className="drag-ghost" style={{ left: hint.x + 12, top: hint.y + 12 }}>{hint.label}</div>}
		</>
	);
}

function findEarHost(host: string): HTMLElement | null {
	const els = [...document.querySelectorAll<HTMLElement>("[data-ear-host]")];
	return (
		els.find((el) => el.dataset.earHost === host || el.dataset.earTabs?.split(",").includes(host)) ??
		els.find((el) => el.dataset.earHost === WORKSPACE_HOST) ??
		null
	);
}

const CommentEar = memo(function CommentEar({ group, hostKey, focused, render }: { group: Group; hostKey: string; focused: boolean; render: (id: string, filter?: string) => ReactNode }) {
	const p = group.place as EarPlace;
	const vertical = p.side === "left" || p.side === "right";
	const root = useRef<HTMLDivElement>(null);
	const dragging = useRef(false);

	useLayoutEffect(() => {
		const el = root.current;
		if (!el) return;
		const sync = () => {
			if (dragging.current) return;
			const hostEl = findEarHost(p.host);
			if (!hostEl) return;
			const hr = hostEl.getBoundingClientRect();
			if (hr.width < 10 || hr.height < 10) return;
			const ew = el.offsetWidth || (vertical ? 52 : 260);
			const eh = el.offsetHeight || (vertical ? 340 : 67);
			const vw = window.innerWidth;
			const vh = window.innerHeight;
			const inside = hostEl.dataset.earInside === "1";
			let x = 0;
			let y = 0;
			if (p.side === "left") {
				x = inside ? hr.left + 4 : hr.left - ew + 1;
				if (x < 4) x = hr.left + 4;
				y = hr.top + p.offset * Math.max(0, hr.height - eh);
			} else if (p.side === "right") {
				x = inside ? hr.right - ew - 4 : hr.right - 1;
				if (x + ew > vw - 4) x = hr.right - ew - 4;
				y = hr.top + p.offset * Math.max(0, hr.height - eh);
			} else if (p.side === "top") {
				y = inside ? hr.top + 4 : hr.top - eh + 1;
				if (y < 4) y = hr.top + 4;
				x = hr.left + p.offset * Math.max(0, hr.width - ew);
			} else {
				y = inside ? hr.bottom - eh - 4 : hr.bottom - 1;
				if (y + eh > vh - 4) y = hr.bottom - eh - 4;
				x = hr.left + p.offset * Math.max(0, hr.width - ew);
			}
			const cx = Math.max(4, Math.min(Math.round(x), Math.max(4, vw - ew - 4)));
			const cy = Math.max(4, Math.min(Math.round(y), Math.max(4, vh - eh - 4)));
			el.style.left = `${cx}px`;
			el.style.top = `${cy}px`;
			el.style.maxHeight = vertical ? `${Math.max(80, vh - cy - 8)}px` : "";
			el.style.maxWidth = vertical ? "" : `${Math.max(120, vw - 16)}px`;
			if (hostEl.classList.contains("fw")) {
				const hz = parseInt(hostEl.style.zIndex || "200", 10) || 200;
				el.style.zIndex = String(hz + 1);
			} else {
				el.style.zIndex = focused ? "196" : "195";
			}
		};
		sync();
		const hostEl = findEarHost(p.host);
		const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
		if (ro) {
			ro.observe(el);
			if (hostEl) ro.observe(hostEl);
			const ws = document.querySelector<HTMLElement>(".workspace");
			if (ws) ro.observe(ws);
		}
		const mo = typeof MutationObserver !== "undefined" && hostEl ? new MutationObserver(sync) : null;
		if (mo && hostEl) mo.observe(hostEl, { attributes: true, attributeFilter: ["style", "class"] });
		window.addEventListener("resize", sync);
		return () => {
			ro?.disconnect();
			mo?.disconnect();
			window.removeEventListener("resize", sync);
		};
	}, [p.host, p.side, p.offset, hostKey, vertical, focused]);

	const onMove = (e: React.MouseEvent) => {
		if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
		const el = root.current;
		if (!el) return;
		windows.focus(TOOLS);
		const r = el.getBoundingClientRect();
		const ox = r.left;
		const oy = r.top;
		let finalX = ox;
		let finalY = oy;
		track(e, TOOLS, WINDOW_TITLE[TOOLS] ?? TOOLS, {
			onStart() {
				dragging.current = true;
			},
			onMove(_x, _y, dx, dy) {
				finalX = Math.max(4, Math.min(ox + dx, window.innerWidth - (el.offsetWidth || 60) - 4));
				finalY = Math.max(4, Math.min(oy + dy, window.innerHeight - (el.offsetHeight || 60) - 4));
				el.style.left = `${Math.round(finalX)}px`;
				el.style.top = `${Math.round(finalY)}px`;
				el.style.zIndex = "300";
			},
			onEnd(_x, _y, moved, target) {
				dragging.current = false;
				if (!moved) return;
				if (target?.kind === "ear") {
					windows.attachEar(TOOLS, target.host, target.side, target.offset);
					return;
				}
				windows.undock(TOOLS);
				windows.move(TOOLS, Math.round(finalX), Math.round(finalY));
			},
		});
	};

	return (
		<div
			ref={root}
			className={`fw fw-ear fw-ear-${p.side} ${vertical ? "fw-ear-v" : "fw-ear-h"} ${focused ? "fw-focused" : ""}`}
			onMouseDown={() => windows.focus(TOOLS)}
			onMouseDownCapture={(e) => {
				if (!e.altKey || e.button !== 0) return;
				e.preventDefault();
				e.stopPropagation();
				onMove(e);
			}}
		>
			<TabGroup group={group} render={render} mode="ear" earSide={p.side} onStripDown={onMove} />
		</div>
	);
});

export function WindowLayer({ render }: { render: (id: string, filter?: string) => ReactNode }) {
	// the page's own windows and the shared ones (B5); the others wait, where they were, for their page
	const layout = useShownLayout();
	// the whole layout too: a window is kept alive by its key, and the key must not change with the page (a page hides tabs)
	const full = useWindows().layout;
	const ear = earGroup(layout);
	const earHostKey = (() => {
		if (!ear || ear.place.kind !== "ear") return "";
		const hg = groupOf(layout, ear.place.host);
		if (!hg) return `missing:${ear.place.host}`;
		return `${hg.place.kind}:${hg.place.kind === "dock" ? `${hg.place.side}:${hg.place.collapsed}` : ""}:${hg.tabs.join(",")}`;
	})();
	const minimized = layout.groups.filter((g) => g.place.kind === "min");
	return (
		<div className="window-layer">
			{/* In the order the layout keeps them, not by height: the stacking is each window's z-index, and bringing a window to the
			    front must not move its element in the page. The key is the chat's for the chat's window (never the first tab of a page). */}
			{floatGroupsStable(layout).map((g) => (
				<FloatingWindow key={floatKey(full, g)} group={g} focused={g.tabs.includes(layout.focused ?? "")} render={render} />
			))}
			{ear && <CommentEar group={ear} hostKey={earHostKey} focused={ear.tabs.includes(layout.focused ?? "")} render={render} />}
			{minimized.length > 0 && (
				<div className="min-strip">
					{minimized.map((g) => (
						<button key={g.tabs[0]} className="chip" onClick={() => windows.open(g.active)} title={tr("Atjaunot {active}", { active: WINDOW_TITLE[g.active] ?? g.active })}>
							{g.tabs.map((t) => WINDOW_TITLE[t] ?? t).join(" · ")}
						</button>
					))}
				</div>
			)}
			<DragHintLayer />
		</div>
	);
}
