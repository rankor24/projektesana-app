// The tools and skills each BD role gets by default (the user's ruling of 2026-11-25: every agent properly set up, "logically", by role: AR models
// architecture, BK structures, the engineering roles their own disciplines, BPV coordinates and edits the fleet; nobody left with an empty list).
// Node-free: agent/team-import.ts (a new or empty agent) and main/handlers/agents.ts (the one-time set-up of an existing fleet) read it.
//
// What is NOT listed, because every agent has it already: every read tool of the app (sources, law, memory_read, pins, rooms…), the mail tools,
// the self tools (memory_write, edit_own_role, draft_skill, routines) and, for bpv and eks, their process tools. What IS listed: the tools beyond
// reading, and the Revit MCP's own reading tools. Those are never given by themselves (agent/subagents.ts specialistTools), so an agent
// that is not named here has no Revit at all, and an agent that has any Revit tool holds the Revit seat for its run (one Revit, one connection).
// `send_code_to_revit` (2.23.0, the user's ruling of 2026-11-30) is in the modellers' list: code in the working copy when no tool covers the need, never a document switch (tools/levels.ts revitCodeBlock). `delete_element` (confirm, one click per batch, working copy only) is in the lists of the roles that model
// (AR, BK, UK, AVK, GA, EL, ESS): the user's ruling of 2026-11-25, "obviously how else it can fix mistakes".

/** The tools of a coding agent beyond reading, for files on the PC (2026-11-25: "it should have all tools you have as an agent"): write, edit, copy, move, run a command. Each batch waits
 *  for the user's click (a text note in the agent's own work folder does not; the office project folders are refused whatever the click: tools/project-write.ts). Converting files, unpacking archives and the spreadsheet (tools/media.ts) write only
 *  new files in the app's own folders, so they run at once. Reading, searching, viewing images, archive listing and reading drawings are read tools every agent has already. */
const FILES = ["write_file", "edit_file", "copy_file", "move_file", "run_command"];
const NEW_FILES = ["convert_file", "archive_extract", "write_spreadsheet"];

/** Every agent: notes, facts, requirements, tasks, pins and comments, the viewer, documents and spreadsheets for a delivery, the checks, files. */
const COMMON = [
	"write_note", "set_fact", "add_requirement", "propose_justification", "create_task", "update_task",
	"add_pin", "add_comment", "resolve_pin", "open_panel", "show_source", "highlight", "draw_sketch",
	"viewer_fly_to", "viewer_select", "viewer_isolate", "viewer_colour", "viewer_split",
	"write_document", "docx_apply", "stage_source_file", "run_check", "file_output", ...NEW_FILES, ...FILES,
];

/** What the independent expert may use besides its own tools: remarks and the report, never facts, tasks or requirements, and no file writes except new converted files. */
const EXPERT = [
	"expert_import", "expert_add", "expert_edit", "write_note", "add_pin", "add_comment", "resolve_pin", "open_panel", "show_source", "highlight", "draw_sketch",
	"viewer_fly_to", "viewer_select", "viewer_isolate", "viewer_colour", "viewer_split", "write_document", "docx_apply", "run_check", "convert_file", "archive_extract",
];

/** 2.32.0+: point clouds (the BD Point Cloud features as Revit MCP tools). Every role that reads Revit lists the clouds, fits planes, and runs Scan-to-BIM & QA reads;
 *  the modellers link scans, colour them, align a cloud, colour their elements by the scan's deviation and edit the clip regions. */
const NEW_POINTCLOUD_READ = ["pointcloud_detect_levels", "pointcloud_fit_wall", "pointcloud_find_openings", "pointcloud_fit_pipe", "pointcloud_diff_clouds", "pointcloud_clash_check"];
const POINTCLOUD_READ = ["pointcloud_list", "pointcloud_plane_fit", ...NEW_POINTCLOUD_READ];
const POINTCLOUD_WORK = ["pointcloud_link", "pointcloud_color_mode", "pointcloud_align", "pointcloud_deviation", "pointcloud_clips"];

