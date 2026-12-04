// Plain-text view model for the combined Chat + Work stream and Readable Agent Log.
// Node-free so both shared tests and renderer components can import directly.
// All user-facing phrases go through `tr(...)` / `trDyn(...)` so EN and LV stay 100% clean.
import { baseName, lanesOf, sourceIdOf, TOOLS, type ActKind, type Activity } from "./activity.js";
import type { LogEntry, LogLane, LogStatus } from "./agent-log.js";
import type { RunRecord } from "./api.js";
import { tr, trDyn } from "./i18n.js";

export type ActionCategory =
	| "revit"
	| "read"
	| "search"
	| "change"
	| "check"
	| "analyze"
	| "team"
	| "session"
	| "rule"
	| "internal";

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
	error?: ClassifiedError;
}

export interface PlanStepView {
	state: "todo" | "doing" | "done" | "blocked";
	text: string;
}

export type WorkItem =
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
			isChange: boolean;
			isInternal: boolean;
			running: boolean;
			/** the run ended while this call had no answer yet: it was interrupted, not failed */
			stopped?: boolean;
			ok: boolean;
			ms?: number;
			error?: ClassifiedError;
			retriesFixed?: number;
			failedAttempts?: FailedAttempt[];
			count?: number;
			calls: { call: LogEntry; result?: LogEntry }[];
			/** a step kept in the transcript's RunRecord (the log is gone): its short result or error, in place of `calls` */
			recordDetail?: string;
	  }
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
			steps: PlanStepView[];
			running: boolean;
			/** the plan call never got its answer and the run is over: it was cut off */
			stopped?: boolean;
	  }
	| {
			kind: "model-switch";
			key: string;
			at: number;
			model: string;
			text: string;
	  }
	| {
			kind: "text";
			key: string;
			at: number;
			/** the log entry this text came from (0 = from the RunRecord) */
			n: number;
			text: string;
			/** written after the run's own end (the app's revision note, a room check): never taken for the answer */
			after?: boolean;
			handoffs?: { what: "task" | "answer" | "mail"; text: string; from?: string; to?: string }[];
	  }
	| {
			kind: "confirm";
			key: string;
			at: number;
			tool: string;
			summary: string;
			items: { tool: string; desc: ActionDesc }[];
			raw: string;
			/** the batch was read whole (JSON): false = cut or unreadable, the raw text is the truth */
			exact: boolean;
			/** the answer, when it is known (the RunRecord keeps it); the log only says the card was asked */
			answer?: "allow" | "deny" | "none";
	  }
	| {
			kind: "note";
			key: string;
			at: number;
			tag: NoteTag;
			tone: "ok" | "warn" | "bad" | "muted";
			title: string;
			/** the whole body (a check's report, a compaction's message, a steering message, a result without its call) */
			text?: string;
			/** the body was cut at the log's limit */
			cut?: boolean;
	  }
	| {
			kind: "error";
			key: string;
			at: number;
			severity: ErrorSeverity;
			title: string;
			detail?: string;
	  }
	| {
			kind: "lane-group";
			key: string;
			at: number;
			endedAt: number;
			lane: LogLane;
			items: WorkItem[];
			tools: number;
			changes: number;
			errors: number;
			running: boolean;
			/** the run ended with the helper still working */
			stopped?: boolean;
			/** the helper's own end said it failed */
			failed?: boolean;
			/** what the helper was asked (cut) */
			brief?: string;
			report?: string;
	  };

/** What a `note` row is about: a check before done, a compaction, the app's remark, a message that steered the run, the model an attempt started on,
 *  a notice of the app inside the answer text, a tool answer whose call is not in the log, what the RunRecord kept. */
export type NoteTag = "check" | "compact" | "note" | "steer" | "model" | "app" | "confirm" | "result" | "record";

export interface BuildWorkItemsOpts {
	groupBatches?: boolean;
	foldRetries?: boolean;
	showInternal?: boolean;
	resolveSource?: (id: string) => string | null;
	/** the run is over (firm evidence only: its own `done` / `error`, the log's status, a transcript record): calls and helpers still open show as stopped, not spinning */
	runEnded?: boolean;
	/** the chat shows the run's answer in a bubble right after this stream: leave the answer out of the stream. `text` = the bubble's text; with it only text that really is in
	 *  the bubble is left out, without it only the last text of the run before its own end. Text the app wrote after the end is never left out. */
	suppressAnswer?: { text?: string };
}

/** What the stream is made of and what it left out on purpose. */
export interface WorkView {
	items: WorkItem[];
	/** internal tools (tool search, memory reads, dialog polling) that succeeded and are not in `items`; failed ones are always in */
	hiddenInternal: number;
}

export type TextOrModelPart =
	| { kind: "text"; text: string; /** the rest of an open-model notice's sentence (who saves, how to switch it off) */ notice?: boolean }
	| { kind: "model-switch"; model: string; text: string };

export const MAIL_TOOLS: ReadonlySet<string> = new Set([
	"send_message",
	"assign_task",
	"report_answer",
	"close_topic",
	"escalate",
]);

export const DELEGATE_TOOLS: ReadonlySet<string> = new Set(["delegate", "run_subagent"]);

const INTERNAL_TOOLS: ReadonlySet<string> = new Set([
	"ToolSearch",
	"app_calls",
	"app_read",
	"list_skills",
	"dialog_notices",
	"get_dialog_state",
	"memory_read",
]);

const trimAt = (s: string, max: number): string => {
	const t = s.replace(/\s+/g, " ").trim();
	return t.length > max ? `${t.slice(0, Math.max(1, max - 1))}…` : t;
};

const baseFileName = (p: string): string => {
	const clean = p.replace(/[/\\]+$/, "");
	const parts = clean.split(/[/\\]/);
	return parts[parts.length - 1] || p;
};

