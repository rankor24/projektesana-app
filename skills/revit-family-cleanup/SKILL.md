---
name: revit-family-cleanup
description: Diagnose and fix excessive geometry, large IFC exports, slow regeneration, or broken constraints in Revit families of any category. Trace the actual cause through nested components, apply a targeted cleanup, and verify appearance, parameters, flex behavior, and measured performance or export size.
---

# Revit family cleanup

Diagnose the actual family before choosing a fix. This workflow is category-independent: doors, windows, furniture, equipment, profiles, annotations, and other family categories can have different causes. A large IFC is evidence to investigate, not permission to remove useful geometry or properties indiscriminately.

Use the installed [revit-api skill](../revit-api/SKILL.md) for live MCP sessions, transaction behavior, units, and timeout recovery. Keep all Revit requests small and focused, including diagnostics. Discover/select the intended session yourself and open a requested file when needed.

**Local user preference:** do not use Computer Use, desktop screenshots, or UI automation while the user is using the computer. Continue through MCP, APIs, and file tools. If desktop interaction becomes necessary, wait until the user explicitly says the computer is available. Native Revit API image exports are suitable for previewing without taking control of the desktop.

**In the Projektesana app:** `references/mcp-operations.md` edits families through `EditFamily`, `LoadFamily` with `IFamilyLoadOptions` and a `Reflection.Emit` adapter; the app's code sandbox refuses all three. In the app inspect a family with `revit_family_inspect`, change or rebuild it with `revit_family_edit` (it saves into the project's `workamilies` and loads into the working copy), measure IFC files with `scripts/Measure-Ifc.ps1` through `run_command`. The diagnosis and simplification method below applies unchanged.

## Resolve scope and baseline

1. Identify the intended project and family across all open documents by title and full path. Family editor `Title` can include `.rfa`; `OwnerFamily.Name` can be empty. Never resolve an editable family solely by that name or assume the active document is the project.
2. Establish the reported problem: IFC size, family size, regeneration time, visible defects, constraints, or a combination. For a large export, measure the exported file first and trace heavy representation geometry to products and nested components. Do not assume the largest file or most frequent category is the cause.
3. Record the relevant before-state: family/type identities, type and instance parameters, formulas, geometry bounds as explicit coordinates, host/opening behavior, materials, visibility settings, symbolic graphics, connectors, shared parameters, placements, handing, warnings, and save state. Capture only what is relevant to this family and the intended change.
4. Inspect nested families, profile families, imports/meshes, sweeps, blends, arrays, voids, repeated hardware, and detail-level visibility. Measure each suspected contributor separately before editing it. Read [diagnosis and geometry guidance](references/diagnosis-and-repair.md) when investigating geometry or export size.

For a library or template, inventory all requested families and benchmark representative types before deciding what to edit. A family with no placed instances still needs a controlled sample. Expand the sample where type options select different geometry branches. Compare the final size with an appropriate lightweight peer; a large percentage reduction alone may still leave an oversized family.

The bundled [Measure-Ifc.ps1](scripts/Measure-Ifc.ps1) streams IFC files and compares class counts and file sizes without loading a full IFC object graph. See the diagnosis reference for usage and accounting limitations.

## Choose and apply a repair

