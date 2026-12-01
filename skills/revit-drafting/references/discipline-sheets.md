# KCD discipline sheet cheat sheet

Install path: `revit-drafting/references/discipline-sheets.md`. Linked from `revit-drafting`, `revit-modeling` and `revit-dimensioning`. Sections 3 to 5 (PDF versus DWG, dimension styles, layers and blocks) are in `discipline-export-tables.md`, same folder.

**Status of every rule here: observed on KCD BP exports (project KCD, Daugavpils, stage BP), read from exported PDF and DWG, not live-proven in Revit.** No Revit model was read. The Revit counts in the UKT row were task-provided and are unverified. "Inferred" means the exports show the result but not the Revit mechanism. Square brackets give finding ids, for example `[AVK-V-F44]`, from 13 analysis groups (AR-1, AR-2, AVK-A, AVK-V, AVK-K-UK-SM, UKT-LKT, BK-1, BK-2, EL, ELT-UATS-EST, ESS, GP-GEN, REQ).

**The open model decides.** Never copy a type, size, name or level from this file into Revit: read it from the model (`list_dim_types.cs`, `list_levels.cs`, the standards reads of `revit-drafting`). This file says what the issued sheets looked like and what to ask.

How to use it:

| You are about to | Read |
|---|---|
| Annotate, tag, dimension or sheet a view of discipline X | Section 2, the block for X, then Section 7 |
| Model something that a sheet will tag or dimension | The "Model side" row of the block for X, then Section 6 |
| Compare a DWG dimension style with a Revit type | Section 4, export tables file |
| Dimension a view of AVK, ESS, UATS or ELT-01, 03, 04 | The Annotation load row of its block: the issued sheets carry no dimensions. Ask first |
| Dimension levels or sill heights on a section or elevation | The Conventions row of its block: issued sheets use spot elevations or level heads. Ask which |
| Read an exported PDF or DWG to learn a convention | Sections 3 and 4, export tables file |

---

## 1. Project-wide facts

### 1.1 What was exported

Own count over `scan/*.json`, page 1 size in mm (long x short), RA or M3 one-page PDFs. Source: first page `w_mm`, `h_mm` of every scanned PDF.

| Code | Drawing sheets | Sizes seen (count) |
|---|---|---|
| AR | 43 | 420.2x297 (27), 841x420.2 (9), 594.1x297 (3), 490x297 (1), 841x297 (1), 594.1x420.2 (1), 499.9x297 (1) |
| BK | 39 | 420.2x297 (21), 841x420.2 (6), 594.1x420.2 (5), 841x594.1 (3), 1188.9x420.2 (2), 594.1x297 (2) |
| AVK-A | 6 RA, plus 6 M3 copies of the 2025 issue | RA: 848.1x594.1 (2), 426.9x297, 848.4x594, 841x594.1, 601.1x420.2. M3 (final): 427.4x297, 848.4x594 (4), 601.4x420 [AVK-A-F01] |
| AVK-V | 8 | 601.4x420 (3), 848.4x420 (2), 848.4x594 (2), 427.4x297 |
| AVK-K | 4 | 420.2x297 (2), 594.1x420.2 (2) |
| UK | 8 | 848.4x420 (4), 601.4x420 (3), 427.4x297 |
| UKT | 7 | 420x297 (2), 297x210, 297x209.9, 841x420, 594x297, 841x297 |
| LKT | 8 | 297x210 (2), 841x297 (2), 420x297, 841x420, 841.1x420, 594x297 |
| SM | 5 | 601.1x420.2 (3), 427.4x297, 426.9x297 |
| EL | 24 | 420x297 (11), 841.1x420 (10), 594x420 (3) |
| ELT | 4 | 420x297 (3), 841.1x420 |
| UATS | 6 | 420x297 (4), 841x594.1 (2) |
| EST | 5 | 594.1x420.2 (2), 420x297 (2), 420.2x297 |
| ESS-AS, -CI, -PK, -TK, -VN | 5 each | 420x297 (3), 841x594.1 (2); TK-4 is 594x297 |
| ESS-VAS | 5 | 841x594.1 (2), 420x297, 297x209.9, 594.1x420.2 |
| GP (GP-1, GP-2, TS-CD-3, TS-CD-4, TS-L-5, TS-L-6) | 6 | 594.1x420.2 (3), 841x594.1, 420.2x297, 841x420.2 |
| DOP | 2 drawings (DOP-0001, DOP-0002), 1 Word text | 420.2x297 (2) |
| BA, SA, UPP, VD | text or table documents, no drawing sheets | A4 (209.9 or 210 x 297) |

Total: 205 one-page drawing PDFs, excluding the 6 AVK-A M3 copies. Paper sizes are mostly custom strips, not ISO. [REQ-F89, GP-GEN-F01]

Size families (cause not established): close to ISO (841.0x420.2, 594.1x420.2, 420.2x297: AR, BK, GP, AVK-K); about 7 mm wider on the long side (848.4, 601.4, 427.4: AVK-A M3, AVK-V, UK, SM 2-AU; AVK-V-F03 reads nominal plus 7.4 mm, inferred); others print their own values (EL and ELT 841.1x420, UATS and ESS plans 841.0x594.1, UKT and LKT 841x420). [AVK-V-F03, AVK-K-UK-SM-F71]

### 1.2 Title block (same fields on every discipline)

Field order, top to bottom: revision table (IZMAINAS / DATUMS / APRAKSTS / IZM. IZDARIJA, newest row on top, header row at the bottom), logo block, STADIJA, OBJEKTS (3 lines), ADRESE, KADASTRA NR, BUVNIECIBAS IEROSINATAJS, MARKA, BUVPROJ. VAD., BUVPROJ. DALAS VAD., IZSTRADAJA, RASEJUMS, DATUMS, ARH. NR./PASUT.NR., LAPA, MEROGS, LAPAS NR. [AR-1-F64, AVK-V-F05, UKT-LKT-F48, REQ-F80]

| Item | Observed | Ids |
|---|---|---|
| Frame | About 70 mm wide stack at the bottom right (UKT/LKT: 70 x 152 mm, sheet frame inset 25 mm left and 5 mm other sides). In the AR, AVK-A, AVK-V, AVK-K/UK/SM and GP DWG scans the block text is flat MTEXT on `G-ANNO-TTLB` and `attrib_tags` is empty | UKT-LKT-F48, AR-1-F67, AVK-A-F42, AVK-V-F37, AVK-K-UK-SM-F42, GP-GEN-F44 |
| Fonts | Captions ArialNarrow 1.63 mm, values ArialNarrow-Bold 2.6 mm, object title 3.58 mm, sheet number and stage Arial-Black about 3.25 mm, client name dark red 7f0000. Sheet number is 7f0000 on most sheets examined (black on AVK-V 2, 262626 on BK AU sheets, red on revised UATS and EST sheets). BK AutoCAD sheets: ArialMT 1.5 and 2.5 mm | UKT-LKT-F49, BK-1-F11, REQ-F80, BK-2-F14, ELT-UATS-EST-X01, ELT-UATS-EST-F12 |
| STADIJA | `BP`; `AU` only on AVK-A 2-AU and SM 2-AU; GP-2 and TS-CD-4 print `BP (izmainas)` | REQ-F81, GP-GEN-F07 |
| LAPAS NR. | Empty on every sheet examined in AR, BK, ELT, EST, UATS, ESS, UKT, LKT and GP; not checked on the others | ELT-UATS-EST-X01, ESS-F08, AR-2-F49, BK-2-F14, UKT-LKT-F50, GP-GEN-F63 |
| ARH. NR./PASUT.NR. | `NVA` (most), `BD307-2023` (BK), `PCL/2023/263` (AVK-A-1, AVK-A-2-AU-01 and SM-2-AU-01 only) | REQ-F55 |
| KADASTRA NR | `05000050516` on 149 sheets (AR, BK, EL, ELT, ESS, EST, UATS, GP, DOP); `05000060616` on AVK, UK, SM, UKT, LKT and AR-01. All requirement documents say `05000060616`. **Ask before copying either** | REQ-F53, REQ-F48 |
| MEROGS | No common form: `100`, `1:100`, `M 1:100`, `M1:100`, `M  1 : 100`, `B/M`, `b/m`, `b.m.`, blank. Match the sister sheets of the same MARKA | REQ-F59 |
| LAPA | `AR-02`, `AR-04-AU-02`, `AR-01-AU2`, `EL-01`, `BK-04`, `AVK-V 2.`, `AVK-A 1`, `AVK-A 2-AU`, `UK-1`, `SM 2-AU` | REQ-F60 |
| Dates | dd.mm.yyyy in the block, with or without trailing dot; revision rows dd.mm.yy on AR, dd.mm.yyyy on AVK-A | REQ-F58 |
| File name | `KCD-<author 2 letters>-<zone>-<level>-RA-<section>-<number>[-AU-NN]`. Author codes and zone (JB, TR) are practice, not defined in the documents. Level codes are defined: 00 whole volume, 01 first floor, 02 second floor, P1 basement; 00 is on 230 of 244 matching files and ESS and UATS plans use 01/02 | REQ-F04 to REQ-F07, REQ-F64, REQ-F65 |

### 1.3 Facts shared by all sheets

