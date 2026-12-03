---
name: revit-dimensioning
description: Use whenever linear dimensions or spot elevations must be placed, moved, checked or learned in a Revit plan, section or elevation, for architectural, structural or MEP drawings. Triggers include "dimension this view", "salikt izmērus", wall strings, opening centres and jambs, overall strings, grid chains, level and sill heights on sections and elevations, column to grid, beams, foundations, spot elevations, pipe length, centreline spacing, duct sides, fittings, "what is undimensioned here", "dimension it like I did", non-room dimensions showing -1 or -305 mm. Dimensions only. Clear room dimensions and failing room chains belong to revit-room-dimension-chains. Tags, text, views and sheets go to revit-drafting. Model changes go to revit-modeling. dimensional-drawing is for UI component spec sheets, not Revit.
---

# Revit dimensioning

Requires the `revit-api` skill's rules: load them first. **One action, one call.** A job is many small snippets, never one big script. Each file in `snippets/` is sent as `code` to `send_code_to_revit` with its INPUTS filled, using the `transactionMode` in its header.

Per file in `snippets/`: at most 30 non-blank lines, 120 characters on any line, 1500 characters in total.

**Before the first write of a Revit session run `guard_on.cs` from `revit-api`, and after every write run `guard_log.cs`.** Without it a plain warning freezes the MCP.

| Need | Go to |
|---|---|
| Clear room width and depth between finished faces, or a failing room chain | `revit-room-dimension-chains`. Do not rebuild it here |
| Near-parallel wall or grid skew | `straighten_skew.cs` in that skill |
| Tags, text notes, views, sheets, schedules | `revit-drafting` |
| KCD BP: what is dimensioned, text sizes, units, tiers | `references/kcd-conventions.md`, `kcd-dim-types.md` |
| UCAK MBP: same questions, rounding, EB against JB | `references/ucak-conventions.md`, `ucak-dim-types.md` |
| KCD dimension type, tiers, level format per discipline | `../revit-drafting/references/discipline-sheets.md` |
| Which project, rules true in both projects, learning a new one | `../revit-drafting/references/general-rules.md` |
| What KCD and UCAK share and where they differ | `../revit-drafting/references/project-comparison.md` |
| Changing model elements | `revit-modeling` |
| Changing the type of an existing dimension | `set_type.cs` in `revit-modeling` |
| Dimensional drawing of a UI component | `dimensional-drawing`. Not Revit |
| Angular, radial, diameter, arc length, curved-wall radius dimensions | Out of scope, no snippet. Say so and leave them to the user |

## Workflow

1. **Read one thing.** Target model: `list_revit_instances` (`activeDocument`), or `read_view_frame.cs` with an empty name, which prints the title. Another view: `read_view_frame.cs`. Do not reuse ids from another project or session.
2. **Learn the office pattern.** If the view or a sibling has hand-made dimensions, run `read_dim_refs.cs` on one per kind: references, line position, tier spacing. Choose the type with `list_dim_types.cs`, read it with `read_dim_type.cs` (KCD: `references/kcd-dim-types.md`). With no example in the model, find a legend that holds formatting standards with `read_view_frame.cs` and run the same two reads on it, or ask. Legends and drafting views are sources, not targets. Never invent a type or spacing.
3. **List the elements of one category** with `list_elements.cs`, and `list_extents.cs` when the line position needs bounding boxes. Pick the ids of one chain and sort them along the chain.
4. **Check for a chain already there** with `dims_on_elements.cs`. Same reference ids and same values is a duplicate: skip it. A new tier has other values.
5. **Pilot one chain** with the discipline recipe: `references/architectural.md`, `references/structural.md`, `references/mep.md`. That is two calls: a read turns the picks into strings, then `place_chain.cs` places them. A pick that prints NO REFERENCE stops the chain.
6. **Verify** with `verify_dims.cs` on the new id, and compare the segments with the distances the read gave. Look at the view once. On a collision use `move_dim.cs` for the line, `move_dim_text.cs` for the text.
7. **Repeat** one chain per call, each built from ids the previous read returned. Fix an unexplained failure before the next chain.
8. **Audit** with `audit_undimensioned.cs`, one category per call, then `verify_view_dims.cs` for the whole view.
9. **Report** per view: chains placed, ids, bad ones with reason, unresolved elements, saved or not. Never save unless asked.

Never send two Revit calls in parallel. Before retrying a write that timed out or failed, run `verify_view_dims.cs` and compare values: a timed-out chain may have committed. "Stop" means no further Revit calls.

## View coordinates

Inputs and read-backs use view U V in mm: `U = point · RightDirection`, `V = point · UpDirection`, both measured from the model origin. In an unrotated plan U V equal model X Y. In a section V is height. The same recipe therefore works in plans, sections and elevations, and the writers keep the line in the view plane themselves.

