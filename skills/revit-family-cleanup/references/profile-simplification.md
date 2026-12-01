# Simplify measured sweep-profile bottlenecks

Use this procedure only after tracing excessive IFC faceting to curved sweep profiles. Approximation changes the cross-section. Derive an acceptable tolerance from the use of the family; do not copy the dimensions or tolerance of a previous project.

## Establish the original behavior

Record profile curve IDs, runtime curve classes, line styles, planes/views, radii, endpoints, and deletion dependencies. Inspect labeled dimensions, locked dimensions, equalities, alignments, formulas, and driving reference planes. `Dimension.FamilyLabel` can throw for some dimensions; guard that inspection. A dimension's curve may be unbound: inspect a `Line` through its `Origin` and `Direction` rather than assuming `GetEndPoint()` is legal.

Record the original geometry at the current value and representative low/intermediate/high values of affected controls. Sample curves and capture exact endpoints. For adjustable depth, identify which coordinates move with the depth plane and which stay fixed. Restore the initial values after this baseline read. Keep explicit geometry samples in a diagnostic file if needed; return only bounded summaries through MCP.

## Approximate arcs and full circles

For radius `r` and permitted chord deviation `epsilon`, both in API feet, the maximum segment angle is:

```text
thetaMax = 2 * acos(1 - epsilon / r)
segments = ceil(sweepAngle / thetaMax)
```

Use valid positive values with `epsilon < r`, or choose another explicitly checked approximation. For a bounded `Arc`, use its actual start/end parameters. For an unbound full circle, sample a full `2*pi` range with non-normalized evaluation. `Evaluate(t, true)` throws on unbound circles.

```csharp
double start = arc.IsBound ? arc.GetEndParameter(0) : 0;
double end = arc.IsBound ? arc.GetEndParameter(1) : 2 * Math.PI;
XYZ point = arc.Evaluate(start + (end - start) * fraction, false);
```

Every proposed segment must exceed `Application.ShortCurveTolerance`. If the deviation target and minimum segment length conflict, stop that candidate and choose a suitable alternative; do not silently increase the tolerance. Preserve loop orientation, holes, returns, clearances, and material behavior. Radius alone does not establish which features can be approximated.

`SetGeometryCurve()` cannot turn an arc element into a line. Create replacement curves and remove the old arc with dependency guards. In a tested profile document, `FamilyCreate.NewDetailCurve(profileView, line)` worked even for replacements of legacy `ModelArc` elements; `NewModelCurve` can be prohibited in profile documents. Pilot the creation method in the actual document. Preserve applicable line style and verify that the new curves contribute to the reloaded parent solid.

## Constraints and rollback pilot

Creating curves can add automatic constraints. The deletion result may therefore include newly created constraints as well as old dimensions. Classify affected elements; do not require every valid replacement to delete exactly one element, and do not blindly permit an arbitrary dependency cascade.

Use one `TransactionGroup` within one MCP call for a rollback pilot: commit the proposed edit in an inner transaction, exercise relevant controls in subsequent transactions, inspect the result, then roll back the group. Keep this focused on one profile. Use a failure preprocessor that rolls back on failures without opening a blocking dialog; see [MCP execution notes](mcp-operations.md).

Retain labeled driving dimensions and formulas unless explicitly rebuilding them. Removing arc-specific constraints can preserve behavior through the remaining constraint network, but this must be measured; it is not guaranteed. If a labeled control is retained but the geometry no longer follows it, the pilot fails. Rebuild necessary constraints and repeat the pilot.

At each test value:

- Compare the simplified geometry against the original geometry at that same value. For a first pass, measure original samples to the nearest simplified curve and inspect the inverse direction too; one-way distance can miss added or stray geometry. State sampling density and do not label sampled distance an exact Hausdorff bound.
- Check connected closed loops and the intended number of contours. For simple non-branching profiles, each vertex should have two incident curve ends within a chosen endpoint tolerance. This alone does not prove that a loop has no intersections; also check intersections, holes, winding, and section shape where relevant.
- Check labels, formulas, warnings, materials, and the expected motion of fixed and moving parts.
- Reload into the parent and verify the generated solids. More planar Revit faces can still yield far fewer IFC facets; do not confuse the two face counts.

## Commit and complete the dependency chain

After a passing pilot, commit the profile change with identity and expected-before-state guards. Freshly read it, then perform committed flex tests, recording transaction status and warnings for each value. Restore the original values. A rollback pilot alone is not a completed flex test.

Reload profile -> nested component -> every affected top-level family -> project. Verify between dependent writes. Flex all existing affected family types and representative dimension/option boundaries, restoring the initial type afterward. Compare project parameter values by stable parameter identity/name and type name; re-resolve family/type IDs after reload because IDs can change.

Finish with the same-scope, same-settings IFC comparison and visual checks. If the file is still far heavier than comparable families, inspect the remaining contributors rather than stopping at the first impressive percentage reduction. Preserve the user's save boundary throughout.