| Rule | Ids |
|---|---|
| Relative zero (+/-0.000) is the 1st-floor finished floor. AR sheets say +104.200 (LAS); BK sheets say `104,200 LAS` and BK-01 writes LAS-2000,5; GP-2, CD-3, CD-4, L-5 and L-6 say +104.20 and GP-1 says 104.20 m. AR-01, DOP-0001 and the BK technical text say 104.0. Never copy the value without asking | AR-1-F39, AR-1-F84, GP-GEN-F60, BK-2-F71, REQ-F56, BK-1-F40, BK-2-F38 |
| Notes repeated on the AR sheets: dimensions in mm and levels in m, dimensions may be read but not scaled, verify dimensions on site. AVK-V V-2 to V-7 carry a note that the drawing must not be measured | AR-1-F81, AR-2-F78, AVK-V-F40 |
| Annotation must be derived from the model (references, leaders, level marks, dimension lines linked to model elements). The requirement documents do not give sheet size, scale, fonts, line weight, layers or dimension style | REQ-F02, REQ-F79 |
| Revisions: the specification asks for the revised area outlined in an easily noticed colour with the revision number, a row with number, developer, description and date, and a short reason above the title block. Observed: red cloud with a numbered tag on Revit sheets (AR, BK, ELT-02); GP uses red rectangles and ESS sheets red text only. The specification wants `001-1` in design and `001-A` in author supervision; the project writes `-AU-nn` in several spellings (`AU-02`, `AU2`, `AU-1`, `AU1`) | REQ-F34, REQ-F35, REQ-F62, GP-GEN-F06, GP-GEN-F09, ESS-F28, AR-1-F51 |
| Text height arithmetic: printed PDF font size is about 1.4 x the Revit text size for Arial (1.397 measured on ESS at viewport 0.01), about 1.3 x for the Arial Narrow title-block text (Arial Narrow dimension text on BK prints about 1.40 x), about 1.55 x for ISOCPEUR, and 1.41 x 0.9 = 1.29 x for the 2.2 mm width-0.9 style. In the DWG, MTEXT height x viewport scale = paper height | ESS-F44, ELT-UATS-EST-F10, AVK-K-UK-SM-F43, UKT-LKT-F59, BK-1-F18 |
| Paper text size stays constant across view scales, so model text height scales with the view (for example 2.559 mm = dimtxt 255.857 at 1:100, 127.929 at 1:50 and 51.172 at 1:20 on BK-15 and BK-33) | AR-1-F20, AVK-V-F13, BK-1-F20 |
| Revit-made sheets mostly show the linked architecture as a grey halftone underlay (aaaaaa, cccccc, d2d2d2, 0.04 to 0.35 mm) so services read on top | AVK-A-F32, AVK-V-F30, UKT-LKT-F56, ESS-F40, EL-F53 |

---

## 2. Per-discipline blocks

Each block: sheet set, sizes and scales, annotation load, conventions, traps, model side.

### AR (architecture)

| | |
|---|---|
| Sheet set | 43 sheets AR-01 to AR-43, two production routes. AR-01 general (site and aerial plan, drawing index of 42 rows, norms list of 12, legend, 8 notes). Floor plans 1:100 (furniture and dimensioned), roof plan, 3 sections 1:100 on one sheet, 2 facades 1:100 plus colour table, wall, floor, ceiling build-up tables AS-n, IS-n, G-n, C-n, J-n at 1:10 (AutoCAD), window specifications (AR-16, title-block scale 50), door, gate and facade-system specification sheets (AR-17, AR-18, AR-20; the DWG viewports of AR-18 and AR-20 are 1:50), glazed-system elevations at 1:50 (AR-19), stairs, facade panel layouts, schedule sheets (room finishes, quantities), 1:10 junction details GM-n and PM-n (AutoCAD), accessible toilet fit-out. Tower multi-view sheet [AR-1-F01, F03 to F14, AR-2-F01, F02] |
| Sizes, scales | Revit sheets: plans 841x420.2 at 1:100, 3 sections 841x297 (AR-07), facades 594.1x420.2 (AR-09) or 841x420.2 (AR-08), window specs 594.1x297 (AR-16), other specs 420.2x297 at 1:50. AutoCAD detail sheets A3 420.2x297 at 1:10 or 1:20. AR-01 490x297. Title block MEROGS: `100` on the Revit plan, section and elevation sheets AR-02 to AR-09, `50` on AR-16, blank on AR-17 to AR-25, `1:10` or `1:20` on AutoCAD sheets, `B/M` on AR-26, `BM` on AR-27 [AR-1-F02, F66, AR-2-F02, F73] |
| Annotation load | AR-04 has the most dimensions of any DWG scanned (351; next BK-14 291, AR-24 246). Floor plan AR-04: 351 dimensions; tower AR-10: 37; roof AR-06: 31; furniture plan AR-02: 11; facade AR-08: 2 plus 23 level marks. AR-04 carries 4 dimension tiers (AR-03 and AR-05 two), wall tags AS/IS, hexagon tags G/C, room tags, door and window tags, legend, 15 general notes, room explication on the sheet [AR-2-F77, AR-2-F10, AR-2-F21] |
| Conventions | Tiers outward from the wall, observed on AR-04: clear spans and wall thicknesses, opening and wall-segment string, grid chain, overall (66400); the grid chain and overall repeat on the opposite side; tier pitch about 4 to 5 mm on paper. AR-03 and AR-05 have only the grid chain and overall above and below. Section and facade levels are spot elevations (+0.000 format); AR-05 plan levels are plain text (the floor level boxed); the furniture plan AR-02 carries only grid and overall dimensions. Types: IZMERI 2.0 mm, 1-100_2mm_Transparent (prints 1.5 mm), Diagonal - 2.5mm Arial (AR-03, AR-06, right-hand chain of AR-04). Tags: wall AS-n/IS-n rectangle 2.0 mm; floor G-n and ceiling C-n hexagons 1.5 mm; room tag number, area, name (1.0 mm); door `38K` over `D-1`; window `24` over `L-9`. View title: name in capitals, `M 1:100` below. Revision cloud on Revit sheets red 0.08 mm with boxed number [AR-1-F15 to F24, F26, F27, F35 to F38, F42 to F51, AR-2-F05 to F16, F29 to F35] |
| Traps | Datum 104.0 (AR-01) against +104.200. Legend says GR-1 for ceilings, plans use C-n. Floor area precision 12.6 against 12.60 (AR-02 one decimal, AR-04 two). `1-100_2mm_Transparent` prints 1.5 mm, not 2 mm. AR-04 right grid chain uses another type than the left. Sheet number written AU1, AU-01 and AU-02 for one sheet. AR-43 is missing from the AR-01 index and duplicates AR-41. U-values differ between AR-11 and AR-13. DWG holds levels that the PDF lacks (+7.645, +5.100). Stray `x` symbols on AR-09 and AR-25. AR-10 level text is grey, others black [AR-1-F83 to F90, X05, AR-2-F12, F16, F24, F30, F76, F77, REQ-F76] |
| Model side | Inferred (tag text matches these Type Mark values; the model was not inspected): AS-n exterior walls, IS-n interior, SS-n glazed partitions, G-n floors, C-n ceilings, J-n roofs, L-n windows, V-n gates, FS-n facade systems, D-n and AD-n doors, K-n stairs, M-n railings, JK-n, LK-n, T-n, P-n. Door instance Mark = number plus hand letter (`38K`, `41L`), numbered continuously. Rooms 1.n per storey, tenant rooms IC- or VSC-. Levels: +0.000 ground, +3.450 second floor. On AR-09 (14 against 14) and AR-23 (3 against 3) the number of Spot Elevation instances equals the number of +x.xxx texts; AR-07 has 17 instances against 22 texts, so not every section level is a Spot Elevation. Sheet title is the viewport title, not the view name (views are named A-A, East, SS-1, level-prefixed plans). Inferred from DWG block names, Revit model not inspected [AR-1-F37, F45, F46, F79, F80, F82, AR-2-F29, F31, F34, F35, F68] |

### BK (structure)

