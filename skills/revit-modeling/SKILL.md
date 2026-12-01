---
name: revit-modeling
description: Use when creating or changing Revit model elements through the Revit MCP — walls, floors, slabs, roofs, ceilings, doors, windows, openings, shafts, rooms, levels, grids, columns, beams, foundations, structural walls, pipes, ducts, cable trays, conduit, MEP equipment, fittings, connections and system types, or setting an element's level, offset, type, size, Mark or end points. Use it for "model this wall", "add a slab", "cut an opening", "route a pipe", "connect these ducts", "move this column", "change the base level", "set the Mark", "shorten this wall", "no pipe types in the model", or create_line_based_element making nothing. Also use it to pick the modelling method for a project or stage (KCD or UCAK style), model an existing building with phases, name wall, floor and ceiling types, check shared coordinates or MEP crossings between models, and look up the Latvian LBN values that set model geometry. Not for dimensions (revit-dimensioning), room dimension chains (revit-room-dimension-chains), tags, text, views, sheets or schedules (revit-drafting), or UI component spec sheets (dimensional-drawing, which is not Revit).
---

# Revit modeling

Create and change model elements, one action per call. **Follow the `revit-api` skill's rules first:** target model check, wrapper behaviour, timeouts, no save unless asked.

Inputs are mm and element ids as `long`. Coordinates are Revit internal coordinates, not shared coordinates. Boundary: no annotation, views or sheets.
Snippet limits, per file: at most 30 non-blank lines, 120 characters on any line, 1500 characters in total.

**Before the first write of a Revit session run `guard_on.cs` from `revit-api`, and after every write run `guard_log.cs`.** Without it a plain warning, such as overlapping walls, freezes the MCP. An OK with an `Error:` in the log was rolled back.

**In the Projektesana app:** the app's code sandbox refuses 6 snippets here — `doc_position`, `grid_world`, `mep_wall_crossings`, `odd_type_names`, `phase_counts` (they reach linked or other open documents or declare types) and `load_family` (reads a file). Use the app's own tools for those: `revit_list_models`, `revit_list_grids_levels`, `list_phases`, `get_type_info`, `find_family_files` + `load_family`. Everything else runs through `send_code_to_revit` on the working copy.

## Which project is this

Name the project and stage first (eferences/general-modeling-rules.md section A).

| Project or need | Read |
|---|---|
| KCD Daugavpils, stage BP | eferences/kcd-modeling.md: structure walls plus separate finish elements, face-based openings |
| UCAK Krustpils, stage MBP, JB or EB | eferences/ucak-modeling.md: compound types, existing building by phases |
| Other project | eferences/general-modeling-rules.md. Copy no number from KCD or UCAK |
| Checks between models | eferences/coordination-checks.md and the five read snippets below |
| Norm values (U, fire, accessibility) | eferences/lbn-model-rules.md; check the V / S / unresolved status of each value |

These files record what was measured in two projects. Nothing in them has been rebuilt from scratch yet. Tell the user which method you chose and why before modelling.

## Workflow

1. **Read one thing.** `list_levels.cs`, then types: `get_available_family_types`, `list_mep_types.cs` for MEP, `list_wall_foundation_types.cs` for strip foundations. Take ids from the open model every time. Never reuse ids from another project or session.
2. **Pick tool or snippet** from the table below. A dedicated tool comes first when it does the job.
3. **Pilot one element.** Fill the INPUTS block, send the file content as `code` with the `transactionMode` named in its header. Never join two snippets into one call. A tool's `data` array holds one element for the pilot.
4. **Verify one.** `element_info.cs` on the new id for its type, `element_params.cs` for level and offsets. A returned id proves nothing. Tools can substitute a type or skip an item and still report success.
5. **Repeat** one call at a time. Keep a tool's `data` array under about 20 items. Stop at the first unexplained FAIL or ABORT.
6. **Verify the set.** `list_on_level.cs` for the count and locations, or `export_room_data` for rooms. Report ids, FAIL lines, saved or not.

## Tool or snippet