/** Reading a live Revit model: the Revit MCP's reading tools and the app's own `revit_*` readers (views, models, view settings, schedules, parameters, geometry). All within `run`. */
export const REVIT_READ = [
	"list_revit_instances", "select_revit_instance", "get_current_view_info", "get_current_view_elements", "get_selected_elements", "get_available_family_types",
	"export_room_data", "analyze_model_statistics", "get_material_quantities", "ai_element_filter", "query_stored_data",
	"revit_list_views", "revit_list_models", "revit_get_view_settings", "revit_get_schedule", "revit_read_parameters", "revit_view_geometry", "revit_open_view", "export_room_table", "list_phases", "get_type_info", "find_family_files", "list_family_templates",
	"revit_list_grids_levels", "revit_list_materials", "revit_list_worksets", "revit_list_view_filters",
	// 2.27.0: read any family (in the model, the office library on B:, an open .rfa, a template) with C# on its family document; nothing is kept
	"revit_family_inspect",
	...POINTCLOUD_READ,
];

/** 2.23.0 (the user's request of 2026-11-30: agents model freely): editing tools every modelling role gets (agent/tools/revit-edit.ts), and the grid, level, stair and boundary tools of
 *  the roles that own the building's frame (AR, BK). */
/** 2.23.2 (the 2026-11-30 review): text notes, detail lines and view filters, for every role that models and for BPV, who lays out the sheets. */
const ANNOTATE = ["revit_text_notes", "revit_detail_lines", "revit_view_filters"];
const EDIT_WORK = ["revit_rename_elements", "revit_transform_elements", "revit_align_elements", "revit_join_geometry", "revit_create_opening", "revit_tag_elements", "revit_dimension_rooms", "revit_create_view", "revit_place_views", "revit_edit_material", "revit_set_workset", "revit_link_model", "revit_groups", ...ANNOTATE];
const FRAME_AR = ["revit_create_grids", "revit_renumber_grids", "revit_edit_levels", "revit_create_stairs", "revit_create_railing", "revit_draw_boundaries"];
const FRAME_BK = ["revit_create_grids", "revit_renumber_grids", "revit_edit_levels", "revit_create_stairs"];
const EDIT_READ = ["revit_list_grids_levels", "revit_list_materials", "revit_list_worksets"];
const BPV_EDIT = ["revit_create_view", "revit_place_views", "revit_link_model"];

/** Models of the user's own discipline: elements, dimensions, tags, parameters, view settings, sheets, saving and opening documents, exports. Each batch of `confirm` tools waits for the user. */
const REVIT_WORK = [
	"create_line_based_element", "create_point_based_element", "create_surface_based_element", "create_dimensions", "operate_element", "color_elements", "store_project_data", "store_room_data",
	"revit_set_parameter", "revit_set_view_settings", "revit_set_schedule_filter", "revit_set_schedule_formatting", "revit_set_view_scale", "revit_create_plans", "revit_create_sheet",
	"open_document", "save_document", "reload_links", "revit_save_copy", "revit_export_pdf", "revit_export_ifc",
	"delete_element", "set_element_phase", "duplicate_type", "set_type_layers", "load_family", "change_element_type", "create_column_family", "create_family",
	// 2.27.0: change or create any family, saved only in <project>\work\families (B: never written), and load it into the working copy
	"revit_family_edit",
	...EDIT_WORK, "send_code_to_revit",
	...POINTCLOUD_WORK,
];

export interface FleetDefault {
	/** tools beyond reading (tool names; the set-up keeps only those that exist) */
	tools: string[];
	/** a tool of the list is `confirm`: the agent needs level cap "confirm" (its gate asks the user per batch) */
	confirm: boolean;
	/** synced skills (always ready) this agent is told about in addition to the skills it already has */
	skills: string[];
}