| | |
|---|---|
| Sheet set | 39 sheets BK-01 to BK-39. BK-01 general notes and 39-row sheet index; foundation plans (BK-02, BK-03); first-floor wall and lintel plans (BK-14, BK-15); slab plans (BK-16, BK-17); sections and wall elevations 1:100 (BK-18, BK-19, BK-20); foundation sections BK-04 to BK-13 and slab-to-wall joint sections BK-21 to BK-31 at 1:10, one to three sections per sheet; panel junction catalogue BK-32; stairs K-1 (BK-33), K-2 (BK-34), steel stair K-3 (BK-35); tower (BK-36, BK-37); balcony BK-38; specification tables BK-39 [BK-1-F01, F05 to F10, BK-2-F02 to F12] |
| Sizes, scales | A3 420.2x297 for one 1:10 section; A2 594.1x420.2 (BK-01, BK-35); A2 portrait 420.2x594.1 (BK-31, BK-32, BK-37); A1 841.0x594.1 (BK-18, BK-19, BK-39); strips 841.0x420.2 (plans) and 1188.9x420.2 (BK-03, BK-34). Stated scales `1:10` on the AutoCAD detail sheets, `M1:100`, `100`, `1:20`, `b.m.`; BK-34 holds 1:50, 1:20, 1:10 views [BK-1-F04, F15, BK-2-F04, F17] |
| Annotation load | Revit-origin sheets: BK-15 128 dims, BK-17 99+1, BK-19 44, BK-03 about 190, BK-14 about 290, BK-02 154+5, BK-18 44+8, BK-34 about 160. AutoCAD 1:10 sheets: about 20 to 80 manual DIMENSION entities (BK-27 22, BK-35 81 in the DXF), level blocks, rebar leaders [BK-1-F21, F60, BK-2-F23, F62] |
| Conventions | Two origins. Revit plans and elevations use `Diagonal - 2.5mm Arial`: oblique tick, Arial Narrow, 0 decimals, text above the line, no unit, no thousands separator (66400). Text height is 2.05 mm on BK-02, 03, 14, 18, 34, 36 and 2.56 mm on BK-15, 16, 17, 19, 20, 33: same type name, two sizes. Tiers on BK-15: overall outermost, bays next, openings or panel modules nearest the building (top edge only); BK-17 and BK-19 use two tiers. Levels on Revit elevations: `+0.000`, point, three decimals, always signed; plan tags `AP-1 ▼5.950` (triangle, no sign). AutoCAD concrete sections: comma and no plus on slab levels (`3,100`, `-1,850`, datum `±0,000`) on wedge flags; the AutoCAD steel stair sheets BK-33 and BK-35 use a decimal point and signs (`+3.450`). Marks: `FBS 24-3-6`, `AP-n`, `HCE220_n`, `ASPn`, `SPn`, `TSPn`. Rebar tag `<pos> (Ø<d> B500B)`. View title Ebrima 5.6 mm underlined, `M  1 : 100` below (BK-18, BK-19). Grid heads black on BK-02, 14, 18 and red on BK-16, BK-20; blue (003bbd) section heads showing the sheet reference (`A-A` over `BK-18`) seen on BK-16 [BK-1-F18 to F40, BK-2-F19 to F23, F35 to F40, F42 to F50] |
| Traps | Dimension type name `2.5mm` but real text 2.05 or 2.56 mm, so check the size not the name. BK-03-AU-01 type has 2.05 mm text. INSUNITS 1 (inches) on 22 of the 39 BK DWGs against 4 on 17 (own count over dxfscan; BK-1-F62 lists 12, BK-2-F80 lists 10). BK-35 uses DIMLFAC 0.1 on 48 of 81 dimensions. BK-37 plotted at about 97.4 percent. Roof slab level 6.650 against 6.550. BK-24 title BE-BE against drawn BF-BF. Sheet titles differ from the BK-01 index (BK-15, BK-25, BK-37). Datum `104,200` on sheets, 104.0 in the technical text. Comma and point mixed on BK-24 and BK-37. `1050150` and `30300` merged texts. Cloud red in the DWG, black in the PDF. BK-14 stamped `AU-1` against file `AU-01`. BK-39 tables are pasted OLE objects, not Revit schedules. Concrete exposure classes differ from the technical text [BK-1-F16, F36, F40, F62 to F70, BK-2-F69 to F84] |
| Model side | Set Mark or type name to the printed strings (`FBS 24-3-6` in decimetre style, never mixed with `1250-500-350`; `HCE220_1`; `SP<n>`; `AP-n` with the size string in the type name, for example `250x1490x185`) so tags and the BK-39 key reproduce. Both faces of a slab are marked (+3.090 and +3.320) with a 230 dimension between. Elevations carry element-level spot heights (+3.365, +4.095), not only level heads. Levels seen: -1.850, -1.700, -1.400, -0.200, -0.100, 0.000, +2.500, +3.090, +3.320, +6.550, +6.770, +7.500; tower datum -0.110 with storeys +1.425 to +14.900. The 1:10 detail sheets are AutoCAD, so in Revit they would be drafting views with detail lines [BK-1-F22, F45, F52, X05, BK-2-F39, F40, F42 to F44, F66] |

### AVK-A (heating)

| | |
|---|---|
| Sheet set | AVK-A 1 general indicators (system summary table, drawing list, 12 notes, insulation series), 2 and 3 heating plans 1st and 2nd floor with collector principle diagram and schedule, 4 and 5 underfloor plans (sheet 4: 78 loop callouts and 7 `KOLEKTORU APJOMU TABULA` tables), 6 isometric scheme of system H11. Companions MS and SA. Issued 30.01.2025 [AVK-A-F01 to F06] |
| Sizes, scales | M3 final set: A3-size 427.4x297 (1, no scale, `B / M`), A1 848.4x594 (2 to 5, `M 1:100`), A2 601.4x420 (6, `B / M`). View title: view number, name, ` 1 : 100` underlined; isometric title has no scale [AVK-A-F01, F41] |
| Annotation load | Zero dimensions on all six sheets and zero DIMENSION entities in 12 DWGs; the SA note says unshown dimensions may be taken from the scale except pipe diameters. Annotation is tags, callouts and schedules [AVK-A-F07, F08, F44] |
| Conventions | Pipe tag `H11.1 - d35x1.5 (Fe) - IH-1` (1 supply, 2 return), ArialMT 2.82 mm, one per run each way with its own leader and filled arrow about 3 mm. Pipe level as red free text `+2.780 m` (ArialMT 3.53 mm, sign, 3 decimals, ` m`) with two leaders, one to each pipe. Loop callout box (id, Q, CC, L, A), manifold `M-<nn>-H-<floor>`, cabinet `K-M-<nn>-H-<floor>`, loop `C-M-<nn>-H-<floor>.<n>.<k>`. Room tag shows number only; names and areas go to the room explication. Supply red ff0000, return blue 0000ff, architecture halftone grey. Storey levels in the specification use two decimals (`± 0.00 1. STAVS`) [AVK-A-F09 to F19, F30 to F36, F39 to F42] |
| Traps | Sheet 2 sits on another title block family (MARKA `SM`, ARH. NR. `PCL/2023/263`, `M 1:50` on a 1:100 plan, no view title). Grid bubbles only on sheet 4. Overlapping text at collectors and risers, placeholders `0.0 L/s` and `<varies>`, valve flow labels differing from the schedule, loop ids duplicated (M-07 table reuses C-M-06). Underfloor loops 0.10 mm on sheet 4 but 0.50 and 0.35 on sheet 5. Riser mark +2.935 changed to +2.800 between issues. `Numur / s` header wraps. Legend typos copied to every sheet with the full legend (2, 3, 6) [AVK-A-F53 to F68, X01 to X03] |
| Model side | Heating pipes sized by the project key: DN15 d18x1.2, DN20 d22x1.5, DN25 d28x1.5, DN32 d35x1.5, DN40 d42x1.5, DN50 d54x1.5, DN65 d76.1x2.0 in Fe; PE-RT d16x2 and d20x2 loops. Tag text needs system name H11.1 and H11.2, material, insulation code IH-1, IH-2.1(d20), IH-2.2(d23). Manufacturer families (Uponor Vario cabinets and VarioM manifolds, STAD valves). Pipe levels are centre levels from building zero; floors ±0.00 and +3.45. Which Revit parameters hold these values was not read [AVK-A-F14, F17, F36, F37, F11] |

### AVK-V (ventilation)

| | |
|---|---|
| Sheet set | V-1 general (equipment table of 7 rows, standards, outdoor-air table, concept text, legend, drawing list); V-2, V-3 plans 1:100 with legend, 6-note block, room explication; V-4 three sections B, C, A with level heads and spot elevations; V-5, V-6, V-7 isometric schemes (PN1, PN2, N3); V-8 five small systems as numbered sub-views. MS (326 item rows) and SA [AVK-V-F01, F02, F58] |
| Sizes, scales | V-1, V-6, V-7 601.4x420; V-2, V-3 848.4x420; V-4, V-5 848.4x594; V-8 427.4x297. Title block `M 1:100` on all sheets, although the viewports are 1:70 (V-5, V-8), 1:80 and 1:85 (V-6) and 1:100 for V-7 in the BP DWG. Four title block families [AVK-V-F03, F59] |
| Annotation load | No linear dimension strings in the issued set (older DWG of V-3 had six). 100 spot elevations on V-4 to V-8 (V-4 38, V-5 36, V-6 11, V-7 9, V-8 6), none on plans. Note 6: `Rasējumu nedrīkst mērīt, tikai lasīt dotos izmērus` [AVK-V-F39 to F41, F44, F47] |
| Conventions | Spot Elevation family `Target Filled`: 4-digit integer mm, no unit, no sign, absolute from the ±0.00 datum (1st floor), Arial 2.4 mm. Note 2: round ducts to the centre axis, rectangular to the bottom. Duct tag: optional system line (PN1-P, PN1-N, PN2-P, N3), size (`ø200`, `400x200`), flow (`<integer> m³/h`, multiple of 5), optional `izol.<t> mm`; ISOCPEUR 2.1 mm, leader without arrow. Terminals `DVS-P-125` over `130 m³/h`. Equipment info block 6 to 9 lines (ISOCPEUR 2.8 mm). Level heads `M_Level Head - Circle` with the name carrying the elevation (`± 0.00 1. STĀVS`, `+3.45 2. STĀVS`, `JUMTA PLĀNS`) and whole mm below (`0`, `3450`, `7500`). Colours RGB overrides on shared layers: supply 2828ff, extract fd00fd, N-systems and smoke 00ff00. Legend on V-1 to V-4, 6-note block on V-2 to V-7 [AVK-V-F14 to F26, F28, F42 to F46, F69] |
| Traps | Leftover duplicate section views (`Griezums A Copy 1`), unplaced section references (`Section 4`, `Section 11`), zero-flow tags (`0 m³/h`, `-0 m³/h`), 19 of 100 spot values not multiples of 5, legend colours differ from drawn ducts, `AVK-V 2.` with trailing dot against `AVK-V 2` elsewhere, second empty IZSTRADAJA row on V-8, MS (dated 21.12.2023) and SA disagree with the sheets (Balance-S-100 against DVS-P-100, K-Flex 13 mm against `izol.20 mm`), tag collisions, tags in outer rows with long leaders [AVK-V-F50, F53 to F55, F72 to F81, F84] |
| Model side | Name air terminal and damper types as the tag should read (DVS-P-125, DVS-125, IRIS-100, KOS-C 200, AGS 200-600). Family `SypplyAir_DiffuserULA` carries a typo that shows in 37 blocks. Level names carry the elevation and feed the schedule column `Stāvs`; the MS column `Zona` reads `JB`. Duct type names `Tērauda gaisavads, <size>`, `Gaisavada līkums, 1 W, <size>`. Spot elevations sit in section views B and C of V-4 (none on section A) and in the isometric views. Both AR (rvt) and BK (ifc) are linked in the sections [AVK-V-F19, F20, F43, F68, F85, X03] |

