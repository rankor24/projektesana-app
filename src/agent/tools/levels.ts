// Approval levels (design doc 4.2, work plan "Agent tools"). Every tool the agent can reach has one; a tool without one is
// treated as `never`. The gate runs in the main process on pi's beforeToolCall hook, for the app's tools and Revit's alike.
import { AUTO_STILL_ASKS_CALLS, AUTO_STILL_ASKS_TOOLS } from "../../shared/auto-mode.js";
import type { BeforeToolCallContext, BeforeToolCallResult } from "@earendil-works/pi-agent-core";

export type Level = "read" | "propose" | "annotate" | "run" | "confirm" | "never";

export const LEVEL_LABEL: Record<Level, string> = {
	read: "auto, lasa",
	propose: "auto, kā priekšlikums",
	annotate: "auto, anotē",
	run: "auto, palaiž",
	confirm: "apstiprina lietotājs (pa partijām)",
	never: "nekad",
};

/** Tools whose level is fixed at `never` whatever any table says. Empty since 2.23.0: send_code_to_revit was here until the user unblocked it on 2026-11-30 ("allow full use of
 *  mcp", confirmed "OK" in the thread); it is now a change like every other Revit change (confirm, no click, the project's working copy only), and revitCodeBlock keeps it from
 *  switching, saving-as or closing documents. run_app_snippet (the 2026-11-30 review) is the Revit MCP server's path for the app's own fixed snippets, outside the
 *  add-in's code sandbox (revit/exports.ts runSnippet): never a model's. family_code_sandboxed (2.27.0; run_family_code is the name an earlier plan gave it) is the server's
 *  family tool: it saves into whatever outputDir it is given, so a model could name B:. Agents reach it only through revit_family_inspect / revit_family_edit
 *  (revit-families.ts), which fix the folder to the project's work\families. */
export const ALWAYS_NEVER = new Set<string>(["run_app_snippet", "family_code_sandboxed", "run_family_code"]);

/** The app's family tools whose `code` is C# for the add-in's sandbox (revit-families.ts): pre-checked like send_code_to_revit. */
export const FAMILY_CODE_TOOLS: ReadonlySet<string> = new Set(["revit_family_inspect", "revit_family_edit"]);

export type LevelOf = (tool: string) => Level;

/** `confirm` tools that only change the app's own project data (never an office folder, never a model file): the draft delivery and its staging folder in the app's data folder, and the
 *  room table the app read from a document (it can be read again from the document). The user's ruling of 2026-11-26: an agent works on its own where it touches only its own copy,
 *  so these need no click. They stay `confirm` in the tables (a delegate lane still never gets them); the gate lifts the click (thread-runner.ts). */
export const OWN_DATA_TOOLS: ReadonlySet<string> = new Set(["start_delivery", "unstage_file", "delete_inventory_rooms"]);

/** The .rvt paths an `open_document` call names, wherever the Revit MCP puts them in its arguments (strings, a few levels of nesting). */
export function rvtPathsOf(args: unknown): string[] {
	const out: string[] = [];
	const walk = (v: unknown, depth: number) => {
		if (typeof v === "string") {
			if (/\.rvt$/i.test(v.trim())) out.push(v.trim());
		} else if (depth < 3 && v && typeof v === "object") for (const x of Object.values(v)) walk(x, depth + 1);
	};
	walk(args, 0);
	return out;
}

/** The Revit tools an agent has instead of a shell: the names the refusal below gives the agent (kept next to the rule so they cannot drift apart). */
export const REVIT_INSTEAD = "Revit MCP rīki (get_current_view_info, get_current_view_elements, operate_element, …) un lietotnes rīki revit_list_views, revit_open_view, revit_get_view_settings, revit_set_view_settings, revit_get_schedule, revit_set_schedule_filter, revit_set_schedule_formatting, revit_list_models, revit_read_parameters, revit_set_parameter, list_phases, set_element_phase, duplicate_type, find_family_files, load_family, change_element_type, revit_list_grids_levels, revit_create_grids, revit_rename_elements, revit_renumber_grids, revit_edit_levels, revit_transform_elements, revit_align_elements, revit_join_geometry, revit_create_opening, revit_create_stairs, revit_create_railing, revit_tag_elements, revit_dimension_rooms, revit_create_view, revit_place_views, revit_draw_boundaries, revit_edit_material, revit_set_workset, revit_link_model, revit_groups, revit_text_notes, revit_detail_lines, revit_list_view_filters, revit_view_filters, revit_family_inspect, revit_family_edit (jebkura saime: modelī, B: bibliotēkā, atvērta .rfa, no šablona), pointcloud_list, pointcloud_plane_fit, pointcloud_detect_levels, pointcloud_fit_wall, pointcloud_find_openings, pointcloud_fit_pipe, pointcloud_diff_clouds, pointcloud_clash_check, pointcloud_link, pointcloud_color_mode, pointcloud_align, pointcloud_deviation, pointcloud_clips (punktu mākoņi); ja neviens rīks to nedara: send_code_to_revit (C# aktīvajā darba kopijā)";

