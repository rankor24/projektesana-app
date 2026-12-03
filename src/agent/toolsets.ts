// Toolset grouping, Revit availability gating, and deferred tool loading across engines (pi, claude-sub, antigravity).
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { Type } from "@earendil-works/pi-ai";
import type { AgentSpec } from "../shared/agent-types.js";
import { REVIT_LEVELS } from "./tools/revit-levels.js";
import { REVIT_RULES } from "./tools/revit.js";

export const LOAD_TOOLS_NAME = "load_tools";
export const CALL_TOOL_NAME = "call_tool";

/** App-side Revit read/inspect tools (never change the model). */
export const REVIT_APP_READ_TOOLS: ReadonlySet<string> = new Set([
	"export_room_table",
	"revit_view_geometry",
	"revit_list_views",
	"revit_open_view",
	"revit_get_schedule",
	"revit_read_parameters",
	"revit_list_models",
	"revit_get_view_settings",
	"revit_list_grids_levels",
	"revit_list_materials",
	"revit_list_worksets",
	"revit_list_view_filters",
	"revit_family_inspect",
]);

/** App-side Revit editing, export, and family-authoring tools. */
export const REVIT_APP_EDIT_TOOLS: ReadonlySet<string> = new Set([
	"revit_export_pdf",
	"revit_export_ifc",
	"revit_save_copy",
	"revit_create_plans",
	"revit_set_view_scale",
	"revit_create_elevations",
	"revit_create_sheet",
	"revit_set_schedule_filter",
	"revit_set_schedule_formatting",
	"revit_set_view_settings",
	"revit_set_parameter",
	"revit_create_grids",
	"revit_rename_elements",
	"revit_renumber_grids",
	"revit_edit_levels",
	"revit_transform_elements",
	"revit_align_elements",
	"revit_join_geometry",
	"revit_create_opening",
	"revit_create_stairs",
	"revit_create_railing",
	"revit_tag_elements",
	"revit_create_view",
	"revit_place_views",
	"revit_draw_boundaries",
	"revit_edit_material",
	"revit_set_workset",
	"revit_link_model",
	"revit_groups",
	"revit_text_notes",
	"revit_detail_lines",
	"revit_view_filters",
	"revit_dimension_rooms",
	"revit_family_edit",
]);

/** All 47 app-side Revit tools. */
export const REVIT_APP_TOOLS: ReadonlySet<string> = new Set([...REVIT_APP_READ_TOOLS, ...REVIT_APP_EDIT_TOOLS]);

/** Revit popup handling tools (added only when mcp["revit"] is active). */
export const REVIT_POPUP_TOOLS: ReadonlySet<string> = new Set([
	"dialog_notices",
	"popup_look",
	"popup_wait",
	"popup_press",
	"popup_click",
	"popup_key",
	"popup_type",
]);

/** External Revit MCP read tools. */
export const REVIT_MCP_READ_TOOLS: ReadonlySet<string> = new Set(
	Object.entries(REVIT_LEVELS)
		.filter(([, lv]) => lv === "read")
		.map(([n]) => n),
);

/** External Revit MCP write/edit tools. */
export const REVIT_MCP_EDIT_TOOLS: ReadonlySet<string> = new Set(
	Object.entries(REVIT_LEVELS)
		.filter(([, lv]) => lv !== "read" && lv !== "never")
		.map(([n]) => n),
);

/** All Revit editing/modelling tools (app-side + Revit MCP). */
export const REVIT_ALL_EDIT_TOOLS: ReadonlySet<string> = new Set([...REVIT_APP_EDIT_TOOLS, ...REVIT_MCP_EDIT_TOOLS]);

export type ToolsetId = "revit_read" | "revit_edit" | "docs" | "cad" | "deliveries" | "viewer" | "expert" | "asana" | "routines";