### AVK-K (air cooling)

| | |
|---|---|
| Sheet set | AVK-K 1 general (12-column equipment table, drawing list with empty revision columns, 5 notes), 2 and 3 plans 1st and 2nd floor, 4 isometric [AVK-K-UK-SM-F01, F10] |
| Sizes, scales | A3 420.2x297 (1, 4), 594.1x420.2 (2, 3). Plans 1:100. Black and white, only fire-compartment lines cyan. PDFs from PDFCreator, page rotation 90, Helvetica in place of Arial [AVK-K-UK-SM-F01, F38, F73] |
| Annotation load | No dimensions, no room tags. One long 2.5 mm Arial note with leader per Daikin unit (model, kW, electrical data, size, refrigerant, mounting height, weight), a short pipe stub with leader tags `6 mm Ø` and `12 mm Ø`; routed pipe only in the isometric [AVK-K-UK-SM-F01, F32, X08] |
| Traps | Isometric says `+3.060 m` while notes say `montāžas augstums 2,4m`. Cadastre `05000060616` here against `05000050516` on AR, BK, EL [AVK-K-UK-SM-X08, REQ-F53] |
| Model side | Equipment symbols as families with the Daikin data available to the note. Not otherwise evidenced |

### UK (internal water and sewer)

| | |
|---|---|
| Sheet set | UK-1 general (drawing list with scale column, norms list of 8, legend of 19 rows, consumption table, technical indicators, 14 notes), UK-2 and UK-3 water plans (U1, U2, T3, T4), UK-4 axonometric with water-entry node scheme, UK-5 and UK-6 sewer plans (K1, K3), UK-7 roof plan, UK-8 axonometric K1, K3 [AVK-K-UK-SM-F03] |
| Sizes, scales | 848.4x420 (4), 601.4x420 (3), 427.4x297 (UK-1). Plans 1:100; UK-1, UK-4, UK-8 print a manual `M b/m` text over a title block that still reads `M 1:100` [AVK-K-UK-SM-X01, F71] |
| Annotation load | Only UK-7 has linear dimensions: 7 DIMENSION entities, 6 meaningful, measuring vent outlets from grid lines. Everything else is tags, notes and levels [AVK-K-UK-SM-F16, F19, F20] |
| Conventions | Pipe tag `Ū1 Ø 25 mm` (water), `Ø <d>` over slope in ‰ with decimal comma (sewer), 2.0 mm at 1:100; fixture and accessory codes Siz, Rm, K, U, Viz, DU, Inv.K at 2.2 mm. Thin leader, white mask. Colours U1 0000ff, T3 ff0000, T4 ff00ff, U2 0af5e3, K3 00ff00, K1 800000. Legend top right on UK-1 to UK-6 and UK-8 (none on the roof plan UK-7). Levels in metres: axonometric plain `3.05`, `2.71`, `0.38`; sewer inverts `t. -0,86`; absolute `+102,67 m LAS` [AVK-K-UK-SM-F11, F23 to F29, F36] |
| Traps | UK-7 text `0483` (0.11 mm dimension merged with 483 mm) and `7 735` typed over a measured 7811.7 mm. Legend colours differ from plan colours (K1, T4, U2). Notes say `pēc LAS` on UK-1 to 4 and `pēc arhitektūras plāniem` on UK-5 to 8. Five level notations mixed. `Ū1` with and without macron. `telpāmiekšlietu`, `izmnatot`, `Cauruļavdi`. STADIJA `BP` on UK-2 to 5-AU-01 [AVK-K-UK-SM-F59, F60, F62, F64, F66 to F68, F70] |
| Model side | System codes U1, U2, T3, T4, K1, K3 drive tags. View names like `Aksonometriskā shēma Ū1`; DWG block names are family - type - ElementId - view [AVK-K-UK-SM-F46]. That tags read parameters such as System Abbreviation or Mark is not evidenced |

### UKT (external water and sewer) and LKT (rain sewer)

| | |
|---|---|
| Sheet set | UKT-1 general (A4 portrait, B/M), UKT-2-AU-01 plan 1:500 (AutoCAD crop, A4), UKT-3 water profiles 1:100 (6 section viewports plus notes viewport), UKT-4 sewer profiles (3), UKT-5, 6, 7 imported-CAD details. LKT-1-AU1 general, LKT-2-AU2 plan 1:500, LKT-3 (9 sections), LKT-4, LKT-5-AU1 (about 17 sections), LKT-6, 7, 8 details. MS and TD each [UKT-LKT-F01 to F07, F06] |
| Sizes, scales | UKT-3 841x420, UKT-4 420x297, UKT-5 594x297, UKT-6 420x297, UKT-7 841x297, plans 420x297 or 209.9x297; LKT-3 841x420, LKT-4 841x297, LKT-5 841.1x420, LKT-7 594x297, LKT-8 841x297. Profiles 1:100; detail sheets print no scale (viewports 1:5000 to 1:20 inside imported CAD) [UKT-LKT-F02, F07] |
| Annotation load | Profiles: 1 section view per straight chain, named `<start node> - <end node>`; no view title or scale label printed. UKT-3 78 spot labels, UKT-4 29, LKT-3 89, LKT-5 181. Dimensions UKT-3 37, UKT-4 17, LKT-3 20, LKT-5 64. Plan sheets: no dimensions [UKT-LKT-F06, F08, F23, F67] |
| Conventions | Profile anatomy: ground strip, shafts and covers, pipe as double line, then 3 band rows (pipe label `OD 110 mm,` / `PE100-RC,  PN10`; bedding note `150mm SMILTS PABĒRUMS` / `UN 300mm APBĒRUMS VIRS CAURULES`; node-to-node length `10.64 m`), node name and shaft diameter rotated 90 degrees. Two dimension types: `AB_attalumi` (italic 1.8 mm) for crossings and `Diagonal - 2.5mm Arial` for node-to-node lengths, 2 decimals, suffix ` m`. Levels absolute LAS-2000,5, `000.00`: `z.a. 104.03` cover, `t. 102.09` invert, bare number shaft bottom or crossing; `*` flags `* atzīme precizējama;`. Slope `N.NN%` italic with flow arrow. Crossing utilities: small circle, thin vertical line, rotated 1.2 mm label. Node ids LK1-n, G1-n, R-n, LKM-n, U1-n, UM-n, K1-n. Rain sewer 008040 0.25 mm, water 0000ff, UKT-4 sewer drawn black. Four standard notes in their own notes viewport (2.0 mm UKT, 3.5 mm LKT) [UKT-LKT-F04, F05, F11 to F27, F31 to F35, F38, F55] |
| Revit-side UKT facts (task-provided, not reproduced) | The original brief gave Revit counts of Target (Project) SpotElevation 61, Ab_z.a 21, AB_teknes atz 13, Slope SpotSlope 20, AB_attalumi Linear 14 and Diagonal - 2.5mm Arial Linear 10, plus an extra linear type of 2.3813 mm. No finding could check them and no Revit model was read here, so treat them as unverified. Verified from the DXF: spot elevation text style 220 mm width 0.9 (2.2 mm at 1:100), slope Arial italic 200 mm (2.0 mm), AB_attalumi dimension text style 180 mm italic (dimtxt 183.65), Diagonal dimtxt 255.06. The PDF counts on UKT-3 plus UKT-4 (bare 54, z.a. 24, t. 12, slopes 17) differ from the brief's counts; spot dimensions may sit in views that are not on these sheets [UKT-LKT-F28, F68, F69, F13, F26] |
| Traps | `AB_attalumi` witness-line extension 0.164 on UKT but 0.787 on LKT exports: one name, two settings. UKT-3 labels inverts bare, others `t. `; LKT-6 `t.101.77` without space. A few cover tops are bare. Note and legend text sizes differ UKT against LKT. Diameter written `d1000mm`, `d1000 mm`, `OD250`, `OD 250 mm,`. LKT-3 and LKT-4 share one title. Drawing list on LKT-1 lists LKT-2-AU1 for LKT-2-AU2. UKT-2-AU-01 is an AutoCAD plot with a hand-made revision table, 0.59 mm cloud. Overprinted notes on UKT-5, 6, 7. Summary lengths differ from the schedule and the sum of runs. View names lag the node labels [UKT-LKT-F14, F76 to F87, X03, X04, X06] |
| Model side | Model pipe invert, cover top and shaft bottom at real absolute levels (LAS-2000,5) because the spot elevations are model-driven. Give shafts, gullies, nodes and hydrants the project ids so tags read them. Pipe type names carry the label (`OD 250 mm, PP, SN8`). Parameters `46_Sistema` (UKT-K1, UKT-U1, LKT-LK1), Zona `TR`, Stavs `-` on elements that reach the material schedule. Band rows, node lines and crossing symbols are detail lines and circles, not modelled pipes. Families seen: `ME_PE_concrete_shaft ring`, `Uponor_Bend_UndergroundDrainage`, `AB_Hydrant_DN100_pazemes` [UKT-LKT-F21, F23, F30, F32, F46, F70, F71, F73, F74, F75] |