`LINE = { U, V, dirU, dirV }` is a point on the dimension line and the chain direction. Use the direction digits a read printed, not rounded ones. `AT` in `spot_elevation.cs` adds `W = point · ViewDirection`: copy the digits `pick_spot_face.cs` printed.

## Snippets

| File | Action | Kind |
|---|---|---|
| `read_view_frame.cs` | Find a view, legend or drafting view by part of its name: id, scale, level, axes, crop in U V | read |
| `list_dim_types.cs` | Dimension or spot types, most used in the view first | read |
| `read_dim_type.cs` | One dimension or spot type: every parameter as name = value | read |
| `make_dim_type.cs` | Copy a dimension type under a new name and text size. Only on the user's word | write |
| `list_elements.cs` | One category in one view: ids, U V, direction, wall width, level elevation. Paged | read |
| `list_extents.cs` | One category in one view: bounding boxes in U V. Paged | read |
| `list_family_refs.cs` | One instance: reference types, plane names, axes in U V | read |
| `list_faces.cs` | One element: planar faces along a direction, with reference strings | read |
| `nearest_grids.cs` | One column or pad: nearest grid per axis, offset, skew | read |
| `read_dim_refs.cs` | One dimension: references as stable strings, line position, values | read |
| `dims_on_elements.cs` | Dimensions in one view that reference given elements | read |
| `pick_refs.cs` | One chain's picks to strings: datum, faces, family planes, wall core | read |
| `pick_mep_refs.cs` | Fitting origin strings. `curve` is for the deliberate string test only | read |
| `pick_spot_face.cs` | One spot pick: top, bottom or a string, to a reference string and `AT` | read |
| `audit_undimensioned.cs` | One category in one view that no dimension references | read |
| `verify_dims.cs` | Given dimensions against the validity rules, type included, bad first | read |
| `verify_view_dims.cs` | Every dimension one view owns against the validity rules, bad first | read |
| `place_chain.cs` | One chain from reference strings | write |
| `place_mep_chain.cs` | One chain across MEP runs and grids, references held directly | write |
| `spot_elevation.cs` | One spot elevation from `pick_spot_face.cs` | write |
| `move_dim.cs` | One dimension line, sideways by U V mm | write |
| `move_dim_text.cs` | One segment's text, by U V mm | write |

## Use an MCP tool first

| Job | Tool | Note |
|---|---|---|
| Which models are open | `list_revit_instances` | `activeDocument` confirms the target before writes |
| Active view id, type, scale | `get_current_view_info` | No document identity. `read_view_frame.cs` for another view, axes or crop |
| Which element or dimension the user means | `get_selected_elements` | Feed the id to `read_dim_refs.cs` or `list_family_refs.cs` |
| Remove a dimension this session made | `delete_element` with its id | First confirm the id with a fresh `verify_dims.cs` read. See the traps |

Do not use these two here, though they look like the right tool:

| Tool | Why not | Use |
|---|---|---|
| `get_current_view_elements` | Reads every element in the view before it filters, so `modelCategoryList` and `limit` do not protect it, and it is slow on big views | `list_elements.cs` |
| `create_dimensions` | No validation: a -305 mm dimension is committed and reported as success. An exception opens a blocking dialog | `pick_refs.cs` with `datum`, then `place_chain.cs`, for grids too |

If the user asks for `create_dimensions` anyway: grid ids in `elementIds` only, never the points route and never family instances. `startPoint` and `endPoint` are model XYZ mm, not view U V, and they set the line. `linePoint` is ignored. `dimensionStyleId` is required for the office type, otherwise the default is used. Check with `verify_dims.cs`. Evidence: plugin source of 2026-10-13. The installed DLL of 2026-10-19 holds the same dialog strings and was not disassembled.

## Picks

`PICKS` is a list of `(id, "word")` in order along the chain. A chain needing both reads runs both, and the strings go into `REFS` in chain order. `REFS` also takes strings from `list_faces.cs`, `list_family_refs.cs` and `read_dim_refs.cs`.

| Word | Reference | Read |
|---|---|---|
| `datum` | Grid, level, reference plane. On any other element `new Reference(e)` | `pick_refs` |
| `+`, `-` | Extreme planar face facing along or against the chain, top-level solids only | `pick_refs` |
| `CenterLeftRight`, `CenterFrontBack`, `CenterElevation`, `Left`, `Right`, `Front`, `Back`, `Top`, `Bottom` | Family plane of that type | `pick_refs` |
| any other text | Family plane by name, such as `Center (Front/Back)` | `pick_refs` |
| `core:1` to `core:4` | Wall centre or core by `uid:-9999:n`, hand-built and undocumented, see traps | `pick_refs` |
| `curve` | Reference of the longest geometry curve. Needs the element drawn in the view. Only for the string test in `references/mep.md`: for real chains use `place_mep_chain.cs` | `pick_mep_refs` |
| `origin` | Family instance origin string, hand-built and undocumented | `pick_mep_refs` |

