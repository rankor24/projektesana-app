# Revit MCP Tools Reference

## Two Servers

| Revit | Server | When active |
|-------|--------|-------------|
| **2024–2026** | `mcp-server-for-revit` (`mcp__mcp-server-for-revit__*`) | Full editing + `send_code_to_revit` |
| **2027** | Autodesk `revitmcp` (`mcp__revitmcp__*`) | Read/query only — no editing |

Discover deferred tools using the mechanism exposed by the current host. In Codex use `ALL_TOOLS`; use `ToolSearch` only if that tool exists.

---

# mcp-server-for-revit (Revit 2024–2026)

Revit must be open; the add-in starts itself (ribbon: **MCP ON :port**). Each tool call is routed to one Revit session through `%LOCALAPPDATA%\RevitMCP\instances\<pid>.json`.

---

## Session routing (several Revits)

### `list_revit_instances`
Running Revit sessions with the MCP on: `pid`, `revitVersion`, `port`, `activeDocument`, `activeView`, `documents`, `selected`. No parameters. `count: 0` = Revit closed, MCP switched off, or an old plugin (then calls go to port 8080).

### `select_revit_instance`
Routes all following calls of this agent session to one Revit.
```
pid    (int, optional)    — from list_revit_instances
match  (string, optional) — part of an open model name/path, or a Revit version like "2025"; must match exactly one
```
Rules: 1 session → used automatically. 2+ sessions and none selected → every tool refuses and lists the sessions. Selected Revit closed → next call errors once, selection is cleared.

---

### Agent-managed routing and opening

