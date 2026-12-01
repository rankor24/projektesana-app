# KCD BP dimensioning conventions

Read `SKILL.md` first. Project: KCD, Daugavpils, stage BP (building design), Latvian drawings exported from Revit to PDF and DWG.
**Every rule here is observed on KCD BP exports**: the bracket gives the finding id, the id prefix gives the discipline.
None of it is live-proven in Revit by this study, and no Revit model was read while writing it. The few UKT model facts quoted
(type names, counts) come from the task text of the earlier study ("task-provided") and were not re-verified.
Where a rule rests on one sheet, the text says "observed on <sheet>": do not widen it to the whole series.
Type names and sizes: `kcd-dim-types.md`. Never apply a rule to another project without asking.

Use this file for two decisions: **should this sheet carry dimensions at all**, and **how must they look**.

## 1. Does the sheet carry dimensions?

Counts are DWG DIMENSION entities on the issued BP sheet, matched one to one with the PDF where both were compared.

| Series | Sheets | Dimensions | Rule for a new request |
|---|---|---|---|
| AR | floor plans AR-04 351, AR-05 161 | Yes. AR-04: four tiers above the plan. AR-05: two horizontal tiers above, plus room strings | Section 3 [AR-2-F06], [AR-1-F22], [AR-1-F24], [AR-1-F33], [AR-2-F77] |
| AR | roof plan AR-06 31 | 22 in `Diagonal - 2.5mm Arial` (grid and overall dimensions), 9 in `IZMERI` (what those 9 measure was not examined) | [AR-2-F11], [AR-2-F12] |
| AR | furniture and zoning plans AR-02 11, AR-03 17 | Grids and overall only | No wall or opening strings [AR-2-F10], [AR-1-F22] |
| AR | sections AR-07 32 | Grid chain below the ground line, local clear heights | AR-07: no storey-height chain, levels by spot elevation [AR-1-F26] |
| AR | tower sheet AR-10 37 | Storey heights `3050` x4, `2590`, handrail `1100` in the section | Observed on AR-10 only [AR-2-F17] |
| AR | elevations AR-08, AR-09 | 2 per sheet | Overall between outer grid bubbles only [AR-2-F21], [AR-1-F27] |
| AR | stairs AR-21 30, AR-22 42 (AR-23 14: count only) | AR-22: one string under each plan and under the section. AR-21: three tiers beside and below the stair fragments | Tread 280, riser 173 on AR-22 [AR-2-F18], [AR-1-F28] |
| AR | specifications AR-16 33, AR-18 11, AR-20 16 (counts; AR-20 not looked at) | 1:50: segment tier, overall tier below, height on the right (observed on AR-16, AR-18) | `W x hH` size string [AR-2-F20] |
| AR | glazed systems AR-19 67 | Overall row lowest, sub-chain above, height chain at the right | [AR-1-F29] |
| AR | facade layouts AR-24 246, AR-25 79 | Module chain, joints | Joint `8` as its own small dimension [AR-2-F19], [AR-1-F30] |
| BK | plans BK-02 159, BK-03 190, BK-14 about 290, BK-15 128, BK-16 123, BK-17 100 | Yes | Section 3 [BK-1-F24], [BK-2-F18], [BK-2-F23] |
| BK | sections and elevations BK-18 52, BK-19 44, BK-20 126 | Vertical chains next to level marks (BK-18, BK-20); BK-19 overall and module strings plus vertical heights | [BK-2-F30], [BK-1-F33] |
| BK | stair BK-34 161, BK-36 64 (count only) | BK-34: every tread and riser as its own dimension | [BK-2-F31], [BK-2-F23] |
| BK | 1:10 details: BK-04..BK-32 and BK-38 (BK-35 and BK-37 also carry the AutoCAD styles M1_100 and M1_10 in the DWG scan) | Yes, drawn in AutoCAD: manual DIMENSION entities, typed level attributes | The study read no Revit equivalent. BK-2-F66: in Revit they would have to be drafting views. The BIM requirement asks for model-based annotation [BK-2-F66], [BK-1-F73], [REQ-F02] |
| GP, TS | GP-2 60, TS-CD-3 16, TS-CD-4 131 + 17 arc, TS-L-5 211, TS-L-6 16 | Grid chains, element edges | Metres, section 4 [GP-GEN-F18] |
| GP, TS | GP-1, DOP-01 | None | [GP-GEN-F22] |
| UKT, LKT | profiles UKT-3 37, UKT-4 17, LKT-3 20, LKT-4 13, LKT-5 64 | Yes | Section 4 [UKT-LKT-F67] |
| UKT, LKT | 1:500 plans UKT-2, LKT-2 | None | Node tags and pipe labels only [UKT-LKT-F08] |
| UKT, LKT | detail sheets UKT-5..7, LKT-6..8 | Plain millimetre integers in the PDF; the DWG scan counts 0 DIMENSION entities on all six | Not Revit dimensions in the export; do not copy as dimensions [UKT-LKT-F20], dxfscan |
| UK, AVK-K, SM | UK-7 7, SM 2-AU 2, SM 4 one (PDF only) | Rare | Only placing an item from a grid or equipment edge [AVK-K-UK-SM-F16] |
| AVK-V | V-1..V-8 | None. Note 6 on V-2..V-7: `Rasējumu nedrīkst mērīt, tikai lasīt dotos izmērus` | Do not add; sizes by tag, heights by spot [AVK-V-F39], [AVK-V-F40] |
| AVK-A | all 6 sheets | None | Ask before dimensioning [AVK-A-F07], [AVK-A-F44] |
| EL | 35 dimensions, all on EL-02 (1), EL-03 (9), EL-09 (6), EL-10 (5), EL-12 (14); all other EL sheets none | Lightning mesh, one rail chain, one tray-to-wall offset, tower heights and protection angles | [EL-F17], [EL-F22], [EL-F23], [EL-F25], [EL-X01] |
| ELT, EST | ELT-02 12, EST-3 2 | Trench sections only (ELT-02) | [ELT-UATS-EST-F26], [ELT-UATS-EST-F34] |
| UATS, ESS | all sheets | None | Position by grids, room tags, device tags [ELT-UATS-EST-F34], [ESS-F22] |

