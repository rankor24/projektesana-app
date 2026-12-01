# KCD BP dimension and spot types: what each one needs

Read `SKILL.md` first. **Observed on KCD BP exports** (DWG dimstyle records and DIMBLOCK text heights, PDF fonts),
none of it live-proven in Revit by this study. No Revit model was read; UKT type facts marked "task-provided" came from the
task text of the earlier study and were not re-verified.
Finding ids in brackets point to the study notes. "Own read" means a DIMBLOCK or dimstyle read made with ezdxf on the DXF files
while writing this file (reproduced during the audit for AR-03/04/05, BK-02..36, UKT-3, EL-12, ELT-02).

## The one rule that matters: the type name does not identify the type

The same Revit type name carries a different size, font or unit format in different discipline models.
Never pick a type by name across models. In the target model run `list_dim_types.cs`, then `read_dim_type.cs` on the
candidate, and compare with the tables below. Never invent a type (SKILL.md step 2): if none fits, tell the user and
create one with `make_dim_type.cs` only on their word.

| Name | Settings seen under that one name | Where |
|---|---|---|
| `Diagonal - 2.5mm Arial` | 2.5 mm Arial, mm, 0 decimals | AR-03/04/06, UK-7, SM 2-AU |
| `Diagonal - 2.5mm Arial` | 2.5 mm Arial Narrow, mm | BK-15, 16, 17, 19, 20 |
| `Diagonal - 2.5mm Arial` | 2.0 mm Arial Narrow, mm | BK-02, 03, 14, 18, 34, 36 |
| `Diagonal - 2.5mm Arial` | 2.5 mm Arial, metres, 2 decimals, suffix ` m` | UKT-3/4, LKT-3/4/5 |
| `1-100_2mm_Transparent` | 1.5 mm | AR, EL |
| `1-100_2mm_Transparent` | 2.0 mm (BK-36), 1.8 mm (ELT-02 sections) | BK, ELT |
| `AB_attalumi` | witness-line extension 0.5 mm (UKT) or 2.4 mm (LKT) | UKT, LKT [UKT-LKT-F14] |

Finding a name in a model is not proof of a KCD standard. Evidence: own DIMBLOCK read of 31 DXF files, `dxfscan` dimstyle
records, [BK-1-F65], [BK-2-F24], [UKT-LKT-F14].

## Reading a text size correctly

| Source | Rule | Evidence |
|---|---|---|
| DWG DIMBLOCK MTEXT height x viewport scale | The real paper text size. 250 at 0.01 = 2.5 mm, 100 at 0.02 = 2.0 mm, 125 at 0.02 = 2.5 mm | own read; [AVK-K-UK-SM-F17], [GP-GEN-F72] |
| DWG header `dimtxt` x viewport scale | Reads about 0.6 to 2.3 percent above the DIMBLOCK height: x1.0058 for Arial Unicode MS (150.88 for 150), x1.0203 for Arial (255.06 for 250), x1.0234 for Arial Narrow (204.69 for 200). A type built from the header would be about 0.05 mm too large, not wrong [GP-GEN-F72]. The round DIMBLOCK heights (150, 200, 250) are the likelier Revit text sizes; the Revit parameter itself was not read | own read of dimstyle vs DIMBLOCK on AR-04, AR-05, BK-02, BK-16, UKT-3; [GP-GEN-F72] |
| PDF font em | Text size = em / 1.41 for Arial, Arial Unicode MS and Arial Narrow, within 0.05 mm. 2.82 em = 2.0, 3.53 = 2.5, 2.12 = 1.5, 2.47 = 1.8 | [EL-F44], [AR-2-F15], [BK-2-X01] |
| PDF font em, ISOCPEUR | em / 1.55 to 1.6 | [AVK-K-UK-SM-F43], [AVK-V-F12] |
| PDF font em, 2.2 mm width 0.9 spot style | em 2.84 = 2.2 mm (factor 1.29). Read the type, not the 0.71 rule | [UKT-LKT-F59] |
| Text size across view scales | Constant on paper in the export: AR `IZMERI` dimtxt 201.2 / 100.6 / 40.2 at 1:100 / 1:50 / 1:20, BK-34 102.3 / 40.9 / 20.5 at 1:50 / 1:20 / 1:10 (per-scale style copies), GP 2.0 mm at 1:500 / 1:250 / 1:200. Whether one Revit type serves all scales was not read | [AR-1-F18], [BK-2-F25], [GP-GEN-F11] |

