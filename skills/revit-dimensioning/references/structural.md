# Structural recipes

Read `SKILL.md` first. Each row is one chain: `pick_refs.cs` with the picks, then `place_chain.cs` with the strings it printed.

| Job | View | Reads | PICKS | LINE direction |
|---|---|---|---|---|
| Grid chain | plan | `list_elements` OST_Grids | `(grid,"datum")` per grid | across the grids |
| Overall grid dimension | plan | same | same, first and last grid, one tier out | same |
| Column to grid, tier 1 face | plan | `nearest_grids`, `list_family_refs` | `(col,side1),(grid,"datum"),(col,side2)` from the axis table | `DIR` printed for that axis |
| Column to grid, tier 2 centre | plan | `nearest_grids` | `(col,centre),(grid,"datum")`, centre as printed | same `DIR` |
| Column width, optional | plan | `list_family_refs` | `(col,side1),(col,side2)` | same `DIR` |
| Beam axis to grid | plan | `list_elements` OST_StructuralFraming, `list_family_refs` | `(beam,"CenterFrontBack"),(grid,"datum")` | across the beam |
| Beam faces | plan, section | as above | `(beam,"+"),(beam,"-")`, else `list_faces` strings | across the beam |
| Beam depth, top to level | section | `list_elements` OST_Levels | `(level,"datum"),(beam,"Top"),(beam,"Bottom")` | `0, 1` |
| Wall or slab foundation | section, plan | `list_elements` OST_StructuralFoundation | `(fnd,"+"),(fnd,"-")` | across, or `0, 1` |
| Pad foundation | plan | `nearest_grids`, `list_family_refs` | Same as the column, tiers 1 and 2 | `DIR` printed |
| Spot elevation | plan, section | `list_dim_types` with SpotElevation | No chain: `pick_spot_face` with PICK `top` or `bottom`, or a `list_faces` string, then `spot_elevation` with the printed `REF` and `AT`. AT must lie over that face. A section must cut the element | not used |

## Axis table

`nearest_grids.cs` prints one row per axis. Its centre word says which axis the row is.

| Centre printed | Axis | side1, side2 |
|---|---|---|
| `CenterLeftRight` | hand | `Left`, `Right` |
| `CenterFrontBack` | facing | `Front`, `Back` |

## Two-tier column routine

Axes are the column's, not the view's. For one column and one axis, in this order:

1. `nearest_grids.cs`: `DIR`, centre word, grid id, centre offset, skew. Take the centre and sides for this axis from the axis table.
2. Skew above zero: stop and use `straighten_skew.cs` REPORT from the room skill. The user decides.
3. `list_family_refs.cs` on the first column of each type. If the sides are absent, use the plane names it prints, else `list_faces.cs` strings.
4. Tier 1 face chain, nearest the column. Tier 2 centre to grid one tier out. Skip tier 2 when the centre offset is under 1 mm.
5. Verify: the tier 2 value must equal the printed centre offset. A mismatch means the wrong plane or axis.

The hand and facing mapping is a heuristic from KennySTRUCT and pyRevit, and can differ per family. Okuno's mapping has no orientation logic. Step 5 catches a wrong mapping. Okuno's `replaceExisting` is not used: no snippet here bulk-deletes dimensions, and none is deleted without explicit ids.

## UNPROVEN

| Technique | Rests on | First test |
|---|---|---|
| `nearest_grids.cs` plane mapping | KennySTRUCT and pyRevit, rotated columns untested | One rotated column, tier 2 against the printed offset |
| Column with no centre plane | Not solved in any source. One Autodesk thread could not be opened | Run `list_family_refs.cs` on each column family in the model |
| Hand-built family face strings | `uid:0:INSTANCE:` wrapper in PutRevitDimensionsToSquareFaces. DimensionAuto uses a different integer-id swap, so it is no evidence for this form | One column face to a grid, compare with the family width |
| Beam planes, sides and depth | No source tested beams. Family planes are expected, not confirmed | One beam: `list_family_refs.cs`, then one chain |
| Foundation faces | No source shows it. IvanManimbao's general face method has no licence, and it drops faces below its lower level | One wall foundation in a section |
| Spot elevation on a foundation | Proven on a floor top only. Family foundations have no top-level solid, so `top` and `bottom` fail on them | One bottom of foundation in a section |
| Grid chain above two ids | Two grids proven, and three levels in one chain. Three grids not run | Three grids in plan with `datum`, then `verify_dims.cs` |
| `MultiSegmentGrid` | `nearest_grids.cs` sees only straight `Grid` elements in the view, so its behaviour here is unknown | One multi-segment grid, if the model has one |

## KCD BP observed

Observed on KCD BP BK exports, none of it live-proven in Revit. The recipes above stay valid: this says what the issued
sheets do. Sheet facts, stairs, slabs, text: `kcd-conventions.md`. Types: `kcd-dim-types.md`.
The 1:10 details BK-04..BK-32 and BK-38 are AutoCAD drawings (manual dimensions, typed levels): no Revit recipe was derived.
Revit-style dimensions are on BK-02, 03, 14, 15, 16, 17, 18, 19, 20, 33, 34, 36 (dxfscan).

| Recipe above | What the KCD BK sheets do | Evidence |
|---|---|---|
| Grid chain, overall grid dimension | BK-15: overall outermost, grid bays next, openings or panel modules nearest the building (top edge); tiers 5.4 to 5.9 mm apart at 1:100. BK-02 from outside: overall, grid, wall-end offsets, clear spans. `66400` on top and bottom of BK-02 and BK-16, bottom only on BK-14 | BK-1-F26, BK-2-F27, BK-2-X06 |
| Column to grid | No column-to-grid dimension was recorded on the BK plans (absence not tested file by file). Targets are walls, openings and panels: BK-14 every wall segment and opening, lintels as small chains `720 1040 790 1700 950` | BK-2-F28 |
| Beam depth, top to level | No beam-depth chain recorded. Nearest: BK-20 and BK-18 vertical chains beside level marks: storey `3090`, slab `230` between `+3.090` and `+3.320`, sill `990`, door `2100`; a second horizontal tier of panel-group totals | BK-2-F30, BK-2-F40 |
| Wall or slab foundation | BK-04, BK-05 sections (AutoCAD): chain `100 \| 100 \| 600 \| 600 \| 300 \| 50 \| 100` (sums to 1850) beside a `1600` overall; footing `450 \| 300 \| 450` above, `500 \| 700` and `1200` below. On BK-04 every vertical line aligns with a level mark | BK-2-F33, BK-1-F28 |
| Spot elevation | Revit sections and elevations: `+0.000`, signed, 3 decimals, point, text as large as the dimensions. Plans: filled triangle then unsigned value `▼2.500` beside the tag. Intermediate heights too (`+3.365`, `+4.095`) | BK-1-F37, BK-2-F36, BK-2-F37, BK-1-X05 |
