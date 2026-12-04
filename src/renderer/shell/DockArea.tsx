// One side of the work area: its dock group (a tab group) with a resize handle on the edge toward the canvas. A collapsed
// group is a strip of tab names; its bodies stay mounted (display:none) so a panel's own state is not lost. The chat is not one of
// them: it is one dock for the whole window (ChatHost.tsx) and waits out of sight while its side is collapsed.
// BIM Crew's App ResizeHandle for the single right-hand dock, here for four sides and a group each.
import { useRef, type ReactNode } from "react";
import { followMouse } from "./drag";
import { clampDock, dockGroup, EDGE_SIZE, edgeGroup, toolsAlone, type DockPlace, type Side } from "../../shared/layout";
import { WINDOW_TITLE, windows } from "../windows";
import { PaneHidden } from "./ChatHost";
import { TabGroup } from "./TabGroup";
import { useShownLayout } from "./visible";
import { tr } from "../i18n";

/**
 * The slim column between the chat and the canvas (the board's purple Comment Tools column, B1): one group, a fixed width,
 * no resize. Its strip drags it away like any docked group; its buttons float it or pop it out.
 */
export function EdgeArea({ render }: { render: (id: string, filter?: string) => ReactNode }) {
	const g = edgeGroup(useShownLayout());
	if (!g) return null;
	return (
		<div className="dock dock-edge" style={{ width: EDGE_SIZE }}>
			<div className="dock-main">
				<TabGroup group={g} render={render} mode="edge" />
			</div>
		</div>
	);
}

export function DockArea({ side, render }: { side: Side; render: (id: string, filter?: string) => ReactNode }) {
	// the page's own windows and the shared ones (B5)
	const layout = useShownLayout();
	const box = useRef<HTMLDivElement>(null);
	const g = dockGroup(layout, side);
	if (!g) return null;
	const p = g.place as DockPlace;
	const vertical = side === "left" || side === "right";
	// the comment tools alone on a side are as big as their icons (2.23.2): a column as wide as the edge column, or a bar as
	// high as its rows of icons; never the dock size a panel had there (it showed as an empty 320 px box)
	const fit = toolsAlone(g.tabs);
	const sized = p.collapsed ? undefined : fit ? (vertical ? { width: EDGE_SIZE } : undefined) : vertical ? { width: p.size } : { height: p.size };

	// the size is written to the element while the edge is dragged and committed once on release: the canvas (a model viewer)
	// beside the dock is not rendered again for every pixel
	const startResize = (e: React.MouseEvent) => {
		e.preventDefault();
		const s0 = vertical ? e.clientX : e.clientY;
		const size0 = p.size;
		const sign = side === "left" || side === "top" ? 1 : -1;
		let size = size0;
		let raf = 0;
		const show = () => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(() => {
				const el = box.current;
				if (el) el.style[vertical ? "width" : "height"] = `${size}px`;
			});
		};
		const move = (ev: MouseEvent) => {
			size = clampDock(side, size0 + sign * ((vertical ? ev.clientX : ev.clientY) - s0), { w: window.innerWidth, h: window.innerHeight });
			show();
		};
		followMouse(move, () => {
			cancelAnimationFrame(raf);
			if (box.current) box.current.style[vertical ? "width" : "height"] = `${size}px`;
			windows.resizeDock(side, size);
		}, { cursor: vertical ? "col-resize" : "row-resize" });
	};

	// one structure for both states, so the group stays mounted when the side is collapsed; PaneHidden tells the chat's slot to let go
	return (
		<div
			ref={box}
			className={`dock dock-${side} ${p.collapsed ? "dock-strip" : ""} ${fit ? "dock-fit" : ""}`}
			style={sized}
			{...(!p.collapsed && !fit ? { "data-ear-host": g.active, "data-ear-tabs": g.tabs.join(","), "data-ear-label": WINDOW_TITLE[g.active] ?? g.active } : {})}
		>
			{p.collapsed && (
				<div className="dock-strip-btns">
					{g.tabs.map((id) => (
						<button key={id} className="dock-strip-btn" title={tr("Atvērt {id}", { id: WINDOW_TITLE[id] ?? id })} onClick={() => windows.open(id)}>
							{WINDOW_TITLE[id] ?? id}
						</button>
					))}
				</div>
			)}
			<div className="dock-main" style={p.collapsed ? { display: "none" } : undefined}>
				<PaneHidden.Provider value={!!p.collapsed}>
					<TabGroup group={g} render={render} mode="dock" />
				</PaneHidden.Provider>
			</div>
			{!p.collapsed && !fit && <div className={`dock-resize dock-resize-${side}`} onMouseDown={startResize} />}
		</div>
	);
}