### SM (heat substation and boiler room)

| | |
|---|---|
| Sheet set | SM 1 general with equipment schedule and drawing list, SM 2-AU boiler room plan 1:50, SM 3 principle scheme (3 raster pictures from manufacturer software), SM 4 two sections 1:50, SM 5 3D view. MS and TD [AVK-K-UK-SM-F02] |
| Sizes, scales | 601.1x420.2 (SM 1, 3, 4), 427.4x297 (SM 2-AU), 426.9x297 (SM 5). Title block `M 1:100` on SM 4 (two 1:50 views) and SM 5 (about 1:35) [AVK-K-UK-SM-F09, F71] |
| Annotation load | SM 2-AU 2 linear dimensions (equipment edge to grid), SM 4 and SM 5 spot elevations, mark tags in red boxes. PDF-only dimension `1805` on SM 4 [AVK-K-UK-SM-F16, F61] |
| Conventions | Pipe heights: `Spot Elevation - Target Filled`, mm, integer, no unit, no plus, minus for negative, relative to the 1st floor shown (554, 1356, -680), Arial 3.37 mm (DXF 120 at 1:50). Pipe tag `<system code> / DN<size> mm`, ISOCPEUR 2.5 mm. Equipment marks red Arial 4.23 mm in a thin red box with white fill, leader without arrow (AT1, CS1-5, SH1-3, ET1-3, DWB1, LG1-2). Section heads blue 003bbd with `SM 4`. Level heads light grey aaaaaa with name and mm. Schedule SM 1: Nr., Nosaukums, Modelis, Siltumjauda (Q), Elektriskā jauda, Masa, Ražotājs, footer `Kopā/ Grand total: n` [AVK-K-UK-SM-F21, F22, F30, F43, F44, F55, F13] |
| Traps | Every mark printed twice on SM 2-AU, SM 4 and SM 5 (black 3.9 mm under red 4.23 mm). SM 1 not updated after AU revision (ET1, ET4 missing; ET3 means expansion vessel in SM 1, heat pump in SM 2-AU). DWB1 600 against 630 kg. SM 1 drawing list headed `AVK-V`. Cyrillic С in `35°С`. Footer 86.56 against column sum 86.58. DWG spots 2650 and 100 not in the PDF. ARH. NR. `PCL/2023/263` on SM-2-AU-01 only. STADIJA `AU` on SM 2-AU [AVK-K-UK-SM-F61 to F65, F69, X02, X03, F72] |
| Model side | Mark of each equipment element equals the tag and the SM 1 Nr. Update the schedule in the same issue as a replacement [AVK-K-UK-SM-F30, F63] |

### EL (internal electrical)

| | |
|---|---|
| Sheet set | 24 sheets: EL-01 general (drawing list, documents, key data, load table); cable-tray plans EL-02, 03; lighting EL-04, 05; power EL-06, 07, roof EL-08; lightning protection EL-09, 10, tower EL-11, sections EL-12, 3D EL-13; single-line and panel-schedule sheets EL-14 to EL-23; equipotential diagram EL-24. One plan and one sheet per system per level, systems never combined [EL-F01, F03] |
| Sizes, scales | Plans 841.1x420 at 1:100; EL-01, 11, 13, 16, 18 to 24 A3; EL-14, 17 594x420; EL-15 420x594. MEROGS `100` on scaled and on most unscaled sheets, `b/m` on EL-19, 24; EL-13 3D is about 1:200 with `100` printed [EL-F02, F12, F13, F64] |
| Annotation load | 35 dimensions on 24 sheets: lightning meshes (EL-09, 10: 5 to 6 each), one 9-segment light-rail chain (EL-03), one tray-to-wall offset (`545`, EL-02), heights and 8 angular dimensions on EL-12. No spot elevations and no level heads; heights are text (`H=2570`, `h1100`, schedule column `Augstums no grīdas`) [EL-F17, F26, F29, F68] |
| Conventions | Linear type `1-100_2mm_Transparent` (Arial Unicode MS, 1.5 mm); angles in `Diagonal - 2.5mm Arial` and its Line Leader variant, `74°`. Tray tag 3 lines, Century Gothic 2.0 mm: type name / `<w> mm x <h> mm` / `L=<length mm>; H=<offset mm>`. Luminaire tag `<panel>-<circuit> (<type mark>)` 1.8 mm; sockets `<panel>-<circuit>` with `x2`, `h<mm>`; room tags small grey. Legend `PIEŅEMTIE APZĪMĒJUMI` top right, 13-note `PIEZĪMES:` block, `Iekārtu pieslēgumu saraksts <level>` on power sheets. Colours: trays and objects 008000 0.10 mm; on plans EL-09 to EL-11 roof conductor blue 0000ff 0.35 and down conductors red 0.5, earth parts green 0.7 on EL-09 (0.5 on EL-11); on the sections EL-12 all three are 0.5. Plan title `<N>. STĀVA PLĀNS` over `M 1:100` Arial 2.5 mm; view names `<level name incl. elevation> - <system>` [EL-F03 to F05, F19 to F21, F25, F27 to F35, F39 to F47, F53 to F56, F62] |
| Traps | Two grid bubble sets from two linked models on EL-03, 06, 08, 09, 10, 11. `<varies>` placeholder on EL-06. Truncated cells (`...`) and 6-decimal `Ia` values on panel sheets. Revision suffix `-AU<n>` (n = highest revision) but the EL-01 list and DATUMS not updated. EL-11 title wraps over the scale label. Same 13 notes on sheets where they do not apply. Title block type names contradict orientation [EL-F14 to F16, F48, F57, F58, F73 to F75, X04] |
| Model side | Type mark in the family name (`G3 - PL COMP 600 V 33W 840`, `GA1 - 1`, `D4_IR_sensors_za_360_grad_IP54`); panels labelled SS1, TSS1 to 3, TGS, DSS, MGS1, MGS2 (also RJKI, UPS). Tray types 200, 300, 400 x 60 mm, covered `Kabelu trepe ar vaku`, `Gaismeklu rene` 60 x 75. Levels named with elevation (`± 0.00 1. STĀVS`, tower `12.25 Sakaru tornis`). The tray tag H is relative to the view level, negative allowed. Link AR in every plan, other links vary [EL-F29 to F31, F37, F65, F27] |

### ELT (external electrical)

| | |
|---|---|
| Sheet set | ELT-01 general (boxed `ELT markas rasejumu saraksts`, text blocks I/II/III), ELT-02 0.4 kV site plan 1:250 on a survey underlay, ELT-03 single-line scheme (imported CAD), ELT-04 territory lighting scheme, TD-ELT-SA [ELT-UATS-EST-F01, F04, F46] |
| Sizes, scales | A3 420x297 for 01, 03, 04; ELT-02 841.1x420 (title block family literally `A CUSTOM 841x420`), scale `1:250` printed only on ELT-02 [ELT-UATS-EST-F07, F08] |
| Annotation load | ELT-02: 12 dimensions (trench sections and chains), X/Y node coordinates, `L=` run lengths, 330 survey spot heights, 71 `c.a.` labels. ELT-01, 03, 04: none [ELT-UATS-EST-F23, F30, F31, F51] |
| Conventions | Cable node coordinates two stacked lines `X=195190.15` / `Y=660072.68`, Tahoma 2.0 mm rotated 41 degrees; run lengths `L=22.98`, total `L=233.00(kopa)`. Levels absolute, `nnn.nn`, no sign: `c.a.nnn.nn` on plans (coloured like the line), `kont.a.` earth contour, `z.a. 104.05` appears only in the four cross-sections, with the crossing level `c.a. 102.97`, on a leader with an open V arrowhead. Trench cross-sections about 1:50: vertical chain at left, overall string (ground minus crossing level, `1080 = 104.05 - 102.97`), cover pair (800, 710 + 250), text override `min.250`. Dimension type `1-100_2mm_Transparent` (about 1.8 mm cap) although the viewport is 1:50. Existing networks grey aaaaaa 0.1 mm, proposed blue 0000ff 0.25 mm, earth strip green 008040, cable text red ff003f [ELT-UATS-EST-F16, F23 to F30, F43] |
| Traps | ELT-02-AU2 revised differently from UATS and EST (black revision rows, no red note, red cloud with boxed `1.`). ELT-01 lists `ELT-02` for `ELT-02-AU2`. Do not carry DXF dimasz or dimexo (75, 25, 50 mm after dimscale 304.8) into Revit unresolved [ELT-UATS-EST-F05, F12, F28, F29] |
| Model side | Built from Revit sheets whose content is largely imported CAD (survey layers, `KCD_ELT_shema_dwg`); cables are 2D lines on E-POWR-CNDT, not modelled. BIM requirement: cables and wires need not be modelled at LOD200 or 300. ELT IFC export view `EL IFC EXPORT` or `ELT IFC EXPORT` [ELT-UATS-EST-F46, F56, F57] |

