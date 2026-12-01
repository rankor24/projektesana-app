# Dedicated tool behaviour

Read from the upstream `mcp-servers-for-revit` handlers on 2026-10-30. The installed Būvdizains fork was not available as source. Strings in its DLL match these handlers: `MCP:` transaction names, the same "No ... types available" messages, and a `TaskDialog` reference. Treat each row as likely, not proven. Tool schemas take mm; `revit-mcp-tools.md` is wrong where it says metres.

## All create tools

| Behaviour | Effect |
|---|---|
| `baseLevel` is an elevation. Nearest level by `Level.Elevation` | A wrong number lands on the wrong level with no error |
| `baseOffset` is added to `baseLevel`, then measured from the found level | An inexact `baseLevel` still gives the right height, on an unexpected level |
| One transaction per item | Items before a failure stay in the model. Items after it never run |
| An exception shows a `TaskDialog` | Modal by design: Revit waits until someone closes it |
| Missing, 0 or unknown `typeId`: first type in the category. A warning is not guaranteed | Read the result's warnings. Check the type |

## `create_line_based_element`

- Needs `category` in `OST_` form even with a `typeId`.
- Walls: `Wall.Create` non-structural, unconnected `height`. `thickness` is ignored.
- Ducts: `Duct.Create` with a Supply Air system type, always. If the model has no Supply Air type, nothing is made and nothing is said. `height` is ignored; size stays at the type default. Rectangular fallback only.
- Pipes, cable trays, conduit: skipped with a warning. These are not family symbols.
- Other categories go through family placement. Curve-driven structural families get `Beam`, and braces are not separated from beams.

## `create_point_based_element`

Branch on the family's placement type (`family_type_info.cs`):

| Placement | What happens |
|---|---|
| `OneLevelBased` | Placed non-structural. Z from the point |
| `OneLevelBasedHosted` | `hostWallId`, else the nearest wall. Sill from `baseOffset` |
| `TwoLevelsBased` | Column if the category is `OST_StructuralColumns`. Top is the level nearest to base + `height`, with an offset |
| `WorkPlaneBased` | Nearest face within 1000 mm. No face means failure |
| `CurveDrivenStructural` | `Beam` |
| `Adaptive` | Not implemented, throws, opens the dialog |

`width` is ignored. `facingFlipped` applies to doors and windows. `rotation` is ignored for them.

## `create_surface_based_element`

- Outer loop only. No holes: use `host_opening.cs` after.
- Floors are not flagged structural.
- Roofs: every edge non-sloped, so flat.
- `thickness` is ignored.

## Others

| Tool | Behaviour |
|---|---|
| `create_grid` | Orthogonal sets only. A name clash gets a suffix, so `1` can become `11`. Read the result |
| `create_level` | Creates floor and ceiling plan views by default. Turn both off unless views were asked for |
| `create_room` | A point outside an enclosed area is dropped without an error. The call can still report success. Numbers are changed to stay unique. Area is returned, not checked |
| `create_structural_framing_system` | `levelName` matching `Level N` that does not exist creates a level at 4000 mm per storey. Check names with `list_levels.cs`. Rectangular boundary. May need a plan view active |
| `operate_element` | Select, SelectionBox, SetColor, SetTransparency, Delete, Hide, TempHide, Isolate, Unhide, ResetIsolate, Highlight. No Move, Rotate, Copy or SetParameter, whatever `revit-mcp-tools.md` says |
| `get_available_family_types` | Family symbols plus wall, floor, roof, ceiling and curtain system types. No pipe, duct, tray, conduit or system types, and no `WallFoundationType`: use `list_mep_types.cs` and `list_wall_foundation_types.cs`. A category name that fails to parse is dropped, and with none left the list is unfiltered |
