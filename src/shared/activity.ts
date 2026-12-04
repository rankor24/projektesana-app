// What the agent (and the app's own background work) is doing, in words a person reads. Shared by the main process,
// which turns RunEvents and scan progress into lines (main/activity.ts), and the window, which shows them (the dock's
// run card and the status strip). Pattern from konkurss-app src/shared/activity.ts: one line per thing that happens,
// and lines with the same `step` are one thing that changes (a tool call going from running to finished).

/** What a step does, from the person's point of view. */
export type ActKind = "read" | "search" | "write" | "check" | "revit" | "ui" | "other";

export type ActStatus = "running" | "ok" | "failed" | "stopped";

/** A fact the agent proposed with set_fact: what, and where it read it. */
export interface FactRef {
	key: string;
	value: string;
	sourceId: string;
	page: number | null;
	quote: string;
}

/** One source a run touched. `reading` = a call on it is going now. */
export interface SourceChip {
	id: string;
	title: string;
	state: "reading" | "read" | "failed";
	/** facts proposed from it that the code accepted */
	facts: number;
}

/** What a run changed in the project, counted from write tools that succeeded. */
export interface Changes {
	facts: number;
	requirements: number;
	pins: number;
	notes: number;
	revit: number;
}

export interface RunSummary {
	/** tool calls so far */
	steps: number;
	/** sources the run listed (list_sources, counted in the project's store); null = it did not list them */
	listed: number | null;
	sources: SourceChip[];
	changes: Changes;
	/** the model turns' tokens so far (task 8.7); absent until the first turn reports */
	usage?: { turns: number; input: number; output: number; cacheRead: number; cacheWrite: number; cost: number | null };
}

export interface Activity {
	/** one run; every line of it carries the same id */
	run: string;
	project: string | null;
	/** "agent" = a model run; "app" = the app's own work (scanning the project folder) */
	who: "agent" | "app";
	/** the agent and the thread the line belongs to (a run of the coordinator); absent on the app's own lines */
	agent?: string;
	thread?: string;
	at: string;
	kind: "start" | "thinking" | "tool" | "answer" | "note" | "confirm" | "summary" | "done" | "error";
	text: string;
	/** the full text behind the line: the whole task for "start", the reasoning or answer so far, a tool's input and result */
	detail?: string;
	/** lines with the same step replace each other */
	step?: string;
	tool?: ActKind;
	status?: ActStatus;
	/** set_fact: the proposed fact, so the window can show the quote and open the page */
	fact?: FactRef;
	/** a step about one source: the window can open it */
	source?: { id: string; page?: number };
	/** kind "summary": the run's counters (one line per run, replaced as they change) */
	summary?: RunSummary;
	/** scan progress: done of total */
	progress?: { done: number; total: number };
	/** a tool's whole answer in characters: what it costs the context */
	chars?: number;
	/** the line belongs to a helper or specialist working beside the run (task 8.15); `agent` = the specialist's name (none for a plain helper) */
	lane?: { id: string; label: string; agent?: string };
	/** a lane's end line: its tool calls and time, in words ("4 rīki · 12 s") */
	stats?: string;
	/** kind "start": the text is a task template's label, not the person's own words (the run card may title itself with it; with the person's words it would repeat the message above it) */
	template?: boolean;
}

