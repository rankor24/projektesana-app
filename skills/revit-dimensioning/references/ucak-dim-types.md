# UCAK MBP dimension and spot types: what each one needs

Read `SKILL.md` first. **Observed on UCAK MBP exports** (DWG dimstyle records and DIMBLOCK text heights, PDF fonts), none of it
live-proven in Revit by this study. No Revit model was read: the type names below are DWG dimstyle names (underscores for spaces),
the Revit names are inferred. Finding ids in brackets point to the verified UCAK findings (id prefix = discipline). "Own read" means
an ezdxf read of the DXF made while writing this file (AR-JB 2-01, AR-EB 2-02, BK-EB 20-01, BK-JB 20-01, SM-JB SM-03).
KCD types: `kcd-dim-types.md`. Where UCAK and KCD agree the row says SAME.

## The one rule that matters: the type name does not identify the type

Same rule as `kcd-dim-types.md`. UCAK names encode size, font, colour and rounding, yet can mislead. Run `list_dim_types.cs`,
then `read_dim_type.cs` on the candidate, and compare with the tables below. `read_dim_type.cs` prints type parameters only:
rounding and suffix sit in the units format, which it may not show (not proven), so also place one dimension and compare its
text with the model value. Never invent a type; `make_dim_type.cs` only on the user's word.

| Name seen | What it really is | Evidence |
|---|---|---|
| `2 mm - Reals - Arial N - BLACK - ROUND 10` | 2.0 mm Arial Narrow, rounding 10 mm, prints grey `2a2a2a` not black | [AR-JB-2-X06], own read |
| `2mm - Arial N - Light gray` | 2.0 mm Arial Narrow, **rounding 5 mm**, gap 0.2 mm, text grey `797979` | [AR-EB-F22], own read |
| `2 mm - Reals - Arial N - BLACK` (EB) | Same geometry, gap about 0.01 mm, text equals measured | [AR-EB-F21], [AR-EB-F23] |
| `BAM - 2_5mm Arial Narrow apaļo līdz 1mm` | **2.0 mm** (dimtxt 20 at 0.1), rounds to 1 mm. The name says 2.5 | [AR-EB-X05] |
| `2_5_Arial_close` | 2.5 mm Arial. EB: rounding 10 mm and ` *`. JB: no rounding, no suffix. Same name, other behaviour | [BK-F07], [BK-F51], own read |
| `Diagonal - 2.5mm Arial` | 2.5 mm Arial on UCAK SM sections, with suffix ` mm`. Same name as KCD types of 2.0 and 2.5 mm Arial Narrow | [GP-SM-F39], [GP-SM-F40], own read |
| `1_8mm` | 1.8 mm only at 1:50 (dimtxt 91.82, DIMBLOCK 90 / 50) | [NET-F51] |

## Reading a text size correctly

| Source | Rule | Evidence |
|---|---|---|
| DWG DIMBLOCK MTEXT height x viewport scale | Real size on paper. 200 at 0.01 = 2.0 mm; 250 at 0.01 = 2.5; 125 at 0.02 = 2.5; 400 at 0.005 = 2.0; 20 at 0.1 = 2.0; 50 at 0.05 = 2.5 | own read; [AR-EB-F35], [BK-F17], [GP-SM-F40] |
| Metre drawings: height x scale in metres | JB BK: 0.25 at 0.01 (INSUNITS 6) = 2.5 mm; GP: 1.25 m at 1:500 = 2.5 mm; SAT-06: 1.0 m at 1:500 = 2.0 mm | [BK-F17], [GP-SM-F14], [NET-F53] |
| Header `dimtxt` | Over-reads as in KCD: 204.686 for 200 (Arial Narrow), 255.065 for 250 (Arial), SM 0.16737 x 304.8 = 51 for 50. Use the round DIMBLOCK value | own read; [AR-JB-1-F28], [GP-SM-F40] |
| Header can **under**-read on AutoCAD styles | `!AR_1-100`: 1.5 x 100 = 150 against DIMBLOCK 250 | [UK-F11] |
| PDF font size | **Not a constant factor. This contradicts the `kcd-dim-types.md` em / 1.41 rule** for Arial Narrow: real 2.0 prints 2.88 mm on AR EB (x1.44), 2.66 horizontal and 2.72 vertical on AR JB (x1.33, x1.36); real 2.5 Arial prints 3.53 (x1.41, as KCD). Read the DIMBLOCK, not the PDF | [AR-EB-F22], [AR-JB-2-F26], [BK-F17] |

