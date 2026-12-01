---
name: revit-room-dimension-chains
description: Use when placing, replacing, fixing or auditing room dimensions in Revit plan or callout views — continuous wall–room–wall chains across aligned rooms, grid bay chains and totals, exterior opening chains, clear room spans between finished faces incl. diagonal walls, dimensions on the wrong side of a wall, -305 mm / Value -1 or invisible dimensions, or "dimension all rooms on levels X–Y".
---

# Revit plan dimension chains

<!-- Merged 2026-12-01: the work PC's version (2026-10-23, continuous-chain drawing standard) + this PC's version (2026-12-01,
     diagonal-aware clear room spans, scripts, validity, batching). Backup: C:\Users\BD30\.claude\work\skills-backup-20261201 -->

## Required result (the drawing standard)

Dimension every necessary room span with **continuous chains** through coherent horizontal and vertical sections of the plan. "In all rooms" means coverage of the rooms' relevant widths, lengths and changes of geometry — **not** two separate dimensions in each room.

A typical chain is **wall thickness – room – shared wall thickness – room – wall thickness**, continuing across all aligned spaces along that section; a shared wall appears once. Example: two neighbouring rooms with a common partition get **500 – 4841 – 440 – 4470 – 500** as one chain, not **500 – 4841 – 440** and **440 – 4470 – 500**. (Values illustrative; read every reference from the model.) Add another section where a recess, offset, stair enclosure, change of partition alignment or irregular room needs a different measurement.

Do not add a separate room dimension when the same physical wall-to-wall span is already covered. Equal values in different places are not automatically duplicates; moving a line to another parallel station does not make re-measuring necessary.

**Diagonal walls** (trapezoids, chamfered corners, angled facades, 3+ wall rooms) cannot sit in an orthogonal chain: give those rooms clear dimensions along each diagonal wall between that room's own finished faces (and room-side corner edges where a diagonal meets an orthogonal axis), line inside the room — `place_room_chains.cs`, or `revit_dimension_rooms` in the Projektesana app. Use the same per-room clear spans when Boris asks for room-by-room clear dimensions.

**In the Projektesana app:** `revit_dimension_rooms` makes the per-room clear spans (orthogonal + diagonal walls) — use it for diagonal/irregular rooms and when Boris asks for room-by-room dimensions. Continuous chains have no app tool: build each chain with `send_code_to_revit` from room-side face references (the `roomSideFace` logic of `place_room_chains.cs`), a small representative chain first. Never `create_dimensions` with wall ids.

## Plan hierarchy and placement

1. Overall building width and length: outer face to opposite outer face, outside the footprint (full extents for stepped buildings).
2. Grids: each bay in a continuous chain plus a separate total between the outermost grids. Vertical-grid chains below the plan, horizontal-grid chains at the left. Keep full grid extents.
3. Interior room chains: ordered finished-face references along a full relevant section, alternating wall thicknesses and clear spaces; lines inside the room strips, clear of tags, door swings and other dimensions.
4. Exterior openings: one continuous wall–opening–wall chain per applicable side, outside the grid chain with readable separation.
5. Courtyards and internal voids: their wall/opening chains inside, near the courtyard.

A grid total and its bay chain are not duplicates; nor are an overall dimension and its detailed chain.

## Scripts (fill the INPUTS block, send the file content as `code`)

