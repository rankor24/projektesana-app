// Families (2.27.0, Option A "sandboxed family workspace"): an agent inspects, changes and creates any Revit family — one loaded in the working copy, a .rfa
// from the office library on B:, a .rfa the user has open, or a new one from any .rft template — with C# in the Revit add-in's sandbox, where `document` is
// the family document (Family Editor API: FamilyManager, FamilyCreate, extrusions, voids, sweeps, reference planes, dimensions, parameters, types).
//
// The app fixes where it may write: <project>\work\families, checked by the guard, and nothing else. The agent never names a folder (the inputs have
// none), only a file name (outputName, refused when it holds a folder, a drive or ".."). The add-in copies a library family into that folder before it
// opens it, so B: is never written, and never closes or saves over a family the user has open. The Revit MCP server's own tool (family_code_sandboxed)
// takes any folder, so it is never an agent's (levels.ts ALWAYS_NEVER): agents reach it only through these two tools.
//
// Levels: revit_family_inspect is `run` (no click; `run`, not `read`, so a lane never gets it: it works in Revit and takes the Revit lock, like the other
// revit_* readers in revit-model.ts). revit_family_edit is `confirm` in the table: the gate asks no click for it but runs it only while the project's working
// copy is the active document (thread-runner.ts, every revit_* batch), because an edit loads the family into that model. The C# is pre-checked by the same
// text check as send_code_to_revit (levels.ts revitCodeBlock), before the add-in's own sandbox checks the compiled code.
import { mkdirSync } from "node:fs";
import { z } from "zod";
import { checkWrite } from "../../core/guard.js";
import { unknownTool } from "../../revit/exports.js";
import { familiesDir } from "../../revit/revision.js";
import { storeOf, type ToolCtx } from "./context.js";
import { revitCodeBlock } from "./levels.js";
import { revit } from "./revit-commands.js";
import { tool, type ToolDef } from "./tool.js";

/** The Revit MCP server's tool these two call (and that no agent may call itself). */
export const FAMILY_SERVER_TOOL = "family_code_sandboxed";

/** The project's families folder, checked by the guard and made when missing. Throws when the guard refuses it. */
export function familyOutDir(ctx: ToolCtx): string {
	const store = storeOf(ctx);
	const dir = familiesDir(store);
	const g = checkWrite(store.guard, dir);
	if (!g.ok) throw new Error(g.reason);
	mkdirSync(dir, { recursive: true });
	return dir;
}

/** A family file name the agent may give: no folder, no drive, no "..", no character a file name cannot hold; ".rfa" dropped. Undefined = the family's own name. */
export function safeOutputName(name: string | undefined): string | undefined {
	if (name === undefined) return undefined;
	const n = name.trim().replace(/\.rfa$/i, "").trim();
	if (!n) return undefined;
	if (/[\\/:]/.test(n) || n.includes("..") || /[<>"|?*\u0000-\u001f]/.test(n) || n.length > 120)
		throw new Error(`outputName «${name}» nav derīgs: dod tikai faila nosaukumu (bez mapes, diska, «..» un zīmēm <>:"/\\|?*). Mape vienmēr ir projekta work\\families.`);
	return n;
}

const source = z
	.enum(["model", "file", "open", "template"])
	.describe("model: a family loaded in the active project (familyName or familyId). file: a .rfa on disk, e.g. from find_family_files (the office library on B: is read only; edits go to a copy). open: a .rfa the user has open in Revit (familyName, or the active / only one; its tab is never closed or saved over). template: a new family from a .rft (template, list_family_templates).");
const code = z
	.string()
	.min(1)
	.max(30000)
	.describe("C# body run with `document` = the family document (Family Editor): document.FamilyManager (parameters, formulas, types), document.FamilyCreate (NewExtrusion, NewBlend, NewRevolution, NewSweep, NewSweptBlend, NewReferencePlane, NewLinearDimension, NewAlignment, NewSymbolicCurve, NewModelCurve…), SolidSolidCutUtils, ConnectorElement, FilteredElementCollector. parameters[] gives values; return new { ... }. Lengths in feet (mm / 304.8). No files, saving, other documents or the Revit UI: the tool opens, saves and loads the family.");
const common = {
	source,
	code,
	parameters: z.array(z.string()).max(200).optional(),
	familyName: z.string().optional().describe("model / open: the family's name."),
	familyId: z.string().regex(/^\d+$/).optional().describe("model: the Family element id (instead of familyName)."),
	path: z.string().optional().describe("file: full path of the .rfa."),
	template: z.string().optional().describe("template: a .rft name or path (list_family_templates); default Metric Generic Model."),
	transactionMode: z.enum(["auto", "none"]).optional().describe("auto (default): one transaction. none: the code makes its own transactions (parameters, then geometry, then types). A failed call changes nothing either way."),
	intent: z.string().max(200).optional().describe("Optional short plain-text description of what this family call does (shown to the user)."),
};

type FamilyInput = {
	source: "model" | "file" | "open" | "template";
	code: string;
	parameters?: string[];
	familyName?: string;
	familyId?: string;
	path?: string;
	template?: string;
	transactionMode?: "auto" | "none";
	intent?: string;
	outputName?: string;
	loadIntoModel?: boolean;
	overwriteInModel?: boolean;
	overwriteParameterValues?: boolean;
	overwriteFile?: boolean;
};

/** The call to the Revit MCP server: the agent's own inputs, with outputDir fixed to the project's work\families (never one the agent gave). */
export function familyCallArgs(tool: "revit_family_inspect" | "revit_family_edit", a: FamilyInput, outputDir: string): Record<string, unknown> {
	const block = revitCodeBlock(a, tool);
	if (block) throw new Error(block);
	const edit = tool === "revit_family_edit";
	const args: Record<string, unknown> = {
		code: a.code,
		parameters: a.parameters ?? [],
		transactionMode: a.transactionMode ?? "auto",
		source: a.source,
		mode: edit ? "edit" : "inspect",
		outputDir,
	};
	for (const k of ["familyName", "familyId", "path", "template"] as const) if (a[k]) args[k] = a[k];
	if (edit) {
		const name = safeOutputName(a.outputName);
		if (name) args.outputName = name;
		for (const k of ["loadIntoModel", "overwriteInModel", "overwriteParameterValues", "overwriteFile"] as const) if (typeof a[k] === "boolean") args[k] = a[k];
	}
	return args;
}

const parsed = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return text;
	}
};