| Element | Dedicated tool | Snippet, and why |
|---|---|---|
| Plain wall | `create_line_based_element`, `OST_Walls` | `create_wall.cs`: structural, or top tied to a level |
| Floor, ceiling, flat roof | `create_surface_based_element` | `create_floor.cs`: structural slab. `create_sloped_roof.cs`: tool roofs are flat |
| Door, window | `create_point_based_element` with `hostWallId`, sill in `baseOffset` | none |
| Room | `create_room` | none. Check area > 0 in the result |
| Level | `create_level`, `createFloorPlan` and `createCeilingPlan` false unless views were asked for | `set_name.cs`, `set_param_mm.cs` with `LEVEL_ELEV` |
| Grid set | `create_grid`: orthogonal only | `create_grid_line.cs`: angled, or one exact name |
| Column | `create_point_based_element`, top from `height` | none |
| Beam, beam system | `create_line_based_element` `OST_StructuralFraming`; `create_structural_framing_system` | none |
| Isolated footing | none: the tool never passes `Footing` | `create_footing.cs` |
| Strip foundation | none | `list_wall_foundation_types.cs`, then `create_wall_foundation.cs` |
| Equipment, fixture | `create_point_based_element` | `run_from_connector.cs` for the first run out of it |
| Duct | `create_line_based_element` `OST_DuctCurves`: default-size supply duct only | `create_duct.cs`, `create_round_duct.cs`: whenever a size is given, or any other system |
| Pipe, cable tray, conduit | none: the tool skips them | `create_pipe.cs`, `create_cable_tray.cs`, `create_conduit.cs` |
| Move, rotate, copy | none: `operate_element` has no such action | `move_element.cs`, `rotate_element.cs`, `copy_element.cs` |
| Set a value | none | `set_param_mm.cs`: length values only. `set_param_text.cs`: text, whole number, yes/no. `set_level.cs`, `set_type.cs`, `set_name.cs` |
| Change end points or length | none | `set_curve_ends.cs` |
| Delete explicit ids | `delete_element` | none |

Stairs: no snippet. `StairsEditScope` must close with no transaction open and needs a failure preprocessor, and both break the snippet rules. Ask Boris to model stairs in Revit. `family_type_info.cs` shows a family's placement type when a tool refuses it.

## Snippets (`snippets/`)

| File | Action | Mode |
|---|---|---|
| `list_levels.cs` | Levels with ids and both elevations | read |
| `list_on_level.cs` | One category on one level: ids, types, locations | read |
| `element_info.cs` | One element: category, type, pinned, box, plan angle | read |
| `element_params.cs` | One element's level and length parameters by BuiltInParameter name | read |
| `family_type_info.cs` | One family type: category, placement type, active | read |
| `list_mep_types.cs` | Pipe, duct, tray, conduit and system types, or MISSING | read |
| `list_wall_foundation_types.cs` | Wall foundation types, or MISSING | read |
| `mep_fitting_rules.cs` | Fittings one MEP curve type will use | read |
| `mep_connectors.cs` | Connectors of one element: id, position, direction, state, size | read |
| `doc_position.cs` | Shared position, base points and levels of one open document picked by path | read |
| `grid_world.cs` | World E/N of two grids' intersection in one open document, to compare models | read |
| `phase_counts.cs` | One category grouped by created > demolished phase | read |
| `odd_type_names.cs` | Types with Cyrillic letters in their names | read |
| `mep_wall_crossings.cs` | MEP centrelines crossing retained walls of another open document | read |
| `set_param_mm.cs` | One length or size parameter, read back | write |
| `set_param_text.cs` | One text, whole-number or yes/no parameter, read back | write |
| `set_curve_ends.cs` | Both end points of one straight curve element | write |
| `set_level.cs` | One level parameter, reports Z shift | write |
| `set_type.cs` | Change one element's type | write |
| `set_name.cs` | Rename one level or grid | write |
| `move_element.cs` | Move one element from an expected position, reports measured shift | write |
| `rotate_element.cs` | Rotate one element from an expected plan angle about a vertical axis | write |
| `copy_element.cs` | Copy one element by a vector, ABORT if a twin sits at the target | write |
| `load_family.cs` | Load one .rfa, list its types | write |
| `create_wall.cs` | One structural or top-constrained wall | write |
| `create_floor.cs` | One floor or structural slab from an outline | write |
| `create_sloped_roof.cs` | One footprint roof with sloped edges | write |
| `wall_opening.cs` | One rectangular opening in a straight wall | write |
| `host_opening.cs` | One opening in a floor, ceiling or roof | write |
| `shaft_opening.cs` | One shaft between two levels | write |
| `create_grid_line.cs` | One named grid line at any angle | write |
| `create_footing.cs` | One isolated footing, structural | write |
| `create_wall_foundation.cs` | One strip foundation under one wall | write |
| `create_pipe.cs` | One pipe with system type and diameter | write |
| `create_duct.cs` | One rectangular or oval duct with system type and size | write |
| `create_round_duct.cs` | One round duct with system type and diameter | write |
| `create_cable_tray.cs` | One cable tray with size | write |
| `create_conduit.cs` | One conduit with diameter | write |
| `run_from_connector.cs` | One pipe or duct out of a free connector | write |
| `break_curve.cs` | Split one pipe or duct | write |
| `connect_elbow.cs` | One elbow between two curves | write |
| `connect_tee.cs` | One tee on a split main | write |
| `connect_inline.cs` | One union or transition between in-line curves | write |
| `connect_connectors.cs` | Connect two coincident connectors, reports any fitting added | write |
| `set_system_type.cs` | Change the system type of a pipe or duct. Stops on a connected run unless `allowSystemWide` | write |
| `create_system_type.cs` | One piping or duct system type | write |
| `add_fitting_rule.cs` | Add one fitting to a type's routing rules | write |