The agent calls the discovery and selection tools itself when the requested model is clear. Do not ask the user to switch ports or open a specified file manually. Open the requested model with available app/UI tools if needed, wait for startup and document registration, then select and verify its live title and path. For separate Revit processes, the add-in automatically allocates the first available port in 8080–8089. Multiple documents in a single process share one endpoint. See [revit-api skill](SKILL.md#automatic-startup-model-opening-and-session-selection) for the full workflow.

## Connection / Test

### `say_hello`
Verifies the MCP plugin is connected. Shows a dialog in Revit.
```
No parameters required.
```

---

## Read & Inspect

### `get_current_view_info`
Returns metadata about the active view.

**Returns:** `Id`, `UniqueId`, `Name`, `ViewType`, `IsTemplate`, `Scale`, `DetailLevel`

**Example result:**
```json
{
  "Id": 6630110,
  "Name": "1. STĀVA DARBA PLĀNS",
  "ViewType": "FloorPlan",
  "Scale": 100,
  "DetailLevel": "Medium"
}
```

---

### `get_current_view_elements`
Returns all elements visible in the active view with categories, parameters, and geometry info.

**Returns:** Array of element objects with Id, UniqueId, Name, Category, parameters, location, bounding box.

**Use when:** You need to know what's on screen, bulk analysis of current view.

---

### `get_selected_elements`
Returns details on whatever the user has currently selected in Revit.

**Returns:** Same structure as `get_current_view_elements` but only selected elements.

**Use when:** User says "look at this element" or "what did I select".

---

### `get_available_family_types`
Lists all loaded family types in the project, grouped by category.

**Parameters:** Optional `category` filter string.

**Returns:** Array of `{ FamilyName, TypeName, Id, Category }`.

**Use when:** Before placing elements — check what's loaded. Required to get valid type IDs for creation tools.

---

### `get_material_quantities`
Material takeoff — areas, volumes, counts grouped by material.

**Returns:** Array of `{ MaterialName, Area (m²), Volume (m³), ElementCount }`.

---

### `analyze_model_statistics`
High-level model overview: element counts per category, levels, views, families loaded.

**Use when:** "What's in this model?", "How many walls/doors/rooms?"

---

### `ai_element_filter`
Natural language element filtering using AI. Describe what you want to find.

**Parameters:** `filterDescription` (string) — e.g. "concrete walls thicker than 300mm on Level 1"

**Returns:** Matching elements with Ids, names, parameters.

**Use when:** Complex filtering that would require multiple API calls otherwise.

---

## Create Elements

### `create_point_based_element`
Place a family instance that inserts at a single point (doors, windows, furniture, columns, equipment, fixtures).

**Key parameters:**
- `familyTypeId` — ElementId from `get_available_family_types`
- `position` — `{ x, y, z }` in **meters**
- `levelId` — ElementId of target level
- `rotation` — angle in degrees (optional)

**Important:** Family must already be loaded. Use `get_available_family_types` first.

---

### `create_line_based_element`
Draw line-based elements (walls, structural beams, pipes, ducts, model lines, railings).

**Key parameters:**
- `familyTypeId` — ElementId of the type
- `startPoint` / `endPoint` — `{ x, y, z }` in **meters**
- `levelId` — ElementId of host level
- `height` — for walls, in meters

---

### `create_surface_based_element`
Place face-hosted families (ceiling fixtures, wall-mounted equipment, face-based families).

**Key parameters:**
- `familyTypeId` — ElementId
- `hostId` — ElementId of host face element
- `position` — point on face

---

### `create_room`
Create an architectural room at a specified location.

**Key parameters:**
- `levelId` — ElementId of the level
- `position` — `{ x, y }` UV point in **meters** (must be inside room boundary)
- `name` — room name string
- `number` — room number string

---

### `create_grid`
Create structural/architectural grid lines.

**Key parameters:**
- `startPoint` / `endPoint` — `{ x, y, z }` in **meters**
- `name` — grid name (e.g. "A", "1")

---

### `create_level`
Add a new level to the project.

**Key parameters:**
- `elevation` — elevation in **meters**
- `name` — level name string

---

### `create_structural_framing_system`
Generate a structural beam/framing grid automatically.

**Key parameters:**
- `layoutType` — framing pattern
- `beamTypeId` — ElementId of beam family type
- Boundary points defining the area

---

### `create_dimensions`
Add linear dimension strings between elements.

**Key parameters:**
- `viewId` — view to place dimension in
- `references` — array of element/face references
- `line` — dimension line location

---

## Modify Elements

### `operate_element`
Move, rotate, mirror, copy, or change parameters on elements.

**Key parameters:**
- `elementId` — target ElementId
- `operationType` — `"Move"`, `"Rotate"`, `"Mirror"`, `"Copy"`, `"SetParameter"`
- `operationData` — depends on operation type:
  - Move: `{ translation: { x, y, z } }` in meters
  - Rotate: `{ axis, angle }` in degrees
  - SetParameter: `{ parameterName, value }`

---

### `delete_element`
Delete elements by Id.

**Key parameters:**
- `elementIds` — array of ElementId integers

---

### `color_elements`
Apply color overrides to elements in the current view.

**Key parameters:**
- `elementIds` — array of ElementId integers
- `color` — `{ r, g, b }` 0–255
- `viewId` — target view (default: active view)

**Use when:** Visual analysis — color-code by type, level, status, etc.

---

### `tag_all_walls`
Auto-tag all walls in the current view with their type mark.

**No required parameters** (uses active view).

---

### `tag_all_rooms`
Auto-tag all rooms in the current view with room number/name tags.

**No required parameters** (uses active view).

---

## Data Storage

### `store_project_data`
Save key/value data into the Revit project extensible storage (persists in the .rvt file).

**Key parameters:**
- `key` — string key
- `value` — string or JSON value

---

### `store_room_data`
Attach custom data to a specific room element.

**Key parameters:**
- `roomId` — ElementId of room
- `data` — object with custom fields

---

### `query_stored_data`
Read back previously stored project data.

**Key parameters:**
- `key` — string key (or omit for all)

---

### `export_room_data`
Export all rooms as structured data: number, name, area (m²), level, department, finish.

**Returns:** Array of room objects — useful for schedules, cost estimating, BIM data export.

---

## Advanced — Direct API Access

### `send_code_to_revit`
Execute arbitrary C# code inside Revit using the full Revit API.

**Key parameter:** `code` — C# code snippet (string)

**Execution context:**
```csharp
// Available by default:
Document document     // active Revit document
object[] parameters   // always empty (reserved)

// Default usings:
// System, System.Linq, System.Collections.Generic
// Autodesk.Revit.DB, Autodesk.Revit.UI

// Must return an object:
return "result string or any object";
```

**Get UIDocument:**
```csharp
var uiDoc = new UIDocument(document);
```

**Active-document changes in auto mode already have a transaction. The following example is for supported manual mode (`transactionMode: "none"`) only. For a different document, select and guard that document and use a separate call:**
```csharp
using (var tx = new Transaction(document, "Name")) {
    tx.Start();
    // changes
    tx.Commit();
}
```

**Use when:**
- No dedicated MCP tool exists for the task
- Complex multi-step operations
- Custom parameter reading/writing
- Accessing MEP, structural, or specialty APIs
- Anything the standard tools can't do

**Limitations:**
- No access to UI (can't open views, show dialogs)
- No file I/O outside Revit
- Code must compile as a single static method
- Cannot reference external NuGet packages

---

## Tool Selection Guide

| Goal | Best Tool |
|---|---|
| What's in the model? | `analyze_model_statistics` |
| What's visible now? | `get_current_view_info` + `get_current_view_elements` |
| What did the user select? | `get_selected_elements` |
| Find specific elements | `ai_element_filter` |
| What families are loaded? | `get_available_family_types` |
| Material quantities | `get_material_quantities` |
| Place furniture/equipment | `create_point_based_element` |
| Draw walls/beams | `create_line_based_element` |
| Add rooms | `create_room` |
| Add levels/grids | `create_level` / `create_grid` |
| Move/rotate elements | `operate_element` |
| Remove elements | `delete_element` |
| Visualize data | `color_elements` |
| Annotate walls/rooms | `tag_all_walls` / `tag_all_rooms` |
| Anything custom/complex | `send_code_to_revit` |

---

## Coordinate System Notes

- All MCP tools accept positions in **meters**
- `send_code_to_revit` uses Revit internal units (**decimal feet**)
- Revit origin (0,0,0) is the project base point
- Z = elevation (up)
- Use `UnitUtils.ConvertToInternalUnits(value, UnitTypeId.Meters)` in C# code

---

# revitmcp (Revit 2027 — Read Only)

Autodesk's official Revit MCP server. **No editing, no `send_code_to_revit`.**
Use for model inspection when Revit 2027 is open.

## Query Tools

### `get_revit_project_info`
Project name, number, file path, client, status.

### `get_elements_by_category`
All elements for a category name (e.g. "Walls"). Stores result as handle for further filtering.
- Returns: `count`, `result_handle`, sample `element_ids`

### `filter_elements`
Filter by category + level + parameter conditions.
- `category_name` — e.g. "Walls"
- `level_name` — optional
- `parameters` — array of `{ name, operator, value }` — operators: `equals`, `contains`, `greater_than`, `less_than`
- Note: `Function=Exterior` filter may not work if wall type function isn't exposed as instance param — use `send_code_to_revit` (2026) instead

### `get_element_properties`
Parameter values for specific elements.
- `element_ids` or `result_handle`
- `parameter_names` — limit to specific params
- `include_all_parameters: true` — dump everything
- `populated_only: true` — skip empty params

### `list_views`
All views placeable on sheets: name, type, id, sheet placement status.

### `place_view_on_sheet`
Place an existing view onto a sheet at a given point.

### `get_revit_schema_context`
Canonical list of levels, category names, family/type names. Run before filtering.

### `list_family_types`
All loaded family types grouped by category.

### `get_active_view_info` / `get_active_view_elements`
Current view metadata and elements visible in it.

### `get_active_selection`
Elements currently selected in Revit.

### `select_elements_by_id` / `select_stored_elements`
Change selection in Revit to specified element IDs.

### `plan_and_execute_workflow`
Multi-step orchestration. Provide `user_request` + `execution_plan` array.

### `get_revit_project_info`
Project metadata: name, number, path, client.

## Tool Selection (revitmcp)

| Goal | Tool |
|------|------|
| Model overview | `get_revit_project_info` |
| All walls/doors/etc | `get_elements_by_category` |
| Filter by param | `filter_elements` |
| Read parameters | `get_element_properties` |
| List views/sheets | `list_views` |
| What's selected | `get_active_selection` |
| What's in active view | `get_active_view_elements` |
| Edit anything | **Not possible — use Revit 2026**
