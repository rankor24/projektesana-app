// Aģenti → «Karte»: who works with whom, drawn (OpenMausBot's Team map). BPV on top, the departments as columns with their agents, and a line
// between two agents for the messages they really sent each other in the open project: thicker = more. Pointing at an agent leaves only its
// lines and says the numbers; a click opens that agent's settings. Real mail only: with none, the map shows the team and says so.
import { useMemo, useState } from "react";
import { BPV_ID, departmentOf } from "../../shared/departments";
import { LEAD_ID } from "../../shared/thread-types";
import { call } from "../bridge";
import { useMailbox } from "../shell/useMailbox";
import { useUi } from "../state";
import { Err, useLoad } from "../ui";
import { tr } from "../i18n";
import { deptHue, type AgentOpen } from "./Agenti";

const BOX_W = 138;
const BOX_H = 30;
const COL = 176;
const ROW = 42;
const TOP = 96;

interface Node {
	id: string;
	name: string;
	x: number;
	y: number;
	hue: string;
	lead: boolean;
}

export function TeamMap({ onOpen }: { onOpen: (o: AgentOpen) => void }) {
	const { projectId } = useUi();
	const agents = useLoad(() => call("agents.list"), []);
	const depts = useLoad(() => call("departments.list"), []);
	const { messages } = useMailbox(projectId);
	const [over, setOver] = useState<string | null>(null);

	const { nodes, edges, columns, width, height } = useMemo(() => {
		const specs = agents.data?.specs ?? [];
		const departments = depts.data?.departments ?? [];
		const groups = [...departments.map((d) => ({ id: d.id, name: d.name, lead: d.lead, agents: specs.filter((s) => s.id !== BPV_ID && departmentOf(s) === d.id) })), { id: "", name: tr("Bez nodaļas"), lead: undefined, agents: specs.filter((s) => s.id !== BPV_ID && !departments.some((d) => d.id === departmentOf(s))) }].filter((g) => g.agents.length);
		const width = Math.max(groups.length, 2) * COL;
		const nodes = new Map<string, Node>();
		const top = [
			...specs.filter((s) => s.id === BPV_ID).map((s) => ({ id: s.id, name: s.name })),
			...(messages.some((m) => m.from === LEAD_ID || m.to === LEAD_ID) ? [{ id: LEAD_ID, name: tr("Vadošais aģents") }] : []),
		];
		top.forEach((a, i) => nodes.set(a.id, { ...a, x: width / 2 - (top.length * COL) / 2 + i * COL + (COL - BOX_W) / 2, y: 8, hue: "var(--accent)", lead: true }));
		groups.forEach((g, col) => g.agents.forEach((a, row) => nodes.set(a.id, { id: a.id, name: a.name, x: col * COL + (COL - BOX_W) / 2, y: TOP + row * ROW, hue: deptHue(g.id, departments), lead: g.lead === a.id })));
		const count = new Map<string, { from: string; to: string; n: number }>();
		for (const m of messages) {
			if (!nodes.has(m.from) || !nodes.has(m.to) || m.from === m.to) continue;
			const [from, to] = [m.from, m.to].sort();
			const key = `${from} ${to}`;
			const e = count.get(key) ?? { from, to, n: 0 };
			e.n++;
			count.set(key, e);
		}
		return { nodes: [...nodes.values()], edges: [...count.values()], columns: groups, width, height: TOP + Math.max(1, ...groups.map((g) => g.agents.length)) * ROW + 8 };
	}, [agents.data, depts.data, messages]);

	const at = new Map(nodes.map((n) => [n.id, n]));
	/** A curve between two boxes: across columns from side to side, inside one column as a bow to the right. */
	const path = (a: Node, b: Node): string => {
		const [l, r] = a.x <= b.x ? [a, b] : [b, a];
		const ly = l.y + BOX_H / 2;
		const ry = r.y + BOX_H / 2;
		if (l.x === r.x) return `M ${l.x + BOX_W} ${ly} C ${l.x + BOX_W + 28} ${ly}, ${r.x + BOX_W + 28} ${ry}, ${r.x + BOX_W} ${ry}`;
		const mid = (l.x + BOX_W + r.x) / 2;
		return `M ${l.x + BOX_W} ${ly} C ${mid} ${ly}, ${mid} ${ry}, ${r.x} ${ry}`;
	};
	const touched = new Set(over ? edges.filter((e) => e.from === over || e.to === over).flatMap((e) => [e.from, e.to]) : []);
	const mine = over ? edges.filter((e) => e.from === over || e.to === over).sort((a, b) => b.n - a.n) : [];

	return (
		<div className="page-scroll">
			<Err error={agents.error ?? depts.error} />
			<div className="dim small">
				{!projectId
					? tr("Atver projektu, lai redzētu, kurš ar kuru tajā sarakstījies.")
					: edges.length
						? tr("Līnija = ziņas starp diviem aģentiem šajā projektā; biezāka līnija = vairāk ziņu. Norādi uz aģentu, klikšķis atver to.")
						: tr("Šajā projektā aģenti vēl nav sarakstījušies.")}
			</div>
			<div style={{ overflow: "auto" }}>
				<svg width={width + 32} height={height} role="img" aria-label={tr("Komandas karte")}>
					{columns.map((g, i) => (
						<text key={g.id || "none"} x={i * COL + COL / 2} y={TOP - 14} textAnchor="middle" fontSize="11" fill="var(--dim)">
							{g.name}
						</text>
					))}
					{edges.map((e) => {
						const on = !over || e.from === over || e.to === over;
						return <path key={`${e.from} ${e.to}`} d={path(at.get(e.from)!, at.get(e.to)!)} fill="none" stroke="var(--accent)" strokeWidth={Math.min(6, 1 + Math.log2(e.n))} opacity={on ? 0.75 : 0.08} />;
					})}
					{nodes.map((n) => (
						<g
							key={n.id}
							tabIndex={0}
							style={{ cursor: n.id === LEAD_ID ? "default" : "pointer" }}
							opacity={!over || n.id === over || touched.has(n.id) ? 1 : 0.35}
							onMouseEnter={() => setOver(n.id)}
							onMouseLeave={() => setOver(null)}
							onFocus={() => setOver(n.id)}
							onBlur={() => setOver(null)}
							onClick={() => n.id !== LEAD_ID && onOpen({ id: n.id })}
							onKeyDown={(e) => e.key === "Enter" && n.id !== LEAD_ID && onOpen({ id: n.id })}
						>
							<title>{n.lead && n.id !== BPV_ID ? `${n.name} (${tr("nodaļas vadītājs")})` : n.name}</title>
							<rect x={n.x} y={n.y} width={BOX_W} height={BOX_H} rx="6" fill="var(--panel)" stroke={n.hue} strokeWidth={n.lead ? 2.5 : 1} />
							<text x={n.x + BOX_W / 2} y={n.y + BOX_H / 2 + 4} textAnchor="middle" fontSize="11" fill="currentColor">
								{n.name.length > 22 ? `${n.name.slice(0, 21)}…` : n.name}
							</text>
						</g>
					))}
				</svg>
			</div>
			{over && (
				<div className="small">
					<b>{at.get(over)?.name}</b>: {mine.length ? mine.map((e) => `${at.get(e.from === over ? e.to : e.from)?.name} (${e.n})`).join(" · ") : tr("ziņu nav")}
				</div>
			)}
		</div>
	);
}
