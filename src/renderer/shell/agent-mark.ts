// An agent as the window marks it (2.44.0, then 2.45.0 for the "@" list and the chat): a short code in capitals in its department's colour, the full name
// as the tooltip. One rule for the conversation list, the "@" list and the "@" tags in messages, so an agent looks the same everywhere and is never
// mistaken for a sadaļa ("@AR" is the architect, "AR" in plain text the marka).
import type { AgentSpec } from "../../shared/agent-types";
import { departmentOf, type Department } from "../../shared/departments";
import { LEAD_ID } from "../../shared/thread-types";
import { tr } from "../i18n";

/** A short id in capitals (ar → AR, bpv → BPV), a long one as the first four letters of its name and a dot (Pārbaudītājs → "Pārb."); the lead is «Vad.». */
export function agentCode(id: string, name: string): string {
	if (id === LEAD_ID) return tr("Vad.");
	if (id.length <= 4) return id.toUpperCase();
	return `${(name.trim() || id).slice(0, 4)}.`;
}

/** A department's colour: its place in the list picks one of the six stage colours (`--st0` … `--st5`, light and dark theme). */
export function departmentColor(id: string | undefined, departments: readonly Pick<Department, "id">[]): string | null {
	const at = id === undefined ? -1 : departments.findIndex((d) => d.id === id);
	return at < 0 ? null : `var(--st${at % 6})`;
}

/** An agent's colour: its department's; the lead has the text colour, an agent in no department the dim one. */
export function agentColor(id: string, specs: readonly AgentSpec[], departments: readonly Pick<Department, "id">[]): string {
	if (id === LEAD_ID) return "var(--text)";
	const spec = specs.find((s) => s.id === id);
	return (spec && departmentColor(departmentOf(spec), departments)) ?? "var(--dim)";
}