Output starts `OK`, `FAIL` or `ABORT`. A snippet with no try/catch reports a Revit exception as the wrapper's error and the call rolls back: treat that as a FAIL. Read a FAIL and fix the cause. Never resend the same call blindly. ABORT means the model is not in the expected before-state, often because a timed-out call committed: reconcile with a fresh read, never force it.

## Traps

| Trap | Do |
|---|---|
| A tool's `baseLevel` is an elevation in mm, not a level id. The nearest level wins | Pass `Elevation` from `list_levels.cs`, exact |
| A tool's point and line `z` is absolute | Use `ProjectElevation` plus the offset |
| Missing or bad `typeId`: a tool uses the first type it finds. `CableTray.Create` and `Conduit.Create` treat id -1 as the default type | Always pass `typeId`, check it with `element_info.cs`. `create_cable_tray.cs` and `create_conduit.cs` refuse an id of 0 or less |
| A create tool that throws can open a modal dialog. The guard is untested on tools. Revit waits on it, so later calls time out | Prechecks first, pilot one. See `revit-api` for reading it. Ask Boris to click **Cancel**, then reconcile with a fresh read |
| New elements overlapping old ones | The guard only dismisses the warning. Read the area first with `list_on_level.cs`, and report each logged warning |
| Copying with a Z shift keeps the source level | Follow with `set_level.cs` |
| Changing a level parameter can move the element | `set_level.cs` reports the shift. Correct it with `set_param_mm.cs` |
| Wide reach: a type id changes every instance, `LEVEL_ELEV` moves everything on that level | `set_param_*.cs` refuse a type unless `allowType`. Confirm `LEVEL_ELEV` with the user first |
| Two open documents share a title (versions of one model) | Select by the end of `PathName` as `doc_position.cs` does, never by `Title` |
| Type names with look-alike Cyrillic letters (`IS-02а`) | Run `odd_type_names.cs` before filtering or scheduling by type name |
| A level name carries its elevation, or BK levels sit below AR levels | Change name and elevation together; compare world Z, not the label |
| Pinned element, or a new element on the wrong workset | `move_element.cs`, `rotate_element.cs` and `set_curve_ends.cs` return FAIL on a pinned element: ask first. Other snippets do not check. New elements go to the active workset |