The AVK-A and AVK-V explanatory notes say sizes not shown on the drawings may be taken by scale, except pipe diameters, and
(AVK-A) that equipment placement dimensions are confirmed on site [AVK-A-F08], [AVK-V-F41]. The notes do not give this as the
reason for leaving dimensions out: that link is an inference. No such note was examined for ESS, UATS or UKT.
AVK-V note 6 on V-2..V-7 says drawings must not be measured [AVK-V-F40]; AR note 6 says the stated dimensions may be read but not
scaled [AR-1-F81]. The project text pulls both ways: do not resolve it.

## 2. Rules for every discipline

| Rule | Evidence |
|---|---|
| Native Revit dimensions and spot elevations that reference model elements. Annotations must be parameter-linked to model elements, so a typed value or a dimension built from detail lines cannot satisfy the client (inference from the requirement) | [REQ-F02], [UKT-LKT-F74], [AVK-K-UK-SM-F49] |
| Text above the dimension line, aligned with it, not boxed, regular weight, black on AR-05 and the GP and TS sheets (997 of 1023 spans on AR-05; the AR-10 level text is grey 808080). Oblique 45 degree ticks at both ends on linear dimensions, no arrowheads. Radial dimensions on TS-CD-4 do show an arrowhead | [AR-1-F19], [AR-1-F32], [AR-2-F13], [AR-2-F24], [BK-2-F21], [GP-GEN-F13], [GP-GEN-F19] |
| Horizontal text reads left to right, vertical text bottom to top, never upside down. On a slanted line the text follows it | [AR-1-F32], [BK-1-F32], [GP-GEN-F17], [EL-F20] |
| Revit-origin dimensions show real geometry values, not rounded to 5 or 10: 733, 367, 2868 (AR), 1559.51 in the DWG shown as 1560 (EL). Chains then do not always sum to round totals. (The AutoCAD detail dimensions AR-28..42 are mostly multiples of 5: 162 of 197) | [AR-1-F21], [EL-X02], [AR-2-F22] |
| Observed: a string and its overall agree arithmetically: 66400 = 15350+7850+700+36700+5800, 28300 = 7100+10600+4400+6200 (BK-15, BK-17, BK-19 and GP-2). Check that your strings still sum | [BK-1-F27], [GP-GEN-F14] |
| A value narrower than its text (150, 200, 20, 110, 8) has its text dragged off the line to a short slanted leader. `move_dim_text.cs` is the Revit equivalent, the leader setting on the type is not read | [AR-1-X03], [AR-2-F08], [UKT-LKT-F15] |
| Allowed text override: a template that keeps the measured value: `18x130=<>` printed `18x130=3268`, `6x150=<>`, `0-<>` printed `0-50`, `min.250` above the value. Never type a different number | [BK-1-F23], [BK-2-F32], [ELT-UATS-EST-F26] |
| Do not type an override that differs from the measured value, and delete zero-length segments before issue | [AVK-K-UK-SM-F59], [AVK-K-UK-SM-F60] |
| Repeated equal spacings (advice: one form per view): either one chain with every spacing as its own dimension (11 x `200` on BK-06, 103 x `0.60` on TS-L-5 with the texts alternated on two rows) or a `n x step = total` template | [BK-2-F32], [GP-GEN-X02] |
| Export PDF and DWG from the same model state: SM 4 and SM 5 differ between the two | [AVK-K-UK-SM-F61], [AVK-K-UK-SM-X03] |