DWG units: the AR, SM and EB BK DWGs read here are millimetres (`INSUNITS` 4, `dimscale` 304.8); the EL and UK styles carry
`dimscale` 304.8 too [EL-JB-F24], [UK-F10]. JB BK DWGs are metres
(`INSUNITS` 6, `dimlfac` 1000, `dimscale` 0.3048, `dimtxt` 0.255). GP, TS, SAT-06 and SAT-07 are metres at 1:500 [BK-F19], [GP-SM-F30], [NET-F53].

## Linear types: values to set

Paper mm. Tick, offset, extension, line extension and gap are export-derived: header value x 304.8 x viewport scale. The Revit
parameter behind each is not read: `read_dim_type.cs` prints the real names. All Revit types here: oblique tick at both ends,
text above the line and aligned with it (`dimtad` 1, `dimtih` 0, `dimtoh` 0), `<>` as the whole text, `dimdec` 0.

| Type (DWG name) | Text | Font | Tick | Offset | Extension | Line ext. | Gap | Units, rounding | Where | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| `2mm - Arial N - Light gray` and `_1`, `_2` | 2.0 | Arial Narrow | 2.0 | 2.0 | 2.0 | 1.5 | 0.2 | mm, **rnd 5**, grey `797979` | AR EB plans (2-02 read, 2-01 to 2-04 by the 5 mm rounding finding); the EL EB links. Style on AR-3-01, 4-01, 2-06 and on UK EB not individually read (AR-3-01 and 4-01 text is 2.0 mm per DIMBLOCK) | own read; [AR-EB-F22], [AR-EB-F18], [EL-EB-F24], [AR-EB-F31], [AR-EB-F33] |
| `2 mm - Reals - Arial N - BLACK` | 2.0 | Arial Narrow | 2.0 | 2.0 | 2.0 | 1.5 | about 0.01 | mm, text equals measured | AR EB: 60245, 15668, vertical `8150 1200 8150` | [AR-EB-F21], [AR-EB-F23], [AR-EB-X04] |
| `2 mm - Reals - Arial N - BLACK - ROUND 10` and `_1`, `_2`, `_3` | 2.0 | Arial Narrow (style `Arial Narrow_n` per view) | 2.0 | 2.0 | 2.0 | 1.5 | 0.01 | mm, **rnd 10**, prints `2a2a2a`, line 0.08 | AR JB plans, roof, sections, facades, gallery, window sketches; EL JB DWGs (EL-11 to 13 all 75, EL-2 to 10 link dimensions, EL-15 per dxfscan); UK JB links | own read; [AR-JB-1-F27], [AR-JB-1-F29], [AR-JB-2-F25], [EL-JB-F23], [EL-JB-F24], [UK-F10] |
| `2 mm - Reals - Arial N - BLACK - REAL` | 2.0 | Arial Narrow_1 | 2.0 | 2.0 | 2.0 | 1.5 | 0.01 | mm, 2 decimals, rnd 0.01 | AR JB 4th floor (29); EL JB DWGs (1 on EL-2/3, 2 on EL-9/10, dxfscan) | [AR-JB-1-F29], [AR-JB-1-F30], [UK-F11] |
| `2mm - Arial N - RED` | 2.0 | Arial Narrow | 2.0 | 1.5 | 2.0 | 1.0 | 0.3 | mm, `dimzin` 8 | AR EB AR-2-02 (1); EL-5/6 (2) | own read; [AR-EB-F23], [EL-EB-F25] |
| `2_5_Arial_close` and `_1`, `_2` | 2.5 | Arial | 1.2 | 1.2 | 0 | not set | 0.1 | mm. **EB rnd 10 and ` *`; JB none** | BK EB 20-01, 20-02, 10-04; every BK JB sheet | own read; [BK-F07], [BK-F18], [BK-X01] |
| `2_5_Arial` | 2.5 | Arial_1, width 0.9 | 0.8 | 1.5 | 0.6 | not set | 0 | mm, exact | BK EB 10-01, 10-02, 10-03 (new structure) | own read; [BK-F18], [BK-X02] |
| `2_5mm_Arial` | header 127.5 | Arial_1 | header `dimasz` 0.328 | `dimexo` 0.115 | `dimexe` 0.394 | not set | `dimgap` 0.066 | mm, exact | BK EB 10-04 only (4 dims). Scale of its views not read | [BK-F18], [BK-X02] |
| `2_5_Arial_close_2` | 2.5 (DIMBLOCK 125 at 1:50) | Arial_1 | as `close` on paper (header halved for the 1:50 view) | as `close` | 0 | not set | about 0 | as `close` | BK JB 10-01 (41 of 90), EB 10-04 at 1:50 | [BK-X04] |
| `Normals` | 2.5 (dimtxt 25.069 at 0.1) | NewsGoth Cn TL | 0.8 | 1.5 | 0.6 | not set | 0 | mm | BK EB 20-01 PA1 detail (2) | own read; [BK-F18] |
| `Diagonal - 2.5mm Arial` (UCAK SM) | 2.5 (DIMBLOCK 50 at 0.05) | Arial_2 | 3.0 | 0.005 | 2.4 | 2.4 | 1.75 | mm with suffix ` mm`, override empty | SM-03 (5 JB, 5 EB), SM-04 (3 JB, 2 EB) | own read; [GP-SM-F39], [GP-SM-F40] |

