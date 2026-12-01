# KCD modelling recipe (Daugavpils, stage BP, AR model)

Source: `KCD-GG-JB-00-M3-AR.rvt`, Revit 2026, measured 2026-10-30; full detail in `ANALIZE\07_Elementu_modelesanas_rokasgramata.md`.
**Status: measured in one model, not rebuilt in a test project.** Use it as the method for stages that need finish quantities
and room-based finish tables. Heights in mm. Read `general-modeling-rules.md` first. Copy no number to another project;
copy the *method* and recompute the numbers from that project's floor types.

## 1. Method in one paragraph
Structure and finishes are **separate elements**. Walls: one single-layer structure wall per partition plus a 1 mm (10 mm for
tile) finish wall on each room face. Floors: one structure floor and one finish floor per room zone, strictly paired. Ceilings:
suspended ceiling at the room limit plus a 1 mm finish ceiling. A view filter and the schedules read the **type name prefix**
(`A-`, `GA-`, `CA-`) and `Type Mark`, so naming and filters are designed together.

## 2. Vertical arithmetic (derive every height, never type round numbers)
| Item | Value | Rule |
|---|---|---|
| Floor to floor | 3 450 | levels |
| 2F floor on slab (`G-8`) | 90 topping + 30 insulation + 220 RC = 340 | compound structure |
| 2F slab top | L1 + 3 440 | floor type placed on L1 with Height Offset 3 440 |
| 1F walls | base L1 −10, unconnected height 3 110 → top +3 100 (slab underside) | storey − slab build-up − 10 |
| 2F walls | base L2 −130 (= top of the 220 RC slab), height 3 230 | base = slab top |
| Room Limit Offset | 2 700 | suspended-ceiling plane = TS clear height |
| Plinth | `AS-3_COKOLS` −1 400…−100; insulation pieces −410…−100, −1 200…−100 | one wall type per layer role |
Rule: **a wall height is the result of the slab build-up above it.**

## 3. Walls
- Tool: Architecture ▸ Wall ▸ Wall: Architectural. Curtain Wall tool for glass partitions (`SS-5`) and façade systems (`FS-1`).
  No in-place walls except volume placeholders; no groups, no slanted walls.
- Flags on all partitions: **Room Bounding = Yes, Structural = No, Structural Usage = Non-bearing** (structure lives in BK;
  AR carries `14_Nesošs elements` as text), Phase Created = New Construction.
- Location line: centreline for masonry partitions; Finish Face Interior for RC and GKL variants; Finish Face Exterior for
  façade finish. Function (Interior/Exterior) is set deliberately because it drives IfcIsExternal.
- Types: `IS-1_Muris_150` (masonry 150, 36), `IS-4_Dzelzsbetons_200` (RC), `IS-5_Gipskartons_150` (GKL 25/ins 100/GKL 25),
  `IS-8_Pirts` (wood/air/insulation). Façade: one compound wall `AS-01_EDT [450]` (ins 50 + ins 150 + masonry 250) plus a
  10 mm finish wall `AS-01_FASADES APDARE` on the exterior face; sandwich panel `AS-02_Panelis [400]` as one 3-layer wall.
- Finish walls: `A-1` dust-proof (1 mm, RC), `A-2` painted masonry (1 mm, 152 walls), `A-3` painted GKL, `A-4` tile (10 mm,
  height 2 700 or 2 500), `A-5` oil on boards. Location lines sit **flush on the structure face** (gap 0…−1 mm; tile −5 mm).
  Finish height ends where the next element starts (plain finishes to the slab underside, tile to the ceiling plane).
- Filter: `APDARES_IN` = Type Name **begins with** `A-` (hides finishes in construction plans). Wall schedule excludes
  `Type Mark` containing `A-` and `F-`. **Type Mark = drawing code** (`A-2`, `IS-1`).
- Sweeps: skirting as Wall Sweep on the 1 mm finish wall (profile `Gridlistes_profils`, distance 0 from base, cuts wall = Yes);
  façade joints as Reveals (`Šuve_8x10d` horizontal at 784, `Šuve_15x20` vertical on panels).