Unit and number format by series:

| Series | Unit and format | Example | Evidence |
|---|---|---|---|
| AR, BK, EL, UK, SM, AVK-K | Millimetres, integer, no unit, no separator | `66400`, `15350` | [AR-1-F21], [BK-2-F20], [EL-F19], [AVK-K-UK-SM-F18] |
| GP, TS site plans | Metres, 2 decimals always, point, no unit | `15.35`, `0.70`, `66.40`, `6.00` | [GP-GEN-F12] |
| UKT, LKT profiles | Metres, 2 decimals, point, suffix ` m` | `10.64 m`, `0.36 m` | [UKT-LKT-F12] |
| UKT, LKT details (B, M sheets) | Millimetres, integer. Note `Visi izmēri milimetros.` on UKT-5, UKT-6, LKT-7 | `400`, `1390` | [UKT-LKT-F20] |
| ELT-02 plans | Metres, 2 decimals, no unit, as text | `L=22.98`, `L=233.00(kopā)` | [ELT-UATS-EST-F30] |

Wording of the unit note per series, copied from the sheets:

| Series | Note | Evidence |
|---|---|---|
| AR | `1. Projekta AR daļā visi izmēri doti milimetros, augstuma atzīmes metros.` and `6. Norādītos mērus drīkst lasīt, bet nedrīkst pārmērīt.` | [AR-1-F81] |
| UK, AVK-K | `Projekta augstuma atzīmes dotas metros, izmēri plānos - milimetros;` | [AVK-K-UK-SM-F23], [AVK-K-UK-SM-F33] |
| GP, TS | `Visi izmeri noradīti metros` and `Rasejumus nemerit!` (as extracted, diacritics partly lost) | [GP-GEN-F32] |
| UKT, LKT profiles | `Dotas absolūtās augstuma atzīmes;` and `* atzīme precizējama;` | [UKT-LKT-F24], [UKT-LKT-F25] |

## 3. Chains, tiers and offsets

Order outward from the building, nearest tier first (matches `architectural.md`: one tier per call).

