---
name: revit-drafting
description: Use when producing Revit drawings other than dimensions — plans, sections, elevations, callouts, drafting views, legends, view templates, crop regions, visibility and graphics, sheets, title block parameters, viewports, tags (door, window, wall, room, structural, MEP), text notes, detail lines, detail components, filled regions, revision clouds, schedules. Trigger phrases include "make a sheet", "put this view on the sheet", "tag all doors", "add a section through", "create a door schedule", "apply the view template", "crop this plan", "fill in the title block", "add a revision cloud", "noformēt rasējumu". Not for dimensions (revit-dimensioning), room dimension chains (revit-room-dimension-chains), placing or changing model elements (revit-modeling), or UI component spec sheets (dimensional-drawing, which is not Revit).
---

# Revit drafting

**Requires the `revit-api` skill's rules.** Read them first: one action one call, read before write, verify after write, never save unless asked.

Everything a drawing needs except dimensions, built from small calls. Each snippet in `snippets/` is one action: fill its INPUTS, send the file as `code` to `send_code_to_revit` with the `transactionMode` in its header. Inputs are mm and `long` ids. Never join snippets into one call. Any dimension goes to `revit-dimensioning`, room chains to `revit-room-dimension-chains`, model elements to `revit-modeling`.

**Limits per snippet file:** at most 30 non-blank lines, 120 characters on any line, 1500 characters in total.

**Before the first write of a Revit session run `guard_on.cs` from `revit-api`, and after every write run `guard_log.cs`.** Without it a plain warning freezes the MCP.

**In the Projektesana app:** `activate_view.cs` uses the Revit UI, which the app's code sandbox refuses: open views with `revit_open_view`. Views, sheets, viewports, tags, text and filters also have app tools (`revit_create_view`, `revit_create_sheet`, `revit_place_views`, `revit_tag_elements`, `revit_text_notes`, `revit_detail_lines`, `revit_view_filters`, `revit_set_view_settings`); use them before code.

## Workflow

1. **Read the model's standards**, one call each, before the first write. See below. Do not assume a type, font or name from another project.
2. **Read the one thing** this step needs: the target view, sheet, or element ids.
3. **Pilot one:** one view, one tag, one viewport. Verify with `read_view_state.cs`, `read_view_category.cs` or `read_sheet_layout.cs`, then ask for one look in Revit before repeating.
4. **Repeat** one call at a time, never two Revit calls in parallel. Tags page at up to 50 per call. Views and viewports **one per call**: Revit is at its limit on long batches.
5. **Verify** with a fresh read after each write. A returned id proves nothing.
6. **Report** ids, counts, and saved or not.

A snippet returning `FAIL:` or `ABORT:` wrote nothing: read the reason, do not resend it unchanged. An uncaught exception rolls back the whole call. A timeout means the code is still running: read before any new write.

## Read the standards first

| Standard | Read with |
|---|---|
| Text, lines, filled regions, view templates, view family types | `read_text_types.cs`, `read_line_styles.cs`, `read_filled_region_types.cs`, `read_view_templates.cs`, `read_view_family_types.cs`, one call each |
| Title blocks, detail components | `get_available_family_types`, `categoryList: ["OST_TitleBlocks"]` or `["OST_DetailComponents"]` |
| Tag families | `get_available_family_types`, one tag category per call, see `references/tags-by-discipline.md` |
| Standards legend | `read_views.cs` with `viewType = "Legend"`, then the pass below |
| A finished example | `read_sheet_layout.cs` and `read_view_state.cs` on a sheet the office already issued |

**Legend pass.** Offices keep formatting rules in a legend view, for example one named like `! _ NOFORMĒŠANAS STANDARTI`. Find it by listing legends, then run `read_view_category.cs` once per category, one call each: `OST_TextNotes`, `OST_LegendComponents`, `OST_DetailComponents` (also holds filled regions), `OST_Lines`, `OST_GenericAnnotation`. Never read a whole view at once: an unscoped read reads every element in the view before filtering, so it is slow on big views. On 2026-10-30 a hand-written multi-part read that used an unfiltered `ToElements()` on a legend view timed out, and Revit then stopped answering; the cause was not established. If several legends could be the standard, ask which.

Match what you find. Use the names, sizes and templates already in the model. If the model has no type for a need, say so; do not create a new type.
KCD BP sheet sets, sizes, scales, tags and traps per discipline: `references/discipline-sheets.md`.

## Which project is this

Name the project first (title block STADIJA, ARH. NR., address: `references/general-rules.md` section A).
If the model is not clearly KCD or UCAK, or the UCAK stage (EB or JB) is unknown, ask which before writing.

| Project | Read |
|---|---|
| KCD BP | `references/kcd-*.md`, `discipline-sheets.md` |
| UCAK MBP, stage EB or JB | the `references/ucak-*.md` files. Copy from a sheet of the same marka and stage |
| Other | `references/general-rules.md` section C. Copy no value from KCD or UCAK |