- Curtain walls: grid layout None, grid lines drawn by hand (1 U, 2 V), mullions `SV_profils`/`FS_profils`, panels
  `SV_stikls`/`FS_stikls`; doors inside as `05_FS_SV : SV_durvis`.

## 4. Floors: strict pairing
Per room zone: 1 structure floor + 1 finish floor (51 + 51), plus recess pieces under drains (`BETONS TRAPAM`) and a stair landing.
| | Structure | Finish |
|---|---|---|
| Boundary | to the wall structure | exactly the room boundary (finish face to finish face) = room area |
| Offset | −10 (most), 0, −30 (gym), +3 440 (slab floor) | 0 (finish top = ±0.00 / +3.45) |
| Flags | Structural No, Room Bounding Yes | same |
Zone → type: garage `G6` + `GA-6`; hall/corridor `G1` + `GA-1`; offices/classes `G3` + `GA-3` linoleum; server `G4`/`GA-4`;
gym `G5`/`GA-5`; wet rooms `G2` + `GA-2` tile; first floor on slab `G-7/G-8/G-9` + `GA-7/8`.
Parameters: `07_Biezums` = total thickness, `25_Telpas numurs` = list of rooms, `70_Klasifikācijas kods` = `BE_…`.

## 5. Ceilings, roofs
- Ceilings drawn per room (sketch = room boundary), all Room Bounding Yes: `C-1` acoustic at 2 700 (or 2 500), `C-2` moisture
  GKL, `C-3` sauna 2 200, `C-4` 1 mm coating under a slab at slab underside −1, `CA-n` 1 mm finish 1 mm under its parent.
- Roofs: Roof by Footprint (flat), Roof by Extrusion for the two sloped pieces. One roof element per layer role (structure,
  insulation, surface). Parapet, gutters, drains as families; model each once (the reference has 93 duplicate openings).

## 6. Doors, windows, sills
- Doors hosted in walls, Sill Height 0; D-1 rough 1 050 × 2 100, **leaf 950** (clear ≈ 950 ≥ 900 required); Mark = number + hand
  letter; a type parameter lists all instance marks for the schedule row.
- Windows `VUGD_logs1` types `L-1…L-9`; sill 800 standard, 1 700 high; type parameter lists the instance numbers.
- **Sills and reveal liners are non-hosted, level-based window-category families** (`AR_Loga palodze`, `AR_Loga aploda`):
  Host = Level, Offset = sill height, Moves With Nearby Elements No. They cut nothing, so they cannot clash.

## 7. Face-based openings (the clash-avoidance mechanism)
`M_Round Face Opening` (278) and `M_Rectangular Face Opening` (33), face-based voids hosted on a wall or floor face, depth =
host thickness. Round sizes follow pipe/duct nominal size + clearance (Ø100 ×147, Ø200 ×36, Ø250 ×31, Ø125 ×25, Ø160 ×20,
Ø315 ×10, Ø400 ×9). **Cut every layer element separately** (finish wall and structure wall), hence finish openings outnumber
structure openings 3 : 1. Hide them in plans with a filter on Type Name. Give them a name; they have none and 93 pairs are duplicated.

## 8. Stairs, rooms
- Stairs by components: `K-1/K-2` cast-in-place 20 × 173 / tread 280 (2R+G = 626); `K-3` external steel 19 × 182 / 250;
  `K-4` tower 16 × 191 / 260. Railings `M-5 1100mm`. Stairs are not creatable through the MCP wrapper (see SKILL.md).
- Rooms after all boundaries are final; Room Bounding Yes; `Name = TEXT NUMBER`, `Number = 1.10`, Limit Offset 2 700, Upper
  Limit = same level; 35 room-separation lines close open plans (they overlap walls in 57 places = warnings; avoid).

## 9. Do not copy (defects found in the reference)
74 unused auto-named sections, unpinned datums, 5 unnamed rooms, 186 duplicated openings, `Copy 1/2` views, geometry > 33 km
from origin, duplicate shared-parameter names, 3 type-code mismatches, column class/family mismatch, cadastral number differs
from the TS, fire/thermal/acoustic fields mostly `N/A`.
