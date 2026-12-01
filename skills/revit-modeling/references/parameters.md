# Level and offset parameters

Names for `set_level.cs`, `set_param_mm.cs` and `set_param_text.cs`. All compile against RevitAPI 2026, but which parameter an element carries was not tested live. `element_params.cs` prints the real names and marks read-only ones. Trust that over this table.

| Element | Level parameter | Length parameters |
|---|---|---|
| Wall | `WALL_BASE_CONSTRAINT`, `WALL_HEIGHT_TYPE` (top) | `WALL_BASE_OFFSET`, `WALL_TOP_OFFSET`, `WALL_USER_HEIGHT_PARAM` |
| Floor | `LEVEL_PARAM` | `FLOOR_HEIGHTABOVELEVEL_PARAM` |
| Ceiling | `LEVEL_PARAM` | `CEILING_HEIGHTABOVELEVEL_PARAM` |
| Roof | `ROOF_BASE_LEVEL_PARAM` | `ROOF_LEVEL_OFFSET_PARAM` |
| Door, window | `FAMILY_LEVEL_PARAM` | `INSTANCE_SILL_HEIGHT_PARAM`, `INSTANCE_HEAD_HEIGHT_PARAM` |
| Column | `FAMILY_BASE_LEVEL_PARAM`, `FAMILY_TOP_LEVEL_PARAM` | `FAMILY_BASE_LEVEL_OFFSET_PARAM`, `FAMILY_TOP_LEVEL_OFFSET_PARAM` |
| Beam | `INSTANCE_REFERENCE_LEVEL_PARAM` | `STRUCTURAL_BEAM_END0_ELEVATION`, `STRUCTURAL_BEAM_END1_ELEVATION`, `Z_OFFSET_VALUE` |
| Pipe, duct, tray, conduit | `RBS_START_LEVEL_PARAM` | `RBS_OFFSET_PARAM` |
| Equipment, fixture | `FAMILY_LEVEL_PARAM` | `INSTANCE_FREE_HOST_OFFSET_PARAM`, `INSTANCE_ELEVATION_PARAM` |
| Level | none | `LEVEL_ELEV` |

## MEP sizes

| Element | Parameter |
|---|---|
| Pipe | `RBS_PIPE_DIAMETER_PARAM` |
| Round duct | `RBS_CURVE_DIAMETER_PARAM` |
| Rectangular duct | `RBS_CURVE_WIDTH_PARAM`, `RBS_CURVE_HEIGHT_PARAM` |
| Cable tray | `RBS_CABLETRAY_WIDTH_PARAM`, `RBS_CABLETRAY_HEIGHT_PARAM` |
| Conduit | `RBS_CONDUIT_DIAMETER_PARAM` |

A pipe or conduit size must exist in the type's size list. Revit snaps to the nearest one. `set_param_mm.cs` and the `create_pipe.cs`, `create_duct.cs`, `create_round_duct.cs`, `create_cable_tray.cs` and `create_conduit.cs` snippets roll back and report the value Revit gave.

## Text, whole-number and yes/no values

`set_param_text.cs` takes these: `ALL_MODEL_MARK`, `ALL_MODEL_INSTANCE_COMMENTS`, or a shared parameter's display name. `element_params.cs` does not list them. The snippet prints the old value.

## Notes

- `list_on_level.cs` filters by `Element.LevelId`. Beams keep their level in `INSTANCE_REFERENCE_LEVEL_PARAM`, so they may not list. Use `ai_element_filter` with `OST_StructuralFraming` if the count looks low.
- Setting `WALL_HEIGHT_TYPE` ties the top to a level. `WALL_USER_HEIGHT_PARAM` then turns read-only.
- A structural flag is a parameter too: `WALL_STRUCTURAL_SIGNIFICANT` and `FLOOR_PARAM_IS_STRUCTURAL` are integers, which `set_param_mm.cs` refuses. Set them at creation with `create_wall.cs` or `create_floor.cs`, or with `set_param_text.cs` and `0` or `1`. Revit accepting that on an existing element is UNPROVEN.
- `set_param_mm.cs` and `set_param_text.cs` refuse a type id unless `allowType` is true: a type edit changes every instance.
- `LEVEL_ELEV` moves everything on that level. Confirm with the user first.
