---
name: revit-inventory-plan
description: Create native Revit floor plans from an inventarizācijas lieta or cadastral inventory, using an imported DWG or scanned plans. Model walls, hosted doors and windows, exterior grids, and rooms with exact inventory numbers and names; verify geometry, visibility, source differences and saved progress.
---

# Revit plans from inventory documents

Turn the requested inventory floors into a native Revit plan, using the inventory room register and drawings together with the available DWG. Use the installed [revit-api skill](../revit-api/SKILL.md) for session routing and API rules, [revit-grids](../revit-grids/SKILL.md) for axes and dimensions, and the PDF skill when inventory pages require rendering or extraction.

Use MCP for Revit reads and writes. Computer Use is a blocker-only fallback when authorized. Do not infer authorization to accept destructive dialog resolutions. Creating this skill or inspecting sources does not itself authorize modifying a live model.

## Establish scope and sources

- Discover/select the correct Revit process, then verify live model title, full path, active view and imported DWG identity. Inventory existing elements before creating replacements. Preserve unrelated sample elements and views unless their removal is requested.
- Identify requested floors, level datums, floor-to-floor heights, construction phase and save destination. Inventory documents can include basement, intermediate galleries, stairs, upper floors and outdoor areas. Include only the agreed scope; do not accidentally place a basement room into the ground floor because its number looks similar.
- Inspect the room register and rendered plan graphics. Extract a source table containing original number, exact name, source area, floor, page and any discrepancy. Preserve leading zeros, hyphens, Latvian diacritics and repeated names. Distinguish register data from plan annotations when they disagree; record the conflict and use the agreed source priority.
- Prefer DWG geometry for location and measured plan dimensions, and the inventory register for room identity and stated area. Verify that the two sources depict the same building state. Never assume a source area is a geometry measurement target that justifies moving real walls.
- Verify DWG insertion transform, units, rotation and scale against several known dimensions across the footprint. For scanned plans, calibrate using multiple well-separated dimensions and check distortion. Extract coordinates in a common project frame; do not use screen pixels directly as Revit coordinates.

## Build a source map before placement

- Separate wall faces/centerlines, opening symbols, room labels, dimensions, furniture, plumbing fixtures and annotation. DWG linework is evidence, not a list of walls to extrude.
- Derive a room seed strictly inside each intended space and record its source polygon when available. Check long corridors, large halls, small toilets, stair enclosures and disconnected wings individually.
- Track source objects to Revit element IDs in an external progress table. Keep project coordinates, IDs, family choices and tolerances in task data, not hard-coded in this skill.
- Read existing native geometry, phases and types. Reuse compatible elements and types; preserve the user's wall material/type conventions where known. Source geometric evidence outranks a generic wall classification.

## Native modeling sequence

1. Establish the requested levels and target floor-plan view with the correct phase. Infer neither floor heights nor opening heights from a 2D plan. When authorized, use provisional values and mark them clearly for review.
2. Trace external and internal walls using measured thicknesses and real alignments. Split at actual thickness/direction changes. Check joins, small gaps, angled faces and duplicate overlaps. Avoid fixture outlines or door leaves becoming walls. Do not span a real opening with a speculative short wall merely to close a room.
3. Apply [revit-grids](../revit-grids/SKILL.md): axes on all distinct external-wall alignments, full building width/length, bubbles at both ends, adjacent-grid chains and separate overall dimensions below and to the left.
4. Place native wall-hosted doors and windows from source positions and widths. Resolve the correct host wall and placement side; check orientation and flips against plan symbols. Use compatible families/types and verify actual instance geometry, not just a nominal type name. Record provisional height, sill, handing or construction assumptions in element comments and the review report.
5. Create rooms with exact inventory numbers/names in the correct phase and level. Assign seeds inside the modeled enclosures. Add room separation lines only where the source supports a boundary without a physical wall, including agreed outdoor areas. Avoid blanket polygon closures that conceal missing walls, cut through openings or cross real partitions.
6. Tag every in-scope room in the actual delivery floor plan. Use a tag displaying number, name and area. Outdoor rooms and stair rooms are explicit source/scope choices; a stair room does not imply a modeled staircase.

## Incorrect modeling example: wall length mistaken for thickness

The user's [marked example](references/incorrect-wall-thickness.png) identifies a wall modeled approximately 1300 mm thick where the source requires 430 mm. Treat this as an incorrect modeling method, not an acceptable approximation.