| View | Tier order, nearest the object first | Pitch on paper | Evidence |
|---|---|---|---|
| AR plan 1:100, AR-04 top | clear spans and wall thicknesses in one continuous string inside the wall, then opening and wall-segment string, then grid chain, then overall `66400` | model offsets +2300, +2800, +3200 = 5 mm then 4 mm; left side 4 mm then 3 mm | [AR-2-F06], [AR-2-F07], [AR-2-X06] |
| AR plan, AR-04 bottom | grid chain, then overall, 2 mm apart (model -31200, -31400) | 2 mm | [AR-2-X06] |
| AR plan, AR-03 and AR-05 | overall and grid chain above and below, same two tiers; vertical chain on the left, overall outermost | 4.7 to 4.9 mm; vertical tiers on the AR-05 right 3.8 mm (approximate, medium confidence) | [AR-1-F22], [AR-1-X08] |
| BK-15 plan 1:100 (top edge) | opening or panel string nearest the building (top only), then grid bays, then overall outermost. BK-17 and BK-19 only overall and bays. BK-02 has a different order: overall, grid, wall-end offsets, clear spans | 5.4 to 5.9 mm, measured on BK-15 | [BK-1-F26], [BK-2-F27], [BK-2-X06] |
| BK 1:10 section | thickness chains beside the level marks, hand moved | about 6 mm | [BK-1-F25] |
| GP and TS plans | grid segments on the inner line, overall on the line nearest the grid bubbles | not measured | [GP-GEN-F14] |
| UKT, LKT profile | crossing offsets on a short chain directly above the band table, pipe length per run in the last band row. No overall | not measured | [UKT-LKT-F16] |

- The grid chain and overall repeat on the opposite side of the plan on AR-04 and BK-15, BK-17, BK-19 (top and bottom, left and right), and
  `66400` is on both the top and bottom chain of BK-02 and BK-16, but BK-14 carries `66400` on the bottom only, and AR-03 carries the
  vertical chain on the left only. Repeating is not a fixed rule [AR-2-F06], [AR-2-F07], [BK-1-F27], [BK-2-X06], [AR-1-X08].
- GP-2 has top, bottom and east grid chains with different overalls (`66.40` top, `75.02` bottom, `37.47` east); TS-CD-3/4 and
  TS-L-5/6 repeat only the bottom and east chains. Nothing on the west [GP-GEN-F14].
- Model offset of a tier = paper pitch x view scale denominator (5 mm at 1:100 = 500 mm). This is only the conversion: the
  pitch comes from a hand-made string in the model (SKILL.md step 2). Never invent spacing from this table.
- Type per sheet is not uniform on AR (AR-04 mixes `IZMERI` and `Diagonal - 2.5mm Arial`): see `kcd-dim-types.md`.

## 4. Per discipline

### AR (architecture)

- **Plan, inside rooms (observed on AR-04, AR-05):** clear width between finished partition faces with the partition thicknesses in the same string:
  `200 | 2900 | 150`. A centred door gives `925 | 1050 | 925` on the corridor wall (door centred in a 2900 room). Room depth `4350` vertical [AR-1-F24], [AR-2-F08].
  This extends the room chain of `revit-room-dimension-chains`: that skill places only the clear value.
- **Plan, facade side (observed on AR-05):** pier and window width alternate, `4310, 1000, 2050, 1000, 2050`. The window tag sits between the string and the wall [AR-1-F23].
- **Roof and terrace zones:** two-tier strings ending on grid lines or parapet faces: `6512 | 8838`, `4482 | 10868` [AR-1-F25].
- **Sections (observed on AR-07):** grid chain and overall below the ground line (`15350, 7850, 700` and `66400`), local clear heights `2700, 2500, 400, 600`, stair `3100, 3120, 330` [AR-1-F26]. The tower sheet AR-10 does carry storey heights: `3050` x4, `2590`, `1100` handrail, tread `260`, riser `191` [AR-2-F17].
- **Elevations:** one overall length between the outer grid bubbles (`28300` on AR-09, `66400` on AR-08), everything else is a level mark [AR-1-F27], [AR-2-F21].
- **Stairs (observed on AR-22):** one string under each plan and the section, `3400 | 1000 | 1700 | 1000 | 7350`; tread `280`, riser `173`. AR-21 instead has small offsets `20 | 110 | 20` with a leader, flight widths and an overall in three tiers [AR-2-F18], [AR-1-F28].
- **Specification sheets at 1:50 (observed on AR-16, AR-18):** segment tier, then overall tier below, one height on the right. Size string `1500 x h1700` [AR-2-F20].
- **Glazed systems:** overall row lowest, sub-chain above, height chain at the right, marking bands `100`, `950`, `350` as small verticals [AR-1-F29].
- **Facade panel layouts:** panels `2500`, vertical module `432, 8, 596, 8, 596 ...`, each joint `8` on its own with a leader [AR-1-F30], [AR-2-F19].
- **1:10 build-ups (AutoCAD):** layer thickness chain beside the drawing, overall below, `100|50|50|150` over `300` [AR-1-F31].
- Not dimensioned on AR-05, AR-07, AR-09: storey heights (levels are used), head heights, room areas (tagged), radius and angle. Exceptions seen: AR-10 storey heights, door heights on AR-17, one diameter dimension on AR-43. Sill heights are level marks (`+0.800` beside the windows on AR-09 E-A) [AR-1-F34], [AR-2-F17].