### UATS (fire alarm)

| | |
|---|---|
| Sheet set | UATS-01 general (legend of 11 rows, drawing list of 6), UATS-02, 03 floor plans 1:100 (A1), UATS-04 structure scheme, UATS-05 battery calculation, UATS-06 equipment specification, TD [ELT-UATS-EST-F03, F04] |
| Sizes, scales | A3 420x297 (01, 04, 05, 06), A1 841x594.1 (02, 03). MEROGS printed only on plans (`1:100`); sheet layouts named `1 Stāvs`, `2 Stāvs` [ELT-UATS-EST-F07, F08, F52] |
| Annotation load | No dimensions on any UATS sheet. Position by grid heads, room tags (37 on UATS-02) and device tags [ELT-UATS-EST-F34, F38] |
| Conventions | Device tag `<type><loop>/<index>` (`D1/10`, `S3/2`, `AM15/1`), Arial 2.5 mm, no leader or box. UATS-04 uses a separate scheme `<type>1.<n>` (D1.1 to D1.95); these are two numbering systems, not one device in two formats. Room tag 1.5 mm number and area, 1.0 mm name; explication one decimal with `KOPEJA PLATIBA`. Cable as detail line style `UATS kabelis 2024 08`, red ff0000 0.30 mm over a very light underlay (aaaaaa 0.04 mm). Structure scheme is a drafting view `Struktūrshēma` (inferred) with one detail-component family per device box. Grid heads circle 4.5 mm; stagger grid 4 near grid 3. Revised sheet: sheet number red, red note `Lapa Nr. <X>-AU-1 ir veikta 1. izmaina. Lapa Nr. <X> ir anuleta!`, red revision row [ELT-UATS-EST-F12, F17, F35 to F38, F47, F50, F54] |
| Traps | Legend differs between UATS-01 and 04 (11 rows, black dot) and UATS-02, 03 (10 rows, red dot). Drawing list on UATS-01 shows `UATS-02/03` for `-AU-1`. Cancel note on UATS-02 reads `UATS-2-AU-1`. Cable weight 0.35 against 0.30 between scheme and plan sheets [ELT-UATS-EST-F05, F40, F53] |
| Model side | Devices are families (`IQ8Quad - Adresu siltuma detektora`, panel, call points, `Zemejuma elektrods`); cables are lines. Level text is absent: the floor is carried by the sheet title and view names `+ 0.00 1. STĀVS`, `+3.45 2. STĀVS`. IFC export per client instruction: view `Site`, Move to Internal Origin, 3D view with template `IFC Export` [ELT-UATS-EST-F38, F39, F56, F57] |

### EST (electronic communications, external)

| | |
|---|---|
| Sheet set | EST-1 general (legend `PIENEMTIE APZIMEJUMI EST SADALA`, 3 rows), EST-2 general plan 1:500 with networks, EST-3 network structure scheme on the building plan, EST-4 typical trench cross-sections `(bez mēroga)`, EST-5 specification; MS-EST, TD-EST [ELT-UATS-EST-F02, F41] |
| Sizes, scales | A3 (EST-1, 4, 5), A2 594.1x420.2 (EST-2, 3). Scale printed only on EST-2; EST-3 viewport 3.0127 (about 1:332) prints none [ELT-UATS-EST-F07, F08, F52] |
| Annotation load | Almost none: EST-3 has two survey-style dimensions (`LV TOPO 2012`, 1 decimal); the other EST DWGs have none (dim_count 0). 1182 survey spot heights and 132 `c.a.` labels on EST-2 [ELT-UATS-EST-F23, F31, F32] |
| Conventions | Annotation was authored in CAD (MULTILEADER 20 on EST-3, ACAD_TABLE, survey layers), so a Revit reproduction would use text notes with a leader and filled dark-grey arrowhead (inference, low confidence); observed text: grey 545454 3.0 mm `<n> x proj. caurule d<mm> (<owner>)`, rotated blue `O d<mm>` along the duct. Proposed duct blue 0000ff, building-attached pipe magenta ff00ff at 0.59 mm. Revised sheets as UATS (red note, `-AU-1`) [ELT-UATS-EST-F12, F16, F44, F45] |
| Traps | EST numbers are not zero-padded (EST-1) while ELT and UATS are. EST-5 quantities (corrugated duct D=50 mm 32+25+39 = 96 m, D=100 mm 48 m) differ from MS-EST (90 m, 47 m), and the EST-5 row numbering reads 1,2,2,2,2 then 6 (own check of the EST-5 and MS-EST page spans). The analysts rate any rule set for EST and ELT site plans as low confidence [ELT-UATS-EST-F05, F48] |
| Model side | Network objects are CAD-origin; recreate with text notes and prefixed spot elevations only after confirming in the Revit models [ELT-UATS-EST-F45, F46] |

### ESS-* (low-current: AS alarm, CI call or voice, PK access, TK telecom, VAS building automation, VN video)

| | |
|---|---|
| Sheet set | Per system: -1 general data (drawing list, used documents, legend), -2 first-floor plan, -3 second-floor plan, -4 structure scheme, -5 equipment specification, plus a Word TD. VAS differs: -1, -2, -3, -4 scheme, -5 cable log (not in scope), -6 specification. 30 drawing sheets [ESS-F01, F09] |
| Sizes, scales | General, scheme and specification A3 420x297 (TK-4 594x297, VAS-6-AU-1 594.1x420.2, VAS-1-AU-2 297x209.9); floor plans A1 841x594.1 at 1:100. MEROGS `M  1 : 100` (AS, PK) or `1:100` (others); blank on general, scheme, specification. Plan viewports are not exactly 1:100: CI-2 and VN-2 0.0092, TK-2 0.0096, VAS-2 0.0099, AS-2 and PK-2 0.01 [ESS-F02, F08, F54, X01] |
| Annotation load | No linear dimensions, spot elevations, levels, slopes or pipe sizes in the 36 PDFs; 0 DIMENSION entities in 30 DWGs. Mounting heights only as text (`h=2,5m` on VAS-2, `h=1,7m` on VAS-3). Position is device placement on the underlay, grid heads, room tags, device tags [ESS-F21, F22, F23] |
| Conventions | Plan text (Revit mm, PDF 1.397 x): device tags 2.5 mm, room number and area bold 1.5 mm, room name 1.0 mm, grid heads 4.5 mm. Room tag block `M_Room Tag - Room Tag`, stacked number, area with m2, name capitals. Explication `1.STAVA TELPU EKSPLIKACIJA` on the AS, PK, TK and VAS plans (not CI, VN): Telpas Nr. / Telpas nosaukums / Platiba, last row `Kopeja platiba`. Tag patterns AS `K0.8`, `C0.7`, `M1.7`, `DM1`; CI `01/02/A-3W`; TK `01/21-D`; VN `03/07-VN`; VAS `T 1.4.01`. Tags with a thin straight leader, no arrow (none on CI). One legend view per system (`ESS-AS apzimejumi`), heading `Pienemtie apzimejumi:`. Cable colours: CI A red, B green, call blue 0.30 mm; TK blue 0.30; PK blue and green 0.34; VN blue 0.34; AS red signal, blue data. Revised sheet: red note `Lapa Nr.<new> ir veikta <n>. izmaina. / Lapa Nr. <old> ir anuleta!`, red revision row except the black date [ESS-F10 to F19, F27, F34, F39, F40, F44, F45, F49, F50] |
| Traps | Room 1.19 `PRIEKSTELPA` reads `Not Placed` on AS-2, PK-2, VAS-2; TK-2 total 1252.4 against 1241.0. Stray `B'` and `1'` grid bubbles on TK-2 (17 heads, other systems 11). AS-2 view title overprints tag IC-3. AS-2 cancel note says `ESS-AS` without `-2`. VAS legend colours contradict the plan (VAS-1 against VAS-2 and VAS-4). Area decimals 2 (AS, PK, VAS) against 1 (CI, TK, VN). Revision dates `12.2024.`, `28.01.2025`, `28.01.2025.`. Decimal comma and point mixed in cable specifications. PK-4 duplicates AS-4. VAS-1-AU-2 title block damaged (A3 plotted on A4). File author code AS against AM [ESS-F20, F30, F35, F39, F57 to F61, F07, X02] |
| Model side | AR and EL are linked as grey underlay (an AVK_A link block also appears). Every room must be placed with number and name because tags and the explication read them. Plan views `ESS-AS 1_STAVS`, legend views `ESS-<SYS> apzimejumi`, scheme views `ESS-CI strukturshema`. Device families `<Family> - <Type>` (`PIR detector`, `Card reader`, `Camera dome`, `Rozete RJ45 VA`). Cables are line work on `ESS CI Kabelis 2024 08`, `ESS TK Kabelis` (E-CABL-TRAY layers are empty), so Cable Tray elements are not needed for these sheets. Scheme sheets (-4) are imported DWG blocks on a grey layer [ESS-F20, F46 to F53] |

