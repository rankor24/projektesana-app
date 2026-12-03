// Approval levels of the Revit MCP tools for the agent (work plan "Agent tools"; design doc 4.2).
// Read tools run at once; every tool that creates, changes or deletes in the model is `confirm` in this table, but since 2.15.0 the gate asks no click for it: it checks that the active document is the project's working copy (thread-runner.ts) and refuses otherwise;
// send_code_to_revit is a change like the others since 2.23.0 (the user's ruling of 2026-11-30, "allow full use of mcp"): working copy only, never a document switch (levels.ts revitCodeBlock).
// delete_element is a change like any other (2.14.4, no click since 2.15.0). Every tool the Revit MCP serves is listed: nothing of it is hidden from an agent that holds Revit.
import type { Level } from "./levels.js";

export const REVIT_LEVELS: Record<string, Level> = {
	// read
	list_revit_instances: "read",
	select_revit_instance: "read",
	get_current_view_info: "read",
	get_current_view_elements: "read",
	get_selected_elements: "read",
	get_available_family_types: "read",
	export_room_data: "read",
	analyze_model_statistics: "read",
	get_material_quantities: "read",
	ai_element_filter: "read",
	query_stored_data: "read",
	// phases (2.22.0): the model's phases, and where a category's elements are by level and phase
	list_phases: "read",
	// types (2.22.0): read a type's layers and parameters, find a family file in Revit's libraries
	get_type_info: "read",
	find_family_files: "read",
	list_family_templates: "read",
	say_hello: "read",
	// the Revit MCP's own model-access tools (the app's revit_* tools do the same through its own client; both are offered, the rule names the app's first)
	list_views: "read",
	open_view: "read",
	list_models: "read",
	read_parameters: "read",
	get_view_settings: "read",
	// get_schedule is NOT here: the app has its own tool of that name (planning.ts, the project's Grafiks); listing the server's one put two tools of one name in every run and 2.23.0 refused to start
	// (2026-11-30). revit_get_schedule reads a Revit schedule. test/29.0 fails on any name a Revit table shares with the app's tools.
	set_parameter: "confirm",
	set_view_settings: "confirm",
	set_schedule_filter: "confirm",
	// the add-in's own popup and failure log (does not wait for Revit's thread)
	get_dialog_state: "read",
	// create, modify, delete: no click, working copy only
	create_level: "confirm",
	create_grid: "confirm",
	create_line_based_element: "confirm",
	create_surface_based_element: "confirm",
	create_point_based_element: "confirm",
	create_room: "confirm",
	create_structural_framing_system: "confirm",
	tag_all_rooms: "confirm",
	tag_all_walls: "confirm",
	create_dimensions: "confirm",
	operate_element: "confirm",
	color_elements: "confirm",
	store_project_data: "confirm",
	store_room_data: "confirm",
	// moves existing elements to another phase (Phase Created / Demolished), one batch; working copy only like every change
	set_element_phase: "confirm",
	// make and use types: duplicate with thickness / sizes, change layers, load a family (.rfa, read from the library; the model is the one changed), switch elements to another type
	duplicate_type: "confirm",
	set_type_layers: "confirm",
	load_family: "confirm",
	change_element_type: "confirm",
	// a rectangular column family built from Revit's own template (Revit 2026 has no local column library)
	create_column_family: "confirm",
	// any family from a Revit template: the last resort, after the model, the office library, Revit's library and Autodesk's online content (rule 13)
	create_family: "confirm",
	// the document tools of the merged Revit MCP (2026-11-25): they open, save and refresh model files, so a click is asked only for an open_document of a file that is not the working copy; like every
	// batch that changes the model it runs only while the active document is the project's working copy (thread-runner.ts, the Revit gate)
	open_document: "confirm",
	save_document: "confirm",
	reload_links: "confirm",
	delete_element: "confirm",
	// C# in the active working copy, when no tool covers the need (rule 1); a document switch, save-as or close is refused by its arguments (levels.ts revitCodeBlock)
	send_code_to_revit: "confirm",
	// point clouds (2.32.0+): the BD Point Cloud add-in's features with arguments (revit-mcp commandset Services/PointCloud, the same code as the ribbon).
	// List, plane fit, and the 6 Scan-to-BIM & QA analysis tools only read;
	// linking, the colour mode, aligning (step 1 computes, step 2 applies), the deviation colours and the clip regions change the model or a view: working copy only, like every change
	pointcloud_list: "read",
	pointcloud_plane_fit: "read",
	pointcloud_detect_levels: "read",
	pointcloud_fit_wall: "read",
	pointcloud_find_openings: "read",
	pointcloud_fit_pipe: "read",
	pointcloud_diff_clouds: "read",
	pointcloud_clash_check: "read",
	pointcloud_link: "confirm",
	pointcloud_color_mode: "confirm",
	pointcloud_align: "confirm",
	pointcloud_deviation: "confirm",
	pointcloud_clips: "confirm",
};

export const REVIT_TOOLS = Object.keys(REVIT_LEVELS);

/** The Revit MCP server's family tool (2.27.0) is deliberately NOT in REVIT_LEVELS: it saves into any outputDir it is given, so it is never offered to an agent
 *  (levels.ts ALWAYS_NEVER). Agents use the app's revit_family_inspect / revit_family_edit (revit-families.ts), which call it with the project's work\families. */
export const FAMILY_SERVER_TOOLS = ["family_code_sandboxed", "run_family_code"] as const;

/** The Revit MCP server's own tool file that shows it sends an agent's code to the add-in's sandboxed command (`send_code_sandboxed`): built from revit-mcp
 *  after the 2026-11-30 review, together with run_app_snippet. */
export const SANDBOXED_SERVER_MARK = ["tools", "run_app_snippet.js"] as const;

/**
 * The levels for the server the app will start. send_code_to_revit is offered only by a server that sends code to the add-in's sandboxed command; an older
 * server (an older bundle, or a path set in Iestatījumi) sends it to the old command, which runs it unchecked: the tool is then `never` (the third review of
 * 2026-11-30: the app's text check alone was got past). The add-in's side: an add-in older than the server answers "Method not found" for the sandboxed
 * command, so no agent code runs until Revit restarts with the new add-in.
 */
export function revitLevelsFor(serverJs: string | null, exists: (path: string) => boolean): Record<string, Level> {
	const dir = serverJs ? serverJs.replace(/[\\/][^\\/]+$/, "") : "";
	const sandboxed = !!dir && exists([dir, ...SANDBOXED_SERVER_MARK].join("/"));
	// never the family tool, whichever server: an older one has none (the app's family tools then say so), a newer one keeps it for the app's own calls
	const levels: Record<string, Level> = sandboxed ? { ...REVIT_LEVELS } : { ...REVIT_LEVELS, send_code_to_revit: "never" };
	for (const t of FAMILY_SERVER_TOOLS) delete levels[t];
	return levels;
}