`general-rules.md` holds the rules true in both projects, `project-comparison.md` the evidence and differences.

## KCD BP drawings

For KCD Daugavpils stage BP sheets, read `references/kcd-annotation-standard.md` before tagging, annotating or
sheeting: title block, sheet numbers, revisions, view titles, notes, legends, text sizes. Layout and tag texts are
in the "KCD BP observed" sections of `references/sheet-layout.md` and `references/tags-by-discipline.md`.
All of it is observed on exports, none live-proven. Follow the marka you are in, and ask where the set disagrees.

## UCAK MBP drawings

For UCAK Krustpils stage MBP (EB, JB), read `references/ucak-annotation-standard.md` before annotating or sheeting.
Sets, sizes, scales, traps per discipline: `references/ucak-discipline-sheets.md`. Observed on exports, not live-proven.
Never reuse KCD project values (stage, datum, numbering, rounding): read them from the UCAK sheets.

## Dedicated MCP tools come first

| Job | Tool | Note |
|---|---|---|
| Tag walls in the active view | `tag_all_walls` | Does **not** skip tagged walls. Guard below. Always pass `tagTypeId` |
| Tag rooms in the active view | `tag_all_rooms` | Skips tagged rooms. Optional `roomIds`, `tagTypeId`, `useLeader` |
| List tag, title block, detail families | `get_available_family_types` | Always pass `categoryList` and `limit` |
| One category in the active view | `get_current_view_elements` | Always pass one category list and `limit`. Unscoped is forbidden |
| Hide, isolate, recolour elements, active view | `operate_element` | `Hide`, `Unhide`, `Isolate`, `ResetIsolate`, `SetColor`, `SetTransparency` |
| Colour by parameter value | `color_elements` | Active view |
| Delete explicit ids | `delete_element` | Only what this job made, or what the user named |

For a tool that needs the active view, run `activate_view.cs` first. `revit-mcp-tools.md` is stale: tool schemas take mm, and `operate_element` has no Move or SetParameter. Trust the schema.

**`tag_all_walls` guard.** One call tags every wall in the view, with no page limit, and doubles tags on any wall that already has one. A missing or wrong `tagTypeId` silently falls back to the first wall tag type in the model. Use it only when `read_view_category.cs` shows zero `OST_WallTags` and zero `OST_MultiCategoryTags` in the view and at most 50 `OST_Walls`. Otherwise use `tag_category_in_view.cs`, which pages and skips tagged walls.

## Snippets

### Find and read

| File | Action | R/W |
|---|---|---|
| `read_views.cs` | Find views or sheets by type and name | R |
| `read_view_state.cs` | One view's scale, template, directions, plan view range | R |
| `read_view_crop.cs` | One view's crop: active, visible, size, size on paper, corners | R |
| `read_view_category.cs` | One category's elements in one view | R |
| `read_view_filters.cs` | Filters on a view, or all in the project | R |
| `read_sheet_layout.cs` | One sheet's title block, viewport and schedule boxes | R |
| `read_sheet_params.cs` | Sheet, title block and project parameters | R |
| `check_sheet_scales.cs` | UNPROVEN. Per sheet: viewport scales vs the typed scale text | R |
| `audit_sheet_field_variants.cs` | Sheet and title block text fields that differ between sheets. UNPROVEN | R |
| `read_text_types.cs`, `read_line_styles.cs`, `read_filled_region_types.cs`, `read_view_templates.cs`, `read_view_family_types.cs` | The model's standards, one call each | R |
| `activate_view.cs` | Make a view active; changes no model data | UI |

### Views and view setup

| File | Action | R/W |
|---|---|---|
| `create_plan_view.cs` | One plan on a level | W |
| `create_section.cs` | One section along a line, looking left of start to end | W |
| `create_elevation.cs` | One marker and one elevation | W |
| `create_callout.cs` | One callout in a parent view | W |
| `create_drafting_view.cs` | One empty drafting view | W |
| `duplicate_view.cs` | Copy one view; the only route to a new legend | W |
| `copy_view_elements.cs` | Copy explicit view-owned ids between views; refuses model elements | W |
| `set_legend_component.cs` | Point a legend component at another type | W |
| `create_view_template.cs` | One template from a view | W |
| `apply_view_template.cs` | Apply or remove a template on one view | W |
| `set_view_scale.cs` | Scale of one view | W |
| `set_view_detail_level.cs` | Detail level of one view | W |
| `set_view_param.cs` | One view parameter: rename, Title on Sheet, browser field | W |
| `set_view_range.cs` | One plane of one plan's view range | W |
| `set_crop_region.cs` | Rectangular crop from two corners; turns the crop on | W |
| `set_category_visibility.cs` | Hide or show one category | W |
| `set_category_override.cs` | One category's line colour, weight, halftone | W |
| `set_view_filter.cs` | Add one filter to a view and set visibility | W |

