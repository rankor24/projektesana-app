// The open models the user allowed the agents to change instead of a working copy (2.34.0, revit/open-model.ts): one line above the panel bar while any
// permission is on, so it is never forgotten. ✕ ends it (the next Revit change on that model asks again). The app never saves or syncs such a model.
import { useEffect, useState } from "react";
import type { ApiSpec } from "../../shared/api";
import { call, on } from "../bridge";
import { tr } from "../i18n";

type Row = ReturnType<ApiSpec["revit.openModels"]>[number];

export function OpenModelChip() {
	const [rows, setRows] = useState<Row[]>([]);
	useEffect(() => {
		const load = () => void call("revit.openModels").then(setRows).catch(() => undefined);
		load();
		const off = on("data.changed", (e) => {
			if (e.what.includes("openModel")) load();
		});
		// Revit closing ends a permission without an event: look again now and then
		const t = setInterval(load, 30_000);
		return () => {
			off();
			clearInterval(t);
		};
	}, []);
	if (!rows.length) return null;
	return (
		<div className="open-model-strip" role="status">
			{rows.map((r) => (
				<span key={r.projectId} className="open-model-chip" title={`${r.path || r.title}\n${tr("Aģenti maina šo atvērto modeli, nevis darba kopiju. Lietotne to nesaglabā un nesinhronizē.")}`}>
					<span className="om-label">{tr("Revit: atvērtais modelis")}</span>
					<b>{r.title}</b>
					<span className="dim">· {r.projectId} · {tr("nesaglabā, nesinhronizē")}</span>
					<button className="om-off" title={tr("Izslēgt: nākamā izmaiņa šajā modelī atkal prasīs atļauju")} aria-label={tr("Izslēgt")} onClick={() => void call("revit.openModelOff", r.projectId)}>
						✕
					</button>
				</span>
			))}
		</div>
	);
}