### GP (site plans: GP-1, GP-2, TS-CD-3, TS-CD-4, TS-L-5, TS-L-6)

| | |
|---|---|
| Sheet set | GP-1 general (aerial image, legend, 10 notes, drawing list, no dimensions). GP-2 master plan (grid chains, 15-item `OBJEKTU UN BUVJU EKSPLIKACIJA`, TEP table, building parameters, legend, notes, `IZMAINU TABULA`). TS-CD-3 vertical plan (spot elevations, slopes, earthwork tables). TS-CD-4 pavement plan (ZS and ZA tags, pavement table, coordinates). TS-L-5 landscaping (ZI tags, plant table, 1:200 hedge details). TS-L-6 traffic and pedestrian scheme [GP-GEN-F01, F02] |
| Sizes, scales | GP-1 A3 no scale; GP-2 A2 1:500; CD-3 A1 1:250; CD-4 A2 1:500; L-5 841x420.2 1:500 with two 1:200 details; L-6 A2 1:500. GP-1 shows a dash in MEROGS [GP-GEN-F01, F05, F63] |
| Annotation load | DIMENSION entities in the sheet DWGs (dxfscan `dim_count`): GP-2 60, CD-3 16 (grid chains only), CD-4 131 (14 radial `R` values in the PDF), L-5 211 (sheet DWG; 65 in the model-only DWG; hedge details such as 103 x 0.60), L-6 16 (grid chains only). CD-3 also has 288 spot elevations and 147 slopes. GP-1 and DOP-01 none (the DOP-02 DWG was not scanned) [GP-GEN-F16, F17, F25, F26, F45, F46] |
| Conventions | One linear type, DWG name `Arial_2_0mm__0_01m_` (Revit name probably `Arial 2.0mm (0.01m)`, verify): 2.0 mm Arial Narrow, oblique tick, text above the line, **metres with two decimals including trailing zeros**, no unit (`15.35`, `0.70`, `66.40`, `6.00`). Grid chains bottom and east on CD-3, CD-4, L-5, L-6; top, bottom, east on GP-2. Radial type `Arrow_2mm_Arial` with `R` prefix (`R3.00`). Spot heights absolute `ddd.dd`, no sign, no `z.a.`: proposed paving red, lawn green, ArialNarrow Italic 2.0 mm; slopes percent one decimal on a filled arrow. Corner coordinates `X 195165.32` / `Y 660036.30` (X northing). Tags ZS-n, ZA-n, ZI-n in boxes with arrow leaders. Datum box `±0.00=104.20`. Survey underlay washed out (aaaaaa 0.08 mm, Tahoma 1.37 mm). Numbered `Piezimes:` block on GP-2 (9 notes), CD-3, CD-4, L-5 and L-6 (7 notes each) with standard wording (`Rasejumus nemerit!`). Two DWG sets per view, the sheet version and a model-only `Koordinatas` version in LKS-92 [GP-GEN-F11 to F14, F19 to F26, F31, F38 to F46, F48, F54] |
| Traps | Grids 3 and 4 are 0.70 m apart so bubbles overlap and read `34`. Cadastre mixed `05000050516` and `05000060616`. STADIJA `BP (izmainas)` on GP-2 and CD-4 but not on revised CD-3. AU suffix in three spellings. Same lawn area 2375.80 on GP-2 and 2375.9 on CD-4; comma and point mixed in the CD-3 earthwork table. PDF and DWG are different revisions (dates, sheet codes). Postcodes LV-5420, LV-5417 (BA), LV-5404 (VD-10). DWG dimension header dimtxt is about 2.3 percent off the real block text: read the DIMBLOCK. Revision marks are red rectangles, not clouds. PDF provenance paths from another folder tree [GP-GEN-F06 to F10, F59, F60, F62 to F72, X01, X05] |
| Model side | Grids named `1` to `6`, `1'`, `2'`, `A` to `E`, `A'`, `B'` with head family `Grid - 4.5mm` on both ends. Site elements are Revit families (RPC trees, wheel stops, signs) over an imported survey DWG, plus detail lines and filled regions. The plan is rotated on the sheet with a tilted north arrow (Project North against True North, inferred). ZS-1 to ZS-8 table is a Revit schedule (layer G-ANNO-SCHD) [GP-GEN-F15, F49 to F54, X01] |

### DOP (construction organisation)

| | |
|---|---|
| Sheet set | DOP-0001 (DOP-01) general indicators A3, DOP-0002 (DOP-02) site organisation plan A3 stated 1:500: facility blocks A to F, hazard-zone table, crane diagram, tree-protection detail; DOP-0003 is a 10-page Word text. Plotted from AutoCAD 2024 with Revit-style content [GP-GEN-F03, F47, F58] |
| Conventions and traps | DOP-01: no dimensions (DOP-02 DWG not scanned). DOP-02 prints text at about 0.66 to 0.70 of GP-2 size, so its true plot scale is probably near 1:700 (not measured). DOP-01 says 104.0 m; its DWG layout reads sheet `AR-01`. Cadastre differs between PDF and DWG. File type `M3` used for 2D PDFs [GP-GEN-F60, F62, F64, F69, X05, REQ-F66] |

### BA, SA, UPP, VD (documents)

| Code | What it is | Notes |
|---|---|---|
| BA | 43 A4 pages of bill-of-quantities lists from Excel through PDF24 (Times New Roman 2.88 mm) | Decimal point, 2 decimals, units `m2`, `m3`, `kompl.`, `gb.` in ASCII. Postcode LV-5417 in the address line on 20 of the 43 pages [GP-GEN-F04, F57, F66] |
| SA | 2 A4 Word pages `Skaidrojosais apraksts veiktajam izmainam` (also `SA-AVK-A`, `-AVK-V`, `-UK` as file type SA) | No annotation. AVK SA states unshown dimensions may be taken from the scale [GP-GEN-F04, REQ-F66, AVK-V-F41] |
| UPP | 11 A4 Word pages | No annotation [GP-GEN-F04] |
| VD | Administrative, tender, cadastre, payment, insurance, arborist documents; VD-4 is a 129-page technical specification | No annotation. Source of the requirement text (revision numbering) [GP-GEN-F04, REQ-F34, REQ-F48] |

MS (material quantity sheets) exist for AVK-A, AVK-V, SM, UKT, LKT, EST and GP (MS-TS); TD or SA texts for most sections. MS-UKT and MS-LKT are Revit schedules with the project parameter `46_Sistēma` as a column; MS-TS uses a decimal comma. [AVK-A-F02, AVK-V-F01, AVK-K-UK-SM-F02, UKT-LKT-F73, GP-GEN-F04, GP-GEN-F57]

---

## 6. Model-side rules across disciplines

What the sheets reveal about objects that must exist in the model so that a tag, a spot elevation or a schedule can show the value. All observed on KCD BP exports, none proven in Revit.