## Validity (all must hold, a read proves it)

- `OwnerViewId` is the target view. The type is the requested type.
- Single segment `Value > 0`. Multi-segment every `DimensionSegment.Value > 0`, aggregate `Value` is null and that is normal.
- `get_BoundingBox(view)` is not null, `IsHidden(view)` is false, the view's collector returns it.
- Value -1 or -305 mm with a null box is a failed dimension. A returned id proves nothing.
- Line perpendicular to every reference and in the view plane. References parallel to each other.

`place_chain.cs` rolls back on value, owner, type, hidden or null box, and prints the measured values. `spot_elevation.cs` rolls back on owner, hidden or null box and checks no value. The collector check is in `verify_dims.cs` and `verify_view_dims.cs`. A line that is not perpendicular shows up as a failed value. A right value that still fails usually means the element is not drawn in the view: check the view range. The writers catch nothing: an exception reaches the tool, rolls back the whole call, and `guard_log.cs` prints the reason. The rollback report is not proof: read with `verify_dims.cs`.

## Traps

| Trap | Rule |
|---|---|
| Skew walls near parallel, 0.0023 degrees displays as 90.00 | Fails or gives -305 mm. Use the printed direction digits. If walls disagree with each other, `straighten_skew.cs` REPORT, and the user decides |
| Wall core `uid:-9999:n` | Undocumented. Sources disagree on whether the index meaning varies by wall type. Pilot on one wall pair and verify `dim.Value` against `width` from `list_elements.cs` before repeating |
| MEP centre references | Never through strings: Horizun recorded them refused when parsed, on Revit 2025. Use `place_mep_chain.cs`. See `references/mep.md` |
| Same reference, two spellings | `new Reference(grid)` prints the bare UniqueId, and the same reference read off a dimension prints `uid:0:SURFACE` (Horizun). To find duplicates, compare the owner element for grids, levels and reference planes. For faces and family planes compare the string: one element has several |
| Revit other than 2026.1 | Everything was proven on 2026.1 only. Horizun records, on Revit 2025, a correct dimension reading 0 inside an open transaction even after Regenerate, and in a never-displayed view whatever is regenerated. Both `place_chain.cs` and `place_mep_chain.cs` validate before commit, so either could false-fail there |
| Reference strings | The API docs cover strings Revit itself printed, such as from `read_dim_refs.cs` or `pick_refs.cs`, and say the format is internal. `core:n`, `origin` and the family faces `list_faces.cs` marks hand-built are built by hand and undocumented |
| Family geometry faces | `RevitAPI.xml`: `GetInstanceGeometry` references are not suitable for dimensioning. `+` and `-` therefore stop at top-level solids. Use family planes, then `list_faces.cs` |
| Wall `+` or `-` along the wall | Joined ends may have no end face, and the extreme face can be a jamb. Check with `list_faces.cs` |
| Column rotated or mirrored | Choose the plane from `nearest_grids.cs` or `list_family_refs.cs`, not from the view axis |
| Two references at one position | Zero segment fails. Drop one |
| Weak or strong reference types | Several may exist and the pick takes the first. Use the plane name or a string |
| Connectors | Cannot give a Reference. Use `Connector.Origin` only as a point |
| Pipe ends | No end references: `GetEndPointReference` fails in `NewDimension` as "not geometric references". Use the end caps with `+` and `-` |
| Deleting user dimensions | Never replace or tidy by deleting dimensions the session did not create. Delete others only when the user says so, as explicit ids in scope |
| Moving user dimensions | `move_dim.cs` and `move_dim_text.cs` only on ids the session created or the user named |
| Dialog in Revit | Blocks every later call. The guard stops warnings and errors from snippets. Tools can still raise one: `delete_element` on an invalid or stale id, `get_selected_elements` and `get_current_view_info` on failure. See `revit-api` for reading it. No handler here may delete model elements |
| `audit_undimensioned.cs` counts element ids only | Filtered elements still count. A door dimensioned through wall faces shows as undimensioned, because the reference belongs to the wall: run `dims_on_elements.cs` on the host wall before adding a chain. A column dimensioned on one axis counts as done |
| Type name | Not an identifier: `Diagonal - 2.5mm Arial` is 2.5 mm in AR, 2.0 mm in BK-02. Read the type first |
| KCD BP heating, ventilation, ESS, UATS sheets | Carry no dimensions. Ask first: `revit-drafting` KCD checklist 6.7 |
| Rounding or suffix in the type | Chain drifts from its overall (UCAK 5 or 10 mm, BK EB ` *`). Compare text with value |
| Prefix, Suffix, Above, Below or ValueOverride on a dimension or spot made in the same call | **Kills Revit** (AccessViolation in `DimSegValue.getTextFields`, no try/catch helps, unsaved work lost; BD427 UR 2026-12-03, `NewSpotElevation` + `ChangeTypeId` + `s.Prefix = …`). The value text only exists after regeneration: create, `document.Regenerate()`, then set the text (several: create all, Regenerate once, set all), or set it in the next call. The Revit MCP refuses the unsafe order before running it. On dimensions that already exist it is safe |