const SYNCED_IFC = ["revit-ifc-export-classes", "ifc-property-set-txt"];
// 2026-12-01 (the user's ruling: "most for AR, some also for others"): the skills brought from the work PC and the demolition skill, by role.
/** families of any category: every role that makes or edits families (revit_family_edit) */
const SKILL_FAMILIES = ["revit-family-cleanup"];
/** every role that models (send_code_to_revit, the edit tools): modelling, drafting and dimensioning (the work PC's three, 2026-12-01),
 *  family cleanup, and shared coordinates (a discipline model at Global Z = 0 is fixed by its own author) */
const SKILLS_MODEL = ["revit-modeling", "revit-drafting", "revit-dimensioning", ...SKILL_FAMILIES, "revit-shared-coordinates-z"];
/** AR: the building's own model, existing buildings and surveys */
// revit-facade-detail is not listed: its snippets need AppDomain helpers and family-file saves the app refuses, and no in-app procedure exists yet (2026-12-01 review)
const SKILLS_AR = [...SKILLS_MODEL, "revit-room-dimension-chains", "revit-demolition-plan", "revit-grids", "revit-inventory-plan", "revit-create-windows", "revit-door-height-point-cloud", "foto-fiksacija-plan"];
/** BPV: coordinates, the delivery to BIS and the BIM documents (BIP, PIP, requirement answers) */
const SKILLS_BPV = ["revit-shared-coordinates-z", "revit-drafting", "bis-project-upload", "bim-aec-documentation-writer"];

const uniq = (...lists: string[][]): string[] => [...new Set(lists.flat())];

export const FLEET_DEFAULTS: Readonly<Record<string, FleetDefault>> = {
	// coordinates: reads every model, opens and refreshes the linked ones, makes the sheets of the explanatory part and the exports, runs the project (stages, clock, deliveries, rooms); no modelling
	bpv: {
		tools: uniq(COMMON, REVIT_READ, ["app_change", "app_confirm", "app_settings", "plan_delivery", "set_stage_dates", "set_clock", "set_source_role", "set_inventory_rooms", "edit_inventory_room",
			"stage_revit_sheets", "stage_ifc", "rename_staged", "start_delivery", "unstage_file",
			"open_document", "reload_links", "revit_save_copy", "revit_export_pdf", "revit_export_ifc", "revit_create_sheet", ...BPV_EDIT, ...ANNOTATE]),
		confirm: true,
		skills: uniq(SKILLS_BPV, SYNCED_IFC),
	},
	// architecture: the full model of the building (levels, grids, walls, rooms, tags, sheets, views) and the room inventory
	ar: {
		tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["create_level", "create_grid", "create_room", "tag_all_rooms", "tag_all_walls", "revit_create_elevations", ...FRAME_AR, "set_inventory_rooms", "edit_inventory_room", "stage_revit_sheets", "stage_ifc", "rename_staged"]),
		confirm: true,
		skills: uniq(SKILLS_AR, SYNCED_IFC),
	},
	// structures: levels and grids of the structure, framing, the structural model
	bk: {
		tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["create_level", "create_grid", "create_structural_framing_system", "tag_all_walls", ...FRAME_BK, "stage_ifc"]),
		confirm: true,
		skills: uniq(SKILLS_MODEL, ["revit-grids"], SYNCED_IFC),
	},
	// the engineering roles: their own model (lines, points, surfaces, dimensions, parameters, sheets), no levels, grids or rooms
	uk: { tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["stage_ifc"]), confirm: true, skills: uniq(SKILLS_MODEL, SYNCED_IFC) },
	avk: { tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["stage_ifc"]), confirm: true, skills: uniq(SKILLS_MODEL, SYNCED_IFC) },
	ga: { tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["stage_ifc"]), confirm: true, skills: uniq(SKILLS_MODEL, SYNCED_IFC) },
	el: { tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["stage_ifc"]), confirm: true, skills: uniq(SKILLS_MODEL, SYNCED_IFC) },
	ess: { tools: uniq(COMMON, REVIT_READ, REVIT_WORK, ["stage_ifc"]), confirm: true, skills: uniq(SKILLS_MODEL, SYNCED_IFC) },
	// fire safety: marks and colours compartments, writes the fire parameters, filters schedules, exports the fire plans
	ud: { tools: uniq(COMMON, REVIT_READ, ["color_elements", "operate_element", "revit_set_parameter", "revit_set_view_settings", "revit_set_schedule_filter", "revit_set_schedule_formatting", "revit_export_pdf", "revit_save_copy"]), confirm: true, skills: [] },
	// cost estimator: quantities and schedules from the model (filters and formats a schedule), the delivery's documents
	// revit-demolition-plan: its demolition-volume schedule rules (Phase Demolished + Phase Created + mark prefix) are the cost estimator's check
	tam: { tools: uniq(COMMON, REVIT_READ, ["revit_set_schedule_filter", "revit_set_schedule_formatting", "revit_save_copy"]), confirm: true, skills: ["revit-demolition-plan"] },
	// the independent expert: reads, never changes a model, facts or tasks
	eks: { tools: uniq(EXPERT, REVIT_READ), confirm: false, skills: [] },
	// the specialists that read the model for areas, volumes, levels and quantities and write their part as documents
	aa: { tools: uniq(COMMON, REVIT_READ), confirm: true, skills: [] },
	cd: { tools: uniq(COMMON, REVIT_READ), confirm: true, skills: [] },
	ea: { tools: uniq(COMMON, REVIT_READ), confirm: true, skills: [] },
	ak: { tools: uniq(COMMON, REVIT_READ), confirm: true, skills: [] },
	// land improvement: documents and the project's data, no Revit
	mel: { tools: uniq(COMMON), confirm: true, skills: [] },
};