| Topic | Rule | Ids |
|---|---|---|
| Levels | Level names carry the elevation: `± 0.00 1. STĀVS` at 0, `+3.45 2. STĀVS` at 3450 mm, `JUMTA PLĀNS` at 7500 mm (AVK-V, EL), tower `12.25 Sakaru tornis`. The name is reused as the `Stāvs` value of schedules. Use identical level names across disciplines and share the grid and level model early (requirement) | AVK-V-F42, F43, EL-F27, REQ-F16 |
| Spot elevations | They are Revit spot dimensions on model elements, so the element must exist and be drawn in the view. Counts of spot families equal the level texts on UKT profiles, AR-09 and AR-23 (not AR-07: 17 instances against 22 texts). Reference differs by discipline: AR sections and facades `+0.000` m relative to the 1st floor; BK `+0.000` signed; AVK-V mm absolute from ±0.00, centre of round duct, bottom of rectangular duct (note 2); SM mm relative to the 1st floor; UKT, LKT, GP, ELT, EST absolute LAS-2000,5. `pick_spot_face.cs` offers top, bottom or a string: a duct centre reading is unproven there | AR-1-F37, UKT-LKT-F23, AVK-V-F44 to F46, AVK-K-UK-SM-F21, UKT-LKT-F25, GP-GEN-F24 |
| Three spot types on profiles | `Target (Project)` bare level, `Ab_z.a` prefix `z.a. `, `AB_teknes atz` prefix `t. `, slope type 2.0 mm italic (mapping inferred from prefixes and counts; the type names are task-provided, not read from a model). Model pipe invert, cover top and shaft bottom at real absolute levels | UKT-LKT-F68, F74 |
| Type Marks | The tag text is the Type Mark or type name: AR (AS-n, IS-n, G-n, C-n, J-n, L-n, V-n, FS-n, D-n), BK (`FBS 24-3-6`, `AP-n`, `HCE220_n`, `SPn`), AVK-V terminals (`DVS-P-125`), EL (family name prefix `G3 - ...`), SM equipment marks equal the schedule Nr. Set them exactly as printed; the legend must match the tag (AR legend `GR-n` against plan `C-n`) | AR-2-F68, BK-2-F42 to F44, AVK-V-F19, EL-F65, AVK-K-UK-SM-F30, AR-1-F86 |
| Instance Marks | Door Mark = number plus hand letter (`38K`, `41L`), windows numbered from 01 (01 to 21 on the AR plan, 32 in the AR-16 schedule), rooms 1.n per storey with `IC-` and `VSC-` tenant rooms | AR-1-F45, AR-2-F29, F34, F35 |
| Rooms | Place every room with number and name; `Not Placed` rooms break the explication (ESS 1.19). Rooms (IfcSpace) on every level, covering all floor surfaces. Room areas must agree between sheets (AR 1259.6 against AVK-V 1266.7) | ESS-F20, REQ-F18, REQ-F78, AR-2-F30 |
| System naming | Heating `H11.1` supply and `H11.2` return, loops `C-M-<nn>-H-<floor>.<n>.<k>`; ventilation `PN1-P`, `PN1-N`, `PN2-P`, `N3`; water `U1`, `U2`, hot `T3`, `T4`, sewer `K1`, `K3`; external `UKT-K1`, `UKT-U1`, `LKT-LK1` in `46_Sistēma`; nodes `LK1-n`, `UM-n`, `U1-n`, `K1-n`, `G1-n`, `R-n`, `LKM-n`. Which Revit parameter holds them is not read from Revit | AVK-A-F17, F18, AVK-V-F14, UKT-LKT-F30, F32, F73 |
| Pipe sizes and labels | Pipe type or size carries the label text: `d35x1.5 (Fe)`, `Ø 25 mm`, `OD 250 mm, PP, SN8`, `OD 110 mm, PE100-RC, PN10`. Sizes must exist as modelled sizes | AVK-A-F14, UKT-LKT-F70, AVK-K-UK-SM-F26 |
| View names against sheet titles | Views are named separately from the title shown on the sheet (A-A, East, SS-1, `Kāpnes K-1 plāns 1`, `U1-1 - UH-1`, `Griezums LK1-1 - LK1-4`). EL views read `<level name incl. elevation> - <system>`, ESS `ESS-AS 1_STAVS`, `ESS-AS apzimejumi`. Set the viewport title separately | AR-1-F80, UKT-LKT-F06, EL-F28, ESS-F49 |
| Annotation objects | Section heads with sheet reference, level heads (`M_Level Head - Circle`), view titles, grid heads, revision clouds with tags and the revision table exist as Revit objects. Legends are legend views. Band rows and node lines on profiles are detail lines | AVK-V-F35, BK-2-F65, UKT-LKT-F71, F72, ESS-F50 |
| Cables and diagrams | Cables are 2D lines on named line styles (UATS, ESS, ELT); the client waives cable modelling at LOD200 and 300. Structure schemes are drafting views or imported DWG. Do not model Cable Tray for ESS sheets unless the BIM plan says so | REQ-F23, ELT-UATS-EST-F47, F56, ESS-F52 |
| Links and grids | Link AR in every plan; discipline links vary. Grids come from one source at one size (two linked grid sets show twice on EL). Shared coordinates LKS-92 and LAS-2000,5, no manual repositioning of links | EL-F57, F58, REQ-F15, F75 |
| Grids as modelled | Named `1` to `6`, `1'`, `2'`, `A` to `E`, `A'`, `B'` (GP). Grids 3 and 4 only 0.70 m apart overlap | GP-GEN-F15, F49, F67 |
| Phases and LOD | Existing, demolished and new phases; all demolition in AR and BK. LOD matrix per checkpoint (1.pielikums): AR 200 at Konceptualais then 300 from Starpposma; AVK, UK, UKT, LKT 200, 200, 300; BK, EL, ELT, ESS, EST, SM, UATS N/A, 200, 300; GP, TS-L 200, 200, 300. The annex text read does not say which checkpoint BP corresponds to | REQ-F17, F21 |
| Edit, do not recreate | Edit existing elements (GUID kept), use the native category tool, purge unused types, no overlapping finishes | REQ-F19, F30 |
| IFC parameters | Property set `NVA` attributes 00 to 70 in the annex order. Room number parameter spelling differs per discipline (`25_Telpas numurs` AR and ELT, `25_Telpas_numurs` AVK-A, `25_Telpas Nr` AVK-K, UKT, LKT, `25_Telpas Nr.` ESS, `04_Telpas Nr` EL). Read the model's parameter list before writing | REQ-F24, F44, F74 |
| Revision data | Revit revision clouds with a numbered tag and the title-block revision table (UKT, LKT, EL). EL revision numbers are one project-wide sequence, each sheet lists only those that apply | UKT-LKT-F72, EL-F10 |

---

## 7. Pre-issue traps seen across the set

Defects present in the issued KCD sheets. Check for each before issuing a sheet of your own.

| Trap | Seen on | Ids |
|---|---|---|
| Title block scale field not equal to the viewport scale, or a manual overlay | AVK-A 2 (`M 1:50` on 1:100), AVK-V V-5, 6, 8, SM 4, 5, UK-1, 4, 8, EL-13, ESS plans (viewports 0.0092 to 0.0099) | AVK-A-F54, AVK-V-F59, AVK-K-UK-SM-X01, EL-F64, ESS-X01 |
| Wrong title block family (MARKA, ARH. NR., scale inherited) | AVK-A 2 | AVK-A-X01 |
| Drawing list not updated after a revision suffix | AR-01, EL-01, LKT-1, UATS-01, ELT-01, GP-1, DOP-01 | AR-1-F87, EL-F14, UKT-LKT-F76, ELT-UATS-EST-F05, GP-GEN-F63 |
| Cadastre, datum, postcode differ between sheets and documents | All | REQ-F53, REQ-F56, GP-GEN-F66 |
| Legend colours or symbols differ from the drawn ones | UK, VAS, AVK-V, UKT-1 sewer, AR (GR against C) | AVK-K-UK-SM-F62, ESS-F39, AVK-V-F29, UKT-LKT-X06, AR-1-F86 |
| Level text without sign, comma and point mixed, five level notations | AR parapet `4.200`, BK-24 and BK-37, UK, GP | AR-1-F85, BK-2-X02, AVK-K-UK-SM-F23, GP-GEN-F65 |
| Placeholders and truncation: `<varies>`, `0.0 L/s`, `...`, `Not Placed`, `Name` | AVK-A 2 and 6, EL-06, EL-15, ESS AS-2, AR-02 | AVK-A-F57, F58, EL-F48, X04, ESS-F20, AR-2-F75 |
| Overlapping text and duplicate tags | AVK-A 2 and 6, AVK-V, SM (black under red), BK-02, BK-20, UKT-5 to 7 | AVK-A-F57, AVK-V-F78, AVK-K-UK-SM-F72, BK-2-F77, UKT-LKT-F83 |
| Leftover views and references | AVK-V V-4 (`Griezums A Copy 1`, `Section 11`), BK-14 stamp `AU-1` | AVK-V-F55, BK-2-F74 |
| Degenerate or overridden dimensions | UK-7 `0483` (0.11 mm), `7 735` over 7811.7 mm | AVK-K-UK-SM-F59, F60 |
| Schedule and sheet disagree | SM 1 against SM 2-AU, AVK-V MS against sheets, EST-5 against MS-EST, UKT-1 lengths | AVK-K-UK-SM-F63, AVK-V-F72, ELT-UATS-EST-F48, UKT-LKT-F81, F82 |
| PDF and DWG from different model states | SM 4, SM 5, GP, AR-08, AR-10 | AVK-K-UK-SM-F61, AR-2-F76, GP-GEN-F62 |
| Revision without cloud, or hand-made table, or colour lost in PDF | ESS (red text only), UKT-2-AU-01 (AutoCAD plot), BK-03 (black cloud) | ESS-F28, UKT-LKT-F09, BK-1-F53 |
| Sizes not plotted at 100 percent | BK-37 (about 97.4 percent), DOP-02, ESS plans | BK-1-F64, GP-GEN-F69, ESS-X01 |
| Spelling and encoding: missing macron, Cyrillic С, `U1`/`Ū1`, `Sypply` | UK, SM, AVK-V, ESS | AVK-K-UK-SM-F64, F65, F67, AVK-V-F85 |

---

## 8. Not examined

- Revit models: none was read. Every Revit-side mapping above (type names behind tags, parameters behind tag text, view filters behind colours) is inferred from exports.
- Findings dropped by verifiers are not used: AVK-A-F51, AVK-K-UK-SM-F53, F54, F57 and F75, AVK-V-F63, BK-1-F75 to F78, EL-F24, GP-GEN-F61.
- DWGs were read as scan data (`dxfscan`), not rendered. Four PDF pages (AR-05, UKT-3, AVK-V-4, GP-2) were viewed by the drafter and not re-viewed. Sheet sizes and counts, dimension styles and counts, INSUNITS, layer names, BA postcodes and the UATS cancel note were recounted from raw scans; every other statement rests on the group findings.
- Not read: LBN 202-18, the Solibri and BCF checks, BIM plan coordinate table (blank in the annex), layer and dimension tables of AVK-A and ESS beyond the scan fields, the full text of VD, UPP, BA and SA beyond their page counts, IFC property files other than through the REQ findings.
- Paper size family (exact against plus 7.4 mm) is tabulated from the scan; the cause was not established.
- Author codes and the zones JB and TR are practice, not defined in the documents; file types M3, RA, MS and TD are listed in the requirements but used loosely (M3 for 2D PDFs, SA in the type slot); level codes 00, 01, 02 are defined. [REQ-F06, REQ-F07, REQ-F64 to F66]
