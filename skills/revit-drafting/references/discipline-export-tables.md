# KCD export tables

Install path: `revit-drafting/references/discipline-export-tables.md`. Sections 3 to 5 of `discipline-sheets.md`. Same status: observed on KCD BP exports, not live-proven in Revit. Finding ids in square brackets.

---

## 3. PDF versus DWG exports

The DWGs are exports of the same Revit sheets (and in places AutoCAD plots). Comparison rests on the PDF scan and the DWG scan of the same sheets.

| Topic | PDF | DWG | Consequence | Ids |
|---|---|---|---|---|
| Dimension count | Values printed | DIMENSION entities, same count on checked sheets (AR-04 351 against 352, AR-06 31, UKT-3 37, ELT-02) | Safe to read dimension counts from either | AR-2-F77, UKT-LKT-F67 |
| Dimension value | Rounded to the type's decimals (integer mm) | Real geometry (1559.51 shown as 1560) | Read the DWG for exact values; typed overrides survive as text | EL-F19, EL-F21, AVK-K-UK-SM-F60 |
| Dimension graphics | Lines and text | Contents in `DIMBLOCKn-<view>` blocks, layers `A-ANNO-DIMS-100` or `-50` carry a scale suffix | Read real text height from the DIMBLOCK MTEXT, not the dimstyle header (header 1.0234 against block 1.0 at 1:500) | AVK-K-UK-SM-F45, GP-GEN-F72 |
| Dimension style names | Not visible | Revit type name with spaces and dots replaced by `_` (`Arial_2_0mm__0_01m_` = `Arial 2.0mm (0.01m)`); `_1`, `_2`, `_3` copies mostly differ only in dimtmove (text dragged off its position); in BK-34 the copies carry the 1:50, 1:20 and 1:10 text sizes | Strip the suffix when matching a Revit type, then check dimtxt | AR-2-F63, GP-GEN-F42, UKT-LKT-F11, BK-2-F25 |
| Text style names | Fonts | Renumbered per file (`Arial_2` is 220 mm width 0.9 on UKT-3 and plain `Arial` on UKT-4) | Match by height, width and font, not by name | UKT-LKT-F63, AVK-V-F12 |
| Latvian text | Normal spans | Split into separate MTEXT at long vowels in some files | Do not search DWG text for whole words | UKT-LKT-F67 |
| Title block | Text spans (the scan `titleblock_text` is empty for ProSheets exports though the text exists) | Flat MTEXT on `G-ANNO-TTLB`; `attrib_tags` empty in all Revit-origin DWGs scanned (22 AutoCAD-origin BK DWGs hold attributes in level blocks, not in the title block) | The DWG cannot tell you which title block parameters were used | AR-1-F67, AVK-A-F42, AVK-V-F37 |
| Leaders | Lines with solid arrowheads | Plain LINE plus HATCH SOLID; no LEADER or MLEADER in Revit-origin DWGs. MLEADERs exist only in CAD-authored sheets (EST-2, EST-3, BK 1:10 sheets) | Revit tag leaders and text-note leaders look the same in the DWG | AVK-K-UK-SM-F42, GP-GEN-F44, ELT-UATS-EST-F45 |
| Tags | Text | MTEXT on `<category>-IDEN` layers (`P-PIPE-IDEN`, `A-AREA-IDEN`, `M-HVAC-DUCT-IDEN`, `E-SERT-____-IDEN`); a 1:1 pairing with element inserts | Tag layer tells the tagged category | AVK-V-F34, ESS-F70, UKT-LKT-F70 |
| Spot elevations | Text with shelf and arrow | `G-ANNO-DIMS`: MTEXT + HATCH + LINE; count equals the Revit spot count | On UKT/LKT profiles (UKT-3 78 = 18 + 46 + 14), AR-09, AR-23 and GP CD-3 the level and slope labels are Revit spot dimensions; AR-05 plan levels are plain text | UKT-LKT-F23, AR-1-F37, GP-GEN-F45 |
| Line weights | Pens 0.04, 0.08, 0.10, 0.18, 0.25, 0.35, 0.47 mm | Layer weights 5, 9, 18, 25, 30, 35, 50, 70 (1/100 mm), different from the PDF pens | PDFs were not plotted from the layer table; do not infer pens from layers | AR-1-F73, AVK-V-F33, EL-F60 |
| Colour | Per-entity RGB | True colour on shared layers (layers ACI 7); system colours are view overrides | Colour by system is a view filter or system graphic, not a layer | AVK-V-F28, UKT-LKT-F62 |
| Dashes | Segments only: every stroke dash `[] 0` on UKT/LKT | Linetypes ByLayer, Continuous; imported survey linetypes `IMPORT-ADTI*` | Dash-dot grids are built from segments in the PDF | UKT-LKT-F60 |
| Linked models | Halftone underlay | One block per linked RVT or IFC and view, for example `KCD-GG-JB-00-M3-AR_rvt-1-1_ STĀVA PLĀNS`; sections link AR (rvt) and BK (ifc) | The underlay comes from links | AVK-V-F38, AVK-V-X03 |
| Layout and viewports | Page size | Layout1 with viewports at the view scale (0.01 for 1:100), small legend and notes viewports, title block as loose geometry. **Layout paper width is often 210, not the sheet size** | Never infer sheet size from the layout | UKT-LKT-F66, AVK-A-F65, ESS-F55 |
| Layouts of AutoCAD sheets | Plotted | Content in Model space, empty layouts (AR-11 to AR-15, AR-28 to AR-42, BK 1:10 sheets) | Not Revit-derived | AR-1-F75, BK-1-F61 |
| Schedules, legends | Tables | Schedules as MTEXT and lines in Layout1 (`G-ANNO-SCHD`, `A-DETL-THIN`); legends as model-space blocks seen through small viewports | Legend blocks are `Family - ___-<id>-<legend view>` | EL-F67, GP-GEN-X01, ESS-F50 |
| AutoCAD plots | Level values as PDF annotations (BK), `%%p0,000` codes, SHX text stroked (AR detail sheets), page rotation 90 for PDF24 and PDFCreator | | Read page rotation first | BK-1-F34, F68, AR-2-F04, AVK-K-UK-SM-F73 |