Notes on the table.

- The SM `Diagonal - 2.5mm Arial` row has the same tick 3.0, extension 2.4 and gap 1.75 as the KCD UK and SM row of
  `kcd-dim-types.md`, but **two differences**: offset 0.005 against KCD 1.5, and the ` mm` suffix, which KCD SM does not print
  (KCD `790`, UCAK `790 mm`) [GP-SM-F39].
- UCAK AR types have tick, offset and extension of 2.0 mm each, against 1.5, 0.5 and 1.0 on KCD `IZMERI`: **DIFFERENT**.
  UCAK BK is 2.5 mm Arial, KCD BK was 2.5 or 2.0 mm Arial Narrow: **DIFFERENT** [BK-F57].
- The asterisk and ` mm` are printed with an empty text override, so they come from the type's units format or suffix, not from a
  typed value. That is an inference from `dimpost` `<>` and an empty override; the Revit field was not read [BK-F51], own read.
- Copies `_1`, `_2`, `_3` are export artefacts, as in KCD. AR JB 2-01: base 255, `_3` 205, `_1` 16, `_2` 6 dimensions. Use
  `move_dim_text.cs`, do not recreate them [AR-JB-2-F25].
- Per-scale copies keep the paper size: 1:200 `dimtxt` 409.372, 1:100 204.686, 1:10 20.0 [AR-EB-F35]. Whether one Revit type
  serves all scales was not read.

## Other dimension-like types

Radial, angular, diameter and arc-length rows are for reading only: out of scope for this skill (SKILL.md, no snippet).