### BK (structure)

- **Plans:** overall outermost, grid bays `15350 | 7850 | 700 | 36700 | 5800`, then openings or panel modules. BK-02 top: `66400` / grid / `550 350` wall-end offsets / clear spans `15275`, `3800`, `1975` [BK-2-F27], [BK-1-F26].
- **BK-14:** every wall segment and opening along each exterior wall, lintel lengths as small chains `720 1040 790 1700 950` [BK-2-F28].
- **Hollow-core plan BK-16:** each panel its own `1200` (77 times), remainders `775`, `580`, `1385` [BK-2-F29].
- **Stairs:** BK-34: every tread `280` (x42) and riser `180` (x25) as its own dimension [BK-2-F31]. BK-33: treads `280` repeated with end values `380` and `100`, risers `175` with `375` at the ends; steel stringer on BK-35 `18x130=3268` [BK-1-F31].
- **Sections and elevations (observed on BK-20, BK-18):** vertical chains for storey height `3090`, slab thickness `230` (between `+3.090` and `+3.320`), sill `990`, door `2100`, aligned with the level marks. A second horizontal tier of panel-group totals (`4075, 4000, 13645, 17255`) [BK-2-F30], [BK-2-F40].
- **Foundations (AutoCAD 1:10, observed on BK-04, BK-05):** right chain `100 | 100 | 600 | 600 | 300 | 50 | 100` with a `1600` overall beside it (BK-04; the seven segments sum to 1850, so `1600` is not the sum of that chain: BK-05 lists it as one piece of a second tier `100 | 1600 | 150`); footing `450 | 300 | 450` above, `500 | 700` and `1200` below. On BK-04 every vertical dimension line aligns with a level mark [BK-2-F33], [BK-1-F28].
- **Slab joints:** thickness and bearing, not absolute positions: `220`, `190`, `10`, `20`, `250 = 200 + 50` [BK-1-F29].
- On the BK-19 elevations openings are almost never dimensioned; one exception: `1015` and `2390` above a window on the axis-6 elevation (medium confidence, read from the page image) [BK-1-F33].
- Text sizes of the Revit-origin sheets differ by sheet under one type name: `kcd-dim-types.md`.

### GP, TS (site plans)

- Metres, 2 decimals, one linear/arc-length type (name inferred from the DWG style) plus a radial type with prefix `R`
  (`R3.00`; radial and arc-length are out of scope for this skill) [GP-GEN-F12], [GP-GEN-F19], [GP-GEN-F48].
- Grid chains plus single segments between object edges: parking bay `2.50`, depth `5.50` or `6.00`, overall `22.50`, kerb offsets `6.28`, `11.36`, `6.10` [GP-GEN-F16], [GP-GEN-X06].
- Building outline positioned by the grid chains and segment strings along its edges [GP-GEN-F16].
- Corner coordinates on TS-CD-4: two lines `X 195165.32` over `Y 660036.30`, X is northing, Y is easting (LKS-92), a thin leader to the point [GP-GEN-F21].
- Dimensions in the sheet DWGs are axis-aligned; the "Koordinatas" DWGs hold the same dimensions rotated into the LKS-92 orientation (dimension lines at about 49 and 139 degrees) (medium confidence) [GP-GEN-F20].

### UKT, LKT (external water and sewer networks)

