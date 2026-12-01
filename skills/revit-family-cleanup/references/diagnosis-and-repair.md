# Diagnose the cause before simplifying

## Large IFC exports

Read the IFC header for exporter, schema, and model identity. Stream the file and group STEP entities by class, counting both records and bytes. Separate topology/geometry from property sets, relationships, materials, and products. Do not load millions of entities into an unbounded object graph just to obtain totals.

Use the bundled `scripts/Measure-Ifc.ps1` for a streaming first pass. Pass one or more explicit IFC paths; it reports physical file bytes, entity counts, and UTF-8 entity-content bytes excluding line endings. Its class totals do not attribute shared representation bytes to individual products. With two files it compares listed scope counts and reduction metrics; matching counts alone do not establish geometric equivalence.

```powershell
& '<skill-directory>/scripts/Measure-Ifc.ps1' -Path '<before.ifc>','<after.ifc>'
```

If geometry dominates, trace product representations through product-definition shapes, shape representations, mapped items, representation maps, solids, and shells. Track shared representations to avoid double-counting their storage. A count of faces referenced by products is not a byte attribution: shared points and mapped geometry must be considered separately. Label estimates as estimates.

Map high-contributing products back to Revit using exported element identifiers, family/type names, and IFC GUIDs as available. Inspect representative heavy and light instances. Record baseline measurements and retain the original export; do not overwrite it during diagnosis.

Compare geometry at Coarse, Medium, and Fine without changing project settings simply to make the diagnosis look better. Check both family visibility and export tessellation settings. If a simpler export setting alone meets the user's goal, explain that; when asked to fix the family itself, address the offending family geometry rather than silently changing only the exporter.

## Candidate causes and suitable repairs

| Evidence | Repair to investigate | Preserve/check |
|---|---|---|
| Small-radius curves swept along long paths create huge faceted shells | Simplify the offending profile's rounds or use a simpler equivalent export representation | Profile envelope, returns/rebates, wall-depth adjustment, material, path constraints |
| Detailed nested hardware dominates | Simplify its geometry or give it appropriate detail-level visibility | Hardware location, required visual appearance, operation, schedules |
| Dense imported meshes or CAD solids dominate | Replace with a simpler native or reduced representation | Envelope, placement, category, materials, required features |
| Many duplicate solids, imports, or nested instances | Remove only proven duplicates/redundancies | Required visibility branches, material splits, instance behavior |
| Excessive voids, arrays, or joined forms cause slow regeneration | Simplify the responsible construction or constraint graph | Opening/host cuts, count and spacing formulas, parameter limits |
| Broken or over-constrained parametric behavior | Repair the identified references/constraints | All existing types, adjustable ranges, symbolic representations |
| IFC geometry is acceptable but metadata dominates | Inspect repeated property/quantity settings and required deliverables | Client-required properties, identifiers, classifications |

## Tiny profile curves: cautions from actual use

Replacing small rounds with straight segments can substantially reduce IFC tessellation while keeping the visible envelope close. It changes the cross-section and is appropriate only when that geometric approximation meets the task. Select a geometric deviation tolerance from the family's purpose, not from a previous example.

- Measure radii, arc sweep, endpoints, neighboring lines, constraints, and dimensions first. Preserve closed loops and inner/outer contours.
- `CurveElement.SetGeometryCurve` cannot change an arc element into a line element. Replacing an arc requires creating appropriate new curves and handling the old element's dependent dimensions/constraints.
- Profile-family creation capabilities differ from other family categories. `NewModelCurve` can be prohibited even when an existing profile curve reports a model-curve class. Inspect and pilot the correct curve-creation method for that document rather than forcing a generic recipe.
- Segment lengths must exceed `Application.ShortCurveTolerance`; tiny radii may need fewer segments or a different simplification. Check endpoint continuity and manufacturing clearances as well as chord deviation.
- Detail curves and model curves can coexist in a profile document. Do not assume every visible curve contributes to the swept profile. Verify the generated parent solid after reloading.
- Deleting arc dependencies can remove important parametric constraints. An absence of warnings after deleting dimensions does not prove the profile still flexes correctly. Test profile depth/offset parameters and parent dimensions before accepting the change.

## Verified profile workflow

A completed Revit 2026 template cleanup traced two heavy doors to two steel-frame sweeps and a drop-down seal. Simplifying only the first profile reduced one test export from 8.56 MB to 4.76 MB; including the seal reduced it to 3.46 MB, which was still oversized relative to peer doors. Simplifying the depth-controlled counter-frame then reduced the final IFC2x3 exports to approximately 480 KB and 462 KB from 8.56 MB and 8.83 MB, respectively. These are illustrative measurements, not targets or guaranteed reductions.

The example retained all seven existing door types and their type parameter values, used committed depth tests with closed-loop checks, reloaded each dependency through the project, and produced zero final warnings. Representative window exports were already lightweight and were left unchanged. The project and families remained unsaved for user review. A native Revit preview was inspected; an independent IFC-viewer appearance comparison was not performed.

An earlier attempt encountered joined-wall reload warnings and did not finish verification. Do not generalize a later success to a different host model. Finish the live comparison and flex tests before claiming the current family is repaired. Keep sampled deviations, theoretical tolerance, native previews, and independent IFC visual checks distinct in reports.