export const TOOLSETS: readonly { id: ToolsetId; label: string; tools: ReadonlySet<string> }[] = [
	{
		id: "revit_read",
		label: "Revit modeļa lasīšana, skati, grafiki, parametri, ģimeņu apskate, punktu mākoņu analīze",
		tools: new Set([...REVIT_APP_READ_TOOLS, ...REVIT_MCP_READ_TOOLS, ...REVIT_POPUP_TOOLS]),
	},
	{
		id: "revit_edit",
		label: "Revit modelēšana, elementu/skatu/grafiku/lapu/ģimeņu rediģēšana, eksports, punktu mākoņu izmaiņas",
		tools: new Set([...REVIT_APP_EDIT_TOOLS, ...REVIT_MCP_EDIT_TOOLS]),
	},
	{
		id: "docs",
		label: "Word (.docx), Excel (.xlsx), failu konvertēšana un arhīvi",
		tools: new Set(["docx_outline", "docx_apply", "write_document", "write_spreadsheet", "convert_file", "archive_list", "archive_extract"]),
	},
	{
		id: "cad",
		label: "DWG/DXF rasējumu lasīšana un lokālo LAS/LAZ punktu mākoņu pārbaude",
		tools: new Set(["cad_describe", "cad_objects", "pointcloud_info"]),
	},
	{
		id: "deliveries",
		label: "Nodevumu sagatavošana, telpu inventarizācija un projekta grafiks",
		tools: new Set([
			"start_delivery",
			"delivery_checklist",
			"stage_revit_sheets",
			"stage_ifc",
			"stage_source_file",
			"rename_staged",
			"unstage_file",
			"set_inventory_rooms",
			"delete_inventory_rooms",
			"edit_inventory_room",
			"get_schedule",
			"set_stage_dates",
			"plan_delivery",
			"set_clock",
			"set_source_role",
		]),
	},
	{
		id: "viewer",
		label: "Skatītāja vadība (3D/PDF/CAD), piezīmju spraudītes un paneļu atvēršana",
		tools: new Set(["open_panel", "show_source", "highlight", "draw_sketch", "viewer_fly_to", "viewer_select", "viewer_isolate", "viewer_colour", "viewer_split", "list_pins", "add_pin", "add_comment", "resolve_pin"]),
	},
	{
		id: "expert",
		label: "Ekspertīzes piezīmju imports, reģistrs un labojumu saraksts",
		tools: new Set(["expert_import", "expert_add", "expert_edit", "expert_remarks", "expert_fix_list"]),
	},
	{
		id: "asana",
		label: "Asana uzdevumi, komentāri un pielikumi",
		tools: new Set(["asana_list_tasks", "asana_get_task", "asana_post_comment", "asana_attach_file", "asana_ask_human"]),
	},
	{
		id: "routines",
		label: "Automātiskās rutīnas un grafiki",
		tools: new Set(["routine_list", "routine_create", "routine_change"]),
	},
];

export interface DeferredToolset {
	id: string;
	label: string;
	tools: readonly string[];
	/** Optional rules/instructions delivered once when the group is loaded on demand. */
	hint?: string;
}

export interface DeferredToolsConfig {
	groups: readonly DeferredToolset[];
	/** Group IDs already active at turn 1 (e.g. restored from earlier turns of the thread). */
	initialActive?: readonly string[];
	/** Called when a group is activated via load_tools so the runner can keep it active on later turns. */
	onActivate?: (groupId: string) => void;
}

/** True when at least one specialist in the fleet holds Revit tools (so the Lead can delegate Revit modelling). */
export function hasRevitSpecialist(specs: readonly AgentSpec[]): boolean {
	return specs.some((s) => s.tools.some((t) => Object.hasOwn(REVIT_LEVELS, t) || REVIT_APP_TOOLS.has(t)));
}

/** Tool names in `pool` that belong to inactive deferred groups (and not to any active group). */
export function deferredToolNames(pool: readonly { name: string }[], config: DeferredToolsConfig | undefined): Set<string> {
	if (!config) return new Set();
	const poolNames = new Set(pool.map((t) => t.name));
	const activeGroups = new Set(config.initialActive ?? []);
	const activeGroupTools = new Set<string>();
	for (const g of config.groups) {
		if (!activeGroups.has(g.id)) continue;
		for (const n of g.tools) activeGroupTools.add(n);
	}
	const deferred = new Set<string>();
	for (const g of config.groups) {
		if (activeGroups.has(g.id)) continue;
		for (const n of g.tools) {
			if (poolNames.has(n) && !activeGroupTools.has(n)) deferred.add(n);
		}
	}
	return deferred;
}