- Choose the smallest change that addresses the measured cause. Preserve the family's intended behavior, size range, appearance at the required drawing scale, and semantic data.
- A cleanup request authorizes diagnosis and the necessary reversible family edits and project reload. Complete routine work without repeatedly asking permission. Clarify only materially ambiguous design changes, such as removing required hardware, replacing a profile with a different envelope, or changing operation/hosting.
- Prefer controlled visibility, simpler equivalent geometry, removal of proven redundant content, or repair of a specific constraint over a wholesale rebuild. Do not use purge as a substitute for diagnosis.
- Inspect deletion dependencies first. Dimensions and alignments can carry formulas or parametric relationships even when the visible change looks minor. Rebuild necessary constraints and verify their behavior; successful regeneration alone is insufficient.
- When small curved sweep profiles are the measured cause, read [profile simplification and depth verification](references/profile-simplification.md). It covers bounded arcs, full circles, short-curve limits, dependency handling, and committed flex checks. Derive the approximation tolerance and test dimensions from the current family.
- Run a focused rollback pilot when the technique or family behavior is uncertain. Then commit one coherent change at a time with document identity and expected-before-state guards. Freshly re-read the result after each dependent mutation.
- Active-document changes normally use `SubTransaction` inside the MCP wrapper. Other family documents need their own `Transaction`. `EditFamily`, loading between documents, and operations requiring no open wrapper transaction use `transactionMode: "none"` and explicit transaction boundaries as needed.
- Loading an edited nested family into its parent is a separate operation from loading the parent into the project. Reload each dependency in order. Resolve overwrite behavior deliberately: preserve project instance/type values unless their replacement is necessary for the requested repair. Use a supported `IFamilyLoadOptions` implementation when required; do not assume a default overload overwrites an already loaded family.
- Read [MCP execution and isolated exports](references/mcp-operations.md) before setting failure preprocessors, implementing load callbacks, creating rollback export samples, or recovering mismatched responses after timeouts.

## Verify the actual result

1. Re-query the edited geometry, parameters, formulas, and warnings from the committed state. Compare the relevant before-state signatures.
2. Flex every existing family type, plus representative boundary values for adjustable dimensions or options affected by the repair. Restore the initial type and values afterward. Check frame/panel alignment, openings, nested offsets, visibility, and operation. Do not claim flex success from an uncommitted rollback alone.
3. After loading into the project, compare instance count, type assignments, dimensions, locations/orientation, handing, and relevant host behavior. Report added or changed warnings with affected element IDs; do not hide warnings or automatically repair unrelated hosts.
4. For an IFC-size issue, export the same representative instance(s) before and after with identical schema, export options, view detail, and inclusion rules. Create a temporary isolated export view inside a rollback transaction if supported. Count exported products to confirm equivalent scope, then compare bytes, faces, representation structure, and appearance. File size alone does not prove correctness, and Revit triangulation counts are not equivalent to IFC face counts.
5. Inspect a preview of the edited family and a representative placed instance. Check important coarse/medium/fine and plan/elevation behavior when affected. Expand the sample if different types or instances use different geometry branches.
6. Only report success when the family repair, project reload if requested, parameter/flex checks, and the relevant performance/export comparison have passed. A family edited in memory with a blocked reload is partial work.

## Recovery and persistence

- Return simple, bounded diagnostic data: numbers, strings, IDs, lists, and explicitly extracted XYZ coordinates. Never return raw `BoundingBoxXYZ`, `Transform`, `GeometryElement`, `Parameter`, `Document`, or other Revit API objects. Their serialization can expand recursively, stall Revit, or crash it. Extract bounds as `{min: {x,y,z}, max: {x,y,z}}` without returning the box or transform itself.
- A timeout may leave code running. Do not repeat a mutation. Reconcile with a fresh read carrying a unique result marker; verify that the returned marker matches before trusting the response. Check diagnostics or the Revit journal for a blocking failure. Respect the user's Computer Use restriction; if a modal requires manual Cancel, explain the block and ask the user to cancel it. Never approve deletion of elements merely to dismiss an error.
- After a crash or restart, discover and select the new PID, then recheck all document identities and persisted state. In-memory edits and previous instance selections may be gone. Do not assume a cancelled reload completed.
- Do not save project or family files unless explicitly requested. A request to create this skill does not itself authorize saving the edited Revit documents. If saving is requested, preserve the original and use the requested destination; verify saved persistence separately.
- Report the repaired components and IDs, measured before/after result, preserved behavior, flex and visual verification, reload status, warnings, remaining limitations, and exact saved/unsaved state. State clearly what is incomplete rather than calling an unverified attempt a fix.

## Reuse boundaries

Never bake project paths, element IDs, family names, dimensions, material choices, or export schema into defaults. Derive them from the current task. Do not treat the presence of arcs, detailed hardware, large meshes, or nested families as a defect by itself.