| Type | Settings | Where | Evidence |
|---|---|---|---|
| `Diameter - 2_5mm Arial` | 2.5 mm Arial, prefix `ø <>`, `dimasz` 0.984 (3.0 mm), `dimjust` 3 | AR EB AR-2-02 (1), EL-5/6 (3), EB UK-07 (1) | own read; [AR-EB-F23], [EL-EB-F25], [UK-F11] |
| `Angular - 2.5 mm - Arial N - BLACK` | Name only; 1 dimension. Not in the verified findings: read from dxfscan `dim_styles_used` in the audit | AR JB 1st floor insolation sheet | dxfscan |
| `Arrow - 2.0mm Arial Narrow` | Name only; kind not read | AR JB AR-5-01 (2) | dxfscan |
| `CD-MARIS` | AutoCAD. Metres, `dimdec` 2, `dimtxt` 2.5 and `dimasz` 2.0 in header, real text 2.5 mm, filled arrow, colour 172 (prints blue), text style `STANDART` (ARIALN) | GP-02, TS-L-04..11; 108 of the 109 inherited on ELT-2 and SAT-02, 4 of the 5 on UKT-02 | [GP-SM-F14], [GP-SM-F15], [NET-F55], [NET-X03] |
| `LAS-S` | AutoCAD, mm at 1:50. `dimtxt` 125, `dimasz` 100, `dimexo` 100, `dimexe` 50, `dimdle` 50, `dimgap` 75, colour 6 (magenta), `_Oblique`, Arial. Paper: text 2.5, tick 2.0, offset 2.0, extension 1.0, gap 1.5 | SAT-04 (58) | [NET-F50], [NET-F15] |
| `1_8mm` | `dimscale` 304.8, `dimtxt` 91.82, `dimasz` 0.164, `dimexo` 0.082, `dimexe` 0.131, `dimgap` 0.0197, `_Oblique`, Arial_1 width 0.8. Layer `A-ANNO-DIMS`. At 1:50: text 1.8, tick 1.0, offset 0.5, extension 0.8 | SAT-05 (23) | [NET-F51], [NET-F56] |
| `SAT_plāns` | AutoCAD xref style, metres at 1:500. `dimtxt` 1.0, `dimasz` 0.3, `dimexe` 0.3, `dimdle` 0.3, `dimgap` 0.05, `dimdec` 1, `_ArchTick`. Paper: text 2.0, tick 0.6, gap 0.1 | SAT-06, 07 (16 each) | [NET-F53] |
| `Profila_piesaistes`, `profilam` | Civil 3D profile styles. `dimtxt` 1.8 and 1.5, `dimdec` 2 and 1, `dimlfac` 0.1 on the first, text style `bon_PROFILAM` (romlats) | SAT-03 (20 and 18) | [NET-F52] |
| `!AR_1-100` | AutoCAD, UK engineer. `dimscale` 100, `dimtxt` 1.5 (DIMBLOCK 250 = 2.5 mm), `dimasz` 2.0, `dimexo` 1.0, `dimexe` 1.0, `dimgap` 0.5, `_Oblique`, layer `UK_Teksti` | JB UK-07 (3) | [UK-F07], [UK-F11] |
| `R-M-10`, `JOE_style`, `1_50` | Foreign styles of the imported 1:20 details. Not Revit types | AR JB AR-5-04, 5-05, 5-06 | [AR-JB-1-F52] |
| `1-250`, `EFK_500` | UKT profile clearances `0.5`, `0.7` and node detail `240 190 127`. Text height not re-read | UKT (16 and 3) | [NET-F14] |
| `Standard`, `Annotative`, `ISO-25`, `Aec_Stair_M` | Defaults in the AVK DWGs. No dimension uses them | AVK plans, AVK-01 | [AVK-JB-F06], [AVK-EB-F49] |

## Spot elevation, level and slope types