const LEAD_DELEGATED_NOTE = "Revit modelēšanas un rediģēšanas rīki ir speciālistiem (ar, bk u.c.) — modelēšanas darbus deleģē viņiem.";

/** Computes which toolsets are available/deferred for a run and formats the compact standing-prompt catalog. */
export function planDeferredTools(opts: {
	offered: ReadonlySet<string>;
	initialActive?: ReadonlySet<string>;
	includeRevitRulesHint?: boolean;
	revitConnected?: boolean;
	leadDelegatedRevitEdit?: boolean;
	mode: "load_tools" | "tool_search" | "load_and_call";
	onActivate?: (groupId: string) => void;
}): { config: DeferredToolsConfig | undefined; summaryText: string; deferredNames: ReadonlySet<string> } {
	const groups: DeferredToolset[] = [];
	for (const def of TOOLSETS) {
		const tools = [...def.tools].filter((n) => opts.offered.has(n));
		if (!tools.length) continue;
		const isRevit = def.id === "revit_read" || def.id === "revit_edit";
		groups.push({
			id: def.id,
			label: def.label,
			tools,
			...(isRevit && opts.includeRevitRulesHint ? { hint: REVIT_RULES } : {}),
		});
	}
	const presentIds = new Set(groups.map((g) => g.id));
	const initialActive = [...(opts.initialActive ?? [])].filter((id) => presentIds.has(id));
	const initialSet = new Set(initialActive);
	const inactive = groups.filter((g) => !initialSet.has(g.id));

	if (!inactive.length) {
		return {
			config: undefined,
			summaryText: opts.leadDelegatedRevitEdit ? LEAD_DELEGATED_NOTE : "",
			deferredNames: new Set(),
		};
	}

	const header =
		opts.mode === "tool_search"
			? "Papildu rīku grupas (pēc vajadzības ielādē ar ToolSearch):"
			: opts.mode === "load_and_call"
				? "Papildu rīku grupas (vispirms ielādē shēmas ar load_tools, pēc tam izsauc ar call_tool):"
				: "Papildu rīku grupas (pēc vajadzības ieslēdz ar load_tools; pēc ieslēgšanas rīki ir pieejami nākamajā solī):";
	const lines = inactive.map((g) => {
		const isRevit = g.id === "revit_read" || g.id === "revit_edit";
		const offNote = isRevit && opts.revitConnected === false ? " [Revit nav savienots — atver modeli ar app_confirm files.open vai lūdz lietotāju]" : "";
		return `- ${g.id} (${g.tools.length}): ${g.label}${offNote}`;
	});
	const summaryParts = [[header, ...lines].join("\n"), ...(opts.leadDelegatedRevitEdit ? [LEAD_DELEGATED_NOTE] : [])];
	const config: DeferredToolsConfig = {
		groups,
		initialActive,
		...(opts.onActivate ? { onActivate: opts.onActivate } : {}),
	};
	return {
		config,
		summaryText: summaryParts.join("\n\n"),
		deferredNames: deferredToolNames([...opts.offered].map((name) => ({ name })), config),
	};
}

const loadToolsSchema = Type.Object({
	groups: Type.Optional(Type.Array(Type.String(), { description: "Toolset ids to enable (e.g. revit_read, revit_edit, docs, cad, deliveries, viewer, expert, asana, routines)." })),
	names: Type.Optional(Type.Array(Type.String(), { description: "Specific tool names to enable." })),
});

