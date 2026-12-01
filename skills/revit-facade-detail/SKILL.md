---
name: revit-facade-detail
description: Use when modelling historic or existing-building facade detail in Revit through the Revit MCP from photos or a survey — plinths, sill bands, belt courses, main cornices with consoles/modillions under a roof eave, corner quoins and rusticated piers, window architraves, friezes, pediments, sills, bay/risalit corner columns. Triggers on "model the facade details", "corner brick pattern", "quoins", "rustika", "dzega", "cornice", "consoles under the roof", "soffit", "window surrounds", "apmales", "frontons", "palodze", "cokols", "belt course", "rebuild the facade detail", or placing BD427 facade elements again. Not for windows/doors themselves (revit-modeling), dimensions (revit-dimensioning) or sheets (revit-drafting).
---

# Revit facade detail (historic facades)

Proven on BD427 Liepāja, Atmodas 9 (2026-11-05/06): 72 wall sweeps, 103 consoles, 14 quoins, 39 window
surrounds, corner mitres and bay rings, accepted by Boris after visual review. **Follow `revit-api` rules first**
(guard_on.cs, one action per call, snippet limits 30 lines / 120 chars / 1500 chars, short helpers in AppDomain).

**In the Projektesana app:** the snippets keep helpers in `AppDomain` and save family files themselves; the app's code sandbox refuses both. In the app follow the method and dimensions here, and make or change the families with `revit_family_inspect` / `revit_family_edit` (they save into the project's `work\families` and load into the working copy).

## Hard rules (Boris)

1. **Never call it done without a visual check** that would pass an architect's professional drawing: export the
   4 elevations AND 3D close-ups (`shot_3d.cs`) of every corner type, the eave from below, and one overview. Look at
   every image. Fins, square ends, seams, gaps, elements inside rooms or under the roof = not done.
2. **Never change his elements** (walls, roof, windows) to make yours fit. Fit your detail to HIS model. Ask first
   if his element is truly wrong. Never propose "roof overhang 0" — photos show the overhang.
3. **Save after each verified stage** when Boris asked for the work to persist (BD427: he lost a full day because the
   model was not saved). Otherwise follow revit-api: no save unless asked.
4. Families go to a file folder Boris chose (BD427: `Downloads\BD427_families`). Every family edit = SaveAs there,
   so a lost model can be rebuilt by loading files (`load_family_file.cs`), not by rebuilding families.

## Method per element

Session setup first (transactionMode none): `reg_load_options.cs`, `reg_common.cs`, `reg_common_family.cs`,
`reg_common_family2.cs`, then the helpers you need. Saved family files: `load_family_file.cs`; after building or
editing a family doc: `save_family_doc.cs`.

| Element | Revit method | Snippets |
|---|---|---|
| Plinth, panel band, belt, main cornice, annex cornice | Wall sweep type + profile family | `make_profile.cs`, `make_sweep_type.cs`, `reg_sweep_side.cs`, `reg_sweep_helper.cs`, `place_sweeps.cs` |
| Same profile where no sweep fits (wall END faces, part of a long wall, step faces) | Line-based "profile run" family, one extrusion per profile, yes/no flags | `new_run_family.cs`, `add_run_extrusion.cs`, `reg_run_helper.cs` |
| Outside corner between run pieces / run and sweep | Corner family: sweep along L-path with **2 mm legs** = mitre wedge only | `new_corner_family.cs`, `add_corner_sweep.cs`, `reg_rot_helper.cs` (quoin=false) |
| Consoles under the eave | Nested shared console in a line-based fit array (count = rounddown(L/Solis)) | `build_console.cs`, `build_console_disks.cs`, `build_console_host.cs`, `build_console_planes.cs`, `build_console_array.cs`, `build_console_array2.cs`, `place_console_run.cs` |
| Corner quoins / rusticated piers | Generic model, 14 L-courses, heights by formula from zone height and course count | `new_quoin_family.cs`, `add_quoin_courses.cs`, `reg_rot_helper.cs` (quoin=true), `set_instance_params.cs` |
| Window architrave, frieze, pediment, sill | Line-based surround family + nested shared pediments centred on a Length/2 plane | `new_surround_family.cs`, `surround_centre_plane.cs`, `add_run_extrusion.cs`, `add_surround_jambs.cs`, `build_pediment.cs`, `build_pediment_gable.cs`, `add_surround_pediment.cs`, `reg_surround_line.cs`, `reg_surround_helper.cs` |
| Round bay corner column bands | Revolve family about the arc-wall centre | `add_revolve_band.cs` |
| Check | Temp 3D view with section box + PNG export; elevation export | `shot_3d.cs`, `shot_export.cs`, `export_elevations.cs` |