/** The app's own tools: what each one is called on screen, and what kind of step it is. */
export const TOOLS: Record<string, { words: string; kind: ActKind }> = {
	list_sources: { words: "Skatās avotu sarakstu", kind: "read" },
	read_source: { words: "Lasa avotu", kind: "read" },
	search_sources: { words: "Meklē avotos", kind: "search" },
	search_law: { words: "Meklē normatīvos", kind: "search" },
	search_conversations: { words: "Meklē iepriekšējās sarunās", kind: "search" },
	search_project: { words: "Meklē projektā (avoti, sarunas, atmiņa, žurnāli)", kind: "search" },
	get_profile: { words: "Skatās projekta profilu", kind: "read" },
	extract_candidates: { words: "Meklē kandidātus", kind: "search" },
	set_fact: { words: "Iesaka faktu", kind: "write" },
	read_notes: { words: "Lasa atmiņu", kind: "read" },
	write_note: { words: "Raksta atmiņā", kind: "write" },
	list_deliveries: { words: "Skatās nodevumus", kind: "read" },
	list_rooms: { words: "Skatās inventarizācijas telpas", kind: "read" },
	get_focus: { words: "Skatās fokusu", kind: "read" },
	list_requirements: { words: "Skatās prasības", kind: "read" },
	add_requirement: { words: "Pievieno prasību", kind: "write" },
	propose_justification: { words: "Iesaka pamatojumu", kind: "write" },
	list_findings: { words: "Skatās atradumus", kind: "read" },
	run_check: { words: "Palaiž pārbaudi", kind: "check" },
	list_pins: { words: "Skatās piezīmes", kind: "read" },
	add_pin: { words: "Pievieno piezīmi", kind: "write" },
	add_comment: { words: "Komentē piezīmi", kind: "write" },
	resolve_pin: { words: "Atrisina piezīmi", kind: "write" },
	list_skills: { words: "Skatās prasmes", kind: "read" },
	read_skill: { words: "Ielādē instrukcijas", kind: "read" },
	open_panel: { words: "Atver paneli", kind: "ui" },
	show_source: { words: "Rāda avotu", kind: "ui" },
	highlight: { words: "Iezīmē modelī", kind: "ui" },
	draw_sketch: { words: "Zīmē skici", kind: "ui" },
	export_room_table: { words: "Eksportē telpu tabulu", kind: "revit" },
	revit_view_geometry: { words: "Nolasa skata ģeometriju", kind: "revit" },
	revit_export_pdf: { words: "Eksportē PDF", kind: "revit" },
	revit_export_ifc: { words: "Eksportē IFC", kind: "revit" },
	revit_save_copy: { words: "Saglabā darba kopiju", kind: "revit" },
	revit_create_plans: { words: "Veido plānus", kind: "revit" },
	revit_set_view_scale: { words: "Maina skata mērogu", kind: "revit" },
	revit_create_elevations: { words: "Veido fasādes", kind: "revit" },
	revit_create_sheet: { words: "Veido lapu", kind: "revit" },
	revit_list_views: { words: "Skatās Revit skatus", kind: "revit" },
	revit_open_view: { words: "Atver skatu Revit", kind: "revit" },
	revit_get_schedule: { words: "Nolasa specifikāciju", kind: "revit" },
	revit_set_schedule_filter: { words: "Maina specifikācijas filtrus", kind: "revit" },
	revit_set_schedule_formatting: { words: "Formatē specifikāciju", kind: "revit" },
	revit_read_parameters: { words: "Nolasa parametrus", kind: "revit" },
	revit_set_parameter: { words: "Raksta parametru", kind: "revit" },
	revit_list_models: { words: "Skatās atvērtos modeļus", kind: "revit" },
	revit_get_view_settings: { words: "Nolasa skata iestatījumus", kind: "revit" },
	revit_set_view_settings: { words: "Maina skata iestatījumus", kind: "revit" },
	revit_list_grids_levels: { words: "Skatās asis un līmeņus", kind: "revit" },
	revit_create_grids: { words: "Veido asis", kind: "revit" },
	revit_rename_elements: { words: "Pārdēvē elementus", kind: "revit" },
	revit_renumber_grids: { words: "Pārnumurē asis", kind: "revit" },
	revit_edit_levels: { words: "Maina līmeņus", kind: "revit" },
	revit_transform_elements: { words: "Pārvieto vai kopē elementus", kind: "revit" },
	revit_align_elements: { words: "Izlīdzina elementus", kind: "revit" },
	revit_join_geometry: { words: "Savieno ģeometriju", kind: "revit" },
	revit_create_opening: { words: "Veido ailu", kind: "revit" },
	revit_create_stairs: { words: "Veido kāpnes", kind: "revit" },
	revit_create_railing: { words: "Veido margas", kind: "revit" },
	revit_tag_elements: { words: "Marķē elementus", kind: "revit" },
	revit_dimension_rooms: { words: "Liek telpu izmērus", kind: "revit" },
	revit_create_view: { words: "Veido skatu", kind: "revit" },
	revit_place_views: { words: "Liek skatus uz lapas", kind: "revit" },
	revit_draw_boundaries: { words: "Zīmē telpu robežas", kind: "revit" },
	revit_list_materials: { words: "Skatās materiālus", kind: "revit" },
	revit_edit_material: { words: "Veido materiālu", kind: "revit" },
	revit_list_worksets: { words: "Skatās darba kopas", kind: "revit" },
	revit_set_workset: { words: "Maina darba kopu", kind: "revit" },
	revit_link_model: { words: "Piesaista modeli", kind: "revit" },
	revit_groups: { words: "Veido grupas", kind: "revit" },
	revit_text_notes: { words: "Raksta tekstu skatā", kind: "revit" },
	revit_detail_lines: { words: "Zīmē detaļu līnijas", kind: "revit" },
	revit_list_view_filters: { words: "Skatās skatu filtrus", kind: "revit" },
	revit_view_filters: { words: "Veido skata filtru", kind: "revit" },
	revit_family_inspect: { words: "Skatās saimi", kind: "revit" },
	revit_family_edit: { words: "Maina saimi", kind: "revit" },
	start_delivery: { words: "Sāk nodevumu", kind: "write" },
	delivery_checklist: { words: "Skatās nodevuma sastāvu", kind: "read" },
	stage_revit_sheets: { words: "Eksportē lapas nodevumam", kind: "revit" },
	stage_ifc: { words: "Eksportē IFC nodevumam", kind: "revit" },
	stage_source_file: { words: "Pievieno failu nodevumam", kind: "write" },
	unstage_file: { words: "Izņem failu no nodevuma", kind: "write" },
	rename_staged: { words: "Pārdēvē nodevuma failus", kind: "write" },
	docx_outline: { words: "Lasa Word dokumenta struktūru", kind: "read" },
	docx_apply: { words: "Labo Word dokumentu", kind: "write" },
	write_document: { words: "Raksta Word dokumentu", kind: "write" },
	expert_import: { words: "Nolasa ekspertīzes atzinumu", kind: "read" },
	expert_add: { words: "Pievieno ekspertīzes piezīmi", kind: "write" },
	expert_remarks: { words: "Skatās ekspertīzes piezīmes", kind: "read" },
	expert_fix_list: { words: "Sagatavo labojumu sarakstu", kind: "read" },
	list_tasks: { words: "Skatās uzdevumus", kind: "read" },
	create_task: { words: "Pievieno uzdevumu", kind: "write" },
	update_task: { words: "Maina uzdevumu", kind: "write" },
	update_plan: { words: "Atjauno plānu", kind: "ui" },
	viewer_fly_to: { words: "Lido ar kameru", kind: "ui" },
	viewer_select: { words: "Iezīmē elementus", kind: "ui" },
	viewer_isolate: { words: "Izolē elementus", kind: "ui" },
	viewer_colour: { words: "Krāso modeli", kind: "ui" },
	viewer_split: { words: "Sadala skatu", kind: "ui" },
	coordinates_guide: { words: "Sagatavo koordināšu instrukciju", kind: "read" },
	run_subagent: { words: "Dod uzdevumus palīgiem", kind: "other" },
	delegate: { words: "Dod darbu speciālistiem", kind: "other" },
	// memory, self-improvement and the app problem log (agent/tools/memory.ts, self.ts, routines.ts): a change to itself is a visible line of the run card
	memory_read: { words: "Lasa savu atmiņu", kind: "read" },
	memory_write: { words: "Raksta savā atmiņā", kind: "write" },
	memory_write_office: { words: "Raksta biroja atmiņā", kind: "write" },
	edit_own_role: { words: "Maina savu lomu", kind: "write" },
	draft_skill: { words: "Sagatavo prasmes melnrakstu", kind: "write" },
	agent_configure: { words: "Maina aģenta iestatījumus", kind: "write" },
	view_image: { words: "Skatās attēlu", kind: "read" },
	archive_list: { words: "Skatās arhīva saturu", kind: "read" },
	archive_extract: { words: "Izpako arhīvu", kind: "write" },
	convert_file: { words: "Pārveido failu", kind: "write" },
	write_spreadsheet: { words: "Raksta tabulu (xlsx)", kind: "write" },
	cad_describe: { words: "Lasa zīmējuma sastāvu", kind: "read" },
	cad_objects: { words: "Meklē zīmējuma objektus", kind: "read" },
	pointcloud_info: { words: "Lasa punktu mākoņa galveni", kind: "read" },
	report_app_issue: { words: "Ziņo par lietotnes problēmu", kind: "write" },
	routine_list: { words: "Skatās rutīnas", kind: "read" },
	routine_create: { words: "Piedāvā rutīnu", kind: "write" },
	routine_change: { words: "Maina rutīnu", kind: "write" },
	assign_task: { words: "Nodod uzdevumu aģentam", kind: "other" },
	report_answer: { words: "Nosūta atbildi uz uzdevumu", kind: "other" },
	escalate: { words: "Nodod lēmumu lietotājam", kind: "other" },
	list_incidents: { words: "Skatās incidentus", kind: "read" },
	retry_thread: { words: "Atkārto aģenta sarunu", kind: "other" },
};