/** Builds the `load_tools` tool for pi (`dynamic`) or Antigravity (`schema`). */
export function buildLoadToolsTool(
	allPool: readonly AgentTool<any>[],
	config: DeferredToolsConfig,
	opts: {
		mode: "dynamic" | "schema";
		activeNames: Set<string>;
		onActivateTools: (names: readonly string[], groupIds: readonly string[]) => void;
	},
): AgentTool<any> {
	const byName = new Map(allPool.map((t) => [t.name, t]));
	const groupById = new Map(config.groups.map((g) => [g.id.toLowerCase(), g]));
	const shownHints = new Set<string>();

	return {
		name: LOAD_TOOLS_NAME,
		label: LOAD_TOOLS_NAME,
		description: "Enable optional toolsets (groups) or specific deferred tools for this conversation when needed.",
		parameters: loadToolsSchema,
		execute: async (_id, raw) => {
			const params = (raw ?? {}) as { groups?: unknown; names?: unknown };
			const reqGroups = Array.isArray(params.groups) ? params.groups.map((g) => String(g).trim().toLowerCase()).filter(Boolean) : [];
			const reqNames = Array.isArray(params.names) ? params.names.map((n) => String(n).trim()).filter(Boolean) : [];

			if (!reqGroups.length && !reqNames.length) {
				const list = config.groups.map((g) => `- ${g.id}: ${g.label} (${g.tools.join(", ")})`).join("\n");
				return { content: [{ type: "text" as const, text: `Pieejamās rīku grupas:\n${list}` }], details: {} };
			}

			const addedNames: string[] = [];
			const alreadyNames: string[] = [];
			const unknownGroups: string[] = [];
			const unknownNames: string[] = [];
			const activatedGroups: string[] = [];
			const newHints: string[] = [];

			const enable = (name: string) => {
				if (!byName.has(name)) {
					if (!unknownNames.includes(name)) unknownNames.push(name);
					return;
				}
				if (opts.activeNames.has(name)) {
					if (!alreadyNames.includes(name)) alreadyNames.push(name);
					return;
				}
				opts.activeNames.add(name);
				addedNames.push(name);
			};

			for (const gid of reqGroups) {
				const g = groupById.get(gid);
				if (!g) {
					unknownGroups.push(gid);
					continue;
				}
				if (!activatedGroups.includes(g.id)) activatedGroups.push(g.id);
				for (const name of g.tools) enable(name);
				if (g.hint && !shownHints.has(g.hint)) {
					shownHints.add(g.hint);
					newHints.push(g.hint);
				}
			}

			for (const name of reqNames) {
				enable(name);
				// if a specific tool belongs to a group with a hint (e.g. REVIT_RULES), deliver the hint once too
				for (const g of config.groups) {
					if (g.tools.includes(name) && g.hint && !shownHints.has(g.hint)) {
						shownHints.add(g.hint);
						newHints.push(g.hint);
					}
				}
			}

			if (addedNames.length || activatedGroups.length) {
				opts.onActivateTools(addedNames, activatedGroups);
				for (const gid of activatedGroups) config.onActivate?.(gid);
			}

			const parts: string[] = [];
			if (addedNames.length) {
				parts.push(
					opts.mode === "dynamic"
						? `Ieslēgtie rīki (${addedNames.length}): ${addedNames.join(", ")}. Tie ir pieejami nākamajā solī.`
						: `Ielādētie rīki (${addedNames.length}). Izsauc tos ar ${CALL_TOOL_NAME}({ name, arguments }):`,
				);
			}
			if (alreadyNames.length) parts.push(`Jau bija pieejami: ${alreadyNames.join(", ")}.`);
			if (unknownGroups.length) parts.push(`Nezināmas grupas: ${unknownGroups.join(", ")}. Pieejamās: ${config.groups.map((g) => g.id).join(", ")}.`);
			if (unknownNames.length) parts.push(`Nezināmi rīki: ${unknownNames.join(", ")}.`);

			if (opts.mode === "schema") {
				const schemaTargets = [...new Set([...addedNames, ...alreadyNames.filter((n) => reqNames.includes(n) || activatedGroups.some((gid) => groupById.get(gid.toLowerCase())?.tools.includes(n)))])];
				for (const name of schemaTargets) {
					const t = byName.get(name);
					if (!t) continue;
					const { $schema: _drop, ...schema } = (t.parameters ?? {}) as Record<string, unknown>;
					parts.push(`### ${t.name}\n${t.description}\nparameters: ${JSON.stringify(schema)}`);
				}
			}

			for (const h of newHints) parts.push(h);
			return { content: [{ type: "text" as const, text: parts.join("\n\n") || "Nav izmaiņu." }], details: {} };
		},
	};
}