- Establish the wall's longitudinal direction from its two faces, endpoints and continuation into adjacent geometry. Measure thickness perpendicular to that direction. A short wall return or pier can have a length close to its thickness; a bounding-box dimension alone does not identify which is which.
- Do not substitute the segment length, nearby clear distance or an opening dimension for wall thickness. Do not choose an oversized wall type to fill an unexplained polygon or force room closure.
- For the marked example, 0.43 m means 430 mm thickness. The approximately 1.30 m dimension must not become the wall type width. These are example-specific values, not defaults for other walls.
- Before committing an ambiguous short segment, compare the proposed centerline and both resulting wall faces against the source. Record uncertainty if the faces cannot be established; do not resolve it by making the wall thicker.
- Use the user's typical upper range of 700–800 mm as a wall-thickness sanity check. A proposed thickness above 800 mm is unusual: recheck the wall direction, opposite faces, units and nearby openings before placement, and flag it for review. Accept a thicker wall only when clear source evidence supports it; do not automatically cap a real wall at 800 mm or use 700–800 mm as a default thickness.
- If the user asks only to record an error, document it without modifying the live element.

## Safe execution and checkpoints

Never send a large code block, full build or helper library to Revit, including indirectly through a file. Prefer one geometry edit or a very small coherent group per call; about 3000 C# characters is a practical target, not a safe transport limit. Keep reads narrow and results compact. Read fresh state after each dependent mutation.

Guard writes with document identity, source-element IDs and expected before-state. The default `send_code_to_revit` wrapper owns the active-document transaction: use a `SubTransaction` inside it, or explicitly use `transactionMode: none` for code that manages its own transactions. Save outside a transaction.

Pilot each new operation on a small representative element. Roll back a candidate that causes new warnings, duplicate geometry or room failures; investigate the source before expanding. A timeout may leave committed work or queued execution: reconcile read-only and compare IDs/geometry before retrying. Stop dependent writes while a modal blocks Revit.

When saving is authorized, save after successful modeling stages and periodically during long runs, then verify the saved path and `IsModified == false`. Keep a durable checkpoint of completed elements, pending source features and unresolved assumptions. If a save times out, report it unconfirmed until a fresh check resolves it. Do not save unrelated open family documents or synchronize a central model without authorization.

## Room and visibility verification

- Audit every in-scope room: exact source identity, unique intended number, correct level/phase, positive area, enclosed status, seed inside room, and appropriate boundaries. Distinguish existing/sample rooms outside scope from the modeled register.
- Compare actual modeled area against inventory area, in square meters, with signed difference and percent. Report all differences and prioritize unusually large absolute or relative ones. Source-area rounding and construction changes can explain differences; do not force geometry to match a number. Do not use one universal percent threshold as proof of correctness.
- Trace failing boundaries locally. Check real wall thickness/joins, incorrect host phases, missing physical partitions and seed placement before adding separation lines. Inspect large halls and tiny service spaces visually; a positive room area can still cover the wrong enclosure.
- Check room Phase/Phase Id parameters directly: a room's `CreatedPhaseId` can be invalid and is not a reliable room-phase test. Align target-view phase and phase filter with the intended room phase.
- Tags belong to views. A tag in a site view does not label a floor plan. Confirm each tag's owner view, room association, orphan status, displayed fields, location and visibility in the delivery view. A Rentable Area Plan is not the room floor plan.
- Verify view range at the real story height, including cut plane, top, bottom and depth. An excessively high cut plane can hide expected room/tag graphics despite valid rooms. Also check category/subcategory visibility, filters, crop, template, design options, hidden elements and tag type settings.
- Inspect or export the actual target view. Count associations and drawable tags separately; null bounding boxes or absent graphics require investigation even when a tag exists. If unresolved, report the specific room and tag ID rather than claiming all rooms are visible.
- Hide the source DWG only in the delivery view when its annotation obscures native results; preserve it for alignment/review. Respect the user's rotated plans and view placement. Coordinate active-view changes with observed user activity.

## Delivery and completion

Verify native wall coverage, hosted openings and provisional assumptions, full-span grids and both dimension sets, exact room register reconciliation, room/tag visibility and a useful 3D review. Export a readable plan or 3D preview when helpful; visual output supplements element checks.

Provide the model path, counts by element class, included floors, warnings, last confirmed save state, and an area comparison/review table. Clearly identify source conflicts, provisional heights/sills, unresolved enclosures or missing tag graphics. Do not call the entire task complete merely because a modeling batch finished. Do not claim floors, roofs or stair geometry were created when only walls and room enclosures were requested/modelled.
