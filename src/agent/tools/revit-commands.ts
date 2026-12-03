// The app's named Revit commands as agent tools (work plan "Agent tools": run level — exports, working copy, view geometry,
// the room table; confirm level — the named commands of phase 6 that create views and sheets). They run in the tools
// server with its own Revit client; every call carries a nonce (exports.ts). Files land in the project's data folder only.
import { z } from "zod";
import { ProjectStore } from "../../core/store.js";
import { RevitClient, resolveRevitLaunch, setBundledRevitDir, type RevitCaller } from "../../revit/client.js";
import { revitExport, runSnippet } from "../../revit/exports.js";
import { exportIfcToOutput, exportViewsToOutputs } from "../../revit/output-export.js";
import { saveSetFile, versionLine } from "../../core/outputs.js";
import { isWorkCopy, makeWorkCopy, revitWorkEnvFor } from "../../revit/revision.js";
import { openModelFile, readOpenModelFile } from "../../revit/open-model.js";
import { readLocalRevitInstances } from "../../revit/registry.js";
import { choiceFile, pickSession, readChoice, type SessionRules } from "../../revit/target.js";
import { inventoryTables } from "../../sources/room-table.js";
import { writeXlsx } from "../../sources/export/xlsx.js";
import { storeOf } from "./context.js";
import { tool, type ToolDef } from "./tool.js";

/** What the tools server knows about which Revit session is meant: the conversation's own choice and its project's working copy (ctxEnv gives both). */
export function toolsSessionRules(env: NodeJS.ProcessEnv): SessionRules {
	const { PROJEKTESANA_APP: appDir, PROJEKTESANA_THREAD: thread, PROJEKTESANA_PROJECTS: projects, PROJEKTESANA_PROJECT: project } = env;
	return {
		choice: appDir && thread ? readChoice(choiceFile(appDir, thread)) : null,
		isWork: (path) => {
			// the open model the user allowed counts like the working copy (main writes the permissions to open-models.json: revit/open-model.ts)
			if (appDir && readOpenModelFile(openModelFile(appDir), project, path)) return true;
			try {
				return !!projects && !!project && isWorkCopy(ProjectStore.load(projects, project), path);
			} catch {
				return false;
			}
		},
	};
}

/** The Revit MCP server's work folders for the tools server's project (PROJEKTESANA_PROJECTS / PROJEKTESANA_PROJECT); {} without a project. */
export function toolsRevitEnv(env: NodeJS.ProcessEnv): Record<string, string> {
	return revitWorkEnvFor(env.PROJEKTESANA_PROJECTS, env.PROJEKTESANA_PROJECT, (dir, id) => ProjectStore.load(dir, id));
}

let client: RevitClient | null = null;
let bridgeClient: RevitCaller | null = null;
/** The tools server's own Revit client, shared by the Revit command and delivery tools. Routes through main's `/revit` bridge when running inside the app (avoiding duplicate revit-mcp processes); falls back to a standalone RevitClient in tests. */
export function revit(): RevitCaller {
	const bridgeUrl = process.env.PROJEKTESANA_BRIDGE;
	const bridgeToken = process.env.PROJEKTESANA_BRIDGE_TOKEN;
	if (bridgeUrl && bridgeToken) {
		bridgeClient ??= {
			call: async (tool, args = {}) => {
				const r = await fetch(`${bridgeUrl}/revit`, {
					method: "POST",
					headers: { "content-type": "application/json", "x-bridge-token": bridgeToken },
					body: JSON.stringify({ tool, args, projectId: process.env.PROJEKTESANA_PROJECT || null, threadId: process.env.PROJEKTESANA_THREAD || null }),
				});
				const j = (await r.json().catch(() => ({}))) as { result?: string; error?: string };
				if (!r.ok || j.error !== undefined) throw new Error(j.error || `Revit tilts HTTP ${r.status}`);
				return j.result ?? "";
			},
		};
		return bridgeClient;
	}
	const serverJs = process.env.PROJEKTESANA_REVIT_JS || null;
	const node = process.env.PROJEKTESANA_REVIT_NODE || null;
	setBundledRevitDir(process.env.PROJEKTESANA_REVIT_BUNDLED || null);
	// the project's work folders go to the server it starts (revision.ts revitWorkEnv): families and local copies land in <project>\work, not %TEMP% or Documents
	client ??= new RevitClient(() => resolveRevitLaunch({ revitServerJs: serverJs, revitNode: node }), process.execPath, undefined, () => toolsRevitEnv(process.env));
	client.pick ??= pickSession(() => toolsSessionRules(process.env), undefined, { local: readLocalRevitInstances });
	if (!client.configured()) throw new Error("nav konfigurēts: Revit MCP serveris nav atrasts.");
	return client;
}

