// Combined readable Work view model: turns raw agent LogEntry streams into plain-text actions,
// classified errors, grouped batches, folded retries, inline plan progress, model-switch dividers,
// and collapsible helper lanes. Pure and node-free so renderer, main and tests share it directly.
import { splitHandoffs, type HandoffWhat } from "./a2a.js";
import { baseName, field, oneLine, TOOLS, type ActKind, type Activity } from "./activity.js";
import type { LogEntry, LogLane } from "./agent-log.js";
import { DELEGATE_TOOLS, extractTargetAgent, MAIL_TOOLS } from "./log-view.js";

export type ActionCategory = "read" | "search" | "change" | "check" | "analyze" | "team" | "session" | "rule" | "internal";

export type ErrorSeverity = "error" | "warn" | "rule" | "bug" | "info";

export interface ActionDesc {
	category: ActionCategory;
	label: string;
	where?: string;
	detail?: string;
	resultSummary?: string;
	isInternal?: boolean;
	isChange?: boolean;
}

export interface ClassifiedError {
	severity: ErrorSeverity;
	title: string;
	detail?: string;
}

export interface FailedAttempt {
	call: LogEntry;
	result?: LogEntry;
	error?: ClassifiedError | null;
}

export type WorkItem =
	| {
			kind: "thinking";
			key: string;
			at: number;
			text: string;
			preview: string;
			open?: boolean;
	  }
	| {
			kind: "plan";
			key: string;
			at: number;
			done: number;
			total: number;
			doing?: string;
			next?: string;
			blocked?: string;
			steps: { text: string; state: "todo" | "doing" | "done" | "blocked" }[];
			running: boolean;
			rawInput?: string;
			rawResult?: string;
	  }
	| {
			kind: "action";
			key: string;
			at: number;
			toolName: string;
			category: ActionCategory;
			label: string;
			where?: string;
			detail?: string;
			resultSummary?: string;
			isInternal?: boolean;
			isChange?: boolean;
			running: boolean;
			ok?: boolean;
			ms?: number;
			chars?: number;
			error?: ClassifiedError | null;
			retriesFixed?: number;
			count?: number;
			calls: { call: LogEntry; result?: LogEntry }[];
			failedAttempts?: FailedAttempt[];
	  }
	| {
			kind: "text";
			key: string;
			at: number;
			text: string;
			open?: boolean;
			handoffs?: { what: HandoffWhat; text: string; msg: string | null }[];
	  }
	| {
			kind: "model-switch";
			key: string;
			at: number;
			model: string;
			text: string;
	  }
	| {
			kind: "confirm";
			key: string;
			at: number;
			tool: string;
			batch: string;
			summary: string;
			entry: LogEntry;
	  }
	| {
			kind: "error";
			key: string;
			at: number;
			severity: ErrorSeverity;
			title: string;
			detail?: string;
			entry: LogEntry;
	  }
	| {
			kind: "lane-group";
			key: string;
			lane: LogLane;
			at: number;
			endedAt: number;
			items: WorkItem[];
			tools: number;
			changes: number;
			errors: number;
			running: boolean;
			report?: string;
	  };

export interface BuildWorkItemsOpts {
	groupBatches?: boolean;
	foldRetries?: boolean;
	showInternal?: boolean;
	resolveSource?: (id: string) => string | null;
}

// ---- small helpers ----

const countWord = (n: number, one: string, many: string): string => (n % 10 === 1 && n % 100 !== 11 ? one : many);

const basenameOf = (p: string): string => p.replace(/[/\\]+$/, "").split(/[/\\]/).pop() ?? p;