/** The spec with its defaults. Tools: only when the list is empty (a list the user made is theirs), filtered to the tools that exist. The level cap becomes `confirm`
 *  when the defaults hold a confirm tool and the spec did not already say so (an empty list is a spec nobody set up, so a `run` cap on it is not a choice). Skills: the
 *  default synced names that the library has are added to the agent's own, in order, without repeats. Other fields are untouched. A spec without a default is returned as it is. */
export function withFleetDefaults<T extends { id: string; tools: string[]; maxLevel?: "run" | "confirm"; skills?: string[] }>(spec: T, have: { tools: ReadonlySet<string>; skills: ReadonlySet<string> }): T {
	const d = FLEET_DEFAULTS[spec.id];
	if (!d) return spec;
	const next = { ...spec };
	if (spec.tools.length === 0) {
		next.tools = d.tools.filter((n) => have.tools.has(n));
		if (d.confirm) next.maxLevel = "confirm";
	}
	const add = d.skills.filter((n) => have.skills.has(n));
	if (add.length) next.skills = [...new Set([...(spec.skills ?? []), ...add])];
	return next;
}

/** What was added to the roles' lists after the first set-up (each has its marker file in agents\, used by main/handlers/agents.ts setupFleet): for each role the tools an existing agent of it gets once.
 *  `needs`: the agent must already hold one of these tools (it uses Revit that way at all); `confirm`: it must also have the level cap "confirm" (the tools added are confirm tools). */