A view under a template refuses visibility edits with `ABORT`. Editing the template changes every view that uses it, so ask first, then pass the template id as `viewId`.

### Sheets

| File | Action | R/W |
|---|---|---|
| `create_sheet.cs` | One sheet with one title block type | W |
| `set_sheet_param.cs` | One parameter on the sheet or title block | W |
| `place_viewport.cs` | One view on one sheet | W |
| `move_viewport.cs` | Move one viewport | W |
| `set_viewport_type.cs` | Change one viewport's type | W |

Layout maths: `references/sheet-layout.md`. Exterior wall elevation sheets: follow `recipe-wall-elevation-sheets.md` in `revit-api` for the method and packing, split into these calls.

KCD BP sets (rules seen on exports, not live-proven): run `references/kcd-deliverable-checklist.md` before issuing.
Ask the user about the conflicts in `references/kcd-open-decisions.md`.
Defects seen on issued sheets, not to copy: `references/kcd-anomalies-to-avoid.md`.
UCAK MBP sets: run `references/ucak-deliverable-checklist.md` before issuing; its section 6 lists questions to ask.

### Annotation and schedules

| File | Action | R/W |
|---|---|---|
| `tag_element.cs` | One tag on one element | W |
| `tag_category_in_view.cs` | Untagged elements of one category, one view | W |
| `create_text_note.cs` | One text note | W |
| `create_detail_lines.cs` | One connected run of detail lines | W |
| `create_filled_region.cs` | One filled region | W |
| `place_detail_component.cs` | One detail component | W |
| `read_revisions.cs` | List revisions | R |
| `create_revision.cs` | One unissued revision | W |
| `create_revision_cloud.cs` | One closed cloud | W |
| `create_schedule.cs` | One empty schedule; first try `duplicate_view.cs` on an office schedule | W |
| `read_schedule_fields.cs` | Fields available and in use | R |
| `add_schedule_fields.cs` | Add columns | W |
| `set_schedule_heading.cs` | One column heading | W |
| `add_schedule_sort.cs` | One sort or group level | W |
| `set_schedule_itemized.cs` | Itemize on or off, for count schedules | W |
| `add_schedule_filter.cs` | One filter | W |
| `read_schedule_rows.cs` | A page of displayed rows | R |
| `place_schedule.cs` | One schedule on one sheet | W |

## Status

All snippets pass the offline check. **Proven live** on Revit 2026.1, 2026-10-30, in a throwaway project: `read_view_family_types.cs`, `create_section.cs` (the second frame, `try -1`, is the right one, crop exact), `create_sheet.cs` with the office title block, `place_viewport.cs`, `tag_element.cs` on a door, `create_detail_lines.cs` in a section, and `create_text_note.cs` after a fix: a width of 0 throws, so no-wrap needs its own overload. The other 49 have not run in Revit, `check_sheet_scales.cs` and `audit_sheet_field_variants.cs` among them. Behaviour notes come from the API docs shipped with Revit 2026. Notes on MCP tools come from reading the plugin source, which is older than the installed DLL. Written from `RevitAPI.xml` and the `revit-api` recipes; no third-party code was used, so no Apache or MIT credit applies.

| UNPROVEN technique | Why | First test |
|---|---|---|
| Plane for detail lines, regions, components | Plan `Origin` is documented as meaningless, so plans use the level's `ProjectElevation`, others `View.Origin`. Proven in a section only | One line each in a plan, drafting view, sheet, and a plan on a level with Elevation Base set to Shared |
| `activate_view.cs` | Setting `ActiveView` from the MCP handler is untried. If it throws, use `UIDocument.RequestViewChange`, which the docs permit from an ExternalEvent. It is asynchronous, so confirm in a separate call | Activate, then `get_current_view_info` |
| `set_legend_component.cs` | Unconfirmed: the API doc only names the Component Type parameter | One component; open the legend |
| New legends by duplicate and copy | No create API exists. Doc for `CopyElements` does not list legends | `duplicate_view.cs` with `WithDetailing`, then copy one component |
| `create_elevation.cs` index | Doc says the index sets direction, not which | Create index 0; read the printed direction |
| Tag tools on a tagged view | Source shows `tag_all_rooms` skips tagged rooms and `tag_all_walls` does not, but the DLL is newer. Its metadata shows no way to read a wall's tags | On a test view with one tagged wall and room, run each, count tags, undo |
| `get_available_family_types` on tag categories | Source parses any `BuiltInCategory` name, so tag categories should work. Only a live call remains | Call with `OST_DoorTags` |
| Box check after create | `get_BoundingBox` after `Regenerate` could be null and roll back a good element, in `create_filled_region.cs`, `place_detail_component.cs`, `place_schedule.cs` | One of each in a plan or on a sheet |
| Rebar tags | One source reports some bars reject the reference | `tag_element.cs` on one bar of each shape in use |

Not covered: linked model elements, sketched crop regions, area plans, key schedules, sheet lists, matchlines, repeating details, 3D views, filter graphic overrides.
