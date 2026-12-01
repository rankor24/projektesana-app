---
name: revit-grids
description: Create or correct Revit plan grids on all distinct external-wall alignments, extending across the full building, with chained and overall grid dimensions at the bottom and left. Use for exterior axes, grid extents, bubbles, and grid dimension layout.
---

# Revit grids

Follow the user's reference layout: [reference image](references/exterior-grid-layout.png). It illustrates full-span axes, bubbles at both ends, an adjacent-grid chain and an overall dimension below the building, and the same two dimension rows to the left. The image supplies layout intent, not project coordinates or a naming map.

Use the installed [revit-api skill](../revit-api/SKILL.md) for live session selection, transactions, units, and timeout handling. Use MCP for model work. Computer Use is only a fallback for a blocker when authorized; never accept a destructive dialog resolution.

## Establish the axes

- Verify document path, target plan, level, phase, view rotation, scale, existing grids and dimensions. Work in the building's plan coordinate frame, accounting for Project North/True North and viewport rotation. Bottom and left refer to the displayed plan.
- Read the exterior wall footprint from native walls or calibrated source geometry. Include every exterior wing, setback, recess and projecting block. Do not reduce a stepped building to four bounding-box axes.
- Place an axis along the centerline of every distinct external-wall alignment. Collinear exterior segments share one axis. Openings do not break an alignment. Do not create separate grids on the two faces of the same wall. Preserve an explicit source grid convention if supplied; report any uncertain wall alignment instead of guessing from text, fixtures or dimensions.
- Group nearly collinear positions using a tolerance appropriate to source precision. Preserve intentional small offsets. Do not snap an irregular or angled wing to the main orthogonal frame; use its real alignment and handle its dimensions separately.
- Reuse matching native grids. Inspect existing names and references before replacing, moving or renaming anything. Keep a stable mapping of wall alignments to grid IDs and names. Avoid duplicate coincident axes.
- Follow the project's numbering/prefix convention. If absent, number vertical axes left to right and letter horizontal axes bottom to top. Prefixes and skipped letters are configurable; never copy names or IDs from the example.

## Full width and full length

- Every vertical axis spans the entire building length, beyond its lowest and highest exterior walls, even when its supporting wall exists only in one wing.
- Every horizontal axis spans the entire building width, beyond its leftmost and rightmost exterior walls. Do not leave short local grids at individual wall segments.
- Extend each family to common end lines outside the footprint. Show bubbles at both ends as in the reference. Select offsets for the actual view scale and sheet layout so bubbles, dimensions and walls remain legible.
- Inspect both model extents and view-specific 2D extents. A long model curve can still appear short in the target view. Set target-view extents deliberately and verify visibility/crop; avoid changing unrelated views or rotating the user's plan.

## Bottom and left dimensions

- Below the building: create a native dimension chain through **every vertical grid in order**, plus a separate overall dimension between the two outermost vertical grids.
- To the left: create a native dimension chain through **every horizontal grid in order**, plus a separate overall dimension between the two outermost horizontal grids.
- Keep the segmented chain closer to the building and the overall line farther out. Align the two bottom rows horizontally and the two left rows vertically. Arrange bubbles and extension lines so labels remain readable without crossing the footprint.
- Reference native grids, not wall faces, detail lines or text. For straight native grids, build ordered references from the Grid elements; verify each dimension's resolved reference IDs after creation. Create dimensions in the requested plan, with a suitable existing dimension type.
- With two grids, the chain and total have the same value; retain the requested two-row convention unless directed otherwise. With fewer than two, report that no grid interval can be dimensioned.
- Check segment count equals grid count minus one, reference order follows geometric order, measured intervals match grid positions, and the overall equals the interval sum within unit/rounding tolerance. Display rounding must not conceal a wrong reference.

## Small commands, verification and save

Never send a full build or large helper library to Revit, including through files. Prefer one grid edit or one dimension chain per MCP mutation, with compact code (about 3000 characters is a practical target, not a transport guarantee). Query fresh state between dependent writes. After a timeout, reconcile read-only before retrying.

Before edits, capture existing dimension reference/value signatures. For renames, guard identity and geometry and use temporary unique names when necessary. Verify unaffected references and dimensions stay intact.

Export or inspect the actual target plan after placement. Confirm complete external-wall coverage, full-span visible axes, all bubbles, both chains, both totals, readable labels, crop and sheet fit. Counts alone do not prove presentation. Save checkpoints when saving is authorized, then verify path and `IsModified`; save outside the wrapper transaction. Report created/reused grids, dimension IDs, warnings, saved state and any unresolved alignment or presentation issue.