[BK-1-F18], [BK-1-F65], [BK-2-F23], [BK-2-X01] give BK text as 2.05 and 2.56 mm from the header. The exported DIMBLOCK
heights are 200 (BK-02, 03, 14, 18, 36) and 250 (BK-15, 16, 17, 19, 20), so 2.0 and 2.5 mm; BK-34 is 100/40/20 at
0.02/0.05/0.1 (own read). Both readings sit within the PDF rule's 0.05 mm tolerance, so the PDF cannot decide.

## Linear types: values to set

Paper mm. Tick, offset, extension and gap are export-derived: header value x 304.8 x viewport scale (checked against
exported blocks for the UK-7 type only, [AVK-K-UK-SM-F17]). The Revit parameter that holds each one is not read;
`read_dim_type.cs` prints the real parameter names. All types: oblique 45 degree tick at both ends, text above the
line and aligned with it, black, no arrowheads, `<>` as the whole text, no thousands separator.

| Type name | Text | Font | Tick | Offset from element | Extension past line | Gap | Units | Where | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| `Diagonal - 2.5mm Arial` (AR) | 2.5 | Arial | 3.0 | 1.5 | 0 (line ext. 2.4) | 0.5 | mm, 0 dec | AR-03, AR-04 right chain, AR-06 | own read; [AR-1-F20], [AR-2-F14] |
| `Diagonal - 2.5mm Arial` (UK, SM, AVK-V) | 2.5 | Arial | 3.0 | 1.5 | 2.4 | 1.75 | mm, 0 dec | UK-7, SM 2-AU (1:50), AVK-V-3 old DWG | own read; [AVK-K-UK-SM-F17], [AVK-V-F62] |
| `Diagonal - 2.5mm Arial` (BK large) | 2.5 | Arial Narrow | 1.5 | 1.5 | 0 (line ext. 2.4) | 0.5 | mm, 0 dec | BK-16, BK-20 (BK-15, 17, 19 by size only) | own read of dimtab.txt; [BK-2-F24], [BK-1-F65] |
| `Diagonal - 2.5mm Arial` (BK) | 2.0 | Arial Narrow | 1.5 | 0.5 | 0.5 | about 0 | mm, 0 dec | BK-02, 03, 14, 18, 34, 36 | own read; [BK-2-F23] |
| `Diagonal - 2.5mm Arial` (UKT, LKT) | 2.5 | Arial (width factor 1: task-provided, not verified) | 3.0 | 1.5 | 2.4 | 1.75 | m, 2 dec, ` m` | UKT-3/4, LKT-3/4/5 | [UKT-LKT-F11], [UKT-LKT-F12], [UKT-LKT-F13] |
| `Diagonal - 2.5mm Arial` and `... - Line Leader - Inline Text` | 2.5 | Arial | 3.0 | 1.5 | 2.4 | 1.75 | angular, integer degrees | EL-12: 6 and 2 angular dims | own read; [EL-F62], [EL-F25] |
| `IZMERI` | 2.0 | Arial Unicode MS | 1.5 | 0.5 | 1.0 | 0 | mm, 0 dec | AR-02, AR-04 (255 of 351), AR-06 (9), AR-21..23 stairs at 1:50, AR-43 at 1:20; a minority on AR-05, AR-07, AR-10, AR-17, AR-24 | own read; dxfscan; [AR-2-F14], [AR-1-F18] |
| `1-100_2mm_Transparent` | 1.5 | Arial Unicode MS | 1.5 | 0.5 | 1.0 | 0 | mm, 0 dec | AR-05 (majority), AR-07, AR-08, AR-09, AR-10, AR-16..20, AR-24, AR-25, the linear dimensions on EL-02/03/09/10/12 | own read; dxfscan; [AR-1-F15], [EL-F20], [EL-F62] |
| `1-100_2mm_Transparent` (BK-36) | 2.0 | Arial Unicode MS | 1.5 | 0.5 | 1.0 | 0 | mm, 0 dec | BK-36, 13 dims | own read; [BK-2-F23] |
| `1-100_2mm_Transparent` (ELT) | 1.8 | Arial Unicode MS | 1.5 | 0.5 | 1.0 | 0 | mm, 0 dec | ELT-02 trench sections (viewport 0.02) | own read; [ELT-UATS-EST-F28], [ELT-UATS-EST-F29] |
| `AB_attalumi` | 1.8 | Arial italic (DWG text style `Arial_I_1`; the Revit type reads Arial 1.8 mm: task-provided) | 1.5 | 1.5 | 0.5 (UKT) or 2.4 (LKT) | 0.7 | m, 2 dec, ` m` | UKT-3/4 and LKT-3/4/5 crossing offsets | own read; [UKT-LKT-F11], [UKT-LKT-F13], [UKT-LKT-F14] |
| `Arial 2.0mm (0.01m)` (name inferred from DWG style) | 2.0 | Arial Narrow | tick line 1.06 (at 1:500) | not set | fixed-length extension lines of 1 and 2 mm (at 1:500) | 0.33 | m, 2 dec, rounding 0.01, no suffix | GP-2, TS-CD-3/4, TS-L-5/6 | own read; [GP-GEN-F13], [GP-GEN-F42], [GP-GEN-F48] |