export interface FleetAddition {
	marker: string;
	tools: Readonly<Record<string, readonly string[]>>;
	needs: readonly string[];
	confirm: boolean;
	/** synced skills an existing agent of the role gets once (only those the library has; no tool, level or `needs` condition: a skill is text the agent may read) */
	skills?: Readonly<Record<string, readonly string[]>>;
}
const MODELLERS = ["ar", "bk", "uk", "avk", "ga", "el", "ess"];
export const FLEET_ADDITIONS: FleetAddition[] = [
	// 2.14.4: deleting, for the roles that model, once they have the model tools
	{ marker: ".fleet-setup-2", tools: Object.fromEntries(MODELLERS.map((id) => [id, ["delete_element"]])), needs: ["operate_element"], confirm: true },
	// 2.14.7: every role that changes a model can make its own working copy (the user's ruling of 2026-11-25: agents never touch the original, they work on a copy in the app's own folder)
	{ marker: ".fleet-setup-3", tools: Object.fromEntries([...MODELLERS, "bpv", "ud", "tam"].map((id) => [id, ["revit_save_copy"]])), needs: ["get_current_view_info"], confirm: false },
	// 2.22.0: phases and types. Every role that reads Revit can list the phases (which phase an element is in decides whether an "Existing" plan shows it), read a type and find a family file;
	// the roles that model can move elements to another phase and make, change, load and switch types (the user's report of 2026-11-30: the agent asked him to make wall types and load a column family)
	{ marker: ".fleet-setup-4", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("get_current_view_info")).map(([id]) => [id, ["list_phases", "get_type_info", "find_family_files", "list_family_templates"]])), needs: ["get_current_view_info"], confirm: false },
	{ marker: ".fleet-setup-5", tools: Object.fromEntries(MODELLERS.map((id) => [id, ["set_element_phase", "duplicate_type", "set_type_layers", "load_family", "change_element_type", "create_column_family", "create_family"]])), needs: ["operate_element"], confirm: true },
	// 2.23.0: free modelling. Every role that reads Revit lists grids, levels, materials and worksets; the modellers edit (move, copy, align, join, openings, tags, views, groups…);
	// AR and BK also make and renumber grids and levels and draw stairs; BPV makes views, places them on sheets and links models
	{ marker: ".fleet-setup-6", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("get_current_view_info")).map(([id]) => [id, EDIT_READ])), needs: ["get_current_view_info"], confirm: false },
	{ marker: ".fleet-setup-7", tools: { ...Object.fromEntries(MODELLERS.map((id) => [id, [...EDIT_WORK, "send_code_to_revit"]])), ar: [...EDIT_WORK, ...FRAME_AR, "send_code_to_revit"], bk: [...EDIT_WORK, ...FRAME_BK, "send_code_to_revit"] }, needs: ["operate_element"], confirm: true },
	{ marker: ".fleet-setup-8", tools: { bpv: BPV_EDIT }, needs: ["get_current_view_info"], confirm: true },
	// 2.23.2 (the 2026-11-30 review): every role that reads Revit lists view filters; the modellers and BPV write text notes, draw detail lines and make view filters
	{ marker: ".fleet-setup-9", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("get_current_view_info")).map(([id]) => [id, ["revit_list_view_filters"]])), needs: ["get_current_view_info"], confirm: false },
	{ marker: ".fleet-setup-10", tools: Object.fromEntries([...MODELLERS, "bpv"].map((id) => [id, ANNOTATE])), needs: ["get_current_view_info"], confirm: true },
	// 2.27.0 (Option A, the sandboxed family workspace): every role that reads Revit can inspect any family; the modellers edit and create families (copies in the
	// project's work\families, loaded into the working copy). family_code_sandboxed itself is never an agent's (tools/levels.ts ALWAYS_NEVER).
	{ marker: ".fleet-setup-11", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("get_current_view_info")).map(([id]) => [id, ["revit_family_inspect"]])), needs: ["get_current_view_info"], confirm: false },
	{ marker: ".fleet-setup-12", tools: Object.fromEntries(MODELLERS.map((id) => [id, ["revit_family_edit"]])), needs: ["operate_element"], confirm: true },
	// 2.28.0: schedule formatting/totals (Calculate totals, Grand totals "Kopā") for every role that edits schedules; diagonal-aware room dimensions for modellers
	{ marker: ".fleet-setup-13", tools: Object.fromEntries([...MODELLERS, "ud", "tam"].map((id) => [id, ["revit_set_schedule_formatting"]])), needs: ["revit_set_schedule_filter"], confirm: true },
	{ marker: ".fleet-setup-14", tools: Object.fromEntries(MODELLERS.map((id) => [id, ["revit_dimension_rooms"]])), needs: ["operate_element"], confirm: true },
	// the user's request of 2026-12-01: the demolition-plan skill (revit-demolition-plan) for the existing AR and TAM agents, as FLEET_DEFAULTS gives it to new ones
	{ marker: ".fleet-setup-15", tools: {}, needs: [], confirm: false, skills: { ar: ["revit-demolition-plan"], tam: ["revit-demolition-plan"] } },
	// the same day: the work PC's skills (skills/ in the repository) for the existing fleet, as FLEET_DEFAULTS gives them to new agents
	{ marker: ".fleet-setup-16", tools: {}, needs: [], confirm: false, skills: {
		ar: SKILLS_AR, bk: [...SKILLS_MODEL, "revit-grids"], bpv: SKILLS_BPV,
		...Object.fromEntries(["uk", "avk", "ga", "el", "ess"].map((id) => [id, SKILLS_MODEL])),
	} },
	// 2.30.0 (output versions, core/outputs.ts): every role files what it made by a script or a command as an output (file_output); list_outputs is a read tool every agent has
	{ marker: ".fleet-setup-17", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("file_output")).map(([id]) => [id, ["file_output"]])), needs: ["write_document"], confirm: false },
	// 2.32.0: point clouds. Every role that reads Revit lists clouds and fits planes; the modellers link, colour, align, check deviation and edit clip regions
	{ marker: ".fleet-setup-18", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("get_current_view_info")).map(([id]) => [id, POINTCLOUD_READ])), needs: ["get_current_view_info"], confirm: false },
	{ marker: ".fleet-setup-19", tools: Object.fromEntries(MODELLERS.map((id) => [id, POINTCLOUD_WORK])), needs: ["operate_element"], confirm: true },
	// Scan-to-BIM & QA read tools added after 2.32.0: existing fleets that already have .fleet-setup-18 receive the 6 new read tools without repeating step 18
	{ marker: ".fleet-setup-20", tools: Object.fromEntries(Object.entries(FLEET_DEFAULTS).filter(([, d]) => d.tools.includes("get_current_view_info")).map(([id]) => [id, NEW_POINTCLOUD_READ])), needs: ["get_current_view_info"], confirm: false },
];