- Profile sheets: crossing-utility offsets as short chains above the band table, anchored at a shaft (observed on UKT-4: the left chain starts at the left shaft, the right chain ends at the right shaft). The stretch between may stay undimensioned: UKT-4 leaves 8.11 m of 29.16 m [UKT-LKT-F16], [UKT-LKT-F17].
- Pipe length per run, node to node, in the last band row between the vertical node lines, with ticks on the node lines. No cumulative overall dimension: total lengths only in the UKT-1 or LKT-1 pipe-length summary (UKT-1: OD63 116.7 m, OD110 50.7 m, OD200 48.8 m, DN200 3.4 m) [UKT-LKT-F16], [UKT-LKT-F47].
- Short segments get the text dragged beside the line: on UKT-4 `0.36 m` and `0.20 m` have short slanted leaders; LKT-5 has stacked `0.15 m`, `0.15 m`, `0.20 m` pushed to leaders. No size threshold was tested [UKT-LKT-F15], [UKT-LKT-F86].
- On the profile sheets no depth dimension runs from ground to pipe: burial depth is given by levels `z.a. ` and `t. `. Diameters are text (`d1000mm`, `d1500 mm`; pipes `OD 250 mm,` in the bands) [UKT-LKT-F19], [UKT-LKT-F79].
- The vertical node lines and band rows are Revit detail lines, crossings are detail circles [UKT-LKT-F71]. Which references the length dimensions use was not read: ask for one hand-made example and run `read_dim_refs.cs`.
- Vertical depth dimensions are used for roof-drain branches and shallow crossings: `1.14 m`, `1.00 m`, `0.99 m` on LKT-3, `0.70 m` on LKT-5 (medium confidence) [UKT-LKT-F18].

### UK, AVK-K, SM (internal water, drainage, cooling)

- No chains and no pipe lengths. UK-7: each of the four vent outlets has one or two single-segment dimensions from a grid to the outlet centre (for example `20240` from grid 4, `2227` from grid B). SM 2-AU: heat-pump edge to grid 5 (`7064`) and to grid E (`1975`) [AVK-K-UK-SM-F19], [AVK-K-UK-SM-F20].
- Pipe size by tag: `Ū1 Ø 25 mm`, `T3 Ø 20 mm`, `Ū2 DN 50 mm`; sewer `Ø 110` over `2 ‰` [AVK-K-UK-SM-F26], [AVK-K-UK-SM-F28].

### AVK-V, AVK-A, ESS, UATS, ELT-01/03/04, EST

- No dimensions (section 1). Add one only when the user asks, and only the item named [AVK-V-F39], [AVK-A-F07], [ESS-F22], [ELT-UATS-EST-F34].
- AVK-A pipe size is a tag `d<OD>x<wall>` (`d35x1.5 (Fe)`), loop spacing is in the callout `CC = 200`, slope is note 2 `2mm/m` [AVK-A-F13], [AVK-A-F14], [AVK-A-F15].

### EL (electrical)

- Lightning mesh (EL-09, EL-10): single dimensions between roof-conductor lines, no chains (`15000`, `14870`, `15520`, `8840`, `11760`); EL-03: one 9-segment chain over the light-rail rows, about 5 m c/c, no overall; EL-02: one tray-to-wall offset `545`; EL-12 tower views: heights `18000`, `3000`, `5675` and a horizontal `500` on ZA-6 [EL-F22], [EL-F23], [EL-X01], [EL-F25].
- Protection angles use angular dimensions in integer degrees with the degree sign: `74°`, `70°`, `76°`, `50°`
  (angular dimensions are out of scope for this skill) [EL-F25].
- Tray data is carried by the tag `L=2750; H=-550`, not by dimensions [EL-F17], [EL-F29].

### ELT-02 trench cross-sections

- Vertical chain at the left: outer overall = ground level minus crossing-service level (`1080` = 104.05 - 102.97), inner pair `800` cover plus remainder (`280`); section 4 uses `710 + 250`. Text rotated 90 degrees, no unit, `min.250` override above the measured value for minimum clearances [ELT-UATS-EST-F26], [ELT-UATS-EST-F27].
- Plan: no dimension strings. Node coordinates `X=195190.15` over `Y=660072.68`, run lengths `L=22.98` [ELT-UATS-EST-F30].

## 5. Level marks, depth marks, DN and slope