/** The answer when the Revit MCP server the app starts is older than these tools (a Revit-MCP-Node install or a path in Iestatījumi from before 2.27.0). */
export const FAMILY_SERVER_TOO_OLD =
	"Revit MCP serveris ir vecāks par lietotni: tam nav family_code_sandboxed (saimju rīki). Atjaunini lietotni vai Revit MCP (Iestatījumi → Revit), tad restartē Revit. Neapej to ar send_code_to_revit vai citiem rīkiem.";

async function runFamily(ctx: ToolCtx, tool: "revit_family_inspect" | "revit_family_edit", a: FamilyInput): Promise<unknown> {
	const args = familyCallArgs(tool, a, familyOutDir(ctx));
	try {
		return parsed(await revit().call(FAMILY_SERVER_TOOL, args));
	} catch (e) {
		if (unknownTool(e)) throw new Error(FAMILY_SERVER_TOO_OLD);
		throw e;
	}
}

export const revitFamilyTools: ToolDef[] = [
	tool({
		name: "revit_family_inspect",
		level: "run",
		description:
			"Read any Revit family with C# on its family document: one loaded in the working copy (source model), a .rfa from the office library or anywhere on disk (source file: read from a scratch copy in the project's work\\families, deleted after), a .rfa open in Revit (source open), or a template (source template). Nothing is kept: every change is rolled back, nothing is saved or loaded, the user's open tabs are not closed. Use it to see parameters, formulas, types, reference planes, nested families and geometry before changing a family with revit_family_edit.",
		input: common,
		run: (ctx, a) => runFamily(ctx, "revit_family_inspect", a as FamilyInput),
	}),
	tool({
		name: "revit_family_edit",
		level: "confirm",
		description:
			"Change or create any Revit family with C# on its family document, saved ONLY as <project>\\work\\families\\<outputName>.rfa (you never choose the folder; the office library on B: is never written: a library family is copied there first), then loaded into the working copy (loadIntoModel, default true). Sources: model (a family in the working copy: edit and reload it, overwriteInModel: true to replace the loaded one, overwriteParameterValues: true to let the family's type values win), file (a .rfa from B: or the project's work\\families), open (a .rfa open in Revit: edited as a copy, its tab is never closed or saved over), template (a new family from any .rft: give outputName). overwriteFile: true replaces an earlier copy of that name. A failed call changes nothing. Runs without a click, only while the working copy is the active document.",
		input: {
			...common,
			outputName: z.string().optional().describe("File name of the saved family, no folder (default: the family's own name; required for template)."),
			loadIntoModel: z.boolean().optional().describe("Load the saved family into the working copy (default true)."),
			overwriteInModel: z.boolean().optional().describe("Reload a family of that name already in the working copy (default false)."),
			overwriteParameterValues: z.boolean().optional().describe("With overwriteInModel: the family's type parameter values replace the model's (default false)."),
			overwriteFile: z.boolean().optional().describe("Replace an existing work\\families\\<outputName>.rfa (default false)."),
		},
		run: (ctx, a) => runFamily(ctx, "revit_family_edit", a as FamilyInput),
	}),
];