| File | Does | Writes |
|---|---|---|
| `audit_views.cs` | valid / invalid / rooms-without-dimension per view (its line-origin occupancy test is **not** a coverage audit for multi-segment chains) | no |
| `place_room_chains.cs` | clear dims per room (orthogonal + diagonal walls), one view, paged by `ROOM_LIMIT`; also the reliable source of room-side face references | yes |
| `fix_wrong_face.cs` | rebuild existing dims onto room-side faces, delete original only after the new one validates | yes |
| `straighten_skew.cs` | `REPORT` near-parallel wall/grid skew; `APPLY` rotate about a grid crossing (only with Boris's choice of pivot) | APPLY only |

`place_room_chains.cs` produced ≈1,700 valid clear dims across 8 callouts and was extended for diagonal walls on 2026-12-01. There is no chain-builder script yet: build continuous chains from the same room-side face references, a small representative chain first.

## Workflow

1. **Resolve targets.** Active document title, then each requested view by name **and** level → ElementId. Read the dimension type of Boris's existing dimensions → `DIM_TYPE_ID`. Never reuse IDs from another project or session.
2. **Snapshot and coverage map** before adding: existing dimensions with their ordered references, axis, extent and purpose (segments of multi-segment chains too). Refresh it when Boris edits the plan during the work; keep his additions and his changes to dimensions you made.
3. **Reference pattern from Boris** ("place like I did on level N"): read his dimensions there (references, line position, segment count, station), map each to the same room on the target floor. Multi-segment chains stay multi-segment.
4. **Do the stated order.** "Delete all, then place" → delete every dimension owned by the in-scope views only, confirm zero, then place. Otherwise keep existing work and remove only confirmed redundant dimensions in scope.
5. **Pilot:** one representative chain (or `place_room_chains.cs` with `ROOM_LIMIT = 2`), fresh read, one look at the view; then continue one view at a time, one call at a time.
6. **Unresolved lines** are not errors to retry blindly:
   - `invalid (value -305 mm)` on many rooms → `straighten_skew.cs` REPORT. A residual like 0.0023° on hundreds of walls is the cause (displays as 90.00°). Show Boris the counts; he picks the fixed direction and pivot; then APPLY.
   - irregular / L-shaped room → another coherent section, or `ROOM_IDS` retry after checking a point inside the local part of the room.
   - A room-separation line has no thickness: use its own reference; never invent a wall.
7. **Audit** after each view and before reporting; export a review image of the view (API image export) when the layout needs a look. **Save** only when asked. Report per view: chains added/replaced/removed, valid count, unresolved spans (room ID, number, reason), saved or not.

## Validity (all must hold, re-checked after commit)

- `OwnerViewId` = target view; type = requested type.
- Single segment: `Value > 0`. Multi-segment: every `DimensionSegment.Value > 0` (aggregate `Value` is null — normal).
- `get_BoundingBox(view) != null`, `!IsHidden(view)`, returned by `FilteredElementCollector(doc, view.Id)`.
- References are the room-side faces: the face nearest an interior point of that room; on a shared wall neighbouring rooms use opposite faces. Coincident references in one chain are deduplicated.
- Coverage is checked in **both** principal directions, distinct offsets/recesses included. A span counts as covered only where a chain actually measures it locally: equal reference planes across disconnected parts of the building do not establish coverage, and neither `Dimension.Curve.Origin` nor a segment's `Origin` proves which room is measured — check the references and the measured interval.
- A creation count or returned ElementId proves nothing; `Value -1` / `-305 mm` with a null bbox is a failed dimension. Positive values do not prove a good layout either: check spacing, text collisions, door swings, tag overlap, chain continuity. Never report done with an "exactly two dimensions per room" test.

## Batching and timeouts

- Chains: one to three per call. Clear room dims: ≤ 15 rooms (≈30 dims) or ≤ 25 replacements per call. One view per call. Never two Revit calls in parallel.
- Timeout = the code is still running in Revit and will commit. Wait, then audit before any new write. Never re-send the same batch.
- Sheet placement of finished views: one viewport per call (a multi-sheet batch has crashed Revit).
- "Stop" → no more Revit calls of any kind, including reads.

## Common mistakes

| Mistake | Fix |
|---|---|
| Separate dims per room where one chain covers the strip | One continuous chain; shared wall once |
| Wall element IDs as references (`create_dimensions` with `elementIds`) | Measures to whichever face Revit picks — often the far side. Use room-side face references |
| Joining separate boundary loops into one polygon | Use each segment; ray-cast from a point inside the room |
| Moving to the next view with unexplained failures in this one | Diagnose (skew, irregular room) first |
| Auditing at length when told to place | Place; one line of check results |
| Copying another floor's dims blindly | Partitions differ per floor; map per room |