| Series | Level mark | Evidence |
|---|---|---|
| AR sections, elevations | Spot elevation, metres, 3 decimals, point, always signed: `+0.000`, `+2.500`, `-0.100`. Flag at the left of a short line, value above, 2.0 mm text. Zero mark `±0.000` appears in the plan legend and notes. On AR-05 plan levels are text, not spot elevations (`+3.450` boxed, roof `uz atz. +3.520`) | [AR-1-F35], [AR-1-F36], [AR-1-F38], [AR-2-F23] |
| BK Revit sections, elevations | `+0.000` signed, 3 decimals, point, text the same size as the dimensions. Plans: filled triangle then unsigned value `▼2.500` | [BK-1-F37], [BK-2-F36], [BK-2-F37] |
| BK AutoCAD details | Decimal comma `±0,000`, `3,330`. Not reproducible as Revit dimensions | [BK-1-F35], [BK-2-F35] |
| UKT, LKT profiles | Absolute (LAS-2000,5), `000.00`, point, no sign, no unit, in three classes: `z.a. 104.03` ground or cover top; `t. 102.09` pipe invert; bare `101.62` for shaft bottom, crossing-utility levels, all UKT-3 pipe levels and, in a few sections, the cover top (counts z.a. / t. / bare: UKT-3 18/0/46, UKT-4 6/12/8, LKT-3 19/37/19). `*` after the value flags `* atzīme precizējama;`. Slope `N.NN%` with a flow arrow | [UKT-LKT-F21], [UKT-LKT-F24], [UKT-LKT-F25], [UKT-LKT-F26] |
| GP, TS | Absolute `ddd.dd`, no sign, no unit, no prefix: `104.20`. Proposed paving red, lawn green. Slope percent one decimal `2.2%`, `12.1%` on a filled arrow downhill | [GP-GEN-F24], [GP-GEN-F25], [GP-GEN-F26] |
| ELT, EST | Absolute `nnn.nn`; prefix `c.a.` (no space) on plans, `kont.a.` for contours, `z.a. ` and `c.a. ` in sections; open V arrowhead on section leaders | [ELT-UATS-EST-F23], [ELT-UATS-EST-F25] |
| AVK-V | Spot elevation, whole millimetres, 4 digits, no sign, no unit, absolute from `±0.00` = 1st floor. Round ducts to the axis, rectangular ducts to the bottom (note 2). Sections B and C of V-4 and the isometrics only, none on plans. Level heads `± 0.00 1. STĀVS` over `0`, `+3.45 2. STĀVS` over `3450` | [AVK-V-F44], [AVK-V-F45], [AVK-V-F46], [AVK-V-F47], [AVK-V-F42] |
| SM | Spot elevation `Target Filled`, millimetres, no unit, minus for negative, relative to the 1st floor: `554`, `1356`, `-680` | [AVK-K-UK-SM-F21] |
| UK, AVK-K | UK axonometrics: metres, 2 decimals, no sign (`3.05`). UK-8 sewer inverts `t. -0,86` (decimal comma) and `+102,67 m LAS`. AVK-K 4 `+3.060 m` | [AVK-K-UK-SM-F23], [AVK-K-UK-SM-F24], [AVK-K-UK-SM-F25] |
| AVK-A | Free red text `+2.780 m`, with two leaders to supply and return, pipe centre level, plan 2 and isometric 6 only. Object type in Revit unknown | [AVK-A-F09], [AVK-A-F10], [AVK-A-F49] |
| EL, ESS | No level marks. Heights as text: `H=2570`, `h=2,5m` | [EL-F26], [ESS-F21] |

- Datum: relative `±0.000` is the 1st-floor finished floor (AR notes: `+104.200`; BK-03, BK-17, BK-19: `104,200 LAS`; BK-01: `104.20`; GP-2 and TS sheets: `+104.20`, GP-1: `104.20`). AR-01 and DOP-01 say `104.0`: the project is not consistent, unresolved [AR-1-F84], [BK-1-F40], [GP-GEN-F60], [REQ-F52].
- In the text spans of the AR (114) and BK (169) drawings every level mark has a dot and none a comma [REQ-X05]. The comma marks of the BK AutoCAD details are PDF annotations, not text [BK-1-F34]. The project itself mixes comma and point (BK-24, UK-5, UK-8) [BK-2-X02], [AVK-K-UK-SM-F66]: one separator per sheet is advice, not an observed convention.
- Keep the level notation of a series. Do not convert one into another: AVK-A `+2.780 m` versus `+3.45` in the specification [AVK-A-F11].
- Element top and bottom marks `12_Elementa AU atzime`, `13_Elementa AP atzime` in the IFC property sets are measured from the relative zero level (examples in the requirement text: `2,750`, `-0,250`) [REQ-F28].