Status: the snippets were condensed from the code that ran live on BD427 on 2026-11-05/06. The rebuild on
2026-11-06 is their first run in this exact form: fix and note any snippet that fails.
Folder paths in the snippets (`C:\Users\B30.PROJECT\Downloads\BD427_families\`) are the work PC's BD427 inputs: set them to the current project's folder before a run.

Material: use the model's own (BD427: `1000_Apmetums, apdare` 6633115). Phase: Existing. Never create materials.

## Workflow

1. **Photos → map.** Per facade list: plinth, sill band, belt, cornice+consoles, quoins (which corners), window
   surround type per opening. Note which corners are rounded columns, which walls are annex (no quoins).
2. **Scale the photos with something modelled 1:1.** Take an element whose size comes from the plans (BD427: the
   tower, 4197 mm wide; window widths from the KL plan) in the same plane as what you measure. Horizontal scale =
   known width / px. Vertical scale: two known heights (levels from the KL room-height table, e.g. 4.40 / 4.35 /
   4.50 m) → mm/px; the ratio to the horizontal scale is the camera tilt factor (BD427 EF_2: 0.85). Measure every
   detail height with the vertical scale, widths and spacings with the horizontal one. Count courses/consoles too.
   Limits: sizes WITHIN an element (±10 %) are reliable; absolute heights chained over a whole storey are not
   (BD427 north wall: chaining down from the eave put the ground-floor sills at ~1300, the veranda steps put the ground
   ~600 lower — anchors disagreed by ~450). Check absolute heights against two independent anchors or ask for one
   measured sill height; never move the user's windows on a photo chain alone. Outside photos never show the floor
   level (0.000): look for interior photos in the survey report (TAA "Fotofiksācija", e.g. a radiator under a window)
   and for door thresholds; BD427: four anchors spread 900–1300, so the 900 sill stayed. Fit everything inside the model's real constraints:
   window heads, levels, and **the roof eave underside** (read the roof: base offset, thickness, overhang, footprint).
3. **Profiles** (mm, x = projection out of wall, y = up). Main cornice must sit UNDER the roof eave: crown on the
   roof edge, soffit board under the eave, consoles under the soffit, bed moulding, frieze. See
   `references/bd427-facade-data.md` for the accepted profiles.
4. **Sweeps** on every exterior wall run. Side = the face with no room (Existing phase); walls with no room on
   either side: side away from the building centre. `Offset From Level` must be set explicitly (trap 1).
5. **Gaps**: wall end faces, partial walls (one wall running through rooms and outside) → profile-run pieces.
   Every outside corner where a run piece meets anything → corner mitre block, and trim the runs to the face lines.
6. **Consoles** per facade run: outside on the right of the line (d = Z × n), stop 450 mm short of inside corners,
   instance offset so the console top = soffit underside.
7. **Quoins** per convex corner per storey; zone = band top → belt bottom, belt top → frieze bottom. Check every
   leg against the nearest architrave/pediment and the wall end (legs must not enter rooms, verandas, glass).
   Short faces → pier variant (150 return) or shorter legs.
8. **Surrounds** per window from its width, sill and host wall face (outward = −FacingOrientation when windows face
   into rooms). Pediment wider than its architrave must not hit quoins.
9. **Verify** (rule 1), fix, re-verify. Then save (rule 3).

## Traps (all hit on BD427)

1. `WallSweep.Create` ignores WallSweepInfo.Distance / DistanceMeasuredFrom → set `Offset From Level` after create.
   Walls with a lower top (9050 vs 9350) need an absolute offset, not "wall height".
2. No `WallSweep.AddWall` in the 2026 API: one sweep per wall; same-type sweeps mitre at joined corners.
   Sweeps can't do partial length, wall ends or arc walls sometimes ("outside of its wall") → run pieces / revolve.
3. Wall sweeps can't be joined to generic models → long overlapping corner legs draw seam lines in elevations.
   Corner blocks with 2 mm legs avoid it; leftover joins make later moves fail with "Can't keep elements joined".
4. Line-based family profile hangs to the RIGHT of the line: direction d = Z × outwardNormal.
5. `LinearArray.Create` in a family: members become Groups, the original gets a new id. Lock the instance inside the
   copied group (`Group.GetMemberIds`) to the end plane. `BaseArray.Label` = count parameter works.
6. Generic Model template has no type: `FamilyManager.NewType` before setting values ("There is no current type").
7. Swapping `FamilyInstance.Symbol` to another family resets instance parameters — set them again.
8. `NewSweep` profile must be drawn in XY (Y → height, X negated → outward); pathPlane must be a SketchPlane
   from a Plane, not null. Profile in a vertical plane fails "conditions not satisfied".
9. Nested family material: make the nested family Shared, then set its type `Materials` in the project.
10. Changing a console run's curve can fail ("Can't keep elements joined") → delete and re-place the run.
11. A roof eave swallows any cornice drawn without the roof: read the roof first (trap of the first BD427 attempt).
12. Bay/risalit: the cornice follows the ROOF outline (sharp corners), bands below follow the real columns.

## Files

- `references/bd427-facade-data.md` — accepted profiles, wall lists, corners, console runs, window flags, ids.
  Use it to rebuild BD427 or as a worked example.
- `references/rebuild-bd427.md` — call-by-call order to restore all BD427 detail from the saved families.