// Driving a window from a script: UI Automation, synthetic keys and mouse, window messages, the shell's own window scripting.
const UI_AUTOMATION = /UIAutomationClient|UIAutomationTypes|System\.Windows\.Automation|SendKeys|AppActivate|SetForegroundWindow|keybd_event|mouse_event|\bSendInput\b|\bPostMessage|\bSendMessage|WScript\.Shell|Microsoft\.VisualBasic\.Interaction|SetCursorPos/i;
// Taking hold of a Revit process, or going round the Revit MCP to the add-in (its instance files, journal files).
const REVIT_PROCESS = /revit\.exe|RevitMCP|\.jrn\b|(?=[\s\S]*\brevit\b)(?=[\s\S]*(?:get-process|stop-process|start-process|wait-process|taskkill|tasklist|processname|mainwindow|\.kill\(|get-ciminstance|get-wmiobject|wmic|invoke-item|\bii\s))/i;

/** `run_command` may never drive Revit (the user's rule, 2026-11-24: "never allowed"): no clicking through its windows, no taking hold of its process, no side door round the
 *  Revit MCP. Returns the refusal, or null. UI automation of any window is refused too: the agent has no use for it, and a script that does not name Revit can still click in it. */
export function revitShellBlock(command: string): string | null {
	if (!UI_AUTOMATION.test(command) && !REVIT_PROCESS.test(command)) return null;
	return `run_command nedrīkst vadīt Revit (ne UI automatizācija, ne Revit procesa vadība, ne apiešana ap Revit MCP) — lietotājs to neatļauj nekad. Lieto: ${REVIT_INSTEAD}. Ja vajadzīgajai Revit darbībai rīka nav, lieto send_code_to_revit; komandrindu Revit vadīšanai nelieto nekad. Revit uznirstošo logu (kļūda, jautājums, kas bloķē Revit) apskati un atbildi ar popup_look, popup_click, popup_key, popup_type un popup_press.`;
}

// What code sent to Revit may not do: switch, save as, close or create a document. The working-copy check is made before a batch runs, on the document that is active then; code that
// opens or saves-as another file would carry the rest of the batch (and later ones) into a document nobody checked, or write a model file the app does not own (an office file on B:).
// open_document, save_document and revit_save_copy do these, under their own checks.
// Every save (the 2026-11-30 review: `.Save()` with no arguments, another open model's save, sync to central, cloud save all passed the first version), and
// every call that writes outside the active document: export, print, a new local, relinquish, transmission data, the shared parameter file.
const REVIT_DOC_SWITCH =
	/\bSave\w*\s*\(|\bSynchroniz\w*\s*\(|\.Close\s*\(|\bOpenAndActivateDocument\w*\s*\(|\bOpen\w*Document\w*\s*\(|\bOpenDocumentFile\s*\(|\bNew\w*Document\s*\(|\bEnable\w*Worksharing\s*\(|\bPostCommand\s*\(|\.Export\w*\s*\(|\.Print\s*\(|\bSubmitPrint\s*\(|\bCopyModel\s*\(|\bCreateNewLocal\s*\(|\bRelinquishOwnership\s*\(|\bCheckout(?:Elements|Worksets)\s*\(|\bWriteTransmissionData\s*\(|\bSharedParametersFilename\b|\bWriteJournalComment\s*\(/;
// Files, processes, the network, reflection and anything that runs code the text cannot see (dynamic, expression trees, native calls), the Revit UI, and
// events that outlive the call. System.IO.Path (pure text) stays allowed.
// Note (2.28.0, issue ai_mx4m8v1a6qplh): ScheduleDefinition.GetField and Schema.GetField are plain Revit DB API, not reflection — only match GetField(s)
// on typeof(...)/GetType() here; the add-in's Roslyn CodeSandbox still semantically blocks every System.Type.GetField(s) call even through variables.
// The 2.28.0 review: GetFields( (plural, reflection only — no Revit API has it) is refused everywhere, also on a Type kept in a variable.
const CODE_OUTSIDE =
	/\bSystem\s*\.\s*IO\s*\.\s*(?!Path\b)\w|\b(?:File|Directory|FileInfo|DirectoryInfo|FileStream|StreamWriter|StreamReader|FileSystemInfo|DriveInfo)\s*[.(]|\bnew\s+(?:FileInfo|DirectoryInfo|FileStream|StreamWriter|StreamReader)\b|\bGetTempFileName\b|\bSystem\s*\.\s*Diagnostics\b|\bProcess\s*\.\s*Start\b|\bProcessStartInfo\b|\bSystem\s*\.\s*(?:Reflection|Net|Runtime|Threading|Linq\s*\.\s*Expressions|CodeDom|Management)\b|\bMicrosoft\s*\.\s*(?:Win32|CSharp|CodeAnalysis|VisualBasic)\b|\b(?:Assembly|Activator|AppDomain|AppContext|Environment|Marshal|Registry)\s*\.|\bGetType\s*\(\s*"|\bType\s*\.\s*GetType\b|(?:typeof\s*\([^)]*\)|\.\s*GetType\s*\(\s*\))\s*\.\s*GetField\s*\(|\.\s*GetFields\s*\(|\.\s*(?:GetMethods?|GetProperty|GetProperties|GetMember|GetMembers|GetConstructors?|InvokeMember|GetRuntimeMethods?|DynamicInvoke)\s*\(|\.\s*Assembly\b|\bDllImport\b|\bextern\b|\bdynamic\b|\bunsafe\b|\bAutodesk\s*\.\s*Revit\s*\.\s*UI\b|\b(?:UIApplication|UIDocument|TaskDialog|RevitCommandId)\b|\.\s*\w*(?:Changed|Opened|Opening|Saving|Saved|Closing|Closed|Idling|Processing|Synchroniz\w*|Exporting|Printing|Showing)\s*\+=/;

// The 2026-11-30 re-review: a part atom written to any path, global registrations (updaters, failure processors, services), library paths, macros, other open
// documents (Application.Documents, a link's document, a family opened for editing), and types declared by the code (an updater would run after the call).
const CODE_REACH =
	/\bExtractPartAtom\w*\s*\(|\bUpdaterRegistry\b|\b(?:Register|Unregister)\w*\s*\(|\bSetLibraryPaths\b|\bMacros?\b|\bMacroManager\b|\bExternalService\w*\b|\.\s*Documents\b|\bDocumentSet\b|\bGetLinkDocument\s*\(|\bEditFamily\s*\(|\bCreateFailureDefinition\b|\bPublishCoordinates\b|\bRequestSystemsAnalysis\b|\b(?:class|struct|interface|record|enum)\s+[A-Za-z_]\w*\s*[:{(<]|^\s*#/m;

/** The code as C# sees it, with every string and char literal emptied ("" and ' ') and every comment removed: the checks below read code, not text in it. */
export function codeOnly(code: string): string {
	let out = "";
	for (let i = 0; i < code.length; i++) {
		const c = code[i]!;
		if (c === "/" && code[i + 1] === "/") { const n = code.indexOf("\n", i); if (n < 0) break; i = n - 1; continue; }
		if (c === "/" && code[i + 1] === "*") { const n = code.indexOf("*/", i + 2); if (n < 0) break; i = n + 1; out += " "; continue; }
		if (c === "'") { i++; while (i < code.length && code[i] !== "'") i += code[i] === "\\" ? 2 : 1; out += "' '"; continue; }
		if (c === '"' || ((c === "@" || c === "$") && code[i + 1] === '"') || (c === "$" && code[i + 1] === "@") || (c === "@" && code[i + 1] === "$")) {
			let j = i;
			while (code[j] !== '"') j++;
			const verbatim = code.slice(i, j).includes("@");
			for (j++; j < code.length; j++) {
				if (verbatim && code[j] === '"' && code[j + 1] === '"') { j++; continue; }
				if (!verbatim && code[j] === "\\") { j++; continue; }
				if (code[j] === '"') break;
			}
			i = j;
			out += '""';
			continue;
		}
		out += c;
	}
	return out;
}

/** True when the code closes more braces than it opens at some point (strings and comments not counted): it would close the add-in's wrapper (the method,
 *  the class) and could declare members or types of its own outside the call. */
export function closesWrapper(code: string): boolean {
	let depth = 0;
	for (const c of codeOnly(code)) {
		if (c === "{") depth++;
		else if (c === "}" && --depth < 0) return true;
	}
	return false;
}

/** send_code_to_revit (unblocked 2026-11-30): the code may change the active working copy like any tool, and nothing else. Returns the refusal, or null.
 *  A text check, so it cannot be airtight; since the 2026-11-30 review the add-in has its own sandbox on the compiled code (revit-mcp CodeSandbox.cs, checked
 *  on symbols, not text) and refuses saves, syncs, opens, exports and changes of any other document while the code runs (CodeCallGuard.cs). This check
 *  answers the agent before the call, on the code with its strings and comments left out (codeOnly). Since the third review the app offers the tool only through a
 *  server that sends it to the add-in's sandboxed command (revit-levels.ts revitLevelsFor), and an add-in from before the sandbox refuses that command. */
export function revitCodeBlock(args: unknown, tool = "send_code_to_revit"): string | null {
	const why = codeBlockOf(args);
	if (!why || tool === "send_code_to_revit") return why;
	// the family tools (revit-families.ts): the same rules, named after the tool; `document` there is the family, and the tool itself saves it into work\families
	return `${tool}${why.slice("send_code_to_revit".length)} (${tool}: \`document\` ir saimes dokuments; saimi atver, saglabā projekta work\\families mapē un ielādē pats rīks.)`;
}

function codeBlockOf(args: unknown): string | null {
	const code = String((args as { code?: unknown } | null)?.code ?? "");
	const c = codeOnly(code);
	if (REVIT_DOC_SWITCH.test(c))
		return "send_code_to_revit nedrīkst saglabāt, sinhronizēt, pārslēgt, atvērt, aizvērt, izveidot, eksportēt vai drukāt dokumentu (Save, SaveAs, SynchronizeWithCentral, Close, Open…, New…Document, Export, Print, PostCommand, CopyModel, RelinquishOwnership): tad izmaiņas nonāktu modelī vai failā, ko lietotne nepārbaudīja (arī biroja modelī B:). Lieto open_document, save_document vai revit_save_copy; kods maina tikai aktīvo darba kopiju.";
	if (closesWrapper(code) || CODE_REACH.test(c))
		return "send_code_to_revit nedrīkst aizvērt ietvara iekavas, deklarēt savus tipus (class, struct, interface, record, enum), sasniegt citus atvērtos dokumentus (Application.Documents, saistītā modeļa dokuments, EditFamily), reģistrēt neko globāli (Register…, UpdaterRegistry, ExternalService), mainīt bibliotēku ceļus, palaist makro vai rakstīt part atom failu (ExtractPartAtom): kods maina tikai aktīvo darba kopiju ar Revit DB API un parasto .NET. Revit dokumentiem lieto open_document, save_document, revit_list_models.";
	if (CODE_OUTSIDE.test(c))
		return "send_code_to_revit nedrīkst strādāt ar failiem, procesiem, tīklu, refleksiju (Assembly, GetMethod, Activator), dynamic, Revit UI vai notikumiem (DocumentChanged += …): kods maina tikai aktīvo darba kopiju ar Revit DB API un parasto .NET (kolekcijas, LINQ, teksts, matemātika; System.IO.Path drīkst). Failiem lieto lietotnes rīkus (read_file, write_file savā mapē); Revit dokumentiem open_document, save_document, revit_save_copy.";
	return null;
}

// The app's own program: starting it (a second copy that stays in the background: seen 2026-11-25, nine processes) or stopping it (the user's own app window).
const APP_PROGRAM = /projektesana[\w-]*\.exe|win-unpacked|projektesana-setup|get-process\s+(?:-name\s+)?projektesana(?![\w-])|(?:stop-process|taskkill|kill)\b[^\n|;]*\bprojektesana(?![\w-])/i;

/** `run_command` may not start or stop the app itself: a copy started by an agent has no window and stays running, and stopping it is the user's call. Returns the refusal, or null. */
export function appShellBlock(command: string): string | null {
	if (!APP_PROGRAM.test(command)) return null;
	return "run_command nedrīkst startēt vai apturēt pašu lietotni (Projektesana.exe): kopija bez loga paliek fonā. Lietotni atver un aizver lietotājs; ja vajag testu, pasaki, kas jāpārbauda.";
}

/** Tools whose level depends on what they are asked to do. (Deleting model elements, delete_element and operate_element with "Delete", was never until 2.14.4, then a click per batch;
 *  since 2.15.0 no click either: a change of the model runs on the project's working copy only, and the gate checks that, never the user. The user's ruling of 2026-11-26.) */
export function neverByArgs(tool: string, args: unknown): string | null {
	if (tool === "send_code_to_revit") return revitCodeBlock(args);
	if (FAMILY_CODE_TOOLS.has(tool)) return revitCodeBlock(args, tool);
	if (tool === "run_command") {
		const command = String((args as { command?: unknown } | null)?.command ?? "");
		return revitShellBlock(command) ?? appShellBlock(command);
	}
	return null;
}

export function makeLevelOf(...tables: Record<string, Level>[]): LevelOf {
	return (tool) => {
		if (ALWAYS_NEVER.has(tool)) return "never";
		for (const t of tables) if (Object.hasOwn(t, tool)) return t[tool];
		return "never";
	};
}

/** The names a server lists that may be offered to the model: everything except `never` (and unknown, which is never). */
export function offered(listed: readonly string[], levelOf: LevelOf): string[] {
	return listed.filter((n) => levelOf(n) !== "never");
}

export { AUTO_STILL_ASKS_CALLS, AUTO_STILL_ASKS_TOOLS };

/** True when a batch of confirm calls may be answered by Auto mode: none of its calls is one the user keeps. */
export function autoMayApprove(batch: readonly { tool: string; args: unknown }[]): boolean {
	return batch.every((b) => {
		if (AUTO_STILL_ASKS_TOOLS.has(b.tool)) return false;
		if (b.tool !== "app_confirm") return true;
		const call = (b.args as { call?: unknown } | null | undefined)?.call;
		// an app_confirm whose call name cannot be read is not one Auto mode can judge: it asks
		return typeof call === "string" && !AUTO_STILL_ASKS_CALLS.has(call);
	});
}

export interface ConfirmRequest {
	id: string;
	/** the confirm-level tool calls of this assistant message, in order */
	batch: { tool: string; args: unknown }[];
}

/**
 * Confirm per batch: the first `confirm` tool call of an assistant message asks the user once for all the confirm-level calls in
 * that message; his answer covers the rest of the message. `never` tools are blocked even if a model names one.
 */
export class Gate {
	private answered = new WeakMap<object, boolean | string>();
	private pending = new WeakMap<object, Promise<boolean | string>>();
	private n = 0;

	/** `ask` answers true (the user allowed it), false (the user refused, or the run was stopped), or a string: the app itself refused the batch before any click (for example the
	 *  working-copy rule), and the string is the reason the agent is told. A refusal that is not the user's must never reach the agent as "the user refused".
	 *  `free` lifts a confirm call that needs no click for what it was asked to do (project-write.ts: a text note in the agent's work folder).
	 *  `deny` is a refusal no click can lift (project-write.ts `officeBlock`: a write into an office project folder): the call is blocked before the user is asked. */
	constructor(
		private levelOf: LevelOf,
		private ask: (req: ConfirmRequest) => Promise<boolean | string>,
		private free: (tool: string, args: unknown) => boolean = () => false,
		private deny: (tool: string, args: unknown) => string | null = () => null,
	) {}

	before = async (ctx: BeforeToolCallContext): Promise<BeforeToolCallResult | undefined> => {
		const name = ctx.toolCall.name;
		const level = this.levelOf(name);
		if (level === "never") return { block: true, reason: `Rīks ${name} nav atļauts (līmenis: nekad).` };
		const argNever = neverByArgs(name, ctx.args ?? ctx.toolCall.arguments);
		if (argNever) return { block: true, reason: argNever };
		const denied = this.deny(name, ctx.args ?? ctx.toolCall.arguments);
		if (denied) return { block: true, reason: denied };
		if (level !== "confirm") return undefined;
		if (this.free(name, ctx.args ?? ctx.toolCall.arguments)) return undefined;
		const msg = ctx.assistantMessage as object;
		let ok = this.answered.get(msg);
		if (ok === undefined) {
			let p = this.pending.get(msg);
			if (!p) {
				const batch = ctx.assistantMessage.content
					.filter((c): c is Extract<typeof c, { type: "toolCall" }> => c.type === "toolCall" && this.levelOf(c.name) === "confirm" && !this.free(c.name, c.arguments) && !neverByArgs(c.name, c.arguments) && !this.deny(c.name, c.arguments))
					.map((c) => ({ tool: c.name, args: c.arguments }));
				p = this.ask({ id: `c${++this.n}`, batch });
				this.pending.set(msg, p);
			}
			ok = await p;
			this.answered.set(msg, ok);
		}
		if (typeof ok === "string") return { block: true, reason: ok };
		return ok ? undefined : { block: true, reason: "Lietotājs šo partiju noraidīja. Neatkārto to; jautā, ko darīt citādi." };
	};
}
