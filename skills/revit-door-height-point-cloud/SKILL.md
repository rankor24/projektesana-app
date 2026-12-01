---
name: revit-door-height-point-cloud
description: Compare Revit door wall-opening heights with RCP/RCS point clouds, prepare per-door section-box 3D views, and correct authorized doors using grouped heights and isolated Family types. Use for scan-to-model door head or soffit discrepancies and as-built door height corrections.
---

# Door heights against point clouds

Measure the actual wall opening and scanned soffit in the same coordinate system and against the same datum. A scan peak is evidence for a decision, not automatically the correct Family parameter value.

Use [revit-api](../revit-api/SKILL.md) for live instance selection, document guards, small calls, transactions and timeout reconciliation. Read [measurement mechanics](references/measurement.md) before sampling/raycasting. Consult [source evidence](references/source-session.md) when continuing Duntes 8 or explaining what the original session established.

## 1. Establish scope and datum

Discover/select the intended live Revit instance; read document title and full path. Guard both before writes. Learning from a transcript does not require opening or changing Revit.

Collect requested doors with Mark, ID, host ID/thickness, level, LocationPoint Z, sill, Family/type IDs, width/height parameters and counts sharing each type. Resolve duplicate/empty Marks by ID and list missing Marks explicitly. Read cloud instance names, IDs, transforms and loading state. Historical IDs are examples, never live defaults.

Define the comparison datum: opening base, finished floor or level. The source used LocationPoint Z, which happened to coincide with level and zero sill. Establish the actual opening base/floor on other doors and account for sill and offsets. Do not label insertion-relative height as floor-to-soffit without checking.

## 2. Prepare a comparison view

Reuse appropriate `3D_<Mark>` views. Create missing views when authorized or needed for the requested comparison; preserve existing content. Resolve naming collisions with stable ID suffixes.

Align the section box: horizontal hand direction = X, global Z = up, Y = Z cross X. Project the door bounding box into that basis. Source viewing margins were 1000 mm horizontally, 300 mm below and 500 mm above; adjust for context. Keep host and cloud visible and soffit inside the box. Verify one pilot, then create one view per focused mutation call with separate readback. Historical batch sizes are not current defaults. Viewing context is wider than the sampling box.

## 3. Measure geometry and scan separately

Measure the actual host-wall opening with upward face raycasts inside the opening on both sides of the wall centreline. Verify hit host, position and agreement. Read Height, Rough Height and leaf height separately: a parameter or type name can disagree with the actual wall cut.

Sample each cloud separately in a narrow door-aligned box. Define filter planes in model coordinates with inward normals. Transform returned points with that cloud instance's `GetTransform().OfPoint(...)` before comparing with the door. Confirm transformed ranges in a pilot; bound point counts and refine saturated samples.

Inspect a Z histogram for a plausible soffit. Source heuristics: 5 mm bins, local mean within +/-15 mm of the strongest bin centre, lower edge traced through adjacent bins above 15% of peak count. These are starting heuristics, not validated automatic classification. Reject peaks caused by frame, trim, ceiling or adjacent geometry. No points means unavailable coverage.

Report model opening, cloud peak/edge, peak-minus-model, point count/coverage, confidence and grouped target per door. Separate measured, inferred and user-selected values. Source clouds differed by 8-15 mm; its approximately 25 mm screening band is not universal. Calibrate on a representative door with visible scan evidence or independent measurement before broad automatic correction. If visual access is unavailable, mark candidates provisional.

## 4. Group targets and isolate changes

Follow explicit target heights and retain doors marked stay. Avoid a separate type for every noisy millimetre reading. The source user wanted roughly 100 mm groups and explicitly chose 2180 mm; do not override that with literal rounding to 2200. On new work infer groups only where intent is clear, otherwise ask one short question about target sizes.

Determine whether controlling parameters are instance, type, formula-driven or read-only. For type-based changes duplicate/reuse a compatible type per source type and target height, assigning only authorized instances. Never modify a widely shared original merely to correct a few doors. Verify Family, width, geometry settings and values before reusing a named target type.

Inspect the Family's opening/frame/leaf relationships and preserve actual offsets/formulas. The source proposed Height/Rough Height=2180 and leaf=2133, preserving 47 mm for specific Families; that write was not executed in the record. It is not a universal formula. Do not move sill or level to compensate for incorrect height.

Proceed without another approval round when the current request already authorizes the correction and target. A request to learn/create a skill authorizes skill files, not model edits. Historical authorization guides continuation but does not establish current state.

## 5. Apply and read back

Pilot one representative door/type. Guard original type/values. Make duplicate, configuration and assignment atomic, or roll back on failure. Regenerate and verify with a separate read before small scoped batches. Avoid half-configured types.

Verify actual wall cut again, target parameters, unchanged width/sill/level and unaffected peers on the original type. Check raised heads against wall tops and nearby geometry/lintels, view coverage and warnings. Parameter readback alone is not a clash check. Reconcile live state after a timeout before retrying because a write may have committed. Stop after three repeated failures and report the blocker.

Finish with changed/unchanged/unresolved doors, IDs, before/after opening heights, warnings and verification limits. State saved versus unsaved in the task report. Write memory only when explicitly requested. Never save, synchronize, upgrade or overwrite a project/Family without authorization.