function tryJson(text?: string): Record<string, unknown> | null {
	if (!text) return null;
	const t = text.trim();
	if (!t.startsWith("{") && !t.startsWith("[")) return null;
	try {
		const v = JSON.parse(t) as unknown;
		return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

function tryJsonAny(text?: string): unknown {
	if (!text) return undefined;
	const t = text.trim();
	if (!t.startsWith("{") && !t.startsWith("[")) return undefined;
	try {
		return JSON.parse(t);
	} catch {
		return undefined;
	}
}

function unwrapMcpText(text?: string): string {
	if (!text) return "";
	const obj = tryJson(text);
	if (obj && Array.isArray(obj.content)) {
		const parts = obj.content
			.map((c) => (c && typeof c === "object" && (c as { type?: unknown }).type === "text" ? String((c as { text?: unknown }).text ?? "") : ""))
			.filter(Boolean);
		if (parts.length) return parts.join("\n");
	}
	return text;
}

const strArg = (obj: Record<string, unknown> | null, raw: string | undefined, key: string): string => {
	const v = obj?.[key];
	if (typeof v === "string") return v.trim();
	if (typeof v === "number") return String(v);
	const f = field(raw, key);
	return f === undefined ? "" : String(f).trim();
};

const numArg = (obj: Record<string, unknown> | null, raw: string | undefined, key: string): number | undefined => {
	const v = obj?.[key];
	if (typeof v === "number" && Number.isFinite(v)) return v;
	const f = field(raw, key);
	return typeof f === "number" && Number.isFinite(f) ? f : undefined;
};

const arrArg = (obj: Record<string, unknown> | null, key: string): unknown[] | undefined => (obj && Array.isArray(obj[key]) ? (obj[key] as unknown[]) : undefined);

const isToolResultsPath = (p: string): boolean => /(?:^|[/\\])tool-results(?:[/\\]|$)/i.test(p);

const INTERNAL_TOOLS: ReadonlySet<string> = new Set([
	"ToolSearch",
	"app_calls",
	"app_read",
	"list_skills",
	"dialog_notices",
	"get_dialog_state",
	"memory_read",
]);

const INTERNAL_LABEL: Record<string, string> = {
	ToolSearch: "Meklē papildu rīkus",
	app_calls: "Skatās lietotnes rīku sarakstu",
	app_read: "Lasa lietotnes datus",
	list_skills: "Skatās prasmju sarakstu",
	dialog_notices: "Pārbauda Revit logu paziņojumus",
	get_dialog_state: "Skatās Revit dialogu stāvokli",
	memory_read: "Lasa atmiņu",
};

const LINE_CATEGORY: Record<string, { one: string; many: string }> = {
	OST_Walls: { one: "sienu", many: "sienas" },
	Walls: { one: "sienu", many: "sienas" },
	OST_StructuralFraming: { one: "siju", many: "sijas" },
	StructuralFraming: { one: "siju", many: "sijas" },
	OST_DuctCurves: { one: "gaisvadu", many: "gaisvadus" },
	DuctCurves: { one: "gaisvadu", many: "gaisvadus" },
	OST_PipeCurves: { one: "cauruli", many: "caurules" },
	PipeCurves: { one: "cauruli", many: "caurules" },
	OST_Lines: { one: "modeļa līniju", many: "modeļa līnijas" },
	OST_ModelLines: { one: "modeļa līniju", many: "modeļa līnijas" },
};

const REVIT_READ_TOOLS: ReadonlySet<string> = new Set([
	"get_current_view_info",
	"get_current_view_elements",
	"get_selected_elements",
	"get_available_family_types",
	"export_room_data",
	"analyze_model_statistics",
	"get_material_quantities",
	"ai_element_filter",
	"query_stored_data",
	"list_phases",
	"get_type_info",
	"list_family_templates",
	"say_hello",
	"list_views",
	"open_view",
	"read_parameters",
	"get_view_settings",
	"get_schedule",
	"pointcloud_list",
	"pointcloud_plane_fit",
	"pointcloud_detect_levels",
	"pointcloud_fit_wall",
	"pointcloud_find_openings",
	"pointcloud_fit_pipe",
	"pointcloud_diff_clouds",
	"pointcloud_clash_check",
	"export_room_table",
	"revit_view_geometry",
	"revit_list_views",
	"revit_open_view",
	"revit_get_schedule",
	"revit_read_parameters",
	"revit_get_view_settings",
	"revit_list_grids_levels",
	"revit_list_materials",
	"revit_list_worksets",
	"revit_list_view_filters",
	"revit_family_inspect",
]);

const REVIT_LABELS: Record<string, { label: string; category: ActionCategory; isChange?: boolean }> = {
	get_current_view_info: { label: "Skatās aktīvo skatu", category: "read" },
	get_current_view_elements: { label: "Nolasa aktīvā skata elementus", category: "read" },
	get_selected_elements: { label: "Nolasa iezīmētos elementus", category: "read" },
	export_room_data: { label: "Nolasa modeļa telpas", category: "read" },
	analyze_model_statistics: { label: "Analizē modeļa statistiku", category: "analyze" },
	get_material_quantities: { label: "Nolasa materiālu apjomus", category: "read" },
	ai_element_filter: { label: "Meklē elementus modelī", category: "search" },
	query_stored_data: { label: "Skatās saglabātos datus", category: "read" },
	list_phases: { label: "Skatās modeļa stadijas", category: "read" },
	get_type_info: { label: "Nolasa tipa slāņus un parametrus", category: "read" },
	list_family_templates: { label: "Skatās saimju šablonus", category: "read" },
	say_hello: { label: "Pārbauda Revit savienojumu", category: "session" },
	get_schedule: { label: "Nolasa specifikāciju", category: "read" },
	set_schedule_filter: { label: "Maina specifikācijas filtrus", category: "change", isChange: true },
	get_view_settings: { label: "Nolasa skata iestatījumus", category: "read" },
	set_view_settings: { label: "Maina skata iestatījumus", category: "change", isChange: true },
	create_level: { label: "Veido līmeni", category: "change", isChange: true },
	create_grid: { label: "Veido asu tīklu", category: "change", isChange: true },
	create_surface_based_element: { label: "Zīmē pārsegumu vai jumtu", category: "change", isChange: true },
	create_structural_framing_system: { label: "Veido siju sistēmu", category: "change", isChange: true },
	tag_all_rooms: { label: "Marķē visas telpas", category: "change", isChange: true },
	tag_all_walls: { label: "Marķē visas sienas", category: "change", isChange: true },
	create_dimensions: { label: "Liek izmērus", category: "change", isChange: true },
	operate_element: { label: "Darbojas ar elementiem", category: "change", isChange: true },
	color_elements: { label: "Krāso elementus skatā", category: "change", isChange: true },
	set_element_phase: { label: "Maina elementu stadiju", category: "change", isChange: true },
	set_type_layers: { label: "Maina tipa slāņus", category: "change", isChange: true },
	create_column_family: { label: "Veido kolonnas saimi", category: "change", isChange: true },
	create_family: { label: "Veido jaunu saimi no šablona", category: "change", isChange: true },
	reload_links: { label: "Atjauno piesaistītos modeļus", category: "session", isChange: true },
	popup_look: { label: "Apskata Revit uznirstošo logu", category: "session" },
	popup_click: { label: "Spiež Revit uznirstošajā logā", category: "session" },
	popup_key: { label: "Nospiež taustiņu Revit logā", category: "session" },
	popup_type: { label: "Ievada tekstu Revit logā", category: "session" },
	popup_press: { label: "Spiež pogu Revit logā", category: "session" },
	popup_wait: { label: "Gaida Revit logu", category: "session" },
	pointcloud_list: { label: "Skatās punktu mākoņus", category: "read" },
	pointcloud_plane_fit: { label: "Pārbauda plakni punktu mākonī", category: "analyze" },
	pointcloud_detect_levels: { label: "Nosaka līmeņus punktu mākonī", category: "analyze" },
	pointcloud_fit_wall: { label: "Atrod sienu punktu mākonī", category: "analyze" },
	pointcloud_find_openings: { label: "Atrod ailas punktu mākonī", category: "analyze" },
	pointcloud_fit_pipe: { label: "Atrod cauruli punktu mākonī", category: "analyze" },
	pointcloud_diff_clouds: { label: "Salīdzina divus punktu mākoņus", category: "analyze" },
	pointcloud_clash_check: { label: "Pārbauda sadursmes pret punktu mākoni", category: "check" },
	pointcloud_link: { label: "Piesaista punktu mākoni", category: "change", isChange: true },
	pointcloud_color_mode: { label: "Maina punktu mākoņa krāsas", category: "change", isChange: true },
	pointcloud_align: { label: "Savieto punktu mākoni", category: "change", isChange: true },
	pointcloud_deviation: { label: "Pārbauda novirzes pret punktu mākoni", category: "check" },
	pointcloud_clips: { label: "Maina punktu mākoņa griezumu", category: "change", isChange: true },
};

function lineLengthMm(item: unknown): number | null {
	if (!item || typeof item !== "object") return null;
	const ll = (item as { locationLine?: unknown }).locationLine;
	if (!ll || typeof ll !== "object") return null;
	const { p0, p1 } = ll as { p0?: { x?: unknown; y?: unknown; z?: unknown }; p1?: { x?: unknown; y?: unknown; z?: unknown } };
	if (!p0 || !p1 || typeof p0.x !== "number" || typeof p0.y !== "number" || typeof p1.x !== "number" || typeof p1.y !== "number") return null;
	const z0 = typeof p0.z === "number" ? p0.z : 0;
	const z1 = typeof p1.z === "number" ? p1.z : 0;
	return Math.hypot(p1.x - p0.x, p1.y - p0.y, z1 - z0);
}

function sendCodeLabel(obj: Record<string, unknown> | null, raw: string | undefined): { label: string; isRead: boolean } {
	const intent = strArg(obj, raw, "intent") || strArg(obj, raw, "summary");
	const txMode = strArg(obj, raw, "transactionMode") || "auto";
	const isRead = txMode === "none";
	if (intent) return { label: oneLine(intent, 120), isRead };
	const code = strArg(obj, raw, "code");
	if (code) {
		const txMatch = /new\s+(?:Autodesk\.Revit\.DB\.)?Transaction\s*\([^,]+,\s*(?:\$@|@\$|\$|@)?"([^"\r\n]+)"/.exec(code);
		if (txMatch?.[1]?.trim()) return { label: oneLine(txMatch[1].trim(), 120), isRead };
		for (const line of code.split(/\r?\n/)) {
			const c = /^\s*\/\/\/?\s*(.+)$/.exec(line);
			if (!c) continue;
			const comment = c[1]!.replace(/^<[^>]+>/g, "").trim();
			if (/[A-Za-zĀ-ž0-9]/.test(comment) && !/^[-=_*#]+$/.test(comment)) {
				return { label: oneLine(comment, 120), isRead };
			}
		}
	}
	return { label: isRead ? "Revit vaicājums" : "Revit izmaiņa", isRead };
}

function mapActKind(kind: ActKind, tool: string): { category: ActionCategory; isChange?: boolean; where?: string } {
	switch (kind) {
		case "read":
			return { category: "read" };
		case "search":
			return { category: "search" };
		case "write":
			return { category: "change", isChange: true };
		case "check":
			return { category: "check" };
		case "revit": {
			const isRead = REVIT_READ_TOOLS.has(tool);
			return { category: isRead ? "read" : "change", isChange: !isRead, where: "Revit" };
		}
		case "ui":
			return { category: tool === "draw_sketch" || tool === "highlight" ? "change" : "read" };
		default:
			return { category: "analyze" };
	}
}

function summarizeResult(tool: string, resultText: string | undefined): string | undefined {
	if (!resultText) return undefined;
	const raw = unwrapMcpText(resultText).trim();
	if (!raw) return undefined;

	// Clean "Code execution successful!\nResult: ..."
	let payload = raw;
	const codeOk = /^Code execution successful!\s*\r?\nResult:\s*([\s\S]*)$/i.exec(raw);
	if (codeOk) payload = codeOk[1]!.trim();

	if (/^no data:/i.test(payload)) return oneLine(payload.replace(/^no data:\s*/i, ""), 90);

	const parsed = tryJsonAny(payload);
	if (Array.isArray(parsed)) {
		if (parsed.length === 0) return "Nav rezultātu";
		if (tool === "list_sources") return `${parsed.length} ${countWord(parsed.length, "avots", "avoti")}`;
		if (tool === "search_sources" || tool === "search_law" || tool === "search_conversations" || tool === "search_project") {
			return `${parsed.length} ${countWord(parsed.length, "atbilstība", "atbilstības")}`;
		}
		return `${parsed.length} ${countWord(parsed.length, "ieraksts", "ieraksti")}`;
	}
	if (parsed && typeof parsed === "object") {
		const o = parsed as Record<string, unknown>;
		if (typeof o.filesFound === "number") {
			const inModel = Array.isArray(o.inModel) ? o.inModel.length : 0;
			return `${o.filesFound} ${countWord(o.filesFound, "fails", "faili")}${inModel ? `, ${inModel} modelī` : ""}`;
		}
		if (tool === "revit_set_parameter" || tool === "set_parameter") {
			if (typeof o.written === "number") {
				const sk = typeof o.skippedCount === "number" ? o.skippedCount : 0;
				return `Ierakstīts ${o.written}${sk > 0 ? `, izlaists ${sk}` : ""}`;
			}
		}
		if (tool === "revit_list_views" || tool === "list_views") {
			const n = typeof o.total === "number" ? o.total : Array.isArray(o.views) ? o.views.length : undefined;
			if (n !== undefined) return `${n} ${countWord(n, "skats", "skati")}`;
		}
		if (tool === "revit_read_parameters" || tool === "read_parameters") {
			const n = typeof o.shown === "number" ? o.shown : Array.isArray(o.elements) ? o.elements.length : undefined;
			if (n !== undefined) return `${n} ${countWord(n, "elements", "elementi")}`;
		}
		if (tool === "run_check" && Array.isArray(o.open)) {
			return `${o.open.length} atvērti atradumi`;
		}
		if (tool === "load_family") {
			const tc = Array.isArray(o.types) ? o.types.length : typeof o.typeCount === "number" ? o.typeCount : undefined;
			if (tc !== undefined) return `${tc} ${countWord(tc, "tips", "tipi")}`;
		}
		if (Array.isArray(o.created)) return `Izveidoti ${o.created.length}`;
		if (Array.isArray(o.files)) return `${o.files.length} ${countWord(o.files.length, "fails", "faili")}`;
		if (Array.isArray(o.types)) return `${o.types.length} ${countWord(o.types.length, "tips", "tipi")}`;
		if (typeof o.progress === "string") return oneLine(o.progress, 80);
		if (typeof o.note === "string" && !o.note.startsWith("Jauns fails")) return oneLine(o.note, 85);
		if (typeof o.message === "string") return oneLine(o.message, 85);
		if (typeof o.requested === "string") return `Atvērts: ${o.requested}`;
		if (codeOk) {
			const parts: string[] = [];
			for (const [k, v] of Object.entries(o)) {
				if (v === undefined || v === null) continue;
				const val = Array.isArray(v) ? `[${v.length}]` : typeof v === "object" ? "{…}" : String(v);
				parts.push(`${k}: ${val}`);
				if (parts.length >= 3) break;
			}
			return parts.length ? oneLine(parts.join(" · "), 85) : "Izpildīts";
		}
		if (o.ok === true) return "Izpildīts";
		return undefined;
	}
	if (codeOk && payload === "null") return "Izpildīts";
	if (codeOk && payload) return oneLine(payload, 85);
	if (!raw.startsWith("{") && !raw.startsWith("[")) {
		const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
		if (lines.length === 1) return oneLine(lines[0]!, 90);
		if (lines.length > 1) return `${oneLine(lines[0]!, 60)} (+${lines.length - 1} r.)`;
	}
	return undefined;
}

export function describeAction(
	name: string,
	inputText?: string,
	resultText?: string,
	resolveSource?: (id: string) => string | null,
): ActionDesc {
	const b = baseName(name);
	const obj = tryJson(inputText);
	const resRaw = unwrapMcpText(resultText);
	const resObj = tryJson(resRaw);
	const summary = summarizeResult(b, resultText);
	const withRes = (d: ActionDesc): ActionDesc => (summary && !d.resultSummary ? { ...d, resultSummary: summary } : d);

	if (INTERNAL_TOOLS.has(b)) {
		const extra = b === "app_read" ? strArg(obj, inputText, "call") : b === "ToolSearch" ? strArg(obj, inputText, "query") : b === "memory_read" ? strArg(obj, inputText, "scope") : "";
		return withRes({
			category: "internal",
			label: extra ? `${INTERNAL_LABEL[b]}: ${oneLine(extra, 60)}` : INTERNAL_LABEL[b]!,
			isInternal: true,
		});
	}

	switch (b) {
		case "send_code_to_revit": {
			const { label, isRead } = sendCodeLabel(obj, inputText);
			return withRes({
				category: isRead ? "read" : "change",
				label,
				where: "Revit",
				isChange: !isRead,
			});
		}
		case "create_line_based_element": {
			const data = arrArg(obj, "data");
			if (data && data.length > 1) {
				const cats = data.map((x) => (x && typeof x === "object" && typeof (x as { category?: unknown }).category === "string" ? (x as { category: string }).category : ""));
				const firstCat = cats.find(Boolean) ?? "";
				const sameCat = firstCat && cats.every((c) => !c || c === firstCat);
				const words = (sameCat ? LINE_CATEGORY[firstCat] : undefined) ?? { one: "elementu", many: "elementus" };
				let totalMm = 0;
				let hasLen = false;
				for (const item of data) {
					const l = lineLengthMm(item);
					if (l !== null) {
						totalMm += l;
						hasLen = true;
					}
				}
				return withRes({
					category: "change",
					label: `Zīmē ${data.length} ${countWord(data.length, words.one, words.many)}`,
					where: "Revit",
					isChange: true,
					...(hasLen ? { detail: `kopā ${(totalMm / 1000).toFixed(1)} m` } : {}),
				});
			}
			const first = (data?.[0] && typeof data[0] === "object" ? (data[0] as Record<string, unknown>) : obj) ?? null;
			const cat = (first && typeof first.category === "string" ? first.category : "") || strArg(obj, inputText, "category");
			const words = LINE_CATEGORY[cat] ?? { one: "elementu", many: "elementus" };
			const lenMm = lineLengthMm(first);
			const lenStr = lenMm !== null ? `${(lenMm / 1000).toFixed(1)} m` : "";
			const thick = first && typeof first.thickness === "number" && first.thickness > 0 ? `${first.thickness} mm` : "";
			return withRes({
				category: "change",
				label: `Zīmē ${words.one}${lenStr ? ` · ${lenStr}` : ""}`,
				where: "Revit",
				isChange: true,
				...(thick ? { detail: thick } : {}),
			});
		}
		case "create_point_based_element": {
			const data = arrArg(obj, "data");
			if (data && data.length > 1) {
				const names = data.map((x) => (x && typeof x === "object" && typeof (x as { name?: unknown }).name === "string" ? (x as { name: string }).name.trim() : ""));
				const label = pluralPointLabel(data.length, names);
				return withRes({ category: "change", label, where: "Revit", isChange: true });
			}
			const first = (data?.[0] && typeof data[0] === "object" ? (data[0] as Record<string, unknown>) : obj) ?? null;
			const elemName = (first && typeof first.name === "string" ? first.name.trim() : "") || strArg(obj, inputText, "name");
			const w = first && typeof first.width === "number" ? first.width : numArg(obj, inputText, "width");
			const h = first && typeof first.height === "number" ? first.height : numArg(obj, inputText, "height");
			const dims = w !== undefined && h !== undefined && w > 0 && h > 0 ? `${w} × ${h}` : "";
			return withRes({
				category: "change",
				label: `Ievieto ${elemName || "elementu"}${dims ? ` · ${dims}` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "create_room": {
			const data = arrArg(obj, "data");
			if (data && data.length > 1) {
				return withRes({
					category: "change",
					label: `Veido ${data.length} ${countWord(data.length, "telpu", "telpas")}`,
					where: "Revit",
					isChange: true,
				});
			}
			const first = (data?.[0] && typeof data[0] === "object" ? (data[0] as Record<string, unknown>) : obj) ?? null;
			const num = (first && typeof first.number === "string" ? first.number.trim() : "") || strArg(obj, inputText, "number");
			const roomName = (first && typeof first.name === "string" ? first.name.trim() : "") || strArg(obj, inputText, "name");
			const title = [num, roomName].filter(Boolean).join(" ");
			return withRes({
				category: "change",
				label: title ? `Veido telpu ${title}` : "Veido telpu",
				where: "Revit",
				isChange: true,
			});
		}
		case "change_element_type": {
			const ids = arrArg(obj, "elementIds");
			const count = ids?.length ?? 0;
			const resType =
				(typeof resObj?.typeName === "string" && resObj.typeName) ||
				(typeof resObj?.type === "string" && resObj.type) ||
				(typeof resObj?.newTypeName === "string" && resObj.newTypeName) ||
				(typeof resObj?.targetType === "string" && resObj.targetType) ||
				strArg(obj, inputText, "typeName");
			return withRes({
				category: "change",
				label: `${count ? `Maina tipu ${count} ${countWord(count, "elementam", "elementiem")}` : "Maina elementa tipu"}${resType ? ` → ${resType}` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "revit_set_parameter":
		case "set_parameter": {
			const param = strArg(obj, inputText, "parameter");
			const items = arrArg(obj, "items");
			const count = items?.length;
			return withRes({
				category: "change",
				label: `Raksta parametru${param ? ` «${param}»` : ""}${count !== undefined ? ` (${count} ${countWord(count, "elements", "elementi")})` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "delete_element": {
			const ids = arrArg(obj, "elementIds");
			const count = ids?.length;
			return withRes({
				category: "change",
				label: count !== undefined ? `Dzēš ${count} ${countWord(count, "elementu", "elementus")}` : "Dzēš elementus",
				where: "Revit",
				isChange: true,
			});
		}
		case "duplicate_type": {
			const items = arrArg(obj, "items");
			const first = items?.[0] && typeof items[0] === "object" ? (items[0] as Record<string, unknown>) : null;
			const newName = (first && typeof first.newName === "string" ? first.newName.trim() : "") || strArg(obj, inputText, "newName");
			return withRes({
				category: "change",
				label: items && items.length > 1 ? `Dublē ${items.length} tipus${newName ? ` (${newName}…)` : ""}` : `Dublē tipu${newName ? `: ${newName}` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "revit_read_parameters":
		case "read_parameters": {
			const cat = strArg(obj, inputText, "category");
			const params = arrArg(obj, "parameters")?.filter((x): x is string => typeof x === "string");
			const ids = arrArg(obj, "elementIds");
			const scope = cat || (ids?.length ? `${ids.length} el.` : "");
			const pList = params?.length ? `${params.slice(0, 4).join(", ")}${params.length > 4 ? ` +${params.length - 4}` : ""}` : "";
			return withRes({
				category: "read",
				label: `Nolasa parametrus${scope ? ` (${scope})` : ""}${pList ? `: ${pList}` : ""}`,
				where: "Revit",
			});
		}
		case "get_available_family_types": {
			const cats = arrArg(obj, "categoryList")?.filter((x): x is string => typeof x === "string");
			const filter = strArg(obj, inputText, "familyNameFilter");
			const catStr = cats?.length ? cats.map((c) => c.replace(/^OST_/, "")).slice(0, 4).join(", ") + (cats.length > 4 ? ` +${cats.length - 4}` : "") : "";
			return withRes({
				category: "read",
				label: `Skatās pieejamos tipus${catStr ? `: ${catStr}` : ""}${filter ? ` (${filter})` : ""}`,
				where: "Revit",
			});
		}
		case "revit_list_views":
		case "list_views": {
			const kind = strArg(obj, inputText, "kind");
			const q = strArg(obj, inputText, "nameContains");
			return withRes({
				category: "read",
				label: `Skatās Revit skatus${kind && kind !== "all" ? ` (${kind})` : ""}${q ? ` · «${q}»` : ""}`,
				where: "Revit",
			});
		}
		case "revit_open_view":
		case "open_view": {
			const viewName =
				strArg(obj, inputText, "name") ||
				(typeof resObj?.requested === "string" ? resObj.requested : "") ||
				(typeof resObj?.name === "string" ? resObj.name : "") ||
				strArg(obj, inputText, "viewId");
			const model = strArg(obj, inputText, "model");
			return withRes({
				category: "read",
				label: `Atver skatu${viewName ? `: ${viewName}` : ""}${model ? ` (${model})` : ""}`,
				where: "Revit",
			});
		}
		case "revit_export_pdf": {
			const viewIds = arrArg(obj, "viewIds");
			const name = strArg(obj, inputText, "name");
			const files = arrArg(resObj, "files");
			const fileLabel = files?.[0] ? basenameOf(String(files[0])) : name;
			return withRes({
				category: "change",
				label: `Eksportē PDF${viewIds?.length ? ` (${viewIds.length} ${countWord(viewIds.length, "skats", "skati")})` : ""}${fileLabel ? `: ${fileLabel}` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "load_family": {
			const path = strArg(obj, inputText, "path");
			const fam =
				(typeof resObj?.familyName === "string" && resObj.familyName) ||
				(typeof resObj?.family === "string" && resObj.family) ||
				(typeof resObj?.name === "string" && resObj.name) ||
				(path ? basenameOf(path) : "");
			const cat =
				(typeof resObj?.category === "string" && resObj.category) ||
				(typeof resObj?.categoryName === "string" && resObj.categoryName) ||
				"";
			const typesCount = Array.isArray(resObj?.types) ? resObj.types.length : typeof resObj?.typeCount === "number" ? resObj.typeCount : undefined;
			return withRes({
				category: "change",
				label: `Ielādē saimi${fam ? `: ${fam}` : ""}${cat ? ` (${cat})` : ""}${typesCount !== undefined ? ` · ${typesCount} ${countWord(typesCount, "tips", "tipi")}` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "find_family_files": {
			const query = strArg(obj, inputText, "query");
			const cat = strArg(obj, inputText, "category");
			return withRes({
				category: "search",
				label: `Meklē saimes${query ? `: «${oneLine(query, 60)}»` : ""}${cat ? ` (${cat})` : ""}`,
				where: "Bibliotēka",
			});
		}
		case "revit_family_inspect":
		case "revit_family_edit": {
			const isEdit = b === "revit_family_edit";
			const intent = strArg(obj, inputText, "intent") || strArg(obj, inputText, "summary");
			const fam = strArg(obj, inputText, "familyName") || strArg(obj, inputText, "outputName") || (strArg(obj, inputText, "path") ? basenameOf(strArg(obj, inputText, "path")) : "") || strArg(obj, inputText, "template");
			const src = strArg(obj, inputText, "source");
			return withRes({
				category: isEdit ? "change" : "read",
				label: intent ? oneLine(intent, 120) : `${isEdit ? "Maina saimi" : "Skatās saimi"}${fam ? `: ${fam}` : ""}${src ? ` (${src})` : ""}`,
				where: "Revit",
				isChange: isEdit,
			});
		}
		case "list_revit_instances":
			return withRes({ category: "session", label: "Skatās Revit sesijas", where: "Revit" });
		case "select_revit_instance": {
			const pid = numArg(obj, inputText, "pid");
			const model = strArg(obj, inputText, "model");
			return withRes({
				category: "session",
				label: `Izvēlas Revit sesiju${pid !== undefined ? ` (pid ${pid})` : model ? ` (${model})` : ""}`,
				where: "Revit",
			});
		}
		case "open_document": {
			const path = strArg(obj, inputText, "path");
			return withRes({
				category: "session",
				label: `Atver Revit modeli${path ? `: ${basenameOf(path)}` : ""}`,
				where: "Revit",
			});
		}
		case "save_document": {
			const target = strArg(obj, inputText, "target");
			const sync = obj?.syncWithCentral === true;
			return withRes({
				category: "session",
				label: `${sync ? "Sinhronizē Revit modeli" : "Saglabā Revit modeli"}${target && target !== "active" ? `: ${target}` : ""}`,
				where: "Revit",
				isChange: true,
			});
		}
		case "revit_save_copy":
			return withRes({ category: "session", label: "Saglabā darba kopiju", where: "Revit", isChange: true });
		case "revit_list_models":
		case "list_models":
			return withRes({ category: "session", label: "Skatās atvērtos modeļus", where: "Revit" });
		case "view_page": {
			const id = strArg(obj, inputText, "sourceId");
			const page = numArg(obj, inputText, "page") ?? 1;
			const src = id ? (resolveSource?.(id) ?? id) : "";
			const hasRegion = obj && typeof obj.region === "object" && obj.region !== null;
			return withRes({
				category: "read",
				label: `Skata lapu${src ? `: ${src}` : ""} · lpp. ${page}${hasRegion ? " (tuvinājums)" : ""}`,
				where: "Avoti",
			});
		}
		case "view_image": {
			const path = strArg(obj, inputText, "path");
			const page = numArg(obj, inputText, "page");
			return withRes({
				category: "read",
				label: `Skatās attēlu${path ? `: ${basenameOf(path)}` : ""}${page ? ` · lpp. ${page}` : ""}`,
				where: "Faili",
			});
		}
		case "convert_file": {
			const path = strArg(obj, inputText, "path");
			const to = strArg(obj, inputText, "to");
			return withRes({
				category: "change",
				label: `Pārveido failu${path ? `: ${basenameOf(path)}` : ""}${to ? ` → ${to}` : ""}`,
				where: "Faili",
				isChange: true,
			});
		}
		case "read_source": {
			const id = strArg(obj, inputText, "id");
			const pages = strArg(obj, inputText, "pages");
			const src = id ? (resolveSource?.(id) ?? id) : "";
			return withRes({
				category: "read",
				label: `Lasa avotu${src ? `: ${src}` : ""}${pages ? ` · lpp. ${pages}` : ""}`,
				where: "Avoti",
			});
		}
		case "search_sources": {
			const q = strArg(obj, inputText, "q");
			return withRes({
				category: "search",
				label: `Meklē avotos${q ? `: «${oneLine(q, 60)}»` : ""}`,
				where: "Avoti",
			});
		}
		case "Bash":
		case "PowerShell":
		case "run_command": {
			const desc = strArg(obj, inputText, "description") || strArg(obj, inputText, "intent") || strArg(obj, inputText, "summary");
			return withRes({
				category: "analyze",
				label: desc ? oneLine(desc, 120) : "Palaiž skriptu",
				where: "Terminālis",
			});
		}
		case "Read":
		case "read_file": {
			const path = strArg(obj, inputText, "file_path") || strArg(obj, inputText, "path");
			if (path && isToolResultsPath(path)) {
				return withRes({
					category: "internal",
					label: `Lasa rīka atbildi: ${basenameOf(path)}`,
					isInternal: true,
				});
			}
			return withRes({
				category: "read",
				label: `Lasa failu${path ? `: ${basenameOf(path)}` : ""}`,
				where: "Faili",
			});
		}
		case "Write":
		case "write_file": {
			const path = strArg(obj, inputText, "file_path") || strArg(obj, inputText, "path");
			return withRes({
				category: "change",
				label: `Raksta failu${path ? `: ${basenameOf(path)}` : ""}`,
				where: "Faili",
				isChange: true,
			});
		}
		case "Edit":
		case "edit_file": {
			const path = strArg(obj, inputText, "file_path") || strArg(obj, inputText, "path");
			return withRes({
				category: "change",
				label: `Labo failu${path ? `: ${basenameOf(path)}` : ""}`,
				where: "Faili",
				isChange: true,
			});
		}
		case "move_file":
		case "copy_file": {
			const to = strArg(obj, inputText, "to");
			const verb = b === "move_file" ? "Pārvieto failu" : "Kopē failu";
			return withRes({
				category: "change",
				label: `${verb}${to ? `: ${basenameOf(to)}` : ""}`,
				where: "Faili",
				isChange: true,
			});
		}
		case "list_dir": {
			const p = strArg(obj, inputText, "path");
			return withRes({
				category: "read",
				label: `Skatās mapi${p && p !== "." ? `: ${basenameOf(p)}` : ""}`,
				where: "Faili",
			});
		}
		case "find_files":
		case "Glob":
		case "Grep": {
			const pat = strArg(obj, inputText, "name") || strArg(obj, inputText, "pattern") || strArg(obj, inputText, "text");
			return withRes({
				category: "search",
				label: `Meklē failos${pat ? `: «${oneLine(pat, 50)}»` : ""}`,
				where: "Faili",
			});
		}
		case "web_search":
		case "WebSearch": {
			const q = strArg(obj, inputText, "query");
			return withRes({ category: "search", label: `Meklē tīmeklī${q ? `: «${oneLine(q, 60)}»` : ""}`, where: "Tīmeklis" });
		}
		case "web_fetch":
		case "WebFetch": {
			const u = strArg(obj, inputText, "url");
			let host = u;
			try {
				if (u) host = new URL(u).hostname;
			} catch {
				// keep raw short
			}
			return withRes({ category: "read", label: `Lasa tīmekļa lapu${host ? `: ${oneLine(host, 60)}` : ""}`, where: "Tīmeklis" });
		}
		case "set_fact": {
			const label = strArg(obj, inputText, "label") || strArg(obj, inputText, "key");
			const val = strArg(obj, inputText, "value");
			return withRes({
				category: "change",
				label: `Iesaka faktu${label ? `: ${label}` : ""}${val ? ` = ${oneLine(val, 45)}` : ""}`,
				where: "Projekts",
				isChange: true,
			});
		}
		case "add_requirement": {
			const text = strArg(obj, inputText, "text");
			return withRes({
				category: "change",
				label: `Pievieno prasību${text ? `: ${oneLine(text, 70)}` : ""}`,
				where: "Prasības",
				isChange: true,
			});
		}
		case "expert_add": {
			const dala = strArg(obj, inputText, "dala");
			const quote = strArg(obj, inputText, "quote");
			return withRes({
				category: "change",
				label: `Pievieno ekspertīzes piezīmi${dala ? ` (${dala})` : ""}${quote ? `: ${oneLine(quote, 50)}` : ""}`,
				where: "Ekspertīze",
				isChange: true,
			});
		}
		case "write_note": {
			const title = strArg(obj, inputText, "title");
			return withRes({
				category: "change",
				label: `Raksta atmiņā${title ? `: ${oneLine(title, 60)}` : ""}`,
				where: "Atmiņa",
				isChange: true,
			});
		}
		case "create_task": {
			const title = strArg(obj, inputText, "title");
			return withRes({
				category: "change",
				label: `Pievieno uzdevumu${title ? `: ${oneLine(title, 60)}` : ""}`,
				where: "Grafiks",
				isChange: true,
			});
		}
		case "run_check": {
			const checkId = strArg(obj, inputText, "checkId");
			return withRes({
				category: "check",
				label: `Palaiž pārbaudi${checkId ? `: ${checkId}` : ""}`,
				where: "Pārbaudes",
			});
		}
		case "send_message": {
			const to = strArg(obj, inputText, "to") || extractTargetAgent(b, inputText) || "";
			const title = strArg(obj, inputText, "title");
			return withRes({
				category: "team",
				label: `Sūta ziņu${to ? ` → ${to}` : ""}${title ? `: ${oneLine(title, 50)}` : ""}`,
				where: "Komanda",
			});
		}
		case "assign_task": {
			const to = strArg(obj, inputText, "to") || extractTargetAgent(b, inputText) || "";
			const title = strArg(obj, inputText, "title");
			return withRes({
				category: "team",
				label: `Dod uzdevumu${to ? ` → ${to}` : ""}${title ? `: ${oneLine(title, 50)}` : ""}`,
				where: "Komanda",
			});
		}
		case "report_answer": {
			const status = strArg(obj, inputText, "status");
			return withRes({
				category: "team",
				label: `Nosūta atbildi uz uzdevumu${status ? ` (${status})` : ""}`,
				where: "Komanda",
			});
		}
		case "close_topic": {
			const outcome = strArg(obj, inputText, "outcome");
			return withRes({
				category: "team",
				label: `Slēdz tematu${outcome ? ` (${outcome})` : ""}`,
				where: "Komanda",
			});
		}
		case "escalate": {
			const title = strArg(obj, inputText, "title");
			return withRes({
				category: "team",
				label: `Nodod lēmumu lietotājam${title ? `: ${oneLine(title, 50)}` : ""}`,
				where: "Komanda",
			});
		}
		case "delegate":
		case "run_subagent": {
			const target = extractTargetAgent(b, inputText) || strArg(obj, inputText, "label");
			const task = strArg(obj, inputText, "task") || strArg(obj, inputText, "prompt");
			return withRes({
				category: "team",
				label: `${b === "delegate" ? "Dod darbu speciālistam" : "Palaiž palīgu"}${target ? `: ${target}` : ""}${task ? ` · ${oneLine(task, 50)}` : ""}`,
				where: "Komanda",
			});
		}
		case "app_change":
		case "app_confirm": {
			const c = strArg(obj, inputText, "call");
			return withRes({
				category: "change",
				label: `${b === "app_confirm" ? "Apstiprina lietotnē" : "Maina lietotnē"}${c ? `: ${c}` : ""}`,
				where: "Lietotne",
				isChange: true,
			});
		}
		case "update_plan":
			return withRes({ category: "check", label: "Atjauno plānu", where: "Plāns" });
		case "read_skill": {
			const skill = strArg(obj, inputText, "name");
			return withRes({ category: "read", label: `Ielādē instrukcijas${skill ? `: ${skill}` : ""}`, where: "Prasmes" });
		}
		case "report_app_issue": {
			const title = strArg(obj, inputText, "title");
			return withRes({ category: "change", label: `Ziņo par lietotnes problēmu${title ? `: ${oneLine(title, 55)}` : ""}`, where: "Lietotne", isChange: true });
		}
	}

	if (REVIT_LABELS[b]) {
		const info = REVIT_LABELS[b]!;
		return withRes({ category: info.category, label: info.label, where: "Revit", isChange: info.isChange });
	}

	const own = TOOLS[b];
	if (own) {
		const mapped = mapActKind(own.kind, b);
		const target = strArg(obj, inputText, "title") || strArg(obj, inputText, "name") || strArg(obj, inputText, "q");
		return withRes({
			category: mapped.category,
			label: target ? `${own.words}: ${oneLine(target, 55)}` : own.words,
			...(mapped.where ? { where: mapped.where } : {}),
			...(mapped.isChange ? { isChange: true } : {}),
		});
	}

	return withRes({
		category: "analyze",
		label: b,
	});
}

function pluralPointLabel(total: number, names: string[]): string {
	const clean = names.filter(Boolean);
	if (clean.length > 0) {
		if (clean.every((n) => /window|logs|log/i.test(n))) return `Ievieto ${total} ${countWord(total, "logu", "logus")}`;
		if (clean.every((n) => /door|durv/i.test(n))) return `Ievieto ${total} durvis`;
		if (clean.every((n) => /column|kolonn/i.test(n))) return `Ievieto ${total} ${countWord(total, "kolonnu", "kolonnas")}`;
		const first = clean[0]!;
		if (clean.every((n) => n === first)) return `Ievieto ${total} × ${first}`;
	}
	return `Ievieto ${total} ${countWord(total, "elementu", "elementus")}`;
}

// ---- Error classification ----

function translateChinese(text: string): string {
	return text
		.replace(/代码执行超时/g, "Koda izpildes taimauts")
		.replace(/操作超时/g, "Operācijas taimauts")
		.replace(/代码编译错误/g, "Koda kompilācijas kļūda")
		.replace(/执行失败/g, "Izpilde neizdevās");
}

function firstMeaningfulLine(text: string, max = 140): string {
	for (const line of text.split(/\r?\n/)) {
		const t = line.trim();
		if (t) return oneLine(t, max);
	}
	return "";
}

function lastMeaningfulErrorLine(text: string, max = 140): string {
	const lines = text
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);
	for (let i = lines.length - 1; i >= 0; i--) {
		const l = lines[i]!;
		// Skip bare exit-code wrapper lines when an earlier descriptive error line exists
		if (/^(?:exit code|exited with code|process exited with code)\s*:?\s*\d+\.?$/i.test(l) && i > 0) continue;
		// Skip PowerShell caret / position decorations like "+ ~~~" or "CategoryInfo" noise if there's something clearer
		if (/^\+\s*~+$/.test(l) && i > 0) continue;
		return oneLine(l, max);
	}
	return lines.length ? oneLine(lines[lines.length - 1]!, max) : "";
}

const SILENT_FAILURE_RE =
	/操作超时|代码执行超时|代码编译错误|执行失败|\btimed?\s+out\b|\bTimeoutError\b|Code execution failed:|Create [\w-]+ failed:|delete element failed:|get available family types failed:|open_document failed:|save_document failed:|\d+ Revit sessions are running\.\s*Call select_revit_instance first|Revit izmaiņa NAV izpildīta|Rīks .+ nav atļauts|No such tool available|AbortError:\s*Stream closed|MCP connection closed|Lietotājs šo partiju noraidīja|nav šī projekta darba kopija|nav darba kopija|\bENOENT\b|Faila nav:|nezināms ceļš|šobrīd maina/i;

export function classifyError(toolName: string, resultText?: string, ok?: boolean): ClassifiedError | null {
	const raw = unwrapMcpText(resultText ?? "").trim();
	if (ok !== false && (!raw || !SILENT_FAILURE_RE.test(raw))) return null;

	const text = translateChinese(raw);
	const b = baseName(toolName);

	// 1. Bug (blue): Math.Round / 'Round' does not exist in the namespace 'Math' compile error
	if (
		/'Round'\s+does not exist in the namespace\s+'Math'|'Math'\s+does not contain a definition for\s+'Round'|does not contain a definition for 'Round'|(?<!System\.)\bMath\.Round\b/i.test(
			text,
		)
	) {
		return {
			severity: "bug",
			title: "Lietotnes kļūda: Math.Round bez System. prefix",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}

	// 2. Rule (grey): safety guard refusals
	if (
		/nedrīkst pārslēgt|nedrīkst saglabāt|nedrīkst aizvērt|nedrīkst vadīt Revit|Delete nav atļauts|nav atļauts.*Delete|revit_save_copy nav atļauts|nedrīkst strādāt ar failiem|Projekta \(biroja\) mapē app neraksta nekad|nav atļauts \(līmenis: nekad\)|nedrīkst startēt vai apturēt pašu lietotni|open_document ar detach nav atļauts|open_document centrālajam failam pašam nav atļauts|Synchronize with Central aģentam nav atļauts|save_document ar saveAsPath.*nav atļauts|lietotāja atvērtajā modelī nav atļauts|nav atļauts sūtīt ziņas/i.test(
			text,
		)
	) {
		let title = "Drošības noteikuma ierobežojums";
		if (/nedrīkst vadīt Revit/i.test(text)) title = "Noteikums: Revit nedrīkst vadīt ar komandrindu";
		else if (/nedrīkst strādāt ar failiem/i.test(text)) title = "Noteikums: C# kodā nedrīkst strādāt ar failiem vai procesiem";
		else if (/nedrīkst pārslēgt|nedrīkst saglabāt|nedrīkst aizvērt/i.test(text)) title = "Noteikums: C# kodā nedrīkst pārslēgt vai saglabāt dokumentu";
		else if (/revit_save_copy nav atļauts/i.test(text)) title = "Noteikums: darba kopiju nevar veidot atvērtā modeļa režīmā";
		else if (/Delete nav atļauts|nav atļauts.*Delete/i.test(text)) title = "Noteikums: elementu dzēšana nav atļauta";
		else if (/biroja\) mapē app neraksta nekad/i.test(text)) title = "Noteikums: biroja projekta mapē rakstīt aizliegts";
		else if (/nav atļauts/i.test(text)) title = firstMeaningfulLine(text, 120) || title;
		return {
			severity: "rule",
			title,
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}

	// 3. Error (red): not working copy, missing file, user declined
	if (/Lietotājs šo partiju noraidīja/i.test(text)) {
		return {
			severity: "error",
			title: "Lietotājs noraidīja partiju",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}
	if (/nav šī projekta darba kopija|nav darba kopija|tikai darba kopijā|cita projekta darba kopija/i.test(text)) {
		return {
			severity: "error",
			title: "Atvērtais modelis nav šī projekta darba kopija",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}
	if (/\bENOENT\b|Faila nav:|Mapes nav:|nezināms ceļš|no such file or directory|cannot find the path|Tas nav fails:/i.test(text)) {
		return {
			severity: "error",
			title: "Fails vai mape nav atrasta",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}

	// 4. Warn (amber): multiple Revit sessions, timeout, C# compile error, Python/Bash exit error, Revit locked by another agent
	if (/Call select_revit_instance first|Darbojas \d+ Revit sesijas/i.test(text)) {
		return {
			severity: "warn",
			title: "Atvērtas vairākas Revit sesijas — jāizvēlas sesija",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}
	if (/šobrīd maina\s+/i.test(text)) {
		return {
			severity: "warn",
			title: firstMeaningfulLine(text, 120) || "Modeli šobrīd maina cits aģents",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}
	if (/Koda izpildes taimauts|Operācijas taimauts|\btimed?\s*out\b|\bTimeoutError\b/i.test(text)) {
		return {
			severity: "warn",
			title: /Koda izpildes taimauts|Operācijas taimauts/i.test(text) ? "Revit darbības taimauts" : "Darbības taimauts",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}
	if (/Koda kompilācijas kļūda|\berror CS\d+|\bCompilation failed/i.test(text)) {
		return {
			severity: "warn",
			title: "C# koda kompilācijas kļūda",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}
	if (b === "Bash" || b === "PowerShell" || b === "run_command" || /\bTraceback\b|\bSyntaxError\b|\bExit code\b|exited with code/i.test(text)) {
		const line = lastMeaningfulErrorLine(text, 140);
		return {
			severity: "warn",
			title: line ? `Skripta kļūda: ${line}` : "Skripta izpilde neizdevās",
			detail: text.length > line.length ? oneLine(text, 260) : undefined,
		};
	}

	// 5. Info (muted): unavailable tool, closed stream/MCP, size/step limits
	if (/No such tool available/i.test(text)) {
		return { severity: "info", title: "Rīks šajā vidē nav pieejams", detail: firstMeaningfulLine(text, 200) || undefined };
	}
	if (/AbortError:\s*Stream closed/i.test(text)) {
		return { severity: "info", title: "Savienojums tika pārtraukts (Stream closed)", detail: firstMeaningfulLine(text, 200) || undefined };
	}
	if (/MCP connection closed/i.test(text)) {
		return { severity: "info", title: "MCP savienojums tika aizvērts", detail: firstMeaningfulLine(text, 200) || undefined };
	}
	if (/Sasniegts soļu limits|max_tokens|apgriezts|exceeds maximum|too large|pārsniedz/i.test(text)) {
		return { severity: "info", title: firstMeaningfulLine(text, 120) || "Sasniegts lieluma vai soļu limits", detail: firstMeaningfulLine(text, 220) || undefined };
	}

	// 6. Generic execution failure (e.g. silent Chinese 执行失败 or ok === false)
	if (/Izpilde neizdevās|Code execution failed:/i.test(text)) {
		return {
			severity: "warn",
			title: "Revit koda izpilde neizdevās",
			detail: firstMeaningfulLine(text, 220) || undefined,
		};
	}

	return {
		severity: "warn",
		title: firstMeaningfulLine(text, 120) || "Darbība neizdevās",
		detail: text.length > 120 ? oneLine(text, 240) : undefined,
	};
}

// ---- Open-model notice deduplication ----

const OPEN_MODEL_NOTICE_RE = /^\[lietotne\]\s*Aģents strādā atvērtajā modelī\s*(?:«([^»]+)»|<([^>]+)>|([^\n.(]+))[^\n]*$/i;

export type TextOrModelPart = { kind: "text"; text: string } | { kind: "model-switch"; model: string; text: string };

/** Splits out `[Lietotne] Aģents strādā atvērtajā modelī <...>` boilerplate lines from prose. */
export function splitOpenModelNotices(text: string): TextOrModelPart[] {
	if (!/strādā atvērtajā modelī/i.test(text)) return text.trim() ? [{ kind: "text", text }] : [];
	const parts: TextOrModelPart[] = [];
	let buf: string[] = [];
	const flush = () => {
		const joined = buf.join("\n").trim();
		if (joined) parts.push({ kind: "text", text: joined });
		buf = [];
	};
	for (const line of text.split(/\r?\n/)) {
		const m = OPEN_MODEL_NOTICE_RE.exec(line.trim());
		if (m) {
			flush();
			const model = (m[1] ?? m[2] ?? m[3] ?? "").trim();
			parts.push({ kind: "model-switch", model: model || "Atvērtais modelis", text: line.trim() });
		} else {
			buf.push(line);
		}
	}
	flush();
	return parts;
}

// ---- Batch description for Confirm cards ----

export function describeBatch(
	tool: string,
	batchText: string,
	resolveSource?: (id: string) => string | null,
): { summary: string; items: { tool: string; desc: ActionDesc }[] } {
	try {
		const parsed = JSON.parse(batchText) as unknown;
		if (Array.isArray(parsed) && parsed.length > 0) {
			const items = parsed.map((entry) => {
				const t = entry && typeof entry === "object" && typeof (entry as { tool?: unknown }).tool === "string" ? (entry as { tool: string }).tool : tool;
				const args = entry && typeof entry === "object" ? (entry as { args?: unknown }).args : undefined;
				const desc = describeAction(t, args !== undefined ? JSON.stringify(args) : undefined, undefined, resolveSource);
				return { tool: t, desc };
			});
			if (items.length === 1) return { summary: items[0]!.desc.label, items };
			const labels = [...new Set(items.map((x) => x.desc.label))];
			const summary = labels.length === 1 ? `${items.length} × ${labels[0]}` : `${items.length} darbības: ${labels.slice(0, 2).join(", ")}${labels.length > 2 ? "…" : ""}`;
			return { summary, items };
		}
	} catch {
		// fall back to single action description
	}
	const desc = describeAction(tool, batchText, undefined, resolveSource);
	return { summary: desc.label, items: [{ tool, desc }] };
}

// ---- buildWorkItems pipeline ----

const BOOKKEEPING_KINDS: ReadonlySet<LogEntry["kind"]> = new Set(["usage", "system", "prompt", "run"]);

function parsePlanCall(e: LogEntry, result?: LogEntry): Extract<WorkItem, { kind: "plan" }> {
	const obj = tryJson(e.text);
	const rawSteps = arrArg(obj, "steps") ?? [];
	const steps: { text: string; state: "todo" | "doing" | "done" | "blocked" }[] = [];
	for (const s of rawSteps) {
		if (!s || typeof s !== "object") continue;
		const text = typeof (s as { text?: unknown }).text === "string" ? (s as { text: string }).text.trim() : "";
		const st = (s as { state?: unknown }).state;
		const state = st === "doing" || st === "done" || st === "blocked" ? st : "todo";
		if (text) steps.push({ text, state });
	}
	const done = steps.filter((s) => s.state === "done").length;
	const doing = steps.find((s) => s.state === "doing")?.text;
	const next = steps.find((s) => s.state === "todo")?.text;
	const blocked = steps.find((s) => s.state === "blocked")?.text;
	return {
		kind: "plan",
		key: `plan:${e.n}`,
		at: e.at,
		done,
		total: steps.length,
		...(doing ? { doing } : {}),
		...(next ? { next } : {}),
		...(blocked ? { blocked } : {}),
		steps,
		running: !result,
		rawInput: e.text,
		rawResult: result?.text,
	};
}

function buildFlatWorkItems(entries: readonly LogEntry[], opts: BuildWorkItemsOpts, openModelTracker: { last: string | null }): WorkItem[] {
	const consumed = new Set<number>();
	const items: WorkItem[] = [];

	for (let i = 0; i < entries.length; i++) {
		const e = entries[i]!;
		if (consumed.has(e.n)) continue;
		if (BOOKKEEPING_KINDS.has(e.kind)) continue;
		if (e.kind === "note" && /^turn \d+$/i.test(e.title.trim())) continue;
		if (e.kind === "lane") continue; // lane start/end meta handled on the lane-group

		if (e.kind === "thinking") {
			const text = (e.text ?? "").trim();
			if (!text && !e.open) continue;
			const clean = text.replace(/[*_`#]+/g, "");
			const preview = oneLine(clean.split(/\r?\n/).find((l) => l.trim()) ?? "", 140) || "…";
			items.push({ kind: "thinking", key: `think:${e.n}`, at: e.at, text, preview, open: e.open });
			continue;
		}

		if (e.kind === "text") {
			const raw = e.text ?? "";
			if (!raw.trim() && !e.open) continue;
			const segments = splitOpenModelNotices(raw);
			segments.forEach((seg, si) => {
				if (seg.kind === "model-switch") {
					if (seg.model !== openModelTracker.last) {
						openModelTracker.last = seg.model;
						items.push({ kind: "model-switch", key: `ms:${e.n}:${si}`, at: e.at, model: seg.model, text: seg.text });
					}
					return;
				}
				const handoffParts = splitHandoffs(seg.text);
				const handoffs = handoffParts
					.filter((p): p is Extract<typeof p, { kind: "handoff" }> => p.kind === "handoff")
					.map((p) => ({ what: p.what, text: p.text, msg: p.msg }));
				const prose = handoffParts
					.filter((p): p is Extract<typeof p, { kind: "text" }> => p.kind === "text")
					.map((p) => p.text)
					.join("\n")
					.trim();
				if (prose || handoffs.length > 0 || e.open) {
					items.push({
						kind: "text",
						key: `txt:${e.n}:${si}`,
						at: e.at,
						text: prose,
						open: e.open,
						...(handoffs.length > 0 ? { handoffs } : {}),
					});
				}
			});
			continue;
		}

		if (e.kind === "confirm") {
			const batch = e.text ?? "";
			const { summary } = describeBatch(e.title, batch, opts.resolveSource);
			items.push({
				kind: "confirm",
				key: `cfm:${e.n}`,
				at: e.at,
				tool: e.title,
				batch,
				summary,
				entry: e,
			});
			continue;
		}

		if (e.kind === "error" || e.kind === "retry") {
			const rawText = e.text ?? e.title;
			const classified = classifyError("", rawText, false);
			items.push({
				kind: "error",
				key: `err:${e.n}`,
				at: e.at,
				severity: e.kind === "retry" ? "warn" : (classified?.severity ?? "error"),
				title: e.kind === "retry" ? `Atkārto savienojumu: ${e.title}` : (classified?.title ?? e.title),
				detail: classified?.detail ?? (e.text !== e.title ? e.text : undefined),
				entry: e,
			});
			continue;
		}

		if (e.kind === "check") {
			const isRunning = /lasa atbildi|Labo pēc pārbaudes/i.test(e.title);
			const hasIssues = /problēm|nevar|nav skaidra/i.test(e.title);
			items.push({
				kind: "action",
				key: `chk:${e.n}`,
				at: e.at,
				toolName: "check",
				category: "check",
				label: e.title,
				where: "Pārbaudes",
				running: isRunning,
				ok: isRunning ? undefined : !hasIssues,
				...(e.text ? { detail: oneLine(e.text, 120) } : {}),
				calls: [{ call: e }],
			});
			continue;
		}

		if (e.kind === "compact") {
			const failed = /failed|neizdevās/i.test(e.title);
			const running = /^start:/i.test(e.title);
			if (failed) {
				items.push({
					kind: "error",
					key: `cmp:${e.n}`,
					at: e.at,
					severity: "warn",
					title: e.title,
					detail: e.text,
					entry: e,
				});
			} else {
				items.push({
					kind: "action",
					key: `cmp:${e.n}`,
					at: e.at,
					toolName: "compact",
					category: "session",
					label: e.title.replace(/^(start|done):\s*/i, "Sarunas saspiešana: "),
					where: "Sesija",
					running,
					ok: running ? undefined : true,
					calls: [{ call: e }],
				});
			}
			continue;
		}

		if (e.kind === "note") {
			if (e.title.startsWith("started by agent mail:")) {
				items.push({
					kind: "action",
					key: `note:${e.n}`,
					at: e.at,
					toolName: "mail",
					category: "team",
					label: e.title.replace(/^started by agent mail:\s*/i, "Saņemta ziņa: "),
					where: "Komanda",
					running: false,
					ok: true,
					calls: [{ call: e }],
				});
			} else {
				items.push({
					kind: "action",
					key: `note:${e.n}`,
					at: e.at,
					toolName: "note",
					category: "session",
					label: e.title,
					running: false,
					ok: true,
					calls: [{ call: e }],
				});
			}
			continue;
		}

		if (e.kind === "tool") {
			let result: LogEntry | undefined;
			if (e.id) {
				for (let j = i + 1; j < entries.length; j++) {
					const cand = entries[j]!;
					if (cand.kind === "result" && cand.id === e.id) {
						result = cand;
						consumed.add(cand.n);
						break;
					}
				}
			}
			const toolName = e.name ?? e.title;
			const base = baseName(toolName);

			if (base === "update_plan") {
				items.push(parsePlanCall(e, result));
				continue;
			}

			const desc = describeAction(toolName, e.text, result?.text, opts.resolveSource);
			const err = result ? classifyError(toolName, result.text, result.ok) : null;
			const failed = !!err && err.severity !== "info";

			// If an error occurred, adjust category/resultSummary cleanly while preserving isChange for styling/filters
			const item: Extract<WorkItem, { kind: "action" }> = {
				kind: "action",
				key: `act:${e.n}`,
				at: e.at,
				toolName,
				category: desc.category,
				label: desc.label,
				...(desc.where ? { where: desc.where } : {}),
				...(desc.detail ? { detail: desc.detail } : {}),
				...(desc.resultSummary ? { resultSummary: desc.resultSummary } : {}),
				...(desc.isInternal ? { isInternal: true } : {}),
				...(desc.isChange ? { isChange: true } : {}),
				running: !result,
				...(result ? { ok: !failed && result.ok !== false } : {}),
				...(result?.ms !== undefined ? { ms: result.ms } : {}),
				...(result?.chars !== undefined ? { chars: result.chars } : {}),
				...(err ? { error: err } : {}),
				calls: [{ call: e, ...(result ? { result } : {}) }],
			};
			items.push(item);
			continue;
		}

		if (e.kind === "result") {
			// Orphan result without a matching call
			const toolName = e.name ?? e.title;
			const err = classifyError(toolName, e.text, e.ok);
			if (err) {
				items.push({
					kind: "error",
					key: `res:${e.n}`,
					at: e.at,
					severity: err.severity,
					title: err.title,
					detail: err.detail,
					entry: e,
				});
			}
		}
	}

	// Filter internal tools unless showInternal === true (keep errors if not info)
	const filtered = opts.showInternal ? items : items.filter((it) => !(it.kind === "action" && it.isInternal && it.ok !== false && !it.error));

	// Fold fixed retries when foldRetries !== false
	const afterRetries = opts.foldRetries === false ? filtered : foldRetryItems(filtered);

	// Group consecutive batch actions when groupBatches !== false
	return opts.groupBatches === false ? afterRetries : groupBatchItems(afterRetries, opts.resolveSource);
}

function isActionFailure(item: Extract<WorkItem, { kind: "action" }>): boolean {
	if (item.running) return false;
	return item.ok === false || (item.error != null && item.error.severity !== "info");
}

function isActionSuccess(item: Extract<WorkItem, { kind: "action" }>): boolean {
	if (item.running) return false;
	return item.ok !== false && (!item.error || item.error.severity === "info");
}

function foldRetryItems(items: WorkItem[]): WorkItem[] {
	// Map from failed item index -> target successful item index
	const hide = new Set<number>();
	const absorbed = new Map<number, FailedAttempt[]>();

	for (let i = 0; i < items.length; i++) {
		const cur = items[i]!;
		if (cur.kind !== "action" || !isActionFailure(cur)) continue;
		const b = baseName(cur.toolName);
		let callsSeen = 0;
		for (let j = i + 1; j < items.length && callsSeen < 3; j++) {
			const cand = items[j]!;
			if (cand.kind !== "action") continue;
			callsSeen++;
			if (baseName(cand.toolName) === b && isActionSuccess(cand)) {
				hide.add(i);
				const list = absorbed.get(j) ?? [];
				for (const c of cur.calls) list.push({ call: c.call, result: c.result, error: cur.error });
				absorbed.set(j, list);
				break;
			}
		}
	}

	const out: WorkItem[] = [];
	for (let i = 0; i < items.length; i++) {
		if (hide.has(i)) continue;
		const item = items[i]!;
		const prevFails = absorbed.get(i);
		if (item.kind === "action" && prevFails?.length) {
			out.push({
				...item,
				retriesFixed: (item.retriesFixed ?? 0) + prevFails.length,
				failedAttempts: [...(item.failedAttempts ?? []), ...prevFails],
			});
		} else {
			out.push(item);
		}
	}
	return out;
}

const BATCH_GROUPABLE: ReadonlySet<string> = new Set([
	"create_line_based_element",
	"create_point_based_element",
	"create_room",
	"view_page",
	"read_source",
	"delete_element",
	"change_element_type",
	"revit_set_parameter",
	"set_parameter",
	"duplicate_type",
	"set_fact",
	"add_requirement",
	"expert_add",
	"Read",
	"read_file",
	"view_image",
]);

function formatPageRanges(pages: number[]): string {
	const sorted = [...new Set(pages)].sort((a, b) => a - b);
	if (!sorted.length) return "";
	const ranges: string[] = [];
	let start = sorted[0]!;
	let prev = sorted[0]!;
	for (let i = 1; i < sorted.length; i++) {
		const p = sorted[i]!;
		if (p === prev + 1) {
			prev = p;
		} else {
			ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
			start = p;
			prev = p;
		}
	}
	ranges.push(start === prev ? `${start}` : `${start}–${prev}`);
	return ranges.join(", ");
}

function canGroupTogether(a: Extract<WorkItem, { kind: "action" }>, b: Extract<WorkItem, { kind: "action" }>): boolean {
	const ba = baseName(a.toolName);
	const bb = baseName(b.toolName);
	if (ba !== bb || !BATCH_GROUPABLE.has(ba)) return false;
	if (isActionFailure(a) || isActionFailure(b)) return false;
	if (a.isInternal || b.isInternal) return false;
	if (ba === "view_page") {
		const sa = strArg(tryJson(a.calls[0]?.call.text), a.calls[0]?.call.text, "sourceId");
		const sb = strArg(tryJson(b.calls[0]?.call.text), b.calls[0]?.call.text, "sourceId");
		return !!sa && sa === sb;
	}
	if (ba === "read_source") {
		const sa = strArg(tryJson(a.calls[0]?.call.text), a.calls[0]?.call.text, "id");
		const sb = strArg(tryJson(b.calls[0]?.call.text), b.calls[0]?.call.text, "id");
		return !!sa && sa === sb;
	}
	if (ba === "revit_set_parameter" || ba === "set_parameter") {
		const pa = strArg(tryJson(a.calls[0]?.call.text), a.calls[0]?.call.text, "parameter");
		const pb = strArg(tryJson(b.calls[0]?.call.text), b.calls[0]?.call.text, "parameter");
		return !!pa && pa === pb;
	}
	return true;
}

function mergeActionGroup(group: Extract<WorkItem, { kind: "action" }>[], resolveSource?: (id: string) => string | null): Extract<WorkItem, { kind: "action" }> {
	if (group.length === 1) return group[0]!;
	const first = group[0]!;
	const b = baseName(first.toolName);
	const allCalls = group.flatMap((g) => g.calls);
	const allFails = group.flatMap((g) => g.failedAttempts ?? []);
	const retriesFixed = group.reduce((s, g) => s + (g.retriesFixed ?? 0), 0);
	const running = group.some((g) => g.running);
	const hasMs = group.every((g) => g.ms !== undefined);
	const totalMs = hasMs ? group.reduce((s, g) => s + (g.ms ?? 0), 0) : undefined;
	const totalChars = group.reduce((s, g) => s + (g.chars ?? 0), 0);

	let label = `${group.length} × ${first.label}`;
	let where = first.where;
	let detail: string | undefined;
	let count = group.length;

	if (b === "create_line_based_element") {
		let total = 0;
		const cats: string[] = [];
		let totalMm = 0;
		let hasLen = false;
		for (const g of group) {
			for (const c of g.calls) {
				const obj = tryJson(c.call.text);
				const data = arrArg(obj, "data");
				if (data?.length) {
					total += data.length;
					for (const item of data) {
						if (item && typeof item === "object" && typeof (item as { category?: unknown }).category === "string") {
							cats.push((item as { category: string }).category);
						}
						const l = lineLengthMm(item);
						if (l !== null) {
							totalMm += l;
							hasLen = true;
						}
					}
				} else {
					total += 1;
					const cat = strArg(obj, c.call.text, "category");
					if (cat) cats.push(cat);
				}
			}
		}
		count = total;
		const firstCat = cats[0] ?? "";
		const sameCat = firstCat && cats.every((c) => c === firstCat);
		const words = (sameCat ? LINE_CATEGORY[firstCat] : undefined) ?? { one: "elementu", many: "elementus" };
		label = `Zīmē ${total} ${countWord(total, words.one, words.many)}`;
		if (hasLen) detail = `kopā ${(totalMm / 1000).toFixed(1)} m`;
	} else if (b === "create_point_based_element") {
		let total = 0;
		const names: string[] = [];
		for (const g of group) {
			for (const c of g.calls) {
				const obj = tryJson(c.call.text);
				const data = arrArg(obj, "data");
				if (data?.length) {
					total += data.length;
					for (const item of data) {
						if (item && typeof item === "object" && typeof (item as { name?: unknown }).name === "string") {
							names.push((item as { name: string }).name.trim());
						}
					}
				} else {
					total += 1;
					const nm = strArg(obj, c.call.text, "name");
					if (nm) names.push(nm);
				}
			}
		}
		count = total;
		label = pluralPointLabel(total, names);
	} else if (b === "create_room") {
		let total = 0;
		for (const g of group) {
			for (const c of g.calls) {
				const obj = tryJson(c.call.text);
				const data = arrArg(obj, "data");
				total += data?.length || 1;
			}
		}
		count = total;
		label = `Veido ${total} ${countWord(total, "telpu", "telpas")}`;
	} else if (b === "view_page") {
		const pages: number[] = [];
		let srcId = "";
		for (const g of group) {
			for (const c of g.calls) {
				const obj = tryJson(c.call.text);
				if (!srcId) srcId = strArg(obj, c.call.text, "sourceId");
				pages.push(numArg(obj, c.call.text, "page") ?? 1);
			}
		}
		const srcName = srcId ? (resolveSource?.(srcId) ?? srcId) : "";
		label = `Skata lpp. ${formatPageRanges(pages)}`;
		where = srcName || "Avoti";
	} else if (b === "read_source") {
		const pages: number[] = [];
		let srcId = "";
		for (const g of group) {
			for (const c of g.calls) {
				const obj = tryJson(c.call.text);
				if (!srcId) srcId = strArg(obj, c.call.text, "id");
				const p = strArg(obj, c.call.text, "pages");
				const m = /^(\d+)(?:-(\d+))?$/.exec(p);
				if (m) {
					const a = Number(m[1]);
					const z = Number(m[2] ?? m[1]);
					for (let k = a; k <= z && pages.length < 200; k++) pages.push(k);
				}
			}
		}
		const srcName = srcId ? (resolveSource?.(srcId) ?? srcId) : "";
		label = pages.length ? `Lasa avotu · lpp. ${formatPageRanges(pages)}` : `Lasa avotu (${group.length} reizes)`;
		where = srcName || "Avoti";
	} else if (b === "delete_element") {
		const total = allCalls.reduce((s, c) => s + (arrArg(tryJson(c.call.text), "elementIds")?.length ?? 1), 0);
		count = total;
		label = `Dzēš ${total} ${countWord(total, "elementu", "elementus")}`;
	} else if (b === "change_element_type") {
		const total = allCalls.reduce((s, c) => s + (arrArg(tryJson(c.call.text), "elementIds")?.length ?? 1), 0);
		count = total;
		label = `Maina tipu ${total} ${countWord(total, "elementam", "elementiem")}`;
	} else if (b === "revit_set_parameter" || b === "set_parameter") {
		const param = strArg(tryJson(first.calls[0]?.call.text), first.calls[0]?.call.text, "parameter");
		const total = allCalls.reduce((s, c) => s + (arrArg(tryJson(c.call.text), "items")?.length ?? 1), 0);
		count = total;
		label = `Raksta parametru «${param}» (${total} ${countWord(total, "elements", "elementi")})`;
	} else if (b === "duplicate_type") {
		const total = allCalls.reduce((s, c) => s + (arrArg(tryJson(c.call.text), "items")?.length ?? 1), 0);
		count = total;
		label = `Dublē ${total} ${countWord(total, "tipu", "tipus")}`;
	} else if (b === "set_fact") {
		label = `Iesaka ${group.length} ${countWord(group.length, "faktu", "faktus")}`;
	} else if (b === "add_requirement") {
		label = `Pievieno ${group.length} ${countWord(group.length, "prasību", "prasības")}`;
	} else if (b === "expert_add") {
		label = `Pievieno ${group.length} ekspertīzes ${countWord(group.length, "piezīmi", "piezīmes")}`;
	} else if (b === "Read" || b === "read_file") {
		const names = [...new Set(allCalls.map((c) => basenameOf(strArg(tryJson(c.call.text), c.call.text, "file_path") || strArg(tryJson(c.call.text), c.call.text, "path"))).filter(Boolean))];
		label = `Lasa ${group.length} ${countWord(group.length, "failu", "failus")}`;
		if (names.length) detail = oneLine(names.slice(0, 4).join(", ") + (names.length > 4 ? ` +${names.length - 4}` : ""), 90);
	} else if (b === "view_image") {
		label = `Skatās ${group.length} ${countWord(group.length, "attēlu", "attēlus")}`;
	}

	return {
		...first,
		label,
		...(where ? { where } : {}),
		...(detail ? { detail } : {}),
		resultSummary: running ? undefined : `${group.length} izsaukumi izpildīti`,
		running,
		ok: running ? undefined : true,
		count,
		calls: allCalls,
		...(totalMs !== undefined ? { ms: totalMs } : {}),
		...(totalChars > 0 ? { chars: totalChars } : {}),
		...(retriesFixed > 0 ? { retriesFixed } : {}),
		...(allFails.length > 0 ? { failedAttempts: allFails } : {}),
	};
}

function groupBatchItems(items: WorkItem[], resolveSource?: (id: string) => string | null): WorkItem[] {
	const out: WorkItem[] = [];
	let i = 0;
	while (i < items.length) {
		const cur = items[i]!;
		if (cur.kind !== "action") {
			out.push(cur);
			i++;
			continue;
		}
		const group: Extract<WorkItem, { kind: "action" }>[] = [cur];
		while (i + 1 < items.length) {
			const next = items[i + 1]!;
			if (next.kind === "action" && canGroupTogether(cur, next)) {
				group.push(next);
				i++;
			} else {
				break;
			}
		}
		out.push(mergeActionGroup(group, resolveSource));
		i++;
	}
	return out;
}

export function buildWorkItems(entries: readonly LogEntry[], opts: BuildWorkItemsOpts = {}): WorkItem[] {
	const openModelTracker = { last: null as string | null };
	const mainEntries = entries.filter((e) => !e.lane);
	const byLane = new Map<string, LogEntry[]>();
	for (const e of entries) {
		if (!e.lane) continue;
		let list = byLane.get(e.lane.id);
		if (!list) {
			list = [];
			byLane.set(e.lane.id, list);
		}
		list.push(e);
	}

	const mainItems = buildFlatWorkItems(mainEntries, opts, openModelTracker);

	// Place each lane group chronologically by its first entry's `n`
	const placed: { atN: number; item: WorkItem }[] = [];
	for (const item of mainItems) {
		const n =
			item.kind === "action"
				? item.calls[0]!.call.n
				: item.kind === "confirm" || item.kind === "error"
					? item.entry.n
					: Number(item.key.split(":")[1] ?? 0);
		placed.push({ atN: n, item });
	}

	for (const chunk of byLane.values()) {
		const first = chunk[0]!;
		const last = chunk[chunk.length - 1]!;
		const lane = first.lane!;
		const laneTracker = { last: openModelTracker.last };
		const subItems = buildFlatWorkItems(chunk, opts, laneTracker);
		const endEntry = [...chunk].reverse().find((e) => e.kind === "lane" && /^(?:end|error):/i.test(e.title));
		const report = endEntry?.text?.trim() || undefined;
		const tools = subItems.filter((x) => x.kind === "action").reduce((s, x) => s + (x.kind === "action" ? (x.count ?? 1) : 0), 0);
		const changes = subItems.filter((x) => x.kind === "action" && x.isChange).reduce((s, x) => s + (x.kind === "action" ? (x.count ?? 1) : 0), 0);
		const errors = subItems.filter((x) => (x.kind === "action" && isActionFailure(x)) || (x.kind === "error" && x.severity !== "info")).length;
		const laneDone = !!endEntry || chunk.some((e) => e.kind === "run" && e.title === "done");
		const running = !laneDone;
		placed.push({
			atN: first.n,
			item: {
				kind: "lane-group",
				key: `lane:${lane.id}:${first.n}`,
				lane,
				at: first.at,
				endedAt: last.at,
				items: subItems,
				tools,
				changes,
				errors,
				running,
				...(report ? { report } : {}),
			},
		});
	}

	return placed.sort((a, b) => a.atN - b.atN).map((x) => x.item);
}

/** Graceful fallback when LogEntry[] is unavailable (e.g., 30-day log pruned) and only Activity[] exists. */
export function activityToWorkItems(lines: readonly Activity[], resolveSource?: (id: string) => string | null): WorkItem[] {
	const out: WorkItem[] = [];
	const toolMap = new Map<string, Activity>();
	for (const l of lines) {
		if (l.lane) continue;
		const at = Date.parse(l.at) || 0;
		if (l.kind === "thinking") {
			const text = l.detail ?? l.text;
			out.push({ kind: "thinking", key: `act-th:${l.step ?? at}`, at, text, preview: oneLine(text, 140), open: l.status === "running" });
		} else if (l.kind === "tool") {
			const cat = l.tool ? mapActKind(l.tool, "").category : "analyze";
			const isChange = l.tool === "write" || l.tool === "revit";
			const src = l.source?.id ? (resolveSource?.(l.source.id) ?? l.source.id) : undefined;
			const fakeEntry: LogEntry = { n: out.length + 1, at, kind: "tool", title: l.text, text: l.detail };
			out.push({
				kind: "action",
				key: `act:${l.step ?? out.length}`,
				at,
				toolName: l.text,
				category: cat,
				label: l.text,
				...(src ? { where: src } : {}),
				...(isChange ? { isChange: true } : {}),
				running: l.status === "running",
				ok: l.status === "running" ? undefined : l.status === "ok",
				...(l.chars !== undefined ? { chars: l.chars } : {}),
				calls: [{ call: fakeEntry }],
			});
			if (l.step) toolMap.set(l.step, l);
		} else if (l.kind === "error" && l.text) {
			const fakeEntry: LogEntry = { n: out.length + 1, at, kind: "error", title: l.text, text: l.detail };
			out.push({ kind: "error", key: `act-err:${out.length}`, at, severity: "error", title: l.text, detail: l.detail, entry: fakeEntry });
		}
	}
	return out;
}

export { MAIL_TOOLS, DELEGATE_TOOLS };