Project methods, rules and checks: `references/general-modeling-rules.md`, `kcd-modeling.md`, `ucak-modeling.md`, `coordination-checks.md`, `lbn-model-rules.md`.`nMore: `references/tools.md` (per-tool behaviour), `references/parameters.md` (level and offset parameters), `references/mep.md` (MEP order).
Per-discipline sheet sets, tags and levels (KCD BP): `../revit-drafting/references/discipline-sheets.md`.

## No MEP types in the model

Run `list_mep_types.cs` before any MEP write. An architectural or structural model may have some kinds or none.

| Result | Do |
|---|---|
| A curve type is MISSING | Stop. No API call creates one from nothing, and copying between documents opens a modal dialog on duplicate names. Ask Boris to run Transfer Project Standards from an MEP template |
| A system type is MISSING | `create_system_type.cs`, with the name and classification chosen by the user |
| Type exists, `mep_fitting_rules.cs` shows Elbows or Junctions MISSING | `get_available_family_types` with `OST_PipeFitting` or `OST_DuctFitting`, then `add_fitting_rule.cs` |
| Fitting or equipment category is empty | Get a path from the user, `load_family.cs` |

Never substitute a type to keep going. Say what is missing and stop.

## Status

All 47 snippets pass the offline check. **Proven live** on Revit 2026.1, 2026-10-30, in a throwaway project: `list_mep_types.cs`, `create_grid_line.cs`, `create_wall.cs`, `create_floor.cs`, `create_pipe.cs`, `create_duct.cs`, `create_round_duct.cs`, `create_cable_tray.cs`, `create_conduit.cs`, `wall_opening.cs` (area dropped exactly 1.08 m2 before commit), `set_param_mm.cs`, and `create_point_based_element` for a hosted door. `connect_elbow.cs` failed safely with no fittings loaded, so joining is unproven. The other 30 have not run in Revit.

UNPROVEN, with the first test:

| Item | Rests on | First test |
|---|---|---|
| `ProjectElevation` is model Z with a moved base point | API docs only | Level run with `create_pipe.cs` on such a model: the offset check rolls back if wrong. The end-point check cannot catch this, since both sides use `ProjectElevation` |
| `LevelOffset` on a slope | API doc: start point, for ducts and pipes | One sloped pipe: printed offset against `z1Mm`. Slopes only print it |
| Slab foundation through `create_floor.cs` | Assumption | Foundation-slab type with `structural = true` |
| Any fitting: elbow, tee, union, transition, and `mep_fitting_rules.cs` | API docs. Test template had no fittings | A project with fittings loaded: one pipe elbow, one tray elbow, one union |
| `WallFoundationType` by `OfClass` | Common usage | `list_wall_foundation_types.cs` on any model |
| Tool behaviour in `references/tools.md` | Upstream source, not this fork's | One failed tool call on a throwaway model, watch for a dialog. Check whether `get_available_family_types` lists wall foundation types |
| Native curves in a MagiCAD project | Not researched | Ask first. Native pipes may lack MagiCAD data |
| `set_system_type.cs` reaches the whole connected system | Inference: a system has one type. API doc is silent | Two connected pipes with `allowSystemWide = true`, read both |
| `add_fitting_rule.cs` on an empty group, with no size criterion | API docs silent | One elbow rule, then `connect_elbow.cs`. If it does not match, add `PrimarySizeCriterion.All()` |
| Measured checks: footing keeps point Z, box shift equals the move, plan angle follows the turn | Assumption | Footing with an offset, a joined wall move, a column turn. A false FAIL rolls back good work |
| `ConnectTo` fittings show in `AllRefs`; connectors stay valid after a fitting; connector size picks union or transition, and on oval ducts `RBS_CALCULATED_SIZE` does, at displayed precision | API docs only | `connect_connectors.cs`, `connect_inline.cs` on one pair each, one same-size and one reducing |
| `set_param_text.cs` on a duplicate Mark or structural flag, `set_curve_ends.cs` with Z or hosted doors, `create_system_type.cs` with no fluid | Assumption | One each on a throwaway model, watch for a dialog |

**Added 2026-11-05, read-only:** `doc_position.cs`, `grid_world.cs`, `phase_counts.cs`, `odd_type_names.cs`, `mep_wall_crossings.cs`. They pass the offline check and ran in Revit 2026.1 on a small model (BD427). `doc_position.cs` and `odd_type_names.cs` returned expected data; `mep_wall_crossings.cs` found no pipes there, so its counts are **not yet compared** with the UCAK numbers from the long-form version (see `references/coordination-checks.md`). Writes to other open documents are described in `revit-api` (own transaction); I did not test them.

Not covered: stairs, railings, ramps, curtain walls, braces, rebar, adaptive families, curved outlines, curved curve ends, flipping a wall or door, attaching a wall top or base, element-id parameters other than levels.

## Sources

- `mcp-servers-for-revit` (MIT): handler source read for tool behaviour, no code copied. Revit 2026 `RevitAPI.xml`: signatures and remarks. All snippet code is original.
