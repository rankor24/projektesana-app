---
name: revit-create-windows
description: "Create or edit parametric Revit window families from photos, sketches, dimensions, or existing families through Revit MCP. Use for opening sashes, fixed glazing, transoms, mullions, exterior glazing strips, and window family constraint repairs. Also supports creating window types and placing hosted windows when requested."
---

# Create and Edit Revit Windows

Use the installed [revit-api skill](../revit-api/SKILL.md) for MCP execution and transaction rules. This skill adds window-specific modeling decisions and tested family-editing patterns.

## Interpret the requested window

- Inspect supplied photos or drawings. Separate the perimeter frame, opening sash frames, fixed glass, structural mullions/transoms, handles, and applied glazing bars.
- A bar visible on glass is not automatically a mullion. If the user requests one continuous pane with an exterior strip, create one glass solid and a separate shallow exterior bar. Do not divide that glass into separate panes or add a full-depth mullion there.
- Preserve the requested opening arrangement. A bottom-only opening window has one opening lower sash and fixed glazing above; a two-panel lower window may have one opening sash and one fixed pane. These are different layouts.
- Keep the existing overall width and height unless the user asks to change them. State photo-derived proportions before editing; the photo alone does not establish absolute dimensions or exact profile geometry.
- Prefer existing manufacturer profiles, materials, handles, and symbolic opening graphics. Do not add sash animation or opening-angle parameters unless requested.

## Inspect the live target

Call `get_current_view_info`, then inspect the document title, path, `IsFamilyDocument`, active view, and other open documents. Identify the intended family explicitly on every write: the user can switch to the project between calls. Never reuse this conversation's element IDs in another document.

For family work, inspect:

- Family types, width/height/sill parameters, formulas, and instance/type scope.
- Reference planes, labeled dimensions, alignments, sweep paths/profiles, extrusion sketches, materials, and subcategories.
- Nested detail components and handle parameter associations.
- The wall opening or cutting void and any installation/insulation geometry.

Use category/class filters and return compact geometry in millimeters. Read family labels and dimension lock state with individual guards: some alignments cannot be labeled, and segmented dimensions do not support `IsLocked`.

## Choose the workflow

**Edit an existing family:** Retain working parametric assemblies where possible. Read [family-editing.md](references/family-editing.md) for adding a fixed transom, converting two lower panes into one sash, and adding an exterior strip. Make a reversible geometry trial for changes to constrained assemblies, then apply the change and verify it in a fresh call.

**Create a new family:** Use a compatible existing window family as a base when available. Otherwise locate an installed window `.rft` with the required hosting method and create a family with `Application.NewFamilyDocument`. Establish overall and subdivision reference planes, labeled dimensions, materials, and the host opening before adding solids. Use dimensions supplied by the user; make missing proportions explicit. Do not silently replace a wall-hosted family with an unhosted generic model.

**Create types or place windows:** Inspect loaded `FamilySymbol` types, parameter scope, and selected/intended host walls first. Duplicate a type when the request should not change all instances of an existing type. Use the dedicated point-based placement tool when suitable and its actual units/schema. Load/reload/place families only within the requested scope; do not infer project-wide replacement from a family edit.

## Model and constrain

- API lengths are feet; convert millimeters with `UnitUtils` or divide by `304.8`.
- For a horizontal division, keep `Height` as overall height. A useful dependency is `Lower section height = Height - Top section height`. Use the inverse arrangement when the lower section is the user's independent dimension; avoid circular formulas.
- Keep the overall head/opening references separate from the lower sash head. The void must cut the entire overall window, not just the shortened lower section.
- Anchor glass and frame sketch edges to reference planes. Identify edges by their actual coordinates, not the enumeration order returned by `Sketch.Profile`.
- Regenerate after creating reference planes and before dimensioning or aligning them. `NewAlignment` requires already aligned references.
- Inspect the **created sketch plane's** normal before setting extrusion direction. It can oppose `ReferencePlane.GetPlane().Normal`; a sign mistake moves the frame to the wrong side of the glass.
- Associate material parameters and use the existing Frame/Mullion and Glass subcategories. Update glazing-area formulas and relevant operation metadata for the final pane layout.

## Validate and recover

1. Check the requested number of glass solids, sash layout, strip depth, material associations, host opening, and geometry bounds after the committed write. An exterior bar must sit outside the continuous glass.
2. For changed parametric assemblies, flex the relevant width, height, subdivision, and bar-position parameters. Check transaction success **and** actual geometry; restore all original type values.
3. Read [validation.md](references/validation.md) when flexing constrained families or handling a failure. A successful regeneration or rolled-back geometry trial alone does not prove that the final transaction can commit.
4. After a timeout, reconcile the target in a read-only call before retrying a write. If a modal constraint/error dialog blocks Revit, ask the user to read it and click Cancel, then verify the resulting state. Do not choose Delete Elements to resolve a failed attempt.
5. Inspect the resulting elevation/3D view when possible. Treat exported previews as inconclusive if they show stale geometry, selection overlays, or view visibility inconsistent with the live data; refresh the correct family view instead of declaring visual success.

Report the final opening/fixed arrangement, significant dimensions, affected element IDs, validation outcome, and whether the family was saved or loaded into a project. Do not save an existing family unless asked; file creation/delivery and project loading follow the user's requested scope.