Survives export: dimension count, text size, view scale, sheet numbers and titles, spot counts. Lost or changed: attribute structure, pen widths against layer weights, dash patterns, leader type, view-to-title link, schedule and legend identity.

---

## 4. Dimension styles seen in the DWGs

Raw values from `dxfscan` (`dimstyles`, `dim_styles_used`), aggregated by this study over all 206 DWG scans. "Paper" is dimtxt x viewport scale. \1\n\nDo not pick a type from this table: the type comes from the open model (`list_dim_types.cs`). No snippet prints a dimension type's text size or extension settings: read Type Properties in Revit or ask.

| DWG style (Revit type) | Where (files, dims) | dimscale | dimtxt raw, paper | dimasz / dimexo / dimexe / dimgap | dimdec, tick, text style | Ids |
|---|---|---|---|---|---|---|
| `IZMERI` | AR (13 files, 551 dims) | 304.8 | 201.17 at 1:100, 100.58 at 1:50: 2.0 mm | 0.4921 / 0.1640 / 0.3281 / 0 (at 1:100) | 0, oblique, `@Arial Unicode MS` | AR-2-F14, AR-1-F15 |
| `1-100_2mm_Transparent` | AR (12 files, 621 dims), EL (5 files, 27), BK-36 (13), ELT-02 (12) | 304.8 | 150.88 at 1:100, 75.44 at 1:50: **1.5 mm** (name says 2 mm; AR, EL). ELT-02 at 1:50: 90.53. BK-36: 201.17 at 1:100 = 2.0 mm | 0.4921 / 0.1640 / 0.3281 / 0 (halved at 1:50; ELT-02 0.2461 / 0.0820 / 0.1640 / 0) | 0, oblique, `@Arial Unicode MS` | AR-2-F16, EL-F62, ELT-UATS-EST-F28 |
| `Diagonal - 2.5mm Arial` | AR (3 files, 46), BK (12 files, 1539), EL (EL-12, 6), LKT (3 files, 51), UKT (2 files, 17), UK-7 (7), SM 2-AU (2), AVK-V V-3 older DWG (6) | 304.8 | **255.06 at 1:100: 2.55 mm** (AR, EL, LKT, UKT, UK, AVK-V; SM 127.53 at 1:50). **BK: 204.69 (2.05 mm) on BK-02, 03, 14, 18, 36 and 255.86 (2.56 mm) on BK-15 to 17, 19, 20, 33** | asz 0.9843, exo 0.4921, exe 0 and gap 0.1640 (AR) or exe 0.7874 and gap 0.5741 (UKT, LKT, UK, EL, AVK-V). SM 2-AU: 0.4921 / 0.2461 / 0.3937 / 0.2871. BK: 0.4921 / 0.1640 / 0.1640 / 0.0033 (2.05 mm) or 0.4921 / 0.4921 / 0 / 0.1640 (2.56 mm) | 0 (UKT, LKT: 2), oblique, `Arial_n`; BK `Arial Narrow` | AVK-V-F62, BK-1-F20, BK-2-F23, F24, UKT-LKT-F69 |
| `Diagonal - 2.5mm Arial - Line Leader - Inline Text` | EL-12 angular (2 dims, plus 6 of the base type) | 304.8 | 255.06 | as base | 0 | EL-F62 |
| `AB_attalumi` | UKT (2 files, 37), LKT (3 files, 46) | 304.8 | 183.65: about 1.84 mm (Revit type 1.8 mm italic) | 0.4921 / 0.4921 / **0.164 (UKT) or 0.787 (LKT)** / 0.2297 | 2, oblique, `Arial_I_1` | UKT-LKT-F14, F69 |
| `Arial_2_0mm__0_01m_` (`Arial 2.0mm (0.01m)`, inferred) | GP (10 files, 694 dims) | 0.3048 | 1.0234 at 1:500, 0.5117 at 1:250, 0.4094 at 1:200: 2.0 mm | 2.4606 / unset / 1.6404 / 0.1640 | 2 (metres), oblique, `Arial Narrow_n` | GP-GEN-F42, F48 |
| `Arrow_2mm_Arial` (radial) | GP CD-4 (2 files, 28) | 0.3048 | 1.0234 | 0 / 0 / 3.937 / 0.82 | 2, no tick, prefix `R` | GP-GEN-F13, F19 |
| `LV TOPO 2012` (surveyor, EST-3) | EST-3 (2), unused in AS-2 | n/a | 1.0 in metres, scaled by viewport 3.0127 to 3.0 mm | 0.36 / 0.36 / 0.36 / 0.25 | 3 in style, overridden to 1; oblique; `Tahoma_1_CB` | ELT-UATS-EST-F32, ESS-F23 |
| `M1_10`, `M1_100` (AutoCAD-native, BK) | BK (27 files, 982 dims) | 10 or 100 | 2.0 on paper | 1.5 / 1.0 / 1.0 / 1.0 | no dimdec, `_ARCHTICK`, `Standard` (ARIALN.TTF in BK-04, 05 and 06, arial.ttf in BK-21 and later). Variant `M1_10_10`: dimdec 3, `_OBLIQUE` | BK-1-F19, F72, BK-2-F22 |
| `STANDARD` (AutoCAD-native AR-11 to AR-15 and AR-28 to AR-42) | AR (2 files, 281) | unset | 2.0 | 1.0 / 1.5 / 0.8 / 0.5 | 0, oblique, `TEXTM` | AR-1-F75 |