/** Short named snippets that create views and sheets (from v1 src/main/revit/commands.ts, each one action). */
export const CREATE_SNIPPETS = {
	createMissingPlans: `var vft = new FilteredElementCollector(document).OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>().First(t => t.ViewFamily == ViewFamily.FloorPlan);
var have = new FilteredElementCollector(document).OfClass(typeof(ViewPlan)).Cast<ViewPlan>().Where(v => !v.IsTemplate && v.ViewType == ViewType.FloorPlan && v.GenLevel != null).Select(v => v.GenLevel.Id.ToString()).ToList();
var made = new List<string>();
foreach (Level l in new FilteredElementCollector(document).OfClass(typeof(Level)).Cast<Level>()) if (!have.Contains(l.Id.ToString())) made.Add(ViewPlan.Create(document, vft.Id, l.Id).Name);
return made;`,
	setViewScale: `var v = (View)document.GetElement(new ElementId(long.Parse((string)parameters[0])));
v.Scale = int.Parse((string)parameters[1]);
return v.Scale;`,
	createElevations: `var vft = new FilteredElementCollector(document).OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>().First(t => t.ViewFamily == ViewFamily.Elevation);
var plan = (ViewPlan)document.GetElement(new ElementId(long.Parse((string)parameters[0])));
var c = (plan.CropBox.Min + plan.CropBox.Max) / 2;
var m = ElevationMarker.CreateElevationMarker(document, vft.Id, new XYZ(c.X, c.Y, 0), plan.Scale);
var names = new List<string>();
for (int i = 0; i < 4; i++) names.Add(m.CreateElevation(document, plan.Id, i).Name);
return names;`,
	createSheet: `var tb = new FilteredElementCollector(document).OfCategory(BuiltInCategory.OST_TitleBlocks).OfClass(typeof(FamilySymbol)).FirstElementId();
var sheet = ViewSheet.Create(document, tb);
sheet.SheetNumber = (string)parameters[0];
sheet.Name = (string)parameters[1];
if (((string)parameters[2]).Length > 0) Viewport.Create(document, sheet.Id, new ElementId(long.Parse((string)parameters[2])), new XYZ(1, 0.7, 0));
return sheet.Id.ToString();`,
} as const;