function parseJson(text?: string): Record<string, unknown> | null {
	if (!text) return null;
	const trimmed = text.trim();
	if (!trimmed.startsWith("{")) return null;
	try {
		const v = JSON.parse(trimmed) as unknown;
		return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

function strField(obj: Record<string, unknown> | null, text: string | undefined, key: string): string | undefined {
	if (obj) {
		const v = obj[key];
		if (typeof v === "string" && v.trim()) return v.trim();
		if (typeof v === "number") return String(v);
	}
	if (!text) return undefined;
	const strM = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)("?)`).exec(text);
	if (strM) {
		return strM[1]!.replace(/\\"/g, '"').replace(/\\n/g, "\n").replace(/\\\\/g, "\\").trim() || undefined;
	}
	const numM = new RegExp(`"${key}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(text);
	return numM ? numM[1] : undefined;
}

function numField(obj: Record<string, unknown> | null, text: string | undefined, key: string): number | undefined {
	if (obj && typeof obj[key] === "number" && Number.isFinite(obj[key])) return obj[key] as number;
	if (!text) return undefined;
	const numM = new RegExp(`"${key}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(text);
	return numM ? Number(numM[1]) : undefined;
}

function arrLen(obj: Record<string, unknown> | null, key: string): number {
	if (!obj) return 0;
	const v = obj[key];
	return Array.isArray(v) ? v.length : 0;
}

function firstArrayObj(obj: Record<string, unknown> | null, key: string): Record<string, unknown> | null {
	if (!obj) return null;
	const v = obj[key];
	if (!Array.isArray(v) || !v.length) return null;
	const first = v[0];
	return first && typeof first === "object" && !Array.isArray(first) ? (first as Record<string, unknown>) : null;
}

function stripOstPrefix(cat: string): string {
	return cat.replace(/^OST_/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
}

function extractCodeLabel(code: string): string | undefined {
	const tx = /new\s+Transaction\s*\(\s*\w+\s*,\s*"([^"]{2,100})"\s*\)/.exec(code);
	if (tx && tx[1]!.trim().length >= 3) return trimAt(tx[1]!, 80);
	for (const line of code.split(/\r?\n/).slice(0, 8)) {
		const cmt = /^\s*\/\/+\s*(.+)$/.exec(line);
		if (cmt) {
			const clean = cmt[1]!.replace(/^[-=*#\s]+|[-=*#\s]+$/g, "").trim();
			if (clean.length >= 4 && !/^(region|endregion|pragma|todo)/i.test(clean)) return trimAt(clean, 80);
		}
	}
	return undefined;
}

function calcLineLengthMeters(item: Record<string, unknown>): string | undefined {
	const line = item.locationLine as Record<string, unknown> | undefined;
	const p0 = (line?.p0 ?? item.startPoint ?? item.p0) as Record<string, unknown> | undefined;
	const p1 = (line?.p1 ?? item.endPoint ?? item.p1) as Record<string, unknown> | undefined;
	if (!p0 || !p1) return undefined;
	const dx = Number(p1.x ?? 0) - Number(p0.x ?? 0);
	const dy = Number(p1.y ?? 0) - Number(p0.y ?? 0);
	const dz = Number(p1.z ?? 0) - Number(p0.z ?? 0);
	if (![dx, dy, dz].every(Number.isFinite)) return undefined;
	const mm = Math.hypot(dx, dy, dz);
	if (mm <= 0) return undefined;
	return `${(mm / 1000).toFixed(1)} m`;
}

function summarizeResult(tool: string, resultText?: string): string | undefined {
	if (!resultText) return undefined;
	const trimmed = resultText.trim();
	if (!trimmed) return undefined;
	if (/exceeds maximum allowed tokens/i.test(trimmed)) {
		const charsM = /\(([\d,]+)\s+characters/i.exec(trimmed);
		return charsM ? tr("Liels rezultāts saglabāts failā ({chars} zīm.)", { chars: charsM[1]! }) : tr("Liels rezultāts saglabāts failā");
	}
	const rObj = parseJson(trimmed);
	if (tool === "create_line_based_element" || tool === "create_point_based_element" || tool === "create_surface_based_element") {
		if (Array.isArray(rObj?.Response)) return tr("Izveidoti {n} elementi", { n: rObj.Response.length });
	}
	if (tool === "create_room" && Array.isArray(rObj?.Response) && rObj.Response.length > 0) {
		const first = rObj.Response[0] as Record<string, unknown>;
		if (first?.Number || first?.Name) return `${first.Number ?? ""} ${first.Name ?? ""}`.trim();
	}
	if (tool === "delete_element" && typeof rObj?.count === "number") {
		return tr("Dzēsti {n} elementi", { n: rObj.count });
	}
	if (tool === "change_element_type" && typeof rObj?.written === "number") {
		return tr("Nomainīti {n} elementi", { n: rObj.written });
	}
	if ((tool === "revit_set_parameter" || tool === "set_parameter") && typeof rObj?.written === "number") {
		return tr("Ierakstīts {n} elementiem", { n: rObj.written });
	}
	if (tool === "save_document" && Array.isArray(rObj?.results) && rObj.results[0]) {
		const title = (rObj.results[0] as Record<string, unknown>).title;
		if (typeof title === "string") return tr("Saglabāts: {name}", { name: title });
	}
	if (tool === "search_conversations") {
		if (/^Nav atbilst|No matches/i.test(trimmed)) return tr("Nav atbilstību");
		const m = /^(\d+)\s+atbilst/i.exec(trimmed);
		if (m) return tr("Atrastas {n} atbilstības", { n: Number(m[1]) });
		const hits = trimmed.match(/^## /gm)?.length ?? 0;
		if (hits > 0) return tr("Atrastas {n} sarunas", { n: hits });
	}
	if (tool === "list_outputs") {
		const sm = /^(\d+)\s+sērij/i.exec(trimmed);
		if (sm) return tr("Atrastas {n} sērijas", { n: Number(sm[1]) });
		const m = /\((\d+)\s+rādītas|showing\s+(\d+)/i.exec(trimmed);
		const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().startsWith("- ") || /^\d+\./.test(l.trim())).length;
		const n = m ? Number(m[1] ?? m[2]) : lines;
		if (n > 0) return tr("Atrasti {n} rezultāti", { n });
	}
	if (tool === "find_files" || tool === "Glob") {
		const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
		if (/^(Nav atrasts|No files)/i.test(trimmed)) return tr("Faili nav atrasti");
		if (lines.length > 0) return tr("Atrasti {n} faili", { n: lines.length });
	}
	if (tool === "revit_list_views" && Array.isArray(rObj?.views)) {
		return tr("Atrasti {n} skati", { n: rObj.views.length });
	}
	if (tool === "revit_read_parameters" || tool === "read_parameters") {
		if (typeof rObj?.total === "number") return tr("Nolasīti {n} elementi", { n: rObj.total });
	}
	if (tool === "Bash" || tool === "PowerShell" || tool === "run_command") {
		const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
		if (lines.length === 1 && lines[0]!.length <= 90 && !lines[0]!.startsWith("{")) return lines[0]!;
		if (lines.length > 1) {
			const last = lines[lines.length - 1]!;
			if (last.length <= 80 && !last.startsWith("{") && !last.startsWith("C:\\") && !last.startsWith("/")) return last;
		}
	}
	return undefined;
}

function mapActKindToCategory(kind: ActKind): ActionCategory {
	switch (kind) {
		case "revit":
			return "revit";
		case "read":
			return "read";
		case "search":
			return "search";
		case "write":
			return "change";
		case "check":
			return "check";
		case "ui":
			return "read";
		default:
			return "analyze";
	}
}

export function describeAction(
	name: string,
	inputText?: string,
	resultText?: string,
	resolveSource?: (id: string) => string | null,
): ActionDesc {
	const b = baseName(name);
	const obj = parseJson(inputText);
	const resObj = parseJson(resultText);
	const resSummary = summarizeResult(b, resultText);

	if (INTERNAL_TOOLS.has(b)) {
		return { category: "internal", label: b, isInternal: true };
	}

	if (b === "Read" || b === "read_file") {
		const path = strField(obj, inputText, "file_path") ?? strField(obj, inputText, "path") ?? "";
		if (/[\\/]tool-results[\\/]/i.test(path)) {
			return { category: "internal", label: tr("Lasa starprezultātu"), isInternal: true };
		}
		const fn = path ? baseFileName(path) : "";
		return {
			category: "read",
			label: fn ? tr("Lasa failu: {name}", { name: fn }) : tr("Lasa failu"),
			where: tr("Faili"),
			resultSummary: resSummary,
		};
	}

	if (b === "Write" || b === "write_file") {
		const path = strField(obj, inputText, "file_path") ?? strField(obj, inputText, "path") ?? "";
		const fn = path ? baseFileName(path) : "";
		return {
			category: "change",
			label: fn ? tr("Raksta failu: {name}", { name: fn }) : tr("Raksta failu"),
			where: tr("Faili"),
			isChange: true,
			resultSummary: resSummary,
		};
	}

	if (b === "Edit" || b === "edit_file") {
		const path = strField(obj, inputText, "file_path") ?? strField(obj, inputText, "path") ?? "";
		const fn = path ? baseFileName(path) : "";
		return {
			category: "change",
			label: fn ? tr("Labo failu: {name}", { name: fn }) : tr("Labo failu"),
			where: tr("Faili"),
			isChange: true,
			resultSummary: resSummary,
		};
	}

	if (b === "send_code_to_revit") {
		const txMode = strField(obj, inputText, "transactionMode");
		const isReadOnly = txMode === "none";
		const intent = strField(obj, inputText, "intent") ?? strField(obj, inputText, "summary");
		const code = strField(obj, inputText, "code") ?? "";
		const extracted = intent || (code ? extractCodeLabel(code) : undefined);
		const label = extracted ? trimAt(extracted, 90) : isReadOnly ? tr("Revit vaicājums") : tr("Revit izmaiņa");
		return {
			category: isReadOnly ? "read" : "change",
			label,
			where: "Revit",
			isChange: !isReadOnly,
			resultSummary: resSummary,
		};
	}

	if (b === "create_line_based_element") {
		const first = firstArrayObj(obj, "data");
		const cat = typeof first?.category === "string" ? first.category : "";
		const len = first ? calcLineLengthMeters(first) : undefined;
		const verb =
			cat === "OST_Walls"
				? tr("Zīmē sienu")
				: cat === "OST_StructuralFraming"
					? tr("Zīmē siju")
					: tr("Zīmē elementu");
		const label = len ? `${verb} · ${len}` : verb;
		return { category: "change", label, where: "Revit", isChange: true, resultSummary: resSummary };
	}

	if (b === "create_point_based_element") {
		const first = firstArrayObj(obj, "data");
		const elemName = typeof first?.name === "string" ? first.name : typeof first?.category === "string" ? stripOstPrefix(first.category) : "";
		const w = typeof first?.width === "number" ? first.width : undefined;
		const h = typeof first?.height === "number" ? first.height : undefined;
		const dims = w && h ? `${w} × ${h}` : undefined;
		const base = elemName ? tr("Ievieto: {name}", { name: elemName }) : tr("Ievieto elementu");
		return {
			category: "change",
			label: dims ? `${base} (${dims})` : base,
			where: "Revit",
			isChange: true,
			resultSummary: resSummary,
		};
	}

	if (b === "create_surface_based_element") {
		const first = firstArrayObj(obj, "data");
		const cat = typeof first?.category === "string" ? stripOstPrefix(first.category) : "";
		const label = cat ? tr("Veido virsmu: {name}", { name: cat }) : tr("Veido pārsegumu vai jumtu");
		return { category: "change", label, where: "Revit", isChange: true, resultSummary: resSummary };
	}

	if (b === "create_room") {
		const first = firstArrayObj(obj, "data");
		const num = typeof first?.number === "string" || typeof first?.number === "number" ? String(first.number) : "";
		const rName = typeof first?.name === "string" ? first.name : "";
		const full = [num, rName].filter(Boolean).join(" ");
		return {
			category: "change",
			label: full ? tr("Veido telpu {name}", { name: full }) : tr("Veido telpu"),
			where: "Revit",
			isChange: true,
			resultSummary: resSummary,
		};
	}

	if (b === "change_element_type") {
		const count = arrLen(obj, "elementIds");
		const typeName = typeof resObj?.type === "string" ? resObj.type : undefined;
		let label: string;
		if (count > 0 && typeName) label = tr("Maina tipu {n} elementiem → {type}", { n: count, type: typeName });
		else if (count > 0) label = tr("Maina tipu {n} elementiem", { n: count });
		else label = tr("Maina elementa tipu");
		return { category: "change", label, where: "Revit", isChange: true, resultSummary: resSummary };
	}

	if (b === "revit_set_parameter" || b === "set_parameter") {
		const param = strField(obj, inputText, "parameter") ?? "";
		const count = arrLen(obj, "items");
		const label = param
			? count > 0
				? tr("Iestata {param} ({n} el.)", { param, n: count })
				: tr("Iestata parametru {param}", { param })
			: tr("Raksta parametru");
		return { category: "change", label, where: "Revit", isChange: true, resultSummary: resSummary };
	}

	if (b === "delete_element") {
		const count = arrLen(obj, "elementIds");
		return {
			category: "change",
			label: count > 0 ? tr("Dzēš {n} elementus", { n: count }) : tr("Dzēš elementus"),
			where: "Revit",
			isChange: true,
			resultSummary: resSummary,
		};
	}

	if (b === "duplicate_type") {
		const first = firstArrayObj(obj, "items");
		const newName = typeof first?.newName === "string" ? first.newName : undefined;
		return {
			category: "change",
			label: newName ? tr("Dublē tipu: {name}", { name: newName }) : tr("Dublē tipu"),
			where: "Revit",
			isChange: true,
			resultSummary: resSummary,
		};
	}

	if (b === "create_level" || b === "revit_edit_levels") {
		return { category: "change", label: tr("Veido vai maina līmeņus"), where: "Revit", isChange: true, resultSummary: resSummary };
	}

	if (b === "create_grid" || b === "revit_create_grids") {
		return { category: "change", label: tr("Veido asis"), where: "Revit", isChange: true, resultSummary: resSummary };
	}

	if (b === "revit_read_parameters" || b === "read_parameters") {
		const cat = strField(obj, inputText, "category");
		const params = Array.isArray(obj?.parameters) ? (obj.parameters as unknown[]).map(String).slice(0, 3).join(", ") : undefined;
		let label = tr("Nolasa parametrus");
		if (cat && params) label = tr("Nolasa {cat} ({params})", { cat, params });
		else if (cat) label = tr("Nolasa parametrus: {cat}", { cat });
		else if (params) label = tr("Nolasa parametrus: {cat}", { cat: params });
		return { category: "read", label, where: "Revit", resultSummary: resSummary };
	}

	if (b === "get_available_family_types") {
		const cats = Array.isArray(obj?.categoryList)
			? (obj.categoryList as unknown[]).map((x) => stripOstPrefix(String(x))).slice(0, 3).join(", ")
			: undefined;
		return {
			category: "read",
			label: cats ? tr("Skatās pieejamos tipus: {cats}", { cats }) : tr("Skatās pieejamos tipus"),
			where: "Revit",
			resultSummary: resSummary,
		};
	}

	if (b === "revit_list_views") {
		const kind = strField(obj, inputText, "kind");
		return {
			category: "read",
			label: kind && kind !== "all" ? tr("Skatās Revit skatus ({kind})", { kind }) : tr("Skatās Revit skatus"),
			where: "Revit",
			resultSummary: resSummary,
		};
	}

	if (b === "revit_open_view" || b === "open_view") {
		const target = strField(obj, inputText, "name") ?? strField(obj, inputText, "model") ?? strField(obj, inputText, "viewId");
		return {
			category: "read",
			label: target ? tr("Atver skatu: {name}", { name: target }) : tr("Atver skatu Revit"),
			where: "Revit",
		};
	}

	if (b === "revit_export_pdf") {
		const count = arrLen(obj, "viewIds");
		const firstFile = Array.isArray(resObj?.files) && typeof resObj.files[0] === "string"
			? baseFileName(resObj.files[0])
			: typeof resObj?.file === "string"
				? baseFileName(resObj.file)
				: strField(obj, inputText, "name");
		let label = tr("Eksportē PDF");
		if (count > 0 && firstFile) label = tr("Eksportē PDF ({n} skati) → {file}", { n: count, file: firstFile });
		else if (firstFile) label = tr("Eksportē PDF → {file}", { file: firstFile });
		return { category: "change", label, where: "Revit", isChange: true };
	}

	if (b === "load_family") {
		const famObj = (resObj?.family && typeof resObj.family === "object" ? resObj.family : null) as Record<string, unknown> | null;
		const famName =
			(typeof resObj?.familyName === "string" ? resObj.familyName : undefined) ??
			(typeof famObj?.name === "string" ? famObj.name : undefined);
		const cat =
			(typeof resObj?.category === "string" ? resObj.category : undefined) ??
			(typeof famObj?.category === "string" ? famObj.category : undefined);
		const typesCount = Array.isArray(resObj?.types) ? resObj.types.length : 0;
		const path = strField(obj, inputText, "path");
		const fallbackName = path ? baseFileName(path) : undefined;
		let label: string;
		if (famName) {
			const extras = [cat, typesCount > 0 ? tr("{n} tipi", { n: typesCount }) : ""].filter(Boolean).join(" · ");
			label = extras ? tr("Ielādē saimi: {name} ({info})", { name: famName, info: extras }) : tr("Ielādē saimi: {name}", { name: famName });
		} else if (fallbackName) {
			label = tr("Ielādē saimi: {name}", { name: fallbackName });
		} else {
			label = tr("Ielādē saimi");
		}
		return { category: "change", label, where: "Revit", isChange: true };
	}

	if (b === "find_family_files") {
		const q = strField(obj, inputText, "query");
		return {
			category: "search",
			label: q ? tr("Meklē saimju bibliotēkā: «{q}»", { q: trimAt(q, 50) }) : tr("Meklē saimju bibliotēkā"),
			where: tr("Bibliotēka"),
		};
	}

	if (b === "revit_family_inspect" || b === "revit_family_edit") {
		const edit = b === "revit_family_edit";
		const intent = strField(obj, inputText, "intent") ?? strField(obj, inputText, "summary");
		const fam = strField(obj, inputText, "familyName") ?? strField(obj, inputText, "outputName");
		const path = strField(obj, inputText, "path");
		const src = strField(obj, inputText, "source");
		const target = fam ?? (path ? baseFileName(path) : undefined);
		let label: string;
		if (intent) {
			label = trimAt(intent, 90);
		} else if (target) {
			const verb = edit ? tr("Maina saimi") : tr("Skatās saimi");
			label = src ? `${verb}: ${target} (${src})` : `${verb}: ${target}`;
		} else {
			label = edit ? tr("Maina saimi") : tr("Skatās saimi");
		}
		return { category: edit ? "change" : "read", label, where: "Revit", isChange: edit };
	}

	if (b === "list_revit_instances") {
		return { category: "session", label: tr("Skatās atvērtos Revit logus"), where: "Revit" };
	}

	if (b === "select_revit_instance") {
		const pid = strField(obj, inputText, "pid");
		const docM = resultText ? /port\s+\d+\s+([^\s/]+)/i.exec(resultText) : null;
		const target = docM?.[1] ?? (pid ? `pid ${pid}` : "");
		return {
			category: "session",
			label: target ? tr("Izvēlas Revit logu ({target})", { target }) : tr("Izvēlas Revit logu"),
			where: "Revit",
		};
	}

	if (b === "open_document") {
		const p = strField(obj, inputText, "path");
		return {
			category: "session",
			label: p ? tr("Atver modeli: {name}", { name: baseFileName(p) }) : tr("Atver modeli"),
			where: "Revit",
		};
	}

	if (b === "save_document") {
		const t = strField(obj, inputText, "target");
		return {
			category: "session",
			label: t ? tr("Saglabā modeli: {name}", { name: t }) : tr("Saglabā modeli"),
			where: "Revit",
			resultSummary: resSummary,
		};
	}

	if (b === "revit_save_copy") {
		return { category: "session", label: tr("Saglabā darba kopiju"), where: "Revit" };
	}

	if (b === "revit_list_models" || b === "list_models") {
		return { category: "session", label: tr("Skatās atvērtos modeļus"), where: "Revit" };
	}

	if (b === "get_current_view_info") {
		return { category: "read", label: tr("Nolasa aktīvo skatu"), where: "Revit" };
	}

	if (b === "get_current_view_elements") {
		const cats = Array.isArray(obj?.modelCategoryList)
			? (obj.modelCategoryList as unknown[]).map((x) => stripOstPrefix(String(x))).slice(0, 3).join(", ")
			: undefined;
		return {
			category: "read",
			label: cats ? tr("Lasa skata elementus: {cats}", { cats }) : tr("Lasa aktīvā skata elementus"),
			where: "Revit",
		};
	}

	if (b === "analyze_model_statistics") {
		return { category: "read", label: tr("Skaita modeļa elementus"), where: "Revit" };
	}

	if (b === "export_room_data" || b === "export_room_table") {
		return { category: "read", label: tr("Eksportē telpu datus"), where: "Revit" };
	}

	if (b === "list_phases") {
		const cat = strField(obj, inputText, "category");
		return { category: "read", label: cat ? tr("Skatās fāzes: {cat}", { cat }) : tr("Skatās modeļa fāzes"), where: "Revit" };
	}

	if (b === "set_element_phase") {
		const count = arrLen(obj, "elementIds");
		const phase = strField(obj, inputText, "phaseCreated");
		return {
			category: "change",
			label: phase ? tr("Maina fāzi ({n} el.) → {phase}", { n: count || 1, phase }) : tr("Maina elementu fāzi"),
			where: "Revit",
			isChange: true,
		};
	}

	if (b === "view_page") {
		const sid = strField(obj, inputText, "sourceId") ?? "";
		const page = numField(obj, inputText, "page");
		const title = sid ? resolveSource?.(sid) ?? sid : "";
		let label = tr("Apskata lapu");
		if (page !== undefined && title) label = tr("Apskata {page}. lpp. · {title}", { page, title: trimAt(title, 48) });
		else if (page !== undefined) label = tr("Apskata {page}. lpp.", { page });
		else if (title) label = tr("Apskata: {title}", { title: trimAt(title, 52) });
		return { category: "read", label, where: tr("Avoti") };
	}

	if (b === "view_image") {
		const path = strField(obj, inputText, "path") ?? "";
		const page = numField(obj, inputText, "page");
		const fn = path ? baseFileName(path) : "";
		let label = tr("Skatās attēlu");
		if (fn && page !== undefined) label = tr("Apskata {page}. lpp. · {title}", { page, title: trimAt(fn, 48) });
		else if (fn) label = tr("Skatās attēlu: {name}", { name: trimAt(fn, 52) });
		return { category: "read", label, where: tr("Faili") };
	}

	if (b === "convert_file") {
		const path = strField(obj, inputText, "path") ?? "";
		const to = strField(obj, inputText, "to") ?? "";
		const fn = path ? baseFileName(path) : "";
		return {
			category: "change",
			label: fn && to ? tr("Pārveido: {name} → {to}", { name: trimAt(fn, 44), to }) : tr("Pārveido failu"),
			where: tr("Faili"),
			isChange: true,
		};
	}

	if (b === "read_source") {
		const sid = strField(obj, inputText, "id") ?? "";
		const pages = strField(obj, inputText, "pages");
		const title = sid ? resolveSource?.(sid) ?? sid : "";
		let label = tr("Lasa avotu");
		if (title && pages) label = tr("Lasa avotu: {title} (lpp. {pages})", { title: trimAt(title, 44), pages });
		else if (title) label = tr("Lasa avotu: {title}", { title: trimAt(title, 50) });
		return { category: "read", label, where: tr("Avoti") };
	}

	if (b === "search_sources" || b === "search_law" || b === "search_project") {
		const q = strField(obj, inputText, "q") ?? strField(obj, inputText, "query");
		const base = b === "search_law" ? tr("Meklē normatīvos") : b === "search_project" ? tr("Meklē projektā") : tr("Meklē avotos");
		return {
			category: "search",
			label: q ? `${base}: «${trimAt(q, 50)}»` : base,
			where: tr("Avoti"),
		};
	}

	if (b === "search_conversations") {
		const q = strField(obj, inputText, "query");
		return {
			category: "search",
			label: q ? tr("Meklē sarunās: «{q}»", { q: trimAt(q, 50) }) : tr("Meklē iepriekšējās sarunās"),
			resultSummary: resSummary,
		};
	}

	if (b === "find_files" || b === "Glob") {
		const q = strField(obj, inputText, "name") ?? strField(obj, inputText, "pattern") ?? strField(obj, inputText, "text");
		return {
			category: "search",
			label: q ? tr("Meklē failus: «{q}»", { q: trimAt(q, 50) }) : tr("Meklē failus"),
			where: tr("Faili"),
			resultSummary: resSummary,
		};
	}

	if (b === "list_dir") {
		const path = strField(obj, inputText, "path");
		return {
			category: "read",
			label: path ? tr("Skatās mapi: {name}", { name: baseFileName(path) }) : tr("Skatās mapi"),
			where: tr("Faili"),
		};
	}

	if (b === "Grep") {
		const pat = strField(obj, inputText, "pattern");
		return {
			category: "search",
			label: pat ? tr("Meklē tekstā: «{q}»", { q: trimAt(pat, 50) }) : tr("Meklē failu saturā"),
			where: tr("Faili"),
		};
	}

	if (b === "list_outputs") {
		const q = strField(obj, inputText, "query") ?? strField(obj, inputText, "series");
		return {
			category: "read",
			label: q ? tr("Skatās rezultātu failus: «{q}»", { q: trimAt(q, 40) }) : tr("Skatās rezultātu failus"),
			resultSummary: resSummary,
		};
	}

	if (b === "file_output") {
		const outName = strField(obj, inputText, "name") ?? strField(obj, inputText, "path");
		return {
			category: "change",
			label: outName ? tr("Saglabā rezultātu: {name}", { name: baseFileName(outName) }) : tr("Saglabā rezultāta failu"),
			isChange: true,
		};
	}

	if (b === "Bash" || b === "PowerShell" || b === "run_command") {
		const desc = strField(obj, inputText, "description");
		return {
			category: "analyze",
			label: desc ? trimAt(desc, 90) : tr("Palaiž skriptu"),
			where: tr("Skripts"),
			resultSummary: resSummary,
		};
	}

	if (b === "set_fact") {
		const key = strField(obj, inputText, "key") ?? "";
		const val = strField(obj, inputText, "value") ?? "";
		return {
			category: "change",
			label: key && val ? tr("Iesaka faktu: {key} = {val}", { key, val: trimAt(val, 40) }) : tr("Iesaka faktu"),
			isChange: true,
		};
	}

	if (b === "add_requirement") {
		const txt = strField(obj, inputText, "text");
		return {
			category: "change",
			label: txt ? tr("Pievieno prasību: {text}", { text: trimAt(txt, 60) }) : tr("Pievieno prasību"),
			isChange: true,
		};
	}

	if (b === "expert_add") {
		const code = strField(obj, inputText, "code") ?? strField(obj, inputText, "section");
		return {
			category: "change",
			label: code ? tr("Pievieno ekspertīzes piezīmi ({code})", { code }) : tr("Pievieno ekspertīzes piezīmi"),
			isChange: true,
		};
	}

	if (b === "write_note" || b === "create_task") {
		const title = strField(obj, inputText, "title");
		const verb = b === "write_note" ? tr("Pievieno piezīmi") : tr("Pievieno uzdevumu");
		return {
			category: "change",
			label: title ? `${verb}: ${trimAt(title, 60)}` : verb,
			isChange: true,
		};
	}

	if (b === "run_check") {
		const cid = strField(obj, inputText, "checkId");
		return {
			category: "check",
			label: cid ? tr("Palaiž pārbaudi: {name}", { name: cid }) : tr("Palaiž pārbaudi"),
		};
	}

	if (b === "send_message" || b === "assign_task" || b === "report_answer" || b === "close_topic" || b === "escalate") {
		const to = strField(obj, inputText, "to");
		const topic = strField(obj, inputText, "title") ?? strField(obj, inputText, "topic") ?? strField(obj, inputText, "goal");
		let verb: string;
		if (b === "assign_task") verb = to ? tr("Uzdod darbu → {to}", { to }) : tr("Uzdod darbu aģentam");
		else if (b === "report_answer") verb = tr("Nosūta atbildi komandai");
		else if (b === "close_topic") verb = tr("Slēdz tēmu");
		else if (b === "escalate") verb = tr("Nodod lēmumu lietotājam");
		else verb = to ? tr("Ziņa → {to}", { to }) : tr("Sūta ziņu aģentam");
		return {
			category: "team",
			label: topic ? `${verb}: ${trimAt(topic, 55)}` : verb,
			where: tr("Komanda"),
		};
	}

	if (b === "WebSearch" || b === "web_fetch") {
		const q = strField(obj, inputText, "query") ?? strField(obj, inputText, "url");
		return {
			category: "search",
			label: q ? tr("Meklē tīmeklī: {q}", { q: trimAt(q, 55) }) : tr("Meklē tīmeklī"),
		};
	}

	const own = TOOLS[b];
	if (own) {
		return {
			category: mapActKindToCategory(own.kind),
			label: trDyn(own.words),
			where: own.kind === "revit" ? "Revit" : undefined,
			isChange: own.kind === "write",
			resultSummary: resSummary,
		};
	}

	return {
		category: "analyze",
		label: b,
		resultSummary: resSummary,
	};
}

function translateChineseError(text: string): string {
	return text
		.replace(/代码编译错误/g, tr("Koda kompilācijas kļūda"))
		.replace(/代码执行超时|操作超时/g, tr("Izpildes taimauts"))
		.replace(/执行代码失败|执行失败/g, tr("Izpilde neizdevās"))
		.replace(/创建线状构件失败/g, tr("Neizdevās izveidot līnijas elementu"))
		.replace(/创建线状构件操作超时/g, tr("Līnijas elementa izveides taimauts"));
}

function lastErrorLine(text: string): string | undefined {
	const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	for (let i = lines.length - 1; i >= 0; i--) {
		const l = lines[i]!;
		if (/^(File "|Traceback|\s*~|\^)/.test(l)) continue;
		return trimAt(l, 95);
	}
	return undefined;
}

export function classifyError(toolName: string, resultText?: string, ok?: boolean): ClassifiedError | null {
	const text = (resultText ?? "").trim();
	const hasTimeoutWords = /(?:代码执行超时|操作超时|\btimed out\b|\bExecution timeout\b)/i.test(text);
	const hasChineseFail = /(?:代码编译错误|执行代码失败|执行失败)/.test(text);
	const isFailed = ok === false || hasTimeoutWords || hasChineseFail;
	if (!isFailed) return null;

	const detail = text ? translateChineseError(text) : undefined;

	// App bug: Math.Round without System. prefix in C# sandbox tools
	if (/['"`]?Round['"`]?\s+does not exist in the namespace\s+['"`]?Math['"`]?/i.test(text) || /(?<!System\.)Math\.Round\b[^;\n]*does not exist/i.test(text)) {
		return { severity: "bug", title: tr("Lietotnes rīka kļūda (Math.Round)"), detail };
	}

	// Safety rules (expected refusals)
	if (/nedrīkst\s+(?:pārslēgt|saglabāt|vadīt Revit|strādāt ar failiem)|Delete nav atļauts|revit_save_copy nav atļauts|biroja projekta mapēs neraksti/i.test(text)) {
		const ruleReason = /nedrīkst\s+vadīt Revit/i.test(text)
			? tr("Ierobežots: komandrinda nedrīkst vadīt Revit")
			: /Delete nav atļauts/i.test(text)
				? tr("Ierobežots: dzēšanu apstiprina lietotājs")
				: /revit_save_copy nav atļauts/i.test(text)
					? tr("Ierobežots: strādā atvērtajā modelī")
					: /strādāt ar failiem/i.test(text)
						? tr("Ierobežots: kods nedrīkst aiztikt failus")
						: tr("Ierobežots pēc drošības noteikuma");
		return { severity: "rule", title: ruleReason, detail };
	}

	// User declined batch
	if (/Lietotājs šo partiju noraidīja/i.test(text)) {
		return { severity: "error", title: tr("Tu noraidīji šo darbību"), detail };
	}

	// Open model is not the working copy
	if (/nav šī projekta darba kopija|tikai darba kopijā|tikai projekta darba kopijā/i.test(text)) {
		return { severity: "error", title: tr("Atvērtais modelis nav darba kopija"), detail };
	}

	// Missing file or folder
	if (/ENOENT:|Faila nav:|Mapes nav:|nezināms ceļš/i.test(text)) {
		return { severity: "error", title: tr("Fails vai mape nav atrasta"), detail };
	}

	// Multi-session Revit selection needed
	if (/\d+\s+Revit sessions are running|Call select_revit_instance first/i.test(text)) {
		return { severity: "warn", title: tr("Atvērti vairāki Revit logi — jāizvēlas sesija"), detail };
	}

	// Revit locked by another agent
	if (/šobrīd maina/i.test(text)) {
		return { severity: "warn", title: tr("Revit modeli šobrīd aizņem cits aģents"), detail };
	}

	// Timeout
	if (hasTimeoutWords) {
		return { severity: "warn", title: tr("Revit neatbildēja laikā (taimauts)"), detail };
	}

	// C# compilation error
	if (/代码编译错误|CS\d{4}:|expected|does not contain a definition/i.test(text)) {
		return { severity: "warn", title: tr("C# koda kompilācijas kļūda"), detail };
	}

	// Transient connection / unloaded tool / limits
	if (/No such tool available|AbortError:\s*Stream closed|MCP connection closed/i.test(text)) {
		return { severity: "info", title: tr("Īslaicīgs savienojuma vai rīka pārtraukums"), detail };
	}
	if (/Viens ieraksts: līdz|Soļa .* garāks par|Sasniegts soļu limits/i.test(text)) {
		return { severity: "info", title: tr("Sasniegts izmēra vai soļu limits"), detail };
	}

	// Shell script error
	const b = baseName(toolName);
	if (b === "Bash" || b === "PowerShell" || b === "run_command") {
		const last = lastErrorLine(text);
		return {
			severity: "warn",
			title: last ? tr("Skripta kļūda: {msg}", { msg: last }) : tr("Skripts beidzās ar kļūdu"),
			detail,
		};
	}

	// Claude large-result offload ("Error: result (93,958 characters...) exceeds maximum allowed tokens")
	if (/exceeds maximum allowed tokens/i.test(text)) {
		return { severity: "info", title: tr("Rezultāts bija par lielu — saglabāts failā"), detail };
	}

	const first = text.split(/\r?\n/)[0];
	return {
		severity: "error",
		title: first ? trimAt(translateChineseError(first), 85) : tr("Darbība neizdevās"),
		detail,
	};
}

// What thread-runner.ts really writes: "[lietotne] Aģents strādā atvērtajā modelī «TITLE» (ne darba kopijā). Lietotne to nesaglabā un nesinhronizē; …" (the model in « »).
// Only the head up to the closing quote becomes the divider. The rest of that paragraph (who saves, how to switch the permission off) stays visible as text next to it.
const OPEN_MODEL_NOTICE_SRC = String.raw`\[lietotne\]\s*Aģents strādā atvērtajā modelī\s*[«<]([^»>\r\n]+)[»>]`;

export function splitOpenModelNotices(text: string): TextOrModelPart[] {
	if (!text) return [];
	const parts: TextOrModelPart[] = [];
	let lastIdx = 0;
	// a fresh regex per call: a shared global one keeps its position when a caller is interrupted
	const re = new RegExp(OPEN_MODEL_NOTICE_SRC, "gi");
	let m: RegExpExecArray | null;
	while ((m = re.exec(text)) !== null) {
		const before = text.slice(lastIdx, m.index).trim();
		if (before) parts.push({ kind: "text", text: before });
		parts.push({ kind: "model-switch", model: m[1]!.trim(), text: m[0] });
		const from = m.index + m[0].length;
		const gap = /\r?\n[ \t]*\r?\n/.exec(text.slice(from));
		const end = gap ? from + gap.index : text.length;
		const rest = text.slice(from, end).trim();
		if (rest && !/^[.\s]*$/.test(rest)) parts.push({ kind: "text", text: rest, notice: true });
		lastIdx = end;
		re.lastIndex = end;
	}
	const tail = text.slice(lastIdx).trim();
	if (tail) parts.push({ kind: "text", text: tail });
	// an assistant text is never turned into nothing
	if (parts.length === 0 && text.trim()) parts.push({ kind: "text", text: text.trim() });
	return parts;
}

function parsePlanFromCall(call: LogEntry, result?: LogEntry, runEnded = false): Extract<WorkItem, { kind: "plan" }> | null {
	const obj = parseJson(call.text);
	const rawSteps = Array.isArray(obj?.steps) ? obj.steps : [];
	const steps: PlanStepView[] = rawSteps
		.filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
		.map((s): PlanStepView => {
			const st: PlanStepView["state"] = s.state === "done" || s.state === "doing" || s.state === "blocked" ? s.state : "todo";
			return { state: st, text: String(s.text ?? "").trim() };
		})
		.filter((s) => s.text.length > 0);
	if (!steps.length) return null;
	const done = steps.filter((s) => s.state === "done").length;
	const doing = steps.find((s) => s.state === "doing")?.text;
	const next = steps.find((s) => s.state === "todo")?.text;
	const blocked = steps.find((s) => s.state === "blocked")?.text;
	return {
		kind: "plan",
		key: `plan:${call.n}`,
		at: call.at,
		done,
		total: steps.length,
		doing,
		next,
		blocked,
		steps,
		// a plan call that never got its answer in a run that is over was cut off
		running: !result && !runEnded,
		...(!result && runEnded ? { stopped: true } : {}),
	};
}

const BATCHABLE_TOOLS: ReadonlySet<string> = new Set([
	"create_line_based_element",
	"create_point_based_element",
	"create_room",
	"create_surface_based_element",
	"view_page",
	"view_image",
	"set_fact",
]);

function batchGroupTitle(tool: string, items: Extract<WorkItem, { kind: "action" }>[]): string {
	const n = items.length;
	switch (tool) {
		case "create_line_based_element":
			return tr("Zīmē {n} sienas vai līnijas", { n });
		case "create_point_based_element":
			return tr("Ievieto {n} elementus", { n });
		case "create_room":
			return tr("Veido {n} telpas", { n });
		case "create_surface_based_element":
			return tr("Veido {n} virsmas", { n });
		case "set_fact":
			return tr("Iesaka {n} faktus", { n });
		case "view_page": {
			const pages: number[] = [];
			for (const it of items) {
				const obj = parseJson(it.calls[0]?.call.text);
				const p = numField(obj, it.calls[0]?.call.text, "page");
				if (p !== undefined) pages.push(p);
			}
			if (pages.length === n) {
				const min = Math.min(...pages);
				const max = Math.max(...pages);
				if (max - min + 1 === n) return tr("Apskata {from}.–{to}. lpp.", { from: min, to: max });
			}
			return tr("Apskata {n} lapas", { n });
		}
		case "view_image":
			return tr("Apskata {n} attēlus", { n });
		default:
			return `${items[0]!.label} (×${n})`;
	}
}

function sameBatchSource(a: Extract<WorkItem, { kind: "action" }>, b: Extract<WorkItem, { kind: "action" }>): boolean {
	if (baseName(a.toolName) !== "view_page") return true;
	const objA = parseJson(a.calls[0]?.call.text);
	const objB = parseJson(b.calls[0]?.call.text);
	return strField(objA, a.calls[0]?.call.text, "sourceId") === strField(objB, b.calls[0]?.call.text, "sourceId");
}

interface SliceCtx {
	seenModel: { current: string | null };
	/** counts the internal tools left out (they succeeded); the caller shows the number and a way to see them */
	hidden: { n: number };
	/** the entry number of the run's own end: text written after it comes from the app (revision note, room check), not from the model's answer */
	afterN: number;
}

type SliceOpts = Required<Pick<BuildWorkItemsOpts, "groupBatches" | "foldRetries" | "showInternal" | "runEnded">> & Pick<BuildWorkItemsOpts, "resolveSource">;

/** A text cut into what the model wrote and what the app wrote into it ("[lietotne] …" up to the next blank line). */
function splitAppNotes(text: string): { note: boolean; text: string }[] {
	const out: { note: boolean; lines: string[] }[] = [];
	let cur: { note: boolean; lines: string[] } | null = null;
	for (const line of text.split(/\r?\n/)) {
		if (/^\s*\[lietotne\]/i.test(line)) {
			if (cur) out.push(cur);
			cur = { note: true, lines: [line] };
		} else if (!line.trim()) {
			if (cur?.note) {
				out.push(cur);
				cur = null;
			} else if (cur) cur.lines.push(line);
		} else {
			if (!cur) cur = { note: false, lines: [] };
			cur.lines.push(line);
		}
	}
	if (cur) out.push(cur);
	return out.map((c) => ({ note: c.note, text: c.lines.join("\n").trim() })).filter((c) => c.text);
}

function checkTone(title: string): "ok" | "warn" | "muted" {
	if (/\bpass\b/i.test(title)) return "ok";
	if (/\b(issues|cannot|unclear)\b/i.test(title)) return "warn";
	return "muted";
}

/** Did the call or helper step fail? Info-level errors (a limit, a dropped connection) are not failures; a call that never got an answer was interrupted, not failed. */
function actionFailed(it: Extract<WorkItem, { kind: "action" }>): boolean {
	return it.error ? it.error.severity !== "info" : !it.ok && !it.running && !it.stopped;
}

/** The rows of the Work stream and what they add up to: calls, changes, failures (a failed attempt folded under a later success counts too). */
export function workStats(items: readonly WorkItem[]): { actions: number; changes: number; errors: number } {
	let actions = 0;
	let changes = 0;
	let errors = 0;
	for (const it of items) {
		if (it.kind === "action") {
			const n = it.count ?? 1;
			actions += n;
			if (it.isChange) changes += n;
			if (actionFailed(it)) errors++;
			errors += (it.failedAttempts ?? []).filter((f) => !f.error || f.error.severity !== "info").length;
		} else if (it.kind === "error") {
			if (it.severity !== "info") errors++;
		} else if (it.kind === "lane-group") {
			actions += it.tools;
			changes += it.changes;
			errors += it.errors;
		}
	}
	return { actions, changes, errors };
}

function buildSliceItems(slice: readonly LogEntry[], opts: SliceOpts, ctx: SliceCtx): WorkItem[] {
	// Pair tool calls with results first
	const consumed = new Set<number>();
	const rawItems: WorkItem[] = [];

	for (let i = 0; i < slice.length; i++) {
		const e = slice[i]!;
		if (consumed.has(e.n)) continue;

		// the structural entries have no row of their own: the system text and the run's own request (the chat shows what was asked), a model turn's
		// number and its tokens (the footer adds them up), the helper's start/step lines (its calls are rows of their own), the run's end (the status)
		if (e.kind === "system" || e.kind === "usage" || e.kind === "lane") continue;
		if (e.kind === "note" && /^turn\s+\d+$/i.test(e.title.trim())) continue;

		if (e.kind === "run") {
			if (e.title === "done") continue;
			rawItems.push({
				kind: "note",
				key: `run:${e.n}`,
				at: e.at,
				tag: "model",
				tone: "muted",
				title: tr("Modelis: {model}", { model: e.title }),
				text: e.text,
			});
			continue;
		}

		if (e.kind === "prompt") {
			// a message that reached the run while it worked is the user's own words: it stays visible. The run's own request is the chat's bubble.
			if (!/^message /.test(e.title)) continue;
			rawItems.push({
				kind: "note",
				key: `steer:${e.n}`,
				at: e.at,
				tag: "steer",
				tone: "muted",
				title: e.title.startsWith("message held") ? tr("Aizturētā ziņa nosūtīta kā šis gājiens") : tr("Ziņa gājiena laikā: aģents to izlasīs pēc soļa"),
				text: e.text,
				...(e.cut ? { cut: true } : {}),
			});
			continue;
		}

		if (e.kind === "note") {
			rawItems.push({
				kind: "note",
				key: `note:${e.n}`,
				at: e.at,
				tag: "note",
				tone: /log full/i.test(e.title) ? "warn" : "muted",
				title: e.title,
				text: e.text,
				...(e.cut ? { cut: true } : {}),
			});
			continue;
		}

		if (e.kind === "check") {
			rawItems.push({
				kind: "note",
				key: `chk:${e.n}`,
				at: e.at,
				tag: "check",
				tone: checkTone(e.title),
				title: tr("Pārbaude pirms pabeigšanas: {what}", { what: e.title }),
				text: e.text,
				...(e.cut ? { cut: true } : {}),
			});
			continue;
		}

		if (e.kind === "compact") {
			rawItems.push({
				kind: "note",
				key: `cmp:${e.n}`,
				at: e.at,
				tag: "compact",
				tone: /^failed/i.test(e.title) ? "warn" : "muted",
				title: tr("Saruna saspiesta: {what}", { what: e.title }),
				text: e.text,
				...(e.cut ? { cut: true } : {}),
			});
			continue;
		}

		if (e.kind === "result") {
			// every answer that has its call was taken with the call; this one has none in the log (the log stopped growing, or the call was written by an older version)
			const cut = e.cut || (e.chars !== undefined && e.chars > (e.text?.length ?? 0));
			rawItems.push({
				kind: "note",
				key: `res:${e.n}`,
				at: e.at,
				tag: "result",
				tone: e.ok === false ? "bad" : "muted",
				title: tr("Atbilde bez izsaukuma: {tool}", { tool: e.name ?? e.title }),
				text: e.text,
				...(cut ? { cut: true } : {}),
			});
			continue;
		}

		if (e.kind === "thinking") {
			const txt = (e.text ?? "").trim();
			if (!txt && !e.open) continue;
			const first = txt.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() ?? "";
			rawItems.push({
				kind: "thinking",
				key: `think:${e.n}`,
				at: e.at,
				text: txt,
				preview: trimAt(first, 110) || "…",
				// a thought still "open" in a run that ended was cut off: it does not spin
				open: e.open && !opts.runEnded,
			});
			continue;
		}

		if (e.kind === "text") {
			const txt = (e.text ?? "").trim();
			if (!txt) continue;
			let k = 0;
			let skipNotice = false;
			for (const part of splitOpenModelNotices(txt)) {
				if (part.kind === "model-switch") {
					if (part.model !== ctx.seenModel.current) {
						ctx.seenModel.current = part.model;
						skipNotice = false;
						rawItems.push({ kind: "model-switch", key: `ms:${e.n}:${k++}`, at: e.at, model: part.model, text: part.text });
					} else {
						// the same model again: the divider and its repeated sentence stay out
						skipNotice = true;
					}
					continue;
				}
				if (part.notice && skipNotice) {
					skipNotice = false;
					continue;
				}
				skipNotice = false;
				for (const chunk of splitAppNotes(part.text)) {
					if (chunk.note) {
						rawItems.push({
							kind: "note",
							key: `app:${e.n}:${k++}`,
							at: e.at,
							tag: "app",
							tone: "muted",
							title: trimAt(chunk.text.replace(/^\[lietotne\]\s*/i, ""), 140),
							...(chunk.text.length > 140 || chunk.text.includes("\n") ? { text: chunk.text } : {}),
						});
					} else {
						rawItems.push({
							kind: "text",
							key: `txt:${e.n}:${k++}`,
							at: e.at,
							n: e.n,
							text: chunk.text,
							...(e.n > ctx.afterN ? { after: true } : {}),
						});
					}
				}
			}
			continue;
		}

		if (e.kind === "confirm") {
			const b = describeBatch(e.name ?? e.title, e.text ?? "", opts.resolveSource);
			rawItems.push({
				kind: "confirm",
				key: `cfm:${e.n}`,
				at: e.at,
				tool: e.name ?? e.title,
				summary: b.summary,
				items: b.items,
				raw: e.text ?? "",
				exact: b.exact,
			});
			continue;
		}

		if (e.kind === "error" || e.kind === "retry") {
			const msg = (e.text ?? e.title ?? "").trim();
			const cl = classifyError("run", msg, false);
			rawItems.push({
				kind: "error",
				key: `err:${e.n}`,
				at: e.at,
				severity: e.kind === "retry" ? "warn" : cl?.severity ?? "error",
				title: cl?.title ?? trimAt(msg, 90),
				detail: msg || undefined,
			});
			continue;
		}

		if (e.kind === "tool") {
			let result: LogEntry | undefined;
			if (e.id) {
				for (let j = i + 1; j < slice.length; j++) {
					const cand = slice[j]!;
					if (cand.kind === "result" && cand.id === e.id) {
						result = cand;
						consumed.add(cand.n);
						break;
					}
				}
			}
			const toolName = e.name ?? e.title;
			const bName = baseName(toolName);

			if (bName === "update_plan") {
				const plan = parsePlanFromCall(e, result, opts.runEnded);
				if (plan) {
					rawItems.push(plan);
					continue;
				}
			}

			const desc = describeAction(toolName, e.text, result?.text, opts.resolveSource);
			const err = result ? classifyError(toolName, result.text, result.ok) : null;
			// internal tools stay out of the way only while they work: one that failed is always shown
			const failed = !!result && (result.ok === false || (!!err && err.severity !== "info"));
			if (desc.isInternal && !opts.showInternal && !failed) {
				ctx.hidden.n++;
				continue;
			}
			const ok = result ? result.ok !== false && !err : false;
			const interrupted = !result && opts.runEnded;

			rawItems.push({
				kind: "action",
				key: `act:${e.n}`,
				at: e.at,
				toolName,
				category: desc.category,
				label: desc.label,
				where: desc.where,
				detail: desc.detail,
				resultSummary: desc.resultSummary,
				isChange: !!desc.isChange,
				isInternal: !!desc.isInternal,
				running: !result && !opts.runEnded,
				...(interrupted ? { stopped: true } : {}),
				ok,
				ms: result?.ms,
				error: err ?? undefined,
				calls: [{ call: e, result }],
			});
		}
	}

	// Fold fixed retries (a failed action followed within 3 action items by a successful same-tool call). The failed one is kept: it hangs under the success
	// (failedAttempts, shown as its own dim row and counted in the failures), it is never dropped.
	let folded = rawItems;
	if (opts.foldRetries) {
		const skip = new Set<number>();
		const out: WorkItem[] = [];
		for (let i = 0; i < rawItems.length; i++) {
			if (skip.has(i)) continue;
			const cur = rawItems[i]!;
			if (cur.kind === "action" && !cur.running && !cur.stopped && !cur.ok) {
				const bCur = baseName(cur.toolName);
				let actionsBetween = 0;
				let matchIdx = -1;
				for (let j = i + 1; j < rawItems.length; j++) {
					const cand = rawItems[j]!;
					if (cand.kind !== "action") continue;
					if (baseName(cand.toolName) === bCur && cand.ok) {
						matchIdx = j;
						break;
					}
					actionsBetween++;
					if (actionsBetween > 3) break;
				}
				if (matchIdx >= 0) {
					const target = rawItems[matchIdx] as Extract<WorkItem, { kind: "action" }>;
					const prevFails = target.failedAttempts ?? [];
					target.failedAttempts = [...prevFails, { call: cur.calls[0]!.call, result: cur.calls[0]!.result, error: cur.error }];
					target.retriesFixed = target.failedAttempts.length;
					skip.add(i);
					continue;
				}
			}
			out.push(cur);
		}
		folded = out;
	}

	// Group consecutive batchable actions
	if (!opts.groupBatches) return folded;

	const grouped: WorkItem[] = [];
	let i = 0;
	while (i < folded.length) {
		const cur = folded[i]!;
		if (cur.kind !== "action" || !BATCHABLE_TOOLS.has(baseName(cur.toolName))) {
			grouped.push(cur);
			i++;
			continue;
		}
		const bName = baseName(cur.toolName);
		const run: Extract<WorkItem, { kind: "action" }>[] = [cur];
		let j = i + 1;
		while (j < folded.length) {
			const next = folded[j]!;
			if (next.kind === "action" && baseName(next.toolName) === bName && sameBatchSource(cur, next)) {
				run.push(next);
				j++;
			} else {
				break;
			}
		}
		if (run.length < 2) {
			grouped.push(cur);
			i = j;
			continue;
		}
		const anyRunning = run.some((x) => x.running);
		const anyStopped = run.some((x) => x.stopped);
		const firstErr = run.find((x) => x.error && x.error.severity !== "info")?.error;
		const allOk = !anyRunning && !anyStopped && run.every((x) => x.ok);
		const totalMs = run.reduce((acc, x) => acc + (x.ms ?? 0), 0);
		// the failed attempts folded under any member go with the group, not away
		const fails = run.flatMap((x) => x.failedAttempts ?? []);
		grouped.push({
			kind: "action",
			// the key of its first call, so a row the user opened stays open when the single call becomes a group (a key with the count would change with every added call)
			key: cur.key,
			at: cur.at,
			toolName: cur.toolName,
			category: cur.category,
			label: batchGroupTitle(bName, run),
			where: cur.where,
			isChange: cur.isChange,
			isInternal: false,
			running: anyRunning,
			...(anyStopped ? { stopped: true } : {}),
			ok: allOk,
			ms: totalMs > 0 ? totalMs : undefined,
			error: firstErr,
			count: run.length,
			...(fails.length ? { failedAttempts: fails, retriesFixed: fails.length } : {}),
			calls: run.flatMap((x) => x.calls),
		});
		i = j;
	}
	return grouped;
}

/** How the run ended according to its own log: its own `done` (ok) or its first `error` ("aborted" = the user stopped it). The first end wins, as in the log's own status.
 *  null = the log has no end (it is still going, or the app died). */
export function logEndOf(entries: readonly LogEntry[]): { status: LogStatus; n: number } | null {
	let best: { status: LogStatus; n: number } | null = null;
	for (const e of entries) {
		if (e.lane) continue;
		let status: LogStatus | null = null;
		if (e.kind === "run" && e.title === "done") status = "ok";
		else if (e.kind === "error") status = e.title.trim() === "aborted" || (e.text ?? "").trim() === "aborted" ? "stopped" : "failed";
		if (status && (!best || e.n < best.n)) best = { status, n: e.n };
	}
	return best;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** Takes the run's answer out of the stream when the chat shows it in its own bubble. See BuildWorkItemsOpts.suppressAnswer. */
function dropAnswer(
	items: WorkItem[],
	mainEntries: readonly LogEntry[],
	end: { status: LogStatus; n: number } | null,
	runEnded: boolean,
	sup: { text?: string } | undefined,
): WorkItem[] {
	if (!sup) return items;
	const isText = (it: WorkItem): it is Extract<WorkItem, { kind: "text" }> => it.kind === "text" && !it.after;
	if (sup.text !== undefined) {
		const bubble = norm(sup.text);
		if (!bubble) return items;
		// the live bubble is every text of the run in one; after a reload it is the last message only. Whatever of the stream is really in it is the same text.
		return items.filter((it) => {
			if (it.kind === "note" && it.tag === "app") {
				// a "[lietotne]" paragraph written inside the run is part of the live bubble too; one written after the run's own end never is
				const at = Number(/^app:(\d+):/.exec(it.key)?.[1] ?? 0);
				if (end && at > end.n) return true;
				const nt = norm((it.text ?? it.title).replace(/^\s*\[lietotne\]\s*/i, ""));
				if (!nt) return true;
				return !(nt.length >= 12 ? bubble.includes(nt) : bubble === nt);
			}
			if (!isText(it)) return true;
			const t = norm(it.text);
			if (!t) return true;
			return !(t.length >= 12 ? bubble.includes(t) : bubble === t || bubble.endsWith(t));
		});
	}
	// no bubble text to compare with: only the last text after the run's last tool call can be the answer, and only when the run ended with its answer (or still goes)
	if (!(end ? end.status === "ok" : !runEnded)) return items;
	let lastToolN = 0;
	for (const e of mainEntries) if (e.kind === "tool" || e.kind === "result") lastToolN = Math.max(lastToolN, e.n);
	let idx = -1;
	for (let i = items.length - 1; i >= 0; i--) {
		const it = items[i]!;
		if (isText(it) && it.n > lastToolN) {
			idx = i;
			break;
		}
	}
	return idx < 0 ? items : items.filter((_, i) => i !== idx);
}

export function buildWorkView(entries: readonly LogEntry[], opts: BuildWorkItemsOpts = {}): WorkView {
	const end = logEndOf(entries);
	const cfg: SliceOpts = {
		groupBatches: opts.groupBatches ?? true,
		foldRetries: opts.foldRetries ?? true,
		showInternal: opts.showInternal ?? false,
		// the log's own end is firm evidence too
		runEnded: opts.runEnded ?? end !== null,
		resolveSource: opts.resolveSource,
	};

	const hidden = { n: 0 };
	const mainEntries = entries.filter((e) => !e.lane);
	const byLane = new Map<string, LogEntry[]>();
	for (const e of entries) {
		if (!e.lane) continue;
		let arr = byLane.get(e.lane.id);
		if (!arr) {
			arr = [];
			byLane.set(e.lane.id, arr);
		}
		arr.push(e);
	}

	const mainItems = dropAnswer(
		buildSliceItems(mainEntries, cfg, { seenModel: { current: null }, hidden, afterN: end?.n ?? Number.POSITIVE_INFINITY }),
		mainEntries,
		end,
		cfg.runEnded,
		opts.suppressAnswer,
	);
	const placed: { atN: number; item: WorkItem }[] = mainItems.map((item) => {
		const n =
			item.kind === "action"
				? (item.calls[0]?.call.n ?? 0)
				: item.kind === "text"
					? item.n
					: Number(/\d+/.exec(item.key)?.[0] ?? 0);
		return { atN: n, item };
	});

	for (const chunk of byLane.values()) {
		const lane = chunk[0]!.lane!;
		const subItems = buildSliceItems(chunk, cfg, { seenModel: { current: null }, hidden, afterN: Number.POSITIVE_INFINITY });
		const stats = workStats(subItems);
		const endE = chunk.find((e) => e.kind === "lane" && e.title.startsWith("end:"));
		// a helper is over when it said so (its end, or its own done); one that did not, in a run that is over, was cut off
		const finished = !!endE || chunk.some((e) => e.kind === "run" && e.title === "done");
		const lastText = [...subItems].reverse().find((x): x is Extract<WorkItem, { kind: "text" }> => x.kind === "text")?.text;
		const report = endE?.text?.trim() || lastText;
		// what it was asked: the prompt of its first attempt (the log's `start` line carries no text)
		const brief = chunk.find((e) => e.kind === "prompt" && !/^message /.test(e.title))?.text?.trim();
		placed.push({
			atN: chunk[0]!.n,
			item: {
				kind: "lane-group",
				key: `lane:${lane.id}:${chunk[0]!.n}`,
				at: chunk[0]!.at,
				endedAt: chunk[chunk.length - 1]!.at,
				lane,
				items: subItems,
				tools: stats.actions,
				changes: stats.changes,
				errors: stats.errors,
				running: !finished && !cfg.runEnded,
				...(!finished && cfg.runEnded ? { stopped: true } : {}),
				...(endE?.ok === false ? { failed: true } : {}),
				...(brief ? { brief: brief.length > 600 ? `${brief.slice(0, 600)}…` : brief } : {}),
				report,
			},
		});
	}

	return { items: placed.sort((a, b) => a.atN - b.atN).map((p) => p.item), hiddenInternal: hidden.n };
}

export function buildWorkItems(entries: readonly LogEntry[], opts: BuildWorkItemsOpts = {}): WorkItem[] {
	return buildWorkView(entries, opts).items;
}

/** A confirm card's batch as one text per call. The coordinator sends `JSON.stringify(batch).slice(0, 4000)` (a JSON array of {tool, args}), the log keeps it pretty-printed.
 *  `exact` = the whole array was read; a batch cut at 4000 characters is split at each `{"tool":"…"` so every call still keeps its own arguments. */
export function splitBatch(batchText: string): { calls: { tool: string; args: string }[]; exact: boolean } {
	const text = batchText.trim();
	try {
		const v = JSON.parse(text) as unknown;
		if (Array.isArray(v)) {
			const calls: { tool: string; args: string }[] = [];
			for (const x of v) {
				if (!x || typeof x !== "object" || typeof (x as { tool?: unknown }).tool !== "string") return { calls: [], exact: false };
				const a = (x as { args?: unknown }).args;
				calls.push({ tool: (x as { tool: string }).tool, args: typeof a === "string" ? a : JSON.stringify(a ?? {}) });
			}
			return { calls, exact: true };
		}
	} catch {
		// cut at the limit, or not JSON
	}
	const re = /\{\s*"tool"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
	const found: { tool: string; at: number }[] = [];
	let m: RegExpExecArray | null;
	while ((m = re.exec(text)) !== null) found.push({ tool: m[1]!.replace(/\\"/g, '"'), at: m.index });
	return { calls: found.map((f, i) => ({ tool: f.tool, args: text.slice(f.at, found[i + 1]?.at ?? text.length) })), exact: false };
}

export function describeBatch(
	toolList: string,
	batchText: string,
	resolveSource?: (id: string) => string | null,
): { summary: string; items: { tool: string; desc: ActionDesc }[]; exact: boolean } {
	const tools = toolList.split(",").map((s) => s.trim()).filter(Boolean);
	const split = splitBatch(batchText);

	let items: { tool: string; desc: ActionDesc }[] = [];
	let exact = false;
	if (split.calls.length > 0) {
		// every call is described from its own arguments
		items = split.calls.map((c) => ({ tool: c.tool, desc: describeAction(c.tool, c.args, undefined, resolveSource) }));
		exact = split.exact;
	} else {
		const lines = batchText
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter((l) => l && !/^\[lietotne\]/i.test(l));
		if (lines.length === tools.length && lines.length > 0) {
			items = tools.map((t, i) => ({ tool: t, desc: describeAction(t, lines[i], undefined, resolveSource) }));
		} else if (tools.length === 1) {
			items = [{ tool: tools[0]!, desc: describeAction(tools[0]!, batchText, undefined, resolveSource) }];
		} else {
			// several calls and no way to tell whose arguments are whose: never give them all the first one's
			items = tools.map((t) => ({ tool: t, desc: describeAction(t, undefined, undefined, resolveSource) }));
		}
	}

	const summary =
		items.length > 0
			? items.map((x) => x.desc.label).slice(0, 3).join(" · ") + (items.length > 3 ? ` (+${items.length - 3})` : "")
			: toolList;
	return { summary, items, exact };
}

export function activityToWorkItems(
	lines: readonly Activity[],
	resolveSource?: (id: string) => string | null,
	opts: { runEnded?: boolean } = {},
): WorkItem[] {
	const out: WorkItem[] = [];
	// the feed's own end line is firm evidence; the caller may know better (a transcript record)
	const ended = opts.runEnded ?? (lines.length > 0 && !isRunningLines(lines));
	const lanes = lanesOf([...lines]);
	const laneAt = new Set<string>();
	for (let i = 0; i < lines.length; i++) {
		const a = lines[i]!;
		const at = Date.parse(a.at) || 0;
		const id = a.step ?? String(i);
		if (a.lane) {
			if (laneAt.has(a.lane.id)) continue;
			laneAt.add(a.lane.id);
			const v = lanes.find((l) => l.id === a.lane!.id);
			if (!v) continue;
			const items: WorkItem[] = v.steps.map((s) => {
				const cat = mapActKindToCategory(s.tool);
				const stopped = s.status === "running" && ended;
				return {
					kind: "action",
					key: `act-lane:${v.id}:${s.n}`,
					at,
					toolName: "",
					category: cat,
					label: trDyn(s.text),
					isChange: cat === "change",
					isInternal: false,
					running: s.status === "running" && !ended,
					...(stopped ? { stopped: true } : {}),
					ok: s.status === "ok",
					calls: [],
				};
			});
			const stats = workStats(items);
			out.push({
				kind: "lane-group",
				key: `act-lane:${v.id}`,
				at,
				endedAt: at,
				lane: { id: v.id, label: v.label, ...(v.agent ? { agent: v.agent } : {}) },
				items,
				tools: Math.max(stats.actions, v.steps.length),
				changes: stats.changes,
				errors: v.steps.filter((s) => s.status === "failed").length,
				running: v.status === "running" && !ended,
				...(v.status === "running" && ended ? { stopped: true } : {}),
				...(v.status === "failed" ? { failed: true } : {}),
				...(v.brief ? { brief: v.brief } : {}),
				...(v.report ? { report: v.report } : {}),
			});
			continue;
		}
		if (a.kind === "thinking") {
			const txt = (a.detail ?? a.text).trim();
			out.push({
				kind: "thinking",
				key: `act-think:${id}`,
				at,
				text: txt,
				preview: trimAt(a.text, 110),
				open: a.status === "running" && !ended,
			});
			continue;
		}
		if (a.kind === "tool") {
			const cat = mapActKindToCategory(a.tool ?? "other");
			const err = a.status === "failed" ? classifyError("tool", a.detail ?? a.text, false) : null;
			const label = resolveSource && a.source ? trDyn(a.text) : trDyn(a.text);
			const stopped = a.status === "running" && ended;
			out.push({
				kind: "action",
				key: `act-step:${id}`,
				at,
				toolName: a.tool ?? "tool",
				category: cat,
				label,
				isChange: cat === "change",
				isInternal: false,
				running: a.status === "running" && !ended,
				...(stopped || a.status === "stopped" ? { stopped: true } : {}),
				ok: a.status === "ok",
				error: err ?? undefined,
				calls: [],
			});
			continue;
		}
		if (a.kind === "note") {
			out.push({
				kind: "note",
				key: `act-note:${id}`,
				at,
				tag: "app",
				tone: "muted",
				title: trimAt(a.text, 140),
				...(a.detail || a.text.length > 140 ? { text: a.detail ?? a.text } : {}),
			});
			continue;
		}
		if (a.kind === "confirm") {
			out.push({
				kind: "note",
				key: `act-cfm:${id}`,
				at,
				tag: "confirm",
				tone: a.status === "ok" ? "ok" : a.status === "failed" ? "bad" : "muted",
				title: trimAt(a.text, 140),
				...(a.detail ? { text: a.detail } : {}),
			});
			continue;
		}
		if (a.kind === "error") {
			const cl = classifyError("run", a.detail ?? a.text, false);
			out.push({
				kind: "error",
				key: `act-err:${id}`,
				at,
				severity: cl?.severity ?? "error",
				title: cl?.title ?? trimAt(a.text, 90),
				detail: a.detail ?? a.text,
			});
		}
	}
	return out;
}

const isRunningLines = (lines: readonly Activity[]) => lines.length > 0 && !lines.some((l) => l.kind === "done" || l.kind === "error");

/** The run as the transcript's RunRecord kept it, for when the log is gone (it is deleted after 30 days): its steps, helpers, approvals, notices and what the app said after the answer.
 *  The record has no times or order between its parts: steps, helpers, approvals, notices, the agent's own text, how it ended, then what came after the answer. */
export function recordToWorkItems(run: RunRecord): WorkItem[] {
	const out: WorkItem[] = [];
	(run.stepList ?? []).forEach((s, i) => {
		const desc = s.tool ? describeAction(s.tool) : null;
		const failed = s.status === "failed";
		const err: ClassifiedError | undefined = failed
			? (classifyError(s.tool ?? "run", s.detail, false) ?? { severity: "error", title: trimAt(s.detail ?? s.label, 90), detail: s.detail })
			: undefined;
		out.push({
			kind: "action",
			key: `rec:${i}`,
			at: 0,
			toolName: s.tool ?? "",
			category: desc?.category ?? "analyze",
			label: s.label,
			isChange: !!desc?.isChange,
			isInternal: false,
			running: false,
			...(s.status === "stopped" ? { stopped: true } : {}),
			ok: s.status === "ok",
			ms: s.ms,
			error: err,
			calls: [],
			...(s.detail ? { recordDetail: s.detail } : {}),
		});
	});
	for (const l of run.lanes) {
		const items: WorkItem[] = l.tools.map((t, i) => ({
			kind: "action",
			key: `rec-lane:${l.id}:${i}`,
			at: 0,
			toolName: "",
			category: "analyze",
			label: t,
			isChange: false,
			isInternal: false,
			running: false,
			ok: true,
			calls: [],
		}));
		out.push({
			kind: "lane-group",
			key: `rec-lane:${l.id}`,
			at: 0,
			endedAt: l.ms ?? 0,
			lane: { id: l.id, label: l.label, ...(l.agent ? { agent: l.agent } : {}) },
			items,
			tools: l.tools.length,
			changes: 0,
			errors: l.ok ? 0 : 1,
			running: false,
			...(l.ok ? {} : { failed: true }),
			...(l.brief ? { brief: l.brief } : {}),
			...(l.report ? { report: l.report } : {}),
		});
	}
	for (const c of run.confirms ?? []) {
		const b = describeBatch(c.tool, c.batch);
		out.push({
			kind: "confirm",
			key: `rec-cfm:${c.id}`,
			at: 0,
			tool: c.tool,
			summary: b.summary,
			items: b.items,
			raw: c.batch,
			exact: b.exact,
			answer: c.allow === true ? "allow" : c.allow === false ? "deny" : "none",
		});
	}
	(run.notices ?? []).forEach((t, i) => {
		out.push({ kind: "note", key: `rec-notice:${i}`, at: 0, tag: "app", tone: "muted", title: trimAt(t.replace(/^\s*\[lietotne\]\s*/i, ""), 140), ...(t.length > 140 || t.includes("\n") ? { text: t } : {}) });
	});
	(run.notes ?? []).forEach((t, i) => {
		if (t.trim()) out.push({ kind: "text", key: `rec-text:${i}`, at: 0, n: 0, text: t.trim() });
	});
	if (run.error) {
		const cl = classifyError("run", run.error, false);
		out.push({ kind: "error", key: "rec-error", at: 0, severity: cl?.severity ?? "error", title: cl?.title ?? trimAt(run.error, 90), detail: run.error });
	} else if (run.end === "stopped") {
		out.push({ kind: "note", key: "rec-end", at: 0, tag: "record", tone: "warn", title: tr("Gājiens tika apturēts") });
	} else if (run.end === "failed" || (!run.ok && !run.end)) {
		out.push({ kind: "note", key: "rec-end", at: 0, tag: "record", tone: "bad", title: tr("Gājiens neizdevās") });
	}
	(run.after ?? []).forEach((t, i) => {
		out.push({ kind: "note", key: `rec-after:${i}`, at: 0, tag: "app", tone: "muted", title: trimAt(t.replace(/^\s*\[lietotne\]\s*/i, ""), 140), ...(t.length > 140 || t.includes("\n") ? { text: t } : {}) });
	});
	return out;
}

/** A run's tokens from its log's `usage` entries (every lane included, as the log's own totals); null = the log has none. */
export function usageFromLog(entries: readonly LogEntry[]): { turns: number; input: number; output: number; cacheRead: number; cacheWrite: number; cost: number | null } | null {
	let any = false;
	const u = { turns: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: null as number | null };
	for (const e of entries) {
		if (e.kind !== "usage" || !e.usage) continue;
		any = true;
		u.turns++;
		u.input += e.usage.input;
		u.output += e.usage.output;
		u.cacheRead += e.usage.cacheRead;
		u.cacheWrite += e.usage.cacheWrite;
		if (e.usage.cost !== null) u.cost = (u.cost ?? 0) + e.usage.cost;
	}
	return any ? u : null;
}

export interface SourceView {
	id: string;
	title: string;
	state: "reading" | "read" | "failed";
	/** facts proposed from it (set_fact calls that went through) */
	facts: number;
}

/** The sources a run touched, from its log: one chip per source with how it went. A call with no answer is "reading" while the run goes and "failed" when it ended. */
export function sourcesFromLog(entries: readonly LogEntry[], title: (id: string) => string | null, runEnded: boolean): SourceView[] {
	const results = new Map<string, LogEntry>();
	for (const e of entries) if (e.kind === "result" && e.id) results.set(e.id, e);
	const out = new Map<string, SourceView & { ok: number; bad: number; open: number }>();
	for (const e of entries) {
		if (e.kind !== "tool") continue;
		const name = e.name ?? e.title;
		const sid = sourceIdOf(name, e.text);
		if (!sid) continue;
		let v = out.get(sid);
		if (!v) {
			v = { id: sid, title: title(sid) ?? sid, state: "reading", facts: 0, ok: 0, bad: 0, open: 0 };
			out.set(sid, v);
		}
		const r = e.id ? results.get(e.id) : undefined;
		if (!r) {
			if (runEnded) v.bad++;
			else v.open++;
		} else if (r.ok === false) v.bad++;
		else {
			v.ok++;
			if (baseName(name) === "set_fact") v.facts++;
		}
	}
	return [...out.values()].map(({ ok, bad, open, ...v }) => ({ ...v, state: open > 0 ? "reading" : ok > 0 ? "read" : bad > 0 ? "failed" : "reading" }));
}

/** Puts `value` last in a map that keeps at most `max` entries: the oldest go first. */
export function touchBounded<K, V>(map: Map<K, V>, key: K, value: V, max: number): void {
	map.delete(key);
	map.set(key, value);
	while (map.size > max) {
		const oldest = map.keys().next();
		if (oldest.done) break;
		map.delete(oldest.value);
	}
}

/** The text cut to `max` characters, and whether what is shown is not the whole (cut here, cut by the log at its limit, or an answer longer than what was kept). */
export function clip(text: string, max: number, cut?: boolean, chars?: number): { text: string; cut: boolean } {
	const over = text.length > max;
	return { text: over ? text.slice(0, max) : text, cut: over || !!cut || (chars !== undefined && chars > text.length) };
}

/** A log may be remembered as the final one only when nothing in it can still grow: a block that is still `open` (the app's own revision note after the run's end is never
 *  closed, and its result can land long after, while Revit shows a dialog) is read again instead of being remembered. */
export function logIsFinal(entries: readonly LogEntry[]): boolean {
	return !entries.some((e) => e.open);
}

/** Drops the oldest entries of a map until what it holds weighs no more than `maxTotal` (the weight of each entry is its `size`). */
export function trimToTotal<K>(map: Map<K, { size: number }>, maxTotal: number): void {
	let total = 0;
	for (const v of map.values()) total += v.size;
	for (const k of [...map.keys()]) {
		if (total <= maxTotal) break;
		total -= map.get(k)!.size;
		map.delete(k);
	}
}

/** Rough weight of a log in characters: a log of many MB is not kept in memory for later. */
export function logSize(entries: readonly LogEntry[]): number {
	let n = 0;
	for (const e of entries) n += (e.text?.length ?? 0) + e.title.length + 64;
	return n;
}