Rules that follow, all observed on KCD BP exports:
- Never trust a type name for size: \1 Read the size in Type Properties. [AR-2-F16, BK-1-F65, BK-2-F69]
- The DWG dimtxt is about 2 percent larger than the Revit text size (255.06 against 2.5 mm, 183.65 against 1.8 mm in the UKT read). Compare with a tolerance. [UKT-LKT-F59, task-supplied UKT types]
- One Revit type name can hide two settings: `AB_attalumi` extension line 0.164 in UKT and 0.787 in LKT. [UKT-LKT-F14]
- Units: AR, BK, AVK, EL dimension values in mm, no suffix; UKT and LKT profiles and GP plans in metres with 2 decimals (UKT and LKT print ` m`, GP prints no unit). [UKT-LKT-F12, GP-GEN-F11]
- Tick is oblique on every linear dimension type in the Revit-origin files scanned (the radial `Arrow_2mm_Arial` ends in an arrowhead); `_ARCHTICK` only in AutoCAD-native BK sheets. [BK-1-F19, GP-GEN-F19]

---

## 5. Layers and blocks seen in the DWGs

### 5.1 Layer naming families

| Family | Where | Names (examples) | Notes | Ids |
|---|---|---|---|---|
| Revit AIA-like export (default) | Every Revit-origin DWG: AR, AVK-*, UK, UKT, LKT, SM, EL, ELT, UATS, GP, BK plans | Model: `A-WALL`, `A-DOOR`, `A-GLAZ`, `A-FLOR`, `A-ROOF`, `A-CLNG`, `A-AREA`, `S-GRID`, `S-STRS`, `S-COLS`, `S-BEAM`, `S-FNDN`, `I-WALL`, `I-FURN`, `P-PIPE`, `P-PIPE-CNTR`, `P-SANR-FIXT`, `M-HVAC-DUCT`, `M-HVAC-CDFF`, `M-EQPM`, `E-LITE`, `E-POWR-*`, `E-CABL-TRAY`, `E-ELEC-FIXT`, `E-FIRE`, `L-SITE`, `L-PLNT`. Tags: category plus `-IDEN` (`P-PIPE-IDEN`, `A-AREA-IDEN`, `M-HVAC-DUCT-IDEN`, `S-GRID-IDEN`, `A-DOOR-IDEN`, `A-GLAZ-IDEN`, `E-ELEC-FIXT-IDEN`) | Mostly ACI 7, continuous; lineweights 5 (A-WALL, S-STRS), 9 (annotation), 18, 25, 50 (hundredths of mm). Exceptions: `A-DETL` ACI 94 (0,166,0), `A-AREA` ACI 214, `S-GRID-IDEN` red ACI 1 (BK, GP; ACI 1 also on AVK-K) | AR-1-F72, AVK-V-F34, BK-1-F60, EL-F60, GP-GEN-F41 |
| Revit sheet and annotation layers | Same files | `A-ANNO-DIMS` (linear dimensions), `G-ANNO-DIMS` (spot elevations and slopes), `G-ANNO-TEXT` (notes, leaders, arrowheads), `G-ANNO-SYMB`, `G-ANNO-REVC` and `-REVC-IDEN`, `G-ANNO-TTLB` and `-TTLB-MEDM`, `G-ANNO-SCHD`, `G-ANNO-NPLT` (viewports), `G-ANNO-REFR`, `A-ANNO-NOTE` (legend symbols), `A-FLOR-LEVL` (level heads), `A-DETL`, `-THIN`, `-MEDM`, `-WIDE`, `-GENF` | `G-ANNO-DIMS` can also hold dimensions on ELT-02 (coordinate note); `A-ANNO-DIMS-100` and `-50` hold dimension block contents | UKT-LKT-F61, AVK-K-UK-SM-F41, F45, ELT-UATS-EST-F51 |
| Revit export, long form | ESS-* | `A-AREA-____-IDEN`, `S-GRID-____-IDEN`, `E-SERT-____-IDEN`, `E-SERT-____-OTLN`, `G-____-____-TEXT`, `G-____-TTLB-OTLN`, `G-____-____-SCHD`, `G-____-____-NPLT`, `A-____-NOTE-TEXT` | Depends on the export setup; UATS uses the short form | ESS-F46, ELT-UATS-EST-F50 |
| Project line-style and subcategory layers | UATS, ESS | `UATS kabelis 2024 08` (ACI 1, 0.30 mm), `UATS dumu detektors`, `UATS panelis`, `ESS CI Kabelis 2024 08`, `ESS TK Kabelis` (ACI 5), `ESS Skalrunis`, VAS `KNX`, `LAN`, `DO_DI signala kabelis` | Cables on these layers are line work, not cable elements | ELT-UATS-EST-F50, ESS-F47, F52 |
| AutoCAD-native, Latvian, numbered | AR-11 to AR-15 and AR-28 to AR-42 (135 and 250 layers) | `01P-SIENAS`, `02P-STARPS`, `04-DURVIS`, `08-DIM`, `09-TEXTM`, `10-HATCHL`, `16-DET`, `KNAUF` | Text styles `CONVERTER_17` (simplex.shx), `CONVERTER_18` (txt.shx) | AR-1-F75, AR-2-F61 |
| AutoCAD-native, Latvian, BK | BK 1:10 sheets | `BK Izmeri` (dimensions), `BK Teksti`, `BK Asis` (ACI 1), `BK Metals Stiegrojums` (ACI 164, 0.30 mm), `BK Betons Pamatu Lenta`, `BK Betons Grida Suves` (0.50 mm), `BK Muris Sienas`, `BK Siltumizolacija`, `BK Rakstlaukums`, `G-ANNO-TTLB` | Level blocks carry attribute tag `-??,???` | BK-1-F59, BK-2-F61, F62 |
| Surveyor layer codes | GP, ELT, EST, UKT, LKT plan underlays (160 to 296 layers, most empty) | `LKAN_*`, `SAKT_*`, `SAKK_*`, `SKAN_*`, `UDTK_*`, `ELEK_*`, `GEOD_*`, `NORB_*`, `ROBZ_*`, `TERT_*`, `BUVE_*`, `CELI_*`, `APGS_*`, `GAZE_*`, `SILT_*`, `RAMI_UZMR`; linetypes `IMPORT-ADTI*`; dimstyle `LV TOPO 2012`; own colours | Imported, not Revit styles | UKT-LKT-F64, ELT-UATS-EST-F45, GP-GEN-F41 |
| Imported CAD diagrams and leftovers | EL-14, EL-24, ELT-03, ESS schemes, UKT-5 to 7, LKT-6 to 8, AVK-V V-4 | `KCD_MGS_shema_dwg`, `KCD_ELT_shema_dwg` (lw 18), `Strukturshema ASPKS_dwg` (118,118,118), layers named `*_dwg`, `Izmaiņas 17_10_24`, `2_ stāvs_dwg`, `UK_U1`, `UK_U2` (UK-4 water-entry node) | Weight 0.18, not editable as Revit | EL-F61, ESS-F51, UKT-LKT-F07, AVK-V-X06, AVK-K-UK-SM-F48 |
| Project layers on DOP | DOP-01 | `00_GP_buvju eksplikacija`, `Pag.noz.`, `Dim`, `paliglinijas`, `BUVE_EKAS_`, `Dop` | | GP-GEN-F47 |