## Which project is this

Name the project first: STADIJA, ARH. NR., address (`../revit-drafting/references/general-rules.md` section A).
If the model is not clearly KCD or UCAK, or the UCAK stage (EB or JB) is unknown, ask which before writing.

| Project | Read |
|---|---|
| KCD BP | `references/kcd-conventions.md`, `kcd-dim-types.md` |
| UCAK MBP, stage EB or JB | the `references/ucak-*.md` dimensioning files |
| Other | `../revit-drafting/references/general-rules.md` section C. Copy no value from KCD or UCAK |

## KCD BP project

On KCD BP drawings read `references/kcd-conventions.md` first. Most MEP sheets carry no dimensions, units differ
by series (mm, or metres on GP, UKT, LKT) and a type name does not fix its size. Observed on exports, not live-proven.

## UCAK MBP project

On UCAK MBP drawings (Krustpils, stages EB and JB) read `references/ucak-conventions.md` first. AVK carries
no dimensions, EL and UK almost none of their own. GP, TS, UKT and most SAT are AutoCAD. Not live-proven.

## Status

Every snippet passes the offline check. **Proven live** on Revit 2026.1, 2026-10-30, in a throwaway project, each with an exact expected value:

| Proven | Result |
|---|---|
| String round trip through `place_chain.cs`: wall faces, grids, levels, family planes, pipe end caps | All placed and valid |
| Two walls with `+` and `-` | 2740 mm between 260 mm walls 3000 apart |
| Grid chain, plan | 6000 mm |
| Level chain, section, two segments. Section U V frame | 4000 and 4500 mm |
| Door `Left`, `CenterLeftRight`, `Right` | 492 and 492 of a 984 door |
| MEP centre spacing, pipe end caps | See `references/mep.md` |
| `pick_spot_face.cs` with `spot_elevation.cs` on a floor | Placed in the office spot type |
| `move_dim.cs`, 300 mm across | Value unchanged |
| `list_dim_types.cs`, `read_view_frame.cs`, `list_family_refs.cs`, `read_dim_refs.cs`, `verify_dims.cs`, `audit_undimensioned.cs` | Correct |

UNPROVEN, each with its first test at the end of the matching reference file:

| Scope | Not yet run in Revit |
|---|---|
| All | `place_mep_chain.cs`, `move_dim_text.cs`, `list_elements.cs`, `list_extents.cs`, `list_faces.cs`, `dims_on_elements.cs`, `verify_view_dims.cs`, `nearest_grids.cs` |
| MEP | Duct sides, fitting planes and `origin` (no fittings in the test template), vertical risers, sloped runs, pipe centreline to wall, linked references, MagiCAD families |
| Structural | All column, beam and foundation picks (no structural families in the test template), rotated columns |
| Architectural | Wall `core:n`, sill and head planes |
| Types | `read_dim_type.cs`, `make_dim_type.cs`. First test: duplicate a type on a throwaway project, read the copy |

## Sources

Written as new code. Checked 2026-10-30 against the eight repos downloaded to `C:\Users\B30.PROJECT\revit-sources` (commits in `MANIFEST.json`): the snippets share only boilerplate lines with the C# sources. That text check cannot rule out borrowed logic from the Python sources (Swich, DimensionAuto, pyMEP, IvanManimbao, and the Python embedded in Genius Loci nodes). The origin string in `pick_mep_refs.cs` matches Genius Loci exactly. Ideas used: Apache-2.0: Swichllc/Revit-Automatic-Dimensions (opening centre, jamb, tier ideas), okuno-dsi/revit-mcp-toolkit (face-grid-face chain, skipped centre to grid), bimwright/rvt-mcp (undimensioned audit, not downloaded), HorizunGroup/horizun-revit-mcp (read-back idea and its traps; the skill has no direction grouping). MIT: GeniusLociForDynamo (origin string, wall index route; its end references were tested here and rejected), pyMEP (curve reference; licence holder OttomanAI, pyRevit `__author__` names Glent Group), KenLP/RevitMCPServer (core and grid routes, not downloaded), aiamkovoi/DimensionAuto (column to grid logic only, its failure handler can delete model elements and is not used), cadbimdeveloper/PutRevitDimensionsToSquareFaces (instance face string, not downloaded). Technique evidence: The Building Coder 1684 and Autodesk forum threads 9134853, 10968871, 12592372, 10137010. Thread evidence was read online and does not all agree with the live tests here.