| Revit type or family (DWG block name) | Text | Format | Where | Evidence |
|---|---|---|---|---|
| `Spot Elevations - Apakšā` and `- Augšā` | Arial Narrow, 2.5 mm in the DXF, prints 3.59 | Signed 2 decimals, triangle on a short line with a long dash-dot level line | AR EB AR-3-01, 4-01, 2-04 | [AR-EB-F42], [AR-EB-F85] |
| Plan level text (layer `G-ANNO-DIMS`, MTEXT height 200) | 2.0 mm (font not stated) | Signed 3 decimals, plain text, no flag | AR EB plans | [AR-EB-F43] |
| JB AR spot elevation (triangle) | Arial, prints 2.8 mm (about 2.0 Revit) | Signed 2 decimals. Zero `±0.000` Arial Narrow Bold Italic 2.85 | AR JB sections, facades, roof | [AR-JB-1-F23], [AR-JB-2-F35] |
| `Spot Elevations - EM_Vertical height mark_Bottom` | Arial Italic 2.2 mm, width 0.9 | Signed 3 decimals, no unit | BK JB 40-01 (97 blocks) | [BK-F22], [BK-F52] |
| `Spot Elevations - EM_Height Tag Floor` | Arial Narrow 2.5 mm, boxed | Signed 3 decimals | BK JB 20-01 (21), 20-02 (15), 20-03 (7); EB 10-03 (2) | [BK-F23], [BK-F52] |
| Element level tag | Arial Narrow 2.6 mm em | `▼-0.200 ▲-0.350 (B=150)` JB; two lines EB without B | BK JB 10-01, 20-03; EB 10-02 | [BK-F24] |
| `Spot Elevations - Apaksa` and `- Augsa` (no diacritics in the block name) | Arial Narrow 2.0 mm (MTEXT 200), boxed | Signed 3 decimals | EL EB plans via the AR link; EL JB EL-8 (1 insert). UK plans show boxed marks, block name not read | [EL-EB-F29], [EL-EB-F28], [EL-JB-X02], [UK-F12] |
| `Spot Elevations - Vert_augst_atz_ apaksa` and `augsa` | Arial Narrow, MTEXT 500 on EL-13 | Signed 2 decimals, triangle, underlined | EL EB EL-13 (block name read); EL-12 marks look the same (F30), block name not read | [EL-EB-F29], [EL-EB-F30] |
| `Spot Elevations - W_Spot Elevation - Exterior Filled_Small` | Arial 2.79 mm printed, boxed | `+15.700` on the roof fragments | EL JB EL-11, 12 (11 inserts) | [EL-JB-X02] |
| Level head (layer `A-FLOR-LEVL-OTLN`) | MTEXT 60 = 3.0 mm Arial (prints 4.22) | `JB - 1. STĀVS 0.000` over `0 mm`. EB also `-1.60 Depo grīda` over `-1600 mm` | SM-03, SM-04 | [GP-SM-F42] |
| Roof slope (probably spot slope) | Ebrima Bold, blue `0000ff`, 3.4 to 3.5 mm printed | `N.N%`, one decimal, rotated along the fall | AR JB roof (89 labels) | [AR-JB-1-F25], [AR-JB-2-F63] |
| SAT section marks | Arial or Microsoft Sans Serif 2.65 to 3.41 mm | `+9.20`, `c.a.+7.74`; SAT-05 `+0.000` open triangle | SAT-04, SAT-05 | [NET-F16], [NET-F31] |

- Which Revit object each row is (spot elevation, text note, level head) is inferred from DWG block names and layers
  [AR-EB-F85], [AR-JB-2-F63], [GP-SM-F58]. Read the type with `read_dim_type.cs` before copying.
- Level mark text size differs from dimension text size on BK: section marks 2.2 mm italic and plan floor tags 2.5 mm,
  against dimensions of 2.5 mm [BK-F27]. On AR JB the printed level text (2.8 mm) is close to the dimension print (2.66 to 2.72 mm).

## Recreating a type (only when the user asks for it)

Steps as in `kcd-dim-types.md`. UCAK additions: compare rounding, suffix and units with the row above before choosing the
source type (`make_dim_type.cs` copies them from the source and does not set them), and after the first
`place_chain.cs` compare the printed value with the model: rounding shows at once.