export const KIND_LABEL: Record<ActKind | "thinking", string> = {
	read: "Lasa",
	search: "Meklē",
	write: "Raksta",
	check: "Pārbauda",
	revit: "Revit",
	ui: "Rāda",
	other: "Rīks",
	thinking: "Domā",
};

/** The MCP tool name may arrive as `mcp__projektesana-tools__read_source` or plain `read_source`; keep the last part. */
export const baseName = (name: string) => name.split(/__/).pop() ?? name;

export const oneLine = (s: string, max: number) => {
	const t = s.replace(/\s+/g, " ").trim();
	return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/**
 * One field of a tool's input. The input arrives as JSON cut at a fixed length (agent/pi/events.ts INPUT_MAX), so a
 * long quote can leave it unparseable: then the field is read with a pattern that also takes an unterminated string.
 */
export function field(detail: string | undefined, name: string): string | number | undefined {
	if (!detail) return undefined;
	try {
		const v = (JSON.parse(detail) as Record<string, unknown>)[name];
		return typeof v === "string" || typeof v === "number" ? v : undefined;
	} catch {
		const num = new RegExp(`"${name}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(detail);
		if (num) return Number(num[1]);
		const str = new RegExp(`"${name}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)("?)`).exec(detail);
		if (!str) return undefined;
		const raw = str[1].replace(/\\"/g, '"').replace(/\\n/g, "\n").replace(/\\\\/g, "\\");
		return str[2] ? raw : `${raw}…`;
	}
}

const str = (v: string | number | undefined) => (v === undefined ? "" : String(v));

/** The fact a set_fact call proposes, from its input; null when the input does not carry the key. */
export function factOf(detail: string | undefined): FactRef | null {
	const key = str(field(detail, "key"));
	if (!key) return null;
	const page = field(detail, "page");
	return { key, value: str(field(detail, "value")), sourceId: str(field(detail, "sourceId")), page: typeof page === "number" ? page : null, quote: str(field(detail, "quote")) };
}

/** The source a tool call is about, by id: read_source/extract_candidates take `id`, set_fact/show_source `sourceId`. */
export function sourceIdOf(name: string, detail: string | undefined): string | null {
	const b = baseName(name);
	if (b === "read_source" || b === "extract_candidates") return str(field(detail, "id")) || null;
	if (b === "set_fact" || b === "show_source") return str(field(detail, "sourceId")) || null;
	return null;
}

/**
 * The line for a tool call: its words and what it is about. `title` turns a source id into the source's title (main has
 * the store); an id it does not know is shown as it is.
 */
export function toolLine(name: string, detail: string | undefined, title: (sourceId: string) => string | null): { text: string; kind: ActKind } {
	const b = baseName(name);
	const own = TOOLS[b];
	// the only other tools server is Revit's (agent/pi/mcp.ts keeps the servers' plain tool names)
	if (!own) return { text: `Revit: ${b}`, kind: "revit" };
	const sid = sourceIdOf(name, detail);
	const src = sid ? (title(sid) ?? sid) : "";
	let target = "";
	switch (b) {
		case "read_source": {
			const pages = str(field(detail, "pages"));
			target = pages ? `${src} · lpp. ${pages}` : src;
			break;
		}
		case "extract_candidates":
			target = src;
			break;
		case "set_fact": {
			const f = factOf(detail);
			target = f ? `${f.key} = ${oneLine(f.value, 60)}` : "";
			break;
		}
		case "show_source": {
			const page = field(detail, "page");
			target = page ? `${src} · lpp. ${page}` : src;
			break;
		}
		case "search_sources":
		case "search_law":
			target = str(field(detail, "q")) ? `«${oneLine(str(field(detail, "q")), 60)}»` : "";
			break;
		case "list_sources":
			target = str(field(detail, "role"));
			break;
		case "run_check":
		case "list_findings":
			target = str(field(detail, "checkId"));
			break;
		case "read_skill":
			target = str(field(detail, "name"));
			break;
		case "open_panel":
			target = str(field(detail, "name"));
			break;
		case "memory_read":
			target = str(field(detail, "scope"));
			break;
		case "memory_write":
		case "memory_write_office": {
			const what = str(field(detail, "text")) || str(field(detail, "find"));
			target = `${str(field(detail, "action"))} · ${oneLine(what, 50)}`;
			break;
		}
		case "agent_configure":
			target = `${str(field(detail, "agent"))} — ${oneLine(str(field(detail, "reason")), 50)}`;
			break;
		case "edit_own_role":
		case "draft_skill":
			target = str(field(detail, "name")) ? `${str(field(detail, "name"))} — ${oneLine(str(field(detail, "reason")), 50)}` : oneLine(str(field(detail, "reason")), 60);
			break;
		default: {
			// the first short text the input carries, e.g. a requirement's text or a note's title
			const t = str(field(detail, "title")) || str(field(detail, "text")) || str(field(detail, "reason")) || str(field(detail, "note"));
			target = t ? oneLine(t, 60) : "";
		}
	}
	return { text: target ? `${own.words}: ${target}` : own.words, kind: own.kind };
}

/** The first line of the model's reasoning, without markdown emphasis: what it is thinking about. */
export const thinkingLine = (text: string) => oneLine(text.replace(/[*_`#]+/g, "").split("\n").find((l) => l.trim()) ?? "", 100) || "…";

/** Streamed answer text is shown in the chat; here only how much has been written. */
export const answerLine = (chars: number) => `Raksta atbildi — ${chars.toLocaleString("lv-LV")} zīmes`;

/** The label of the task template this text is (or starts with); null when it is the person's own words. */
export function templateOf(prompt: string, templates: readonly { label: string; text: string }[] = []): string | null {
	const t = prompt.trim();
	return templates.find((x) => t === x.text.trim() || t.startsWith(x.text.trim()))?.label ?? null;
}

/** The run's title: the task template's label when the text is one of them, else the first line of what was asked. */
export function taskTitle(prompt: string, templates: readonly { label: string; text: string }[] = []): string {
	const t = prompt.trim();
	const tpl = templateOf(prompt, templates);
	if (tpl) return tpl;
	const line = t.split("\n").find((l) => l.trim()) ?? "";
	return oneLine(line, 90) || "Uzdevums";
}

/** How many lines the feed keeps for all runs together. A budget, not a cut: whole finished runs go first (see `addActivity`). */
export const ACTIVITY_KEEP = 2400;

/**
 * Lines in the order they happened. A line with a step replaces the earlier line of that run and step. Past `max` lines the oldest FINISHED
 * runs leave as a whole, never single lines (a card with its top cut off shows a wrong title, no counters and then "strādā…"), and a run that
 * is still going is never trimmed. The run the new line belongs to stays too. A run that never ends (its end line lost, a scan that died) would
 * grow for ever, so past four times `max` the oldest of those go as well.
 */
export function addActivity(list: Activity[], a: Activity, max = ACTIVITY_KEEP): Activity[] {
	const at = a.step ? list.findIndex((x) => x.run === a.run && x.step === a.step) : -1;
	const next = at >= 0 ? list.map((x, i) => (i === at ? a : x)) : [...list, a];
	return next.length > max ? evictRuns(next, max, a.run) : next;
}

/** Whole runs out of `lines`, oldest first, until it fits `max`: finished runs first, then (only past 4 x max) runs that never ended. `keep` is never dropped. */
export function evictRuns(lines: Activity[], max: number, keep?: string): Activity[] {
	const runs = new Map<string, { count: number; ended: boolean }>();
	for (const l of lines) {
		const g = runs.get(l.run) ?? { count: 0, ended: false };
		g.count++;
		if (l.kind === "done" || l.kind === "error") g.ended = true;
		runs.set(l.run, g);
	}
	const drop = new Set<string>();
	let total = lines.length;
	for (const [id, g] of runs) {
		if (total <= max) break;
		if (id === keep || !g.ended) continue;
		drop.add(id);
		total -= g.count;
	}
	for (const [id, g] of runs) {
		if (total <= max * 4) break;
		if (id === keep || drop.has(id)) continue;
		drop.add(id);
		total -= g.count;
	}
	return drop.size ? lines.filter((l) => !drop.has(l.run)) : lines;
}

/** The lines of each run, runs in the order they started. */
export function groupRuns(list: Activity[]): { run: string; lines: Activity[] }[] {
	const out = new Map<string, Activity[]>();
	for (const a of list) {
		const g = out.get(a.run);
		if (g) g.push(a);
		else out.set(a.run, [a]);
	}
	return [...out].map(([run, lines]) => ({ run, lines }));
}

/** A run is going until a line says it is done or failed. */
export const isRunning = (lines: Activity[]) => lines.length > 0 && !lines.some((l) => l.kind === "done" || l.kind === "error");

/** The conversation a run belongs to: the first of its lines that carries one. The run's own first line may not (a run the user started opens before its first event), so never read `lines[0]` alone. */
export const runThread = (lines: readonly Activity[]): string | undefined => lines.find((l) => l.who === "agent" && l.thread)?.thread;

/** The agent of a run: the first line that names one (see `runThread`). */
export const runAgent = (lines: readonly Activity[]): string | undefined => lines.find((l) => l.agent)?.agent;

/** How the run ended, from its newest end line (the app's own text after the end comes as notes and a late error; the run is over from its first end line). */
export const runEnd = (lines: readonly Activity[]): Activity | null => lines.find((l) => l.kind === "done" || l.kind === "error") ?? null;

/**
 * What an approval card is, from everything that is known about it. `verdict`: the run's `confirm-<id>` line (main marks it ok / failed when the user answers
 * through `agent.confirm`); an answer by Auto mode, or a card closed by the run's end, leaves that line "running", so "the run is over" and "main's waiting list
 * has been read and no longer holds the card" also close it. `listed`: the card is in Gaida tevi right now (shown there, hidden in the chat).
 * A card that was never in a list and is only seconds old is not "answered": the event reaches the window before the list does.
 */
export function confirmState(i: {
	/** status of the run's `confirm-<id>` activity line, when the feed still has it */
	verdict?: ActStatus;
	/** the card itself says it was answered (answered here) and how */
	answered?: boolean;
	allow?: boolean;
	runEnded: boolean;
	waitingLoaded: boolean;
	listed: boolean;
	/** the id has been in main's waiting list at some time in this window */
	seen: boolean;
	/** age of the card in ms */
	age: number;
}): { answered: boolean; allow?: boolean; pending: boolean } {
	if (i.verdict === "ok") return { answered: true, allow: true, pending: false };
	if (i.verdict === "failed") return { answered: true, allow: false, pending: false };
	if (i.answered) return { answered: true, ...(i.allow !== undefined ? { allow: i.allow } : {}), pending: false };
	if (i.listed) return { answered: false, pending: true };
	if (i.runEnded) return { answered: true, pending: false };
	if (i.waitingLoaded && (i.seen || i.age > 4000)) return { answered: true, pending: false };
	return { answered: false, pending: false };
}

export const CHANGE_LABEL: Record<keyof Changes, [string, string]> = {
	facts: ["fakts ieteikts", "fakti ieteikti"],
	requirements: ["prasība", "prasības"],
	pins: ["piezīme", "piezīmes"],
	notes: ["atmiņas ieraksts", "atmiņas ieraksti"],
	revit: ["Revit partija", "Revit partijas"],
};

/** "4 fakti ieteikti · 1 prasība", only what is not zero; "" when the run changed nothing. */
export function changesText(c: Changes): string {
	return (Object.keys(CHANGE_LABEL) as (keyof Changes)[])
		.filter((k) => c[k] > 0)
		.map((k) => `${c[k]} ${c[k] === 1 ? CHANGE_LABEL[k][0] : CHANGE_LABEL[k][1]}`)
		.join(" · ");
}

/** One helper or specialist of a run as the run card nests it: its brief, every step in order, what it is doing now and its report. Built from the run's lines
 *  (`lanesOf`) while the run is in memory, and from the transcript's `RunRecord` after a restart. */
export interface LaneView {
	id: string;
	label: string;
	agent?: string;
	status: ActStatus;
	brief?: string;
	steps: { n: number; text: string; tool: ActKind; status: ActStatus }[];
	/** the newest "now" line while it runs (a backup notice, say) */
	now?: string;
	report?: string;
	stats?: string;
	at?: string;
}

const laneStep = /^lane-(.+?)(?:-(brief|now|s(\d+)))?$/;

/** The lanes of a run, in the order they started. Lines that are not a lane's are left out; a lane whose header line is gone (the buffer moved on) is still listed from its other lines. */
export function lanesOf(lines: readonly Activity[]): LaneView[] {
	const out = new Map<string, LaneView>();
	for (const l of lines) {
		if (!l.lane || !l.step) continue;
		const m = laneStep.exec(l.step);
		if (!m) continue;
		let v = out.get(l.lane.id);
		if (!v) {
			v = { id: l.lane.id, label: l.lane.label, ...(l.lane.agent ? { agent: l.lane.agent } : {}), status: "running", steps: [], at: l.at };
			out.set(l.lane.id, v);
		}
		if (!m[2]) {
			v.status = l.status ?? v.status;
			if (l.detail) v.report = l.detail;
			if (l.stats) v.stats = l.stats;
		} else if (m[2] === "brief") v.brief = l.detail;
		else if (m[2] === "now") v.now = l.status === "running" ? l.text : undefined;
		else v.steps.push({ n: Number(m[3]), text: l.text, tool: l.tool ?? "other", status: l.status ?? "running" });
	}
	for (const v of out.values()) v.steps.sort((a, b) => a.n - b.n);
	return [...out.values()];
}