### 5.2 Block names that expose Revit families

| Pattern | Meaning | Ids |
|---|---|---|
| `<family> - <type>-<ElementId>-<view name>` | Every placed family and tag | AVK-K-UK-SM-F46, GP-GEN-F44 |
| `DIMBLOCKn-<view>` | Dimension geometry | AVK-K-UK-SM-F45 |
| `Level - M_Level Head - Circle-<id>-Griezums B` | Section level head | AVK-V-F35 |
| `Section - Section Head - Filled`, `Section Tail - Filled` | Section marks | AVK-V-F35 |
| `Spot Elevations - Spot Elevation - Target Filled-<id>-<view>` (AVK-V, SM); `Spot Elevations - Marqueur de niveau - Intérieur rempl1_100` (AR) | Spot elevation families | AVK-V-F66, AVK-K-UK-SM-F52, AR-1-F37 |
| `Viewport - View Title`, `Viewport - M_View Title` | View title families | AVK-V-F35, ESS-F53 |
| `Grid - M_Grid Head - Circle`, `Grid - Standard`, `Grid - 4_5mm` | Grid heads | ELT-UATS-EST-F38, AR-1-F78, GP-GEN-F49 |
| `Wall Tag - 1_2_`, `M_Room Tag - Room Tag`, `M_Multi Category Tag_Forho` (hexagon), `M_Multi Category Tag_RECTANGLE`, `M_Wall Mark Tag - 8mm` | AR tags | AR-1-F78, AR-2-F62 |
| `Būvdizaina Rakstlaukums Apakšuzņēmējiem 2023 - A1 _594x841_` (and `_B_M`, `Rakstlaukums autoruzraudziba 1`), `Devre Rakstlaukums VUGD - A CUSTOM 841x420` | Title block families; the family variant drives the scale field format | AVK-A-X01, EL-F08, ELT-UATS-EST-F11 |
| `Family - ___-<id>-<legend or drafting view>` | Legend and drafting-view contents (`ESS-AS apzimejumi`, `Struktūrshēma`) | ESS-F50, ELT-UATS-EST-F47 |
| `KCD-GG-JB-00-M3-AR_rvt-<n>-<view>`, `..-BK_ifc-<n>-<view>` | Linked models | AVK-V-F38, X03 |