DN and slope presentation (tags, not dimensions):

| Item | Presentation | Evidence |
|---|---|---|
| UKT, LKT pipe, 1:500 plans | `OD250,  PP`, `OD110,  PE100-RC` (two spaces after the comma), `DN200,  kaļamais ķets`. On the profiles the spelling varies: `OD 250 mm,` in the bands, `OD110mm` in other labels, shaft `d1500 mm` or `d1500mm` | [UKT-LKT-F31], [UKT-LKT-F79] |
| UKT, LKT slope | Spot slope `N.NN%`, italic 2.0 mm, rotated along steep segments | [UKT-LKT-F26] |
| UK water, sewer | `Ū1 Ø 25 mm`, `Ū2 DN 50 mm`; sewer `Ø 110` over `2 ‰` | [AVK-K-UK-SM-F26], [AVK-K-UK-SM-F28] |
| SM | `H1-1` over `DN65 mm` | [AVK-K-UK-SM-F29] |
| AVK-A | `d35x1.5 (Fe)`, slope note `2mm/m`, no slope marks | [AVK-A-F13], [AVK-A-F14] |
| AR roof | `4,0%`, `2.5%`, `2.7%` beside an open-V arrow | [AR-1-F40], [AR-2-F28] |

## 6. Defects seen in the issued sheets: avoid

| Defect | Where | Evidence |
|---|---|---|
| Two texts overprinted: `30300`, `1050150`, `250600`, `0483` (a 0.11 mm segment next to 483) | BK-35, BK-20, BK-14, UK-7 | [BK-1-F70], [BK-2-F77], [AVK-K-UK-SM-F59] |
| Typed override `7 735` over a measured 7811.7 | UK-7 | [AVK-K-UK-SM-F60] |
| Dimension text over hatch or tags | BK-02, BK-16 | [BK-2-F77] |
| Mixed decimal comma and point on one sheet (UK-5, UK-8, BK-24, AR-04 slopes), mixed `+`/no sign on one sheet (BK-37, AR-06 `uz atz. +6.970` next to `uz atz 7.650`) | as listed | [AVK-K-UK-SM-F66], [BK-2-X02], [AR-2-F28], [AR-2-F72], [BK-1-F36] |
| Size jump inside one sheet from mixing `IZMERI` and `Diagonal - 2.5mm Arial` | AR-04 | [AR-2-X07] |
| Sheet and DWG disagree: SM 4 and SM 5 spot elevations (2650 only in the DWG); AR-07 and AR-23 DWG text not on the PDF (cause unknown); near-duplicate levels `+6.890` and `+6.885` on AR-09 | SM 4, SM 5, AR-07, AR-23, AR-09 | [AVK-K-UK-SM-F61], [AVK-K-UK-SM-X03], [AR-1-F89] |

## 7. Open points and what was not examined

- **Spot type to prefix mapping in UKT** is inferred and does not close, and `Linear Dimension Style` has no match in any
  export: both in `kcd-dim-types.md`. Resolve with `read_dim_type.cs` on each type and one hand-made example [UKT-LKT-F28], [UKT-LKT-F68], [UKT-LKT-F69].
- **Revit parameter values** (tick, extension, gap, units, leader on moved text) were not read for any model; the figures in `kcd-dim-types.md` are derived from the exports.
- **Not examined:** every Revit model (none was opened; UKT facts are task-provided);
  EL pages other than EL-04, 06, 09, 11, 12, 14, 15 as images; LKT-7, LKT-8 as images (UKT-LKT group list); BA, MS-TS, DOP-03, SA, UPP, VD documents for annotation;
  stroke weights on GP cyan boundaries; the requirement documents specify no sheet size, scale, font, text height, dimension style or title block [REQ-F79].