export const revitCommandTools: ToolDef[] = [
	tool({
		name: "export_room_table",
		level: "run",
		description: "Write the inventory room table(s) to an Excel file: exports/<STAGE>/<YYMMDD>_<HHMM>/Telpas/ in the project's data folder, recorded as the next version of the room table (list_outputs shows earlier ones).",
		input: { stage: z.string().max(20).optional().describe("stage folder (SKICE, MBP, BP, DT…); omitted = the open delivery's kind, else the latest delivery's"), note: z.string().max(500).optional().describe("why this version: kept with it") },
		run: async (ctx, { stage, note }) => {
			const store = storeOf(ctx);
			const t = await inventoryTables(store);
			if (!t.length) return "no data: telpu tabula nav atrasta.";
			const bytes = writeXlsx(t.map((x) => ({ name: x.title.slice(0, 31), rows: [["Stāvs", "Telpas Nr.", "Nosaukums", "Platība, m²", "Lapa"], ...x.table.rows.map((r) => [r.floor, r.no, r.name, r.area, r.page])] })));
			const r = saveSetFile(store, { set: "Telpas", name: `${store.project.id}_telpas`, ext: "xlsx", bytes, stage, note, by: "agent", title: "Telpu tabula" });
			return { ok: true, file: r.path, ...(r.recorded ? { version: versionLine(r.recorded), series: r.recorded.series.id } : {}) };
		},
	}),
	tool({
		name: "revit_view_geometry",
		level: "run",
		description: "A view's crop box, scale, level and transform in the model (mm) — to trace a sheet back to the model.",
		input: { viewId: z.string() },
		run: async (_ctx, { viewId }) => revitExport.viewGeometry(revit(), viewId),
	}),
	tool({
		name: "revit_export_pdf",
		level: "run",
		description:
			"Export views or sheets of the open model, ONE PDF PER VIEW/SHEET, into a folder the app chooses; every file is recorded as the next version of its series (list_outputs shows the history). purpose 'check' (default) = your own look at the drawing: work/checks/<name>/<sheet>_v<N>.pdf, out of exports. purpose 'set' = a real set to hand over: exports/<STAGE>/<YYMMDD>_<HHMM>/<name>/<number>_<sheet>.pdf. Give a plain name (the topic or set, e.g. '1st floor plans', 'AR-2 Plāni'), no dates or v1/v2: the app numbers the versions. For a delivery's staging use stage_revit_sheets.",
		input: {
			viewIds: z.array(z.string()).min(1).max(200),
			name: z.string().min(1).max(80).describe("the topic (check) or the set (set); no date, no version number"),
			purpose: z.enum(["check", "set"]).default("check"),
			stage: z.string().max(20).optional().describe("set only: stage folder (SKICE, MBP, BP, DT…); omitted = the open delivery's kind, else the latest delivery's"),
			note: z.string().max(500).optional().describe("why this version (what changed): kept with it"),
		},
		run: async (ctx, { viewIds, name, purpose, stage, note }) => {
			const store = storeOf(ctx);
			const r = await exportViewsToOutputs(store, revit(), { viewIds, name, purpose: purpose ?? "check", stage, note, by: "agent" });
			return { ok: true, folder: r.dir, files: r.files, versions: r.recorded.map(versionLine), series: [...new Set(r.recorded.map((x) => x.series.id))] };
		},
	}),
	tool({
		name: "revit_export_ifc",
		level: "run",
		description:
			"Export the open model to IFC (IFC4), recorded as the next version (list_outputs shows the history). purpose 'set' (default): exports/<STAGE>/<YYMMDD>_<HHMM>/IFC/<BD>_<daļa>_<YYMMDD>.ifc. purpose 'check': work/checks/<name>/<BD>_<daļa>_v<N>.ifc. For a delivery's staging use stage_ifc.",
		input: {
			purpose: z.enum(["set", "check"]).default("set"),
			part: z.string().max(10).optional().describe("daļa code, default AR"),
			name: z.string().max(80).optional().describe("check only: the topic folder"),
			stage: z.string().max(20).optional(),
			note: z.string().max(500).optional().describe("why this version: kept with it"),
		},
		run: async (ctx, { purpose, part, name, stage, note }) => {
			const store = storeOf(ctx);
			const r = await exportIfcToOutput(store, revit(), { purpose: purpose ?? "set", part, name, stage, note, by: "agent" });
			return { ok: true, file: r.files[0], ...(r.recorded[0] ? { version: versionLine(r.recorded[0]), series: r.recorded[0].series.id } : { version: "eksportēts, bet reģistrā nav ierakstīts" }) };
		},
	}),
	tool({
		name: "revit_save_copy",
		level: "run",
		description: "Save the open model as this project's working copy (<name>_WORK.rvt in the data folder) and continue in it. Not for a workshared model (central or its local): there change the open model itself (the app asks the user once; it is never saved or synced by the app). When the active document is a family (.rfa), it is saved as <project>\\work\\families\\<name>.rfa and continued there. The office file (B:) is not written.",
		input: {},
		run: async (ctx) => ({ ok: true, workCopy: await makeWorkCopy(storeOf(ctx), revit(), "agent") }),
	}),
	tool({
		name: "revit_create_plans",
		level: "confirm",
		description: "Create a floor plan view for every level that has none (one call). Runs without a click; only on the working copy.",
		input: {},
		run: async () => ({ ok: true, created: await runSnippet(revit(), CREATE_SNIPPETS.createMissingPlans, [], "auto") }),
	}),
	tool({
		name: "revit_set_view_scale",
		level: "confirm",
		description: "Set a view's scale (e.g. 100 for 1:100). Runs without a click; only on the working copy.",
		input: { viewId: z.string(), scale: z.number().int().min(1).max(5000) },
		run: async (_ctx, { viewId, scale }) => ({ ok: true, scale: await runSnippet(revit(), CREATE_SNIPPETS.setViewScale, [viewId, String(scale)], "auto") }),
	}),
	tool({
		name: "revit_create_elevations",
		level: "confirm",
		description: "Create the four elevations around a floor plan's crop box (one marker). Runs without a click; only on the working copy.",
		input: { planViewId: z.string() },
		run: async (_ctx, { planViewId }) => ({ ok: true, created: await runSnippet(revit(), CREATE_SNIPPETS.createElevations, [planViewId], "auto") }),
	}),
	tool({
		name: "revit_create_sheet",
		level: "confirm",
		description: "Create a sheet with a number and name (first title block), optionally placing one view on it. Runs without a click; only on the working copy.",
		input: { number: z.string().min(1), name: z.string().min(1), viewId: z.string().optional() },
		run: async (_ctx, { number, name, viewId }) => ({ ok: true, sheetId: await runSnippet(revit(), CREATE_SNIPPETS.createSheet, [number, name, viewId ?? ""], "auto") }),
	}),
];