Notes on the table:

- The UKT type is metres with suffix ` m` (dimpost `<> m`, dimdec 2, dimlfac 0.001): same name, different units format
  from the AR, BK, UK and EL types. In the UKT DWG both types carry that suffix [UKT-LKT-F12].
- Moved-text copies (`_1`, `_2` in the DWG) mark dimensions whose text was dragged; in the UKT, LKT, AR and GP exports the
  copy differs from its parent only in dimtmove [UKT-LKT-F15], [AR-1-F18], [GP-GEN-F42]. The pairing is not universal
  (on AR-21 `IZMERI` is the moved-text copy), and on BK-34 the copies are per-view-scale styles [AR-1-F18], [BK-2-F23].
  Treat them as export artefacts, not as types to recreate. Use `move_dim_text.cs`.
- One AR sheet can mix types: AR-04 is 344 `IZMERI`-family plus 7 `Diagonal`, AR-05 143 `1-100_2mm_Transparent` plus 18
  `IZMERI` (dxfscan). Advice, not an observed rule: copy the type of the neighbouring hand-made chain.
- Width factor: task-provided for UKT only (Diagonal 1.0, spot types 0.9, not verified). For every other model it is unknown.

## Other dimension-like types

Radial, angular and arc-length rows are for reading only: those kinds are out of scope for this skill (SKILL.md, no snippet).

| Type | Settings | Where | Evidence |
|---|---|---|---|
| `Arrow 2mm Arial` (name inferred) Radial | Prefix `R`, 2 decimals, arrowhead on the leader at the arc, text along the leader (text size not stated in the findings). Arc length uses the linear type, no prefix | TS-CD-4: 14 radial, 17 arc length | [GP-GEN-F13], [GP-GEN-F19] |
| Angular, `Diagonal - 2.5mm Arial` | Integer degrees with `°`, text along the arc | EL-12: 74, 70, 76, 50 | [EL-F25] |
| `Linear Dimension Style` (task-provided, UKT model) | 2.3813 mm, 2 instances. No match in any UKT or LKT export; not verified | UKT model | [UKT-LKT-F69] |
| `LV TOPO 2012` | A style carried in from a survey source (inferred from its name): Tahoma, dimdec 3 overridden to 1 on both EST-3 dimensions, oblique tick, metres. Defined but unused in ESS AS-2 | EST-3 (2 dims) | [ELT-UATS-EST-F32], [ESS-F23] |
| `STANDARD`, `M1_10`, `M1_100` | AutoCAD dimension styles of the 1:10 sheets: `OBLIQUE` (AR) or `ARCHTICK` (BK), text 2.0 mm. Not Revit types | AR-11..AR-15, AR-28..AR-42 (STANDARD); BK-01, 04..13, 21..32, 35, 37, 38 (M1_10, M1_100) | [AR-2-F22], [BK-1-F19], dxfscan |