/** The skills an addition names that the library does not hold (yet): setupFleet then leaves the step and its marker for the next start, so a skill that
 *  arrives later is still given once (the 2026-12-01 review: a marker written without the skill would never retry). */
export function missingFleetSkills(add: Readonly<Record<string, readonly string[]>> | undefined, have: { skills: ReadonlySet<string> }): string[] {
	return [...new Set(Object.values(add ?? {}).flat())].filter((n) => !have.skills.has(n));
}

/** The spec with the skills of one addition: only skills the library has, appended to the agent's own, no repeats. */
export function withFleetSkills<T extends { id: string; skills?: string[] }>(spec: T, add: Readonly<Record<string, readonly string[]>> | undefined, have: { skills: ReadonlySet<string> }): T {
	const more = (add?.[spec.id] ?? []).filter((n) => have.skills.has(n) && !(spec.skills ?? []).includes(n));
	return more.length ? { ...spec, skills: [...(spec.skills ?? []), ...more] } : spec;
}

/** The spec with the tools of one addition: only an agent that holds one of `needs` (and the level cap `confirm` when the addition says so), only tools that exist, no repeats. */
export function withFleetAddition<T extends { id: string; tools: string[]; maxLevel?: "run" | "confirm" }>(spec: T, add: Readonly<Record<string, readonly string[]>>, have: { tools: ReadonlySet<string> }, rule: Pick<FleetAddition, "needs" | "confirm"> = { needs: ["operate_element"], confirm: true }): T {
	const more = (add[spec.id] ?? []).filter((n) => have.tools.has(n) && !spec.tools.includes(n));
	if (!more.length || !rule.needs.some((n) => spec.tools.includes(n)) || (rule.confirm && spec.maxLevel !== "confirm")) return spec;
	return { ...spec, tools: [...spec.tools, ...more] };
}