## Spot elevation and slope types

| Revit type or family | Text | Format | Where | Evidence |
|---|---|---|---|---|
| `Target (Project)` SpotElevation (type names task-provided; text style from the DXF) | 2.2 mm, width 0.9 (DXF style 220 mm, width 0.9) | `000.00`, bare number | UKT-3/4 (LKT-3/4/5 print the same three classes; the LKT model was not read) | [UKT-LKT-F21], [UKT-LKT-F59], [UKT-LKT-F68] |
| `Ab_z.a` SpotElevation (task-provided name) | same | prefix `z.a. ` | ground or cover top | [UKT-LKT-F68] |
| `AB_teknes atz` SpotElevation (task-provided name) | same | prefix `t. ` | pipe inverts (none on UKT-3, whose pipe levels are bare) | [UKT-LKT-F21], [UKT-LKT-F68] |
| `Slope` SpotSlope (task-provided name) | 2.0 mm, Arial italic (DXF style `Arial_I` 200 mm) | `N.NN%` with flow arrow | UKT, LKT profiles | [UKT-LKT-F26], [UKT-LKT-F68] |
| `Spot Elevation - Target Filled` family | 2.4 mm | whole mm, no unit; no sign on AVK-V, minus for negatives on SM | AVK-V sections B and C of V-4 and the isometrics (from `±0.00`), SM sections (from the 1st floor) | [AVK-V-F44], [AVK-V-F66], [AVK-K-UK-SM-F21], [AVK-K-UK-SM-F44] |
| `Spot Elevations - Marqueur de niveau - Intérieur rempl1_100` family (DWG block name) | 2.0 mm (Arial em 2.8) | `+0.000`, flag at the left of a short line, value above | AR sections and elevations | [AR-1-F36], [AR-1-F37] |
| Revit elevation mark, BK | same size as the BK dimensions, em 3.5 to 3.6 | `+0.000`, always signed, ArialNarrow | BK-18, 19, 20, 34, 36 | [BK-1-F37], [BK-2-F36] |
| Plan level, BK | filled triangle before an unsigned value, em 2.5 (BK-14) or 3.5 (BK-16) | `2.500`, `3.100` | beside the element tag | [BK-2-F37] |
| Site spot elevation, GP | 2.0 mm Arial Narrow Italic, red for paving, green for lawn | `ddd.dd` absolute | TS-CD-3 | [GP-GEN-F25], [GP-GEN-F50] |

The mapping of the three UKT spot types to the three prefixes is inferred from the prefixes and counts, not read
[UKT-LKT-F68]. It does not close: UKT-3 and UKT-4 print 24 `z.a. ` and 12 `t. ` labels, the model holds 21 `Ab_z.a`
and 13 `AB_teknes atz` (task-provided, not verified) [UKT-LKT-F21], [UKT-LKT-F28]. The gap may be spot dimensions in
views not on these sheets. Open point.

## Recreating a type (only when the user asks for it)

1. `list_dim_types.cs` with `STYLE` set to the kind (Linear, SpotElevation, and so on) and `read_dim_type.cs` on the nearest type.
2. If its text size, font, italic or width factor differ from the row above, `make_dim_type.cs` with that type as the
   source. It duplicates, so tick mark, extension, gap and units format are inherited: choose the source with the right ones.
3. Re-read the new type with `read_dim_type.cs`. Tick, extension and units are not set by the snippet.
4. Place one dimension with `place_chain.cs` using the new `DIM_TYPE_ID` and compare with the sheets.
