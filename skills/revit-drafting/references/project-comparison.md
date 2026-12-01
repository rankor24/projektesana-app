# KCD and UCAK compared: what is the same, what differs

Two projects studied from issued PDF and DWG exports. Use this file to decide which rule is cross-project
(`general-rules.md`) and which must be read from the project (`kcd-*` and `ucak-*` files).

**Status: observed on KCD BP and UCAK MBP exports. Nothing here is live-proven in Revit.** No Revit model was opened by
either study. This comparison was made from the verified UCAK findings and the installed KCD skill files (the KCD findings were
used only to check that cited ids exist). No PDF or DWG page was re-opened for it. A UCAK finding with verdict "imprecise" was narrowed by the verifier: the corrected text is what is quoted (section 11).

## How to read

| Mark | Meaning |
|---|---|
| SAME | Seen in both projects with evidence from both. A candidate cross-project rule |
| SAME, values differ | The convention (what is done) is shared, the numbers are not. Rule is general, numbers are per project |
| DIFFERENT | Both studied, values or practice side by side. Never copy across |
| KCD ONLY, UCAK ONLY | Studied or present in one project only. Do not generalise |
| OPEN | The findings disagree with each other, or the point was not settled |

Ids: **K:** is a KCD finding id as printed in the KCD skill files (prefix = discipline group, for example `AR-1-F21`).
**U:** is a UCAK finding id from the 2026 UCAK study (`AR-EB`, `AR-JB-1`, `AR-JB-2`, `AVK-EB`, `AVK-JB`, `BK`, `EL-EB`,
`EL-JB`, `UK`, `NET`, `GP-SM`, `REQ`). The two studies both have `REQ-F..` ids with different meanings, so always read the
prefix. UCAK stage codes: **EB** = 2nd construction stage (existing fire depot rebuilt), **JB** = 1st stage (new building).
KCD also uses the zone code JB, but no KCD document defines it (K: REQ-F65): the two JB codes share only the letters.

## 1. Requirement documents, naming, delivery

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Stage code in title block | `BP` | `MBP`; one MBP built in two stages EB (2nd) and JB (1st) | DIFFERENT | K: REQ-F81; U: REQ-F24, REQ-F02 |
| Zone codes | JB, TR, defined in no document | EB, JB defined in SA-3; ZZ site-wide | DIFFERENT | K: REQ-F65; U: REQ-F02, REQ-F24 |
| Project code in file names | 3 letters (`KCD`, `NVA` for common files) | 4 letters (`UCAK`) | DIFFERENT | K: REQ-F05; U: REQ-F23 |
| GIPP (information delivery plan) | client template, 8 hyphen fields | same template and 8 fields | SAME | K: REQ-F04; U: REQ-F22, REQ-F03 |
| File-type code of drawings | `RA` (models `M3`) | `M2` (models `M3`) | SAME, values differ | K: checklist 1.4; U: REQ-F23 |
| Author code | two letters, mostly initials, one person with two codes | same, one person with two codes, two persons sharing `AG` | SAME | K: REQ-F64, checklist 1.9; U: REQ-F04, REQ-F42 |
| Issued file names and GIPP agree | no: PDF and DWG names differ, M3 used for 2D | no: duplicated numbers, leading spaces, PDF names without prefix | SAME (do not trust names) | K: checklist 1.6, 1.7; U: REQ-F38, REQ-F39, REQ-F40, AR-JB-1-F69 |
| Documents fix sheet size, font, text height, line weight, colour, layers, dimension style, title-block layout | no | no (only paint colours are regulated) | SAME | K: REQ-F79 (as quoted in kcd-conventions section 7); U: REQ-F20, REQ-F25 |
| Scale fixed by documents | no | yes, per section: networks 1:250, TS 1:200, architecture 1:100, engineering 1:100 to 1:10; GP sheet scale not stated | DIFFERENT | U: REQ-F11, REQ-F25 |
| Delivery formats | every sheet as PDF and editable DWG; models IFC and native | same | SAME | K: checklist 3.2; U: REQ-F26 |
| IFC version, property-set file, revision-number rule | named (IFC 2x3, txt per discipline, 001 / 001-1) | none named in the supplied documents | DIFFERENT | K: checklist 1.8, 3.2; U: REQ-F26, REQ-F08 |
| Percent completion on every drawing | required, absent from the sheets | required, absent from the 8 sampled sheets | SAME | K: checklist 2.12; U: REQ-F48 |
| Annotation must be model-driven | stated: annotations parameter-linked to model elements | documents say drawings are derived from the 3D models; no annotation clause found | DIFFERENT (stated requirement). Practice is the same: part of both sets is CAD-drawn | K: annotation-standard "How to use" 4; U: REQ-F10 |
| LOD | matrix per discipline and stage | LOD 200 for every part at MBP | DIFFERENT | K: REQ-F21 (KCD finding); U: REQ-F09, REQ-F25 |

## 2. Sheet sizes and scales

Sizes are PDF mm. In both projects no document fixes a size and sheets are strips cut to content (SAME). The strip length
differs, so a size from one project is not a target in the other. KCD PDFs add about 7.4 mm to ISO sizes on the long side
(K: AVK-V-F03).

| Sheet type | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Sheet size rule | none, strips cut to content | none, strips cut to content, not all sheets are strips | SAME | K: checklist 3.1; U: REQ-F29 |
| AR plans | 841.0 x 420.2; sections 841.0 x 297 | EB 1188.9 x 420.2 (AR-2-01..05); JB 1188.9 x 420.2 (4th floor), roof and elevations 841.0 x 297 | DIFFERENT | K: AR-2-F02; U: AR-EB-F02, AR-JB-1-F01 |
| AR details | AutoCAD 1:10 on 420.2 x 297 | AutoCAD A4 297 x 209.9 at 1:20 | DIFFERENT | K: AR-2-F22; U: AR-JB-1-F02, AR-JB-2-F61 |
| BK plans | 841.0 x 420.2, foundation plan 1188.9 x 420.2, A3 details | EB 841.1 x 420.1 (20-01), JB 10-, 20-, 40- series A0 1189.0 x 841.0 (JB 00-01..04 are 594 x 420 and 841 x 594) | DIFFERENT | K: BK-1-F04; U: BK-F03 |
| EL plans | 841.1 x 420 | 1189.0 x 420.0 | DIFFERENT | K: EL-F02; U: EL-EB-F05, EL-JB-F03 |
| UK plans | 848.4 x 420 | 1200.1 x 420.2 | DIFFERENT | K: AVK-K-UK-SM-F03; U: UK-F53 |
| AVK plans | 848.4 x 420, 601.4 x 420, 848.4 x 594 | JB 1170.2 x 420.2, roof 841.0 x 420.2; EB 1000.1 x 420.2, 899.9 x 420.2 | DIFFERENT | K: AVK-V-F03; U: AVK-JB-F03, AVK-EB-F02 |
| SM | mostly 601.1 x 420.2, 1:50 | A3 420.2 x 297, plan and sections 1:20 (EB plan 1:25) | DIFFERENT | K: AVK-K-UK-SM-F02; U: GP-SM-F49, GP-SM-F02 |
| Site master plan | A2 at 1:500 | 1188.9 x 420.2 at 1:500 | SAME scale, size differs | K: GP-GEN-F02; U: GP-SM-F11 |
| Plan scale | 1:100 | 1:100 | SAME | K: AR-2-F66; U: REQ-F11, AR-EB-F59 |
| Network profile | 1:500 horizontal, 1:100 vertical, band table under the profile | same | SAME | K: UKT-LKT-F04; U: NET-F63 |
| Title-block family name against sheet size | family says A2 on an A1 sheet (checklist 2.14) | family says A2 on EL-13 (printed 841 x 594), `A2 pag _420x1089_` on the 1189 x 420 EL plans, A2 on EL-14 (841 x 594) | SAME defect | K: AVK-A-F65, EL-F08; U: EL-EB-F13 |
| Small fixed 21.2 x 12 mm viewport at 1:1 in a Revit layout | seen on several exports (logo or marker) | seen on AVK, AR-JB, EL (purpose not stated here) | SAME | K: sheet-layout.md "Usable area"; U: AVK-EB-F52, AR-JB-1-F53 |

## 3. Title block and sheet identity

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Layout | one right-hand column, about 70 mm on AR, EL, UKT; BK 16 to 20 percent of sheet width | about 70 mm on AR, EL, SM, GP, about 50 mm on A4 details; BK about 75 mm fixed | SAME for AR, EL; BK DIFFERENT | K: AR-1-F64, BK-2-F13; U: EL-JB-F05, GP-SM-F09, AR-JB-2-F07, BK-F44, BK-F61 |
| Field set and order | STADIJA, OBJEKTS, ADRESE, KADASTRA NR, BŪVNIECĪBAS IEROSINĀTĀJS, MARKA, BŪVPROJ. VAD., BŪVPROJ. DAĻAS VAD., IZSTRĀDĀJA, RASĒJUMS, DATUMS, ARH. NR./PASŪT.NR., LAPA, MĒROGS, LAPAS NR. | same order and labels | SAME | K: kcd-annotation-standard section 3; U: REQ-F27, EL-JB-F05, AR-JB-2-F05 |
| Text sizes (PDF em) | captions 1.63, values 2.6, OBJEKTS 3.58 bold, STADIJA and LAPA Arial Black 3.25, MARKA 3.0 | captions 1.55 to 1.68, values 2.54 to 2.79, OBJEKTS 3.59, STADIJA and LAPA 3.22 to 3.25, MARKA 2.97 to 3.07 | SAME | K: annotation-standard section 3; U: REQ-F28, AVK-JB-F36 |
| STADIJA, ARH. NR., ADRESE, KADASTRA, OBJEKTS | `BP`, `NVA` (BK `BD307-2023`, SM `PCL/2023/263`), Siguldas iela 20 Daugavpils | `MBP`, `BD360-2025`, Krustpils iela 10 Rīga, cadastre 0100 121 2166, OBJEKTS on BK: Valsts ugunsdzēsības un glābšanas dienesta Ugunsdrošības un civilās aizsardzības koledžas mācību komplekss | DIFFERENT (project facts) | K: REQ-F81, REQ-F55; U: AR-JB-1-F06, GP-SM-F05, AVK-JB-F37 |
| Client | Nodrošinājuma valsts aģentūra, same address wording family | same client | SAME | K: REQ-F81; U: AR-EB-F08 |
| Same field holds different values on different sheets | cadastre 2 values, ARH. NR. at least 4 identifiers | cadastre 3 forms, postcode 1073 / 1035 / 3035, OBJEKTS spelling | SAME defect | K: REQ-F53; U: REQ-F44, REQ-F45, REQ-F47 |
| LAPA (sheet number) colour | 7f0000 on AR Revit, EL, UKT, LKT, BK; black on AR-01 and AVK-V | 7f0000 on AR-EB, GP-02, BK, UKT, AVK plans (EB and JB); black on AR-JB, AVK-01 (AutoCAD sheet), SAT, UK-07; EL disputed | SAME (varies by marka and model, copy the family) | K: AR-1-F65, REQ-F80; U: REQ-X02, REQ-F28, NET-X01, AR-JB-1-F06, AVK-JB-F36, AVK-EB-F06. OPEN for EL: U EL-EB-F09 says 7f0000, U REQ-X02 says EL-2 black |
| Client-name colour | 7f0000 on UKT, EL, ELT, UATS, EST | black on UKT-02, SAT, ELT, EL-EB; 7f0000 on BK and on AVK plans | DIFFERENT | K: UKT-LKT-F49, EL-F11; U: NET-X01, EL-EB-F07, BK-F44, AVK-JB-F36 |
| MĒROGS | typed text, forms `100`, `1:100`, `M 1:100`, `M1:100`, `B/M`; often wrong | typed text, forms `1:100`, `M1:100`, `M 1 : 100`, `b/m`; empty on the AR-JB sheets checked (P4, A4 details) and on BK; wrong on 5 AR-EB sheets | SAME behaviour, forms differ | K: annotation-standard "MĒROGS rule"; U: AR-JB-1-F09, AR-EB-F61, NET-F45, AVK-JB-F41, BK-F62 |
| LAPAS NR. | empty | empty (SAT-01 prints `Kopā lapas:9`) | SAME | K: ELT-UATS-EST-X01, BK-2-F14; U: AR-JB-1-F09, NET-X02 |
| Date | `dd.mm.yyyy`, trailing full stop varies by marka | `dd.mm.yyyy.`, `dd.mm.yyyy`, `yyyy.mm.dd` (BK) and Revit time stamps `12/5/2025 11:35` | SAME (no project format), values differ | K: REQ-F58; U: REQ-F46, AR-JB-2-F09 |
| Revision table | above the logo, IZMAIŅAS / DATUMS / APRAKSTS / IZM. IZDARĪJA, newest on top, red cloud 0.08 to 0.09 mm with `1.` tag | same structure, last column IZMAIŅAS VEICA, cloud 0.17 mm with `i1` tag (GP prints `1i`) | SAME structure, DIFFERENT details | K: annotation-standard section 4; U: AR-JB-2-F12, EL-EB-F11, REQ-F43 |
| Revision suffix on sheet number | `-AU-01`, `-AU1` | `-i1`, `-1i`; BK none | DIFFERENT | K: AR-2-F50; U: AR-JB-2-F02, REQ-F30 |
| Sheet number form | `AR-05`, `BK-17`, `EL-02`, `UK-2`, `AVK-A 3`, `SM 4` (one series per marka) | `AR-2-01` (group digit: 1 general, 2 plans, 3 sections, 4 facades, 5 details, 6 specifications, 7 insolation), `BK-20-01`, `EL-3`, `UK-06`, `AVK-A-02` (one running series across AVK) | DIFFERENT | K: annotation-standard section 3; U: REQ-F30, AR-JB-2-F02, BK-F62, AVK-JB-F38, EL-JB-F04 |
| Sheet title (RASĒJUMS) | viewport title text | `<EB or JB>. <name>. <n>. BŪVNIECĪBAS KĀRTA` on zone sheets, none on site-wide sheets | DIFFERENT | K: AR-1-F80; U: AR-EB-F05, REQ-F36, REQ-F50 |
| Drawing list typed and stale | yes | yes (AVK list names sheets that do not exist, AR list numbers two rows 35) | SAME defect | K: annotation-standard section 4; U: AVK-JB-F43, AR-EB-F79 |
| Title-block spelling and stray gaps | misspellings in issued set | `ciivilās`, `R īga`, `RAS ĒJUMS` | SAME defect | K: anomalies section 7; U: AR-EB-F76, AR-JB-1-F68 |

## 4. View titles, notes, legends, schedules

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| AR view title | plain 2 lines, name in capitals over `M 1:100`, 2.5 mm | bold underlined name over `M  1 : 100` (two spaces), 4.23 mm printed | SAME structure, styling differs | K: AR-1-F56; U: AR-EB-F59, AR-JB-2-F58 |
| BK and UK view title | underlined name over `M  1 : 100` | same form (BK-JB uses a numbered box, name, ` 1 : 100`) | SAME | K: BK-1-F54; U: UK-F60, BK-F34 |
| AVK-V plan title | circle, name 8.47 mm, ` 1 : 100` 5.64 mm | EB: same 8.46 and 5.62. JB: no printed view title (one stray default title on V-09) | SAME for EB, DIFFERENT for JB | K: AVK-V-F09; U: AVK-EB-F12, AVK-JB-F59 |
| AVK-A, AVK-K plan title | KCD AVK-A has view number, name, underlined scale; no KCD rule for AVK-K | no printed view title on A plans (K plans: no KCD rule to compare, OPEN) | DIFFERENT for A, OPEN for K | K: AVK-A-F41; U: AVK-EB-F12, AVK-JB-F59 |
| Printed title differs from Revit view name | yes | yes | SAME | K: AR-1-F80; U: AR-EB-F59 |
| General notes block | same 15 notes on every Revit AR sheet | once on AR-1-01 (JB 9 notes; EB 11 notes plus 9 general notes), short own notes per sheet | DIFFERENT | K: AR-1-F55; U: AR-EB-F48, AR-EB-F49, AR-JB-2-F17 |
| Unit and datum notes | note 1 mm and metres, note 2 relative zero, a no-scaling note | note 1 mm and metres, note 2 relative zero and LAS value, a `Rasējumu nemērīt` note on one sheet | SAME idea, wording differs | K: AR-1-F81; U: REQ-F33, AR-JB-2-F17, AR-EB-F48 |
| Legend heading | AR title case `Pieņemtie apzīmējumi`; BK and EL upper case | AR upper case `PIEŅEMTIE APZĪMĒJUMI`; UK `APZĪMĒJUMI:` | DIFFERENT for AR (a marka difference, not a project one) | K: AR-1-F59, BK-2-F53; U: AR-JB-2-F15, AR-EB-F50, UK-F56 |
| Legend content follows the sheet type | AR, EL, GP list only what the sheet shows | AR rows differ per sheet type | SAME | K: annotation-standard section 7; U: AR-EB-F50 |
| Legend colour or code does not match plan | UK K1, T4, U2 | UK JB K1; AVK-01 scheme blue for S21 | SAME defect | K: AVK-K-UK-SM-X06; U: UK-F56, AVK-EB-F44 |
| AVK sheet content | separate general sheet per sub-marka, legend and notes repeated on plans | one general sheet AVK-01, plans carry no legend or notes | DIFFERENT | K: AVK-A-F34; U: AVK-EB-F04, AVK-EB-F46, AVK-JB-F48 |
| Room explication | one table, areas of varying decimals, KOPĀ row | two tables (explication and TELPU RAKSTURLIELUMI), area one decimal, volume two, KOPĀ row | DIFFERENT, same KOPĀ row | K: AR-1-F61; U: AR-EB-F63, AR-JB-1-F44 |
| Specification schedules | NR. / MARKA / PRETSKATA SKICE / IZMĒRS / PIEZĪMES / SKAITS; spec tables Calibri | Marka / Nosaukums un sastāvs / Skaits / Laukums / Loga platums x augstums; EL spec Times New Roman | DIFFERENT | K: AR-2-F42; U: AR-EB-F66, EL-EB-F59 |
| Totals and arithmetic checks | footers wrong in places | EB SM-01 heat sum, UKT run sums wrong | SAME defect | K: AVK-K-UK-SM-F69; U: GP-SM-A01, NET-F72 |

## 5. Dimensions

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Geometry of a linear dimension | text above the line and aligned, oblique ticks, no arrowheads | same | SAME | K: kcd-conventions section 2; U: AR-EB-F87, AR-JB-2-F27, BK-F57 |
| Text direction | horizontal left to right, vertical bottom to top | same | SAME | K: AR-1-F32; U: AR-JB-1-F36, AR-JB-2-F28, BK-F16 (only the 0 and 90 pattern is firm) |
| Number format on AR, BK, EL, UK | integer mm, no unit, no separator | same | SAME | K: AR-1-F21; U: AR-EB-F87, BK-F57 |
| Rounding of Revit plan dimensions | real geometry (733, 367, 2868) | EB AR to 5 mm in the type (7073 prints 7075); JB AR and EL to 10 mm (1403.1 prints 1400); BK existing structure to 10 mm with ` *`, new structure exact | DIFFERENT | K: AR-1-F21; U: AR-EB-F18, AR-JB-1-F30, EL-JB-F23, BK-F58 |
| Chain against overall | should sum | rounded chains drift (41830 against 41835) | SAME check, drift is UCAK ONLY | K: BK-1-F27; U: AR-EB-F20, BK-F65 |
| Type name tells size | no: `Diagonal - 2.5mm Arial` is 2.5, 2.0 or 2.5 Arial Narrow by model | names encode size, font, colour, rounding (`2 mm - Reals - Arial N - BLACK - ROUND 10`) but `Diagonal - 2.5mm Arial` also exists on SM | SAME rule: read the type | K: kcd-dim-types "The one rule"; U: AR-JB-1-F27, GP-SM-F41 |
| AR plan type values (export-derived) | text 2.0 Arial Unicode MS, black; tick 1.5, offset 0.5, extension 1.0, gap 0 | text 2.0 Arial Narrow, grey (797979 EB, 2a2a2a JB); tick, offset, extension 2.0, gap 0.2 | DIFFERENT. Both sets of tick values are derived from DWG headers, not read from Revit | K: AR-2-F14; U: AR-EB-F22, AR-EB-F24, AR-JB-2-F27 |
| Text size by marka | 2.0 AR (1.5 and 2.5 on some AR chains), 2.0 or 2.5 BK, 1.8 to 2.5 elsewhere | 2.0 AR, 2.5 BK, 2.5 or 1.8 SAT, 2.0 or 2.5 SM, sizes 2.25 to 3.88 printed on NET | SAME rule: size varies by marka, read it | K: kcd-dim-types; U: BK-F57, NET-F22 |
| Paper text size constant across view scales through per-scale style copies | AR IZMERI 201 / 100 / 40 at 1:100 / 1:50 / 1:20 | BK 1:50 uses half-size copies (125 at 0.02 = 2.5 mm) | SAME | K: AR-1-F18; U: BK-F17 |
| Interior strings | clear span and wall thickness in one string `200 \| 2900 \| 150` | same `5200 \| 150 \| 2630 \| 150 \| 2350` | SAME | K: AR-1-F24; U: AR-JB-1-F32 |
| Narrow values (150, 200) | text moved to a short leader | stays on the line (1 of 236 moved) | DIFFERENT | K: AR-1-X03; U: AR-JB-1-F35 |
| Tier order outward from the building | clear spans, opening and wall segments, grid chain, overall | opening, pier or wall segment, grid chain, overall | SAME order | K: AR-2-F06; U: AR-JB-2-F34 |
| Tier pitch at 1:100 | 2 to 5 mm AR, 5.4 to 5.9 mm BK | JB AR plan 6 to 10 mm (north 8.9, 9.8, 6.2); EB room strings 0.5 to 4 mm apart | DIFFERENT | K: AR-2-X06, BK-2-X06; U: AR-JB-2-F34, AR-EB-F28 |
| Outer tiers on every AR plan | AR-04 yes, AR-02 and AR-03 grids and overall only | EB floors 2 and 4 room strings only (floor 3 adds one outer 60245); EB floor 1 and JB 4th floor yes | DIFFERENT | K: AR-2-F10; U: AR-EB-F14, AR-EB-F28, AR-JB-1-F26 |
| Repeated equal spacings | each spacing its own dimension (11 x 200), or `n x step = total` template | each its own dimension (920 x21, 1219 x10) | SAME | K: BK-2-F32; U: BK-F65 |
| Typed override changing the number | forbidden, `<>` templates allowed | present in issued set (`max 400`, `1m*`, 13 on imported AR-5-01) | SAME rule, UCAK has violations | K: AVK-K-UK-SM-F59; U: BK-F65, AR-EB-F37 |
| AR sections | local clear heights, levels by spot elevation, no storey chain | same; KCD adds a grid chain and overall under the section | SAME for heights; grid chain OPEN (U AR-EB-F31 and AR-JB-2-F29 say none, U AR-JB-1-F37 says a grid chain and overall are present) | K: AR-1-F26; U: AR-EB-F32, AR-EB-F31, AR-JB-2-F29, AR-JB-1-F37 |
| AR elevations | one overall between outer grid bubbles | none (EB one stray 1790); JB: AR-JB-1-F39 says none, AR-JB-2-F30 finds overall 95900 under the facades | DIFFERENT (U groups differ) | K: AR-2-F21; U: AR-EB-F33, AR-JB-1-F39, AR-JB-2-F30 |
| AR roof plan | 31 dimensions | EB none; JB 37 (grid chain, overall) per AR-JB-2-F31, but AR-JB-1-F26 says the JB roof layout carries none (OPEN) | DIFFERENT | K: AR-2-F11; U: AR-EB-F29, AR-JB-2-F31 |
| AVK (heating, ventilation, climate) plans | no dimensions | no dimensions (0 DIMENSION entities in 14 EB and 18 JB DWGs) | SAME | K: AVK-A-F07, AVK-V-F39; U: AVK-EB-F16, AVK-JB-F06 |
| EL | 35 dimensions on 5 sheets | none authored; floor-plan PDFs print none, the JB floor-plan DWGs hold hidden dimensions of the linked AR (EL-JB-F20); EL-11, 12, 15 print a few (EL-15: 95900, 23340, 790, 1640) | DIFFERENT | K: EL-F22; U: EL-EB-F22, EL-JB-F19, EL-JB-F27 |
| UK | 7 dimensions on UK-7 | 0 on EB, 3 on JB UK-07, all grid to outlet | SAME | K: AVK-K-UK-SM-F19; U: UK-F52 |
| SM | rare, sections 2 to 3 | short vertical chain on sections with ` mm` suffix | DIFFERENT | K: AVK-K-UK-SM-F16; U: GP-SM-F38, GP-SM-F41 |
| Site plans | metres, 2 decimals, no unit, Revit-style, oblique ticks | metres, 2 decimals, AutoCAD style, filled arrowheads, blue | SAME unit and format, DIFFERENT graphics | K: GP-GEN-F12; U: GP-SM-F33, GP-SM-F15, GP-SM-F28 |
| Network profiles | dimensions in metres, 2 decimals, ` m` suffix | lengths and levels are band-table text, one decimal, no suffix; dimensions only for crossings and SAT details | DIFFERENT | K: UKT-LKT-F12; U: NET-F60 |
| Sheets listed as carrying no dimensions | ask first | ask first | SAME | K: checklist 6.7; U: AVK-JB-F06, AR-JB-2-F32, AR-JB-2-F33 |

## 6. Levels and datum

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Relative zero | one: +-0.000 = ground-floor finished floor = +104.200 LAS (AR-01 says 104.0) | two: JB +9.35, EB +10.97 LAS; each zero is a first-floor clean floor (BK-F25 and AR-JB-1-F64 say the existing building's, GP-SM-F18 says the new building's for JB: wording differs) | DIFFERENT | K: AR-1-F84, REQ-F52; U: BK-F25, AR-JB-2-F17, AR-EB-F47 |
| Unit note | `izmēri doti milimetros, augstuma atzīmes metros` | `izmēri norādīti milimetros, augstuma atzīmes metros` | SAME, wording differs | K: AR-1-F81; U: REQ-F33 |
| Datum height written differently across sheets | yes (`+104.200`, `104,200 LAS`, `104.20`, `104.0`) | yes (9.35 against 9.15 on networks; roof note without LAS value) | SAME defect | K: AR-1-F84; U: NET-F72, AR-JB-1-F64 |
| Plan level marks | signed, 3 decimals, point, boxed or text | signed, 3 decimals (`+3.160`, `+4.300`) | SAME | K: AR-1-F35, AR-2-F23; U: AR-EB-F87, AR-JB-2-F37 |
| AR section and elevation marks | 3 decimals (`+0.000`), 2.0 mm | 2 decimals (`+14.11`, `+4.30`), filled triangle; EB text 2.5 mm (3.59 printed), JB about 2.0 Revit (2.8 printed) | DIFFERENT | K: AR-1-F36; U: AR-EB-F41, AR-JB-2-F37, AR-JB-1-F23 |
| BK section marks | signed, 3 decimals | signed, 3 decimals; JB plan tag `top / bottom (B=n)`, EB `top`, `bottom` | SAME for sections | K: BK-1-F37; U: BK-F59 |
| EL level marks | none, heights as text | plan marks boxed 3 decimals, facades 2 decimals, heights as text `h=0.5m` | DIFFERENT | K: EL-F26; U: EL-EB-F32, EL-EB-F34, EL-JB-F15 |
| AVK level marks | KCD AVK-V sections: integer mm; AVK-A red text | none on UCAK AVK | DIFFERENT | K: AVK-V-F44, AVK-A-F09; U: AVK-JB-F09, AVK-EB-F18 |
| Site and network levels | absolute `ddd.dd`, two decimals; UKT profiles with `z.a.` and `t.` prefixes | site plan absolute LAS 2 decimals; UKT and SAT profile levels in band rows, no prefix | SAME for site, DIFFERENT for profiles | K: GP-GEN-F24, UKT-LKT-F21; U: GP-SM-F17, GP-SM-F18, NET-F62 |
| Level name and mark agree | AR mismatches seen | EL-4 title 4.150 against mark +4.300; roof title +19.000 against 19.020 | SAME defect | K: AR-1-F89; U: EL-JB-F18, AR-JB-1-F64 |
| Decimal separator | dot on marks, comma in some tables and notes | dot on marks, comma in AVK, SM and SAT tables | SAME | K: REQ-X05, BK-2-X02; U: AVK-JB-F46, GP-SM-F53 |

## 7. Tags, leaders, fonts, text sizes

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Tag text comes from Mark or Type Mark, not typed | yes | yes (loaded `Tags - ...` families) | SAME | K: annotation-standard "How to use" 4; U: AR-EB-F55 |
| AR type-mark scheme | AS, IS, SS, G, GR or C, J, L, D, AD, K, M | same set, plus u-prefix (fire-rated), v (openable), ISS, sG, FDA, SA | SAME core | K: AR-2-F68; U: AR-EB-F51, AR-JB-2-F41 |
| Door tag | two lines, no frame, number plus hand letter over type | rounded pill, `D-7`, `uD-7`, size line below | DIFFERENT | K: AR-1-F45; U: AR-EB-F54, AR-JB-2-F41 |
| Room tag | stack: number bold 1.5, area `m²`, name 1.0 | boxed `floor- room` number only, 2.5 mm, area separate | DIFFERENT | K: AR-1-F47; U: AR-EB-F52, AR-EB-F53 |
| AVK-V terminal tag | type over integer flow in m³/h | type over integer flow in m³/h | SAME | K: AVK-V-F19; U: AVK-EB-F67 |
| AVK pipe tag | `H11.1 - d35x1.5 (Fe) - IH-1` | `S11- diameter-sign 22 +T25` (insulation mm) | DIFFERENT | K: AVK-A-F17; U: AVK-EB-F51, AVK-EB-F67 |
| MEP leaders | thin, no arrow on AVK-V; filled arrow on AVK-A | thin, no arrow on EB AVK duct and pipe tags; AVK tags of pipes, ducts, terminals, valves underlined | SAME for AVK-V, DIFFERENT for AVK-A | K: AVK-V-F51, AVK-A-F30; U: AVK-EB-F38, AVK-EB-F39 |
| Fonts | Arial, Arial Narrow, Arial Black; Century Gothic EL; ISOCPEUR AVK-V and SM; Ebrima BK titles | Arial Narrow, Arial Black; Times New Roman on AVK, SM and EL specs; ISOCPEUR on UK risers; Ebrima on roof slopes | SAME principle: font varies by marka, DIFFERENT fonts | K: annotation-standard section 9; U: AVK-EB-F21, GP-SM-F45, UK-F62, AR-EB-F74 |
| Print size against Revit size | Arial 1.41, ISOCPEUR 1.55; Arial Narrow stated as 1.3 in one file and 1.41 in another | Arial 1.41, Arial Narrow dimension text 1.41, bold room tag 1.29, Times New Roman 1.52, ISOCPEUR 1.55 | SAME: factor depends on font and style, measure it | K: kcd-dim-types, annotation-standard section 1; U: AR-EB-F87, AVK-EB-F21, UK-F62 |
| Roof slope | `4,0%` or `2.5%` beside open-V arrow | blue Ebrima `2.4%` or whole percent, filled arrow, text rotated along the fall (JB) | DIFFERENT | K: AR-1-F40; U: AR-EB-F74, AR-JB-1-F25 |
| Duplicate and default tags | Section copies, default view titles left | duplicate duct and device tags, default title V-09, `Section 51` | SAME defect | K: AVK-V-F55; U: AVK-JB-F57, BK-F33 |

## 8. Line weights, colours, underlay

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| AR Revit pens (PDF mm) | 0.08, 0.17, 0.21, 0.34, 0.47 | 0.08, 0.17, 0.21, 0.34, table frames 0.68 | SAME up to 0.34 | K: AR-2-F53; U: AR-JB-2-F43 |
| BK pens | 0.08, 0.21, 0.34, 0.47 | 0.08, 0.09 or 0.10, 0.15, cut 0.30 (JB sections 0.35), 0.50 | DIFFERENT | K: BK-2-F57; U: BK-F48 |
| MEP pens | heating 0.35 to 0.50, duct 0.25 | AVK services 0.08 and 0.17 over grey underlay; UK sewer 0.38 (EB K1 0.04) | DIFFERENT | K: AVK-A-F31, AVK-V-F28; U: AVK-EB-F41, UK-F35 |
| Linked architecture underlay | grey halftone, services on top | grey halftone (aaaaaa, a7a7a7), 0.05 to 0.08 | SAME, values differ | K: AVK-A-F32, EL-F53; U: AVK-JB-F64, EL-EB-F20 |
| System colours | AVK-V supply 2828ff, extract fd00fd; heating ff0000 and 0000ff; UK U1 0000ff, T3 ff0000 | AVK-V supply 0080c0, extract ff00ff; heating ff0000 and ff00ff; UK U1 0000ff, S3 ff0000 | DIFFERENT | K: AVK-V-F28, AVK-K-UK-SM-F36; U: AVK-EB-F43, UK-F55 |
| Plan colours match legend | mismatches | mismatches | SAME defect | K: AVK-K-UK-SM-F62; U: UK-F56 |

## 9. DWG export

| Convention | KCD | UCAK | Status | Evidence |
|---|---|---|---|---|
| Layer family | AIA-like: `A-ANNO-DIMS`, `G-ANNO-TEXT`, `G-ANNO-TTLB`, `G-ANNO-SCHD`, `S-GRID`, `A-AREA-IDEN`, `-IDEN` for tags | same names | SAME | K: annotation-standard section 11; U: AR-EB-F71, BK-F60 |
| Per-scale dimension layers | `A-ANNO-DIMS-100`, `-50` | AR `A-ANNO-DIMS-100`, `-200`, `-10`; SM has no suffix | SAME on AR, SM DIFFERENT | K: discipline-export-tables section 5; U: AR-EB-F71, GP-SM-F49 |
| MEP layer names | three-part `P-PIPE-IDEN` | four-part `P-PIPE-____-IDEN`, all systems on one layer separated by colour | DIFFERENT | K: annotation-standard section 11; U: AVK-EB-F52, AVK-JB-F27, AVK-JB-F28 |
| Title block and schedules | flat text, no attributes | flat MTEXT, empty attribute tags | SAME | K: AVK-A-F42; U: EL-JB-F12, BK-F60, AVK-EB-F52 |
| INSUNITS | 4 (mm) expected; 1 (inches) on many BK DWGs | EB 4, JB BK DWG 6 (m, dimlfac 1000) | DIFFERENT for BK-JB | K: checklist 3.5, kcd-anomalies-to-avoid section 8 (BK-1-F62, BK-2-F80); U: BK-F60, BK-F17 |
| Real dimension text height | DIMBLOCK height x viewport scale; header dimtxt reads 0.6 to 2.3 percent high | same rule; header 255.06 for 250 | SAME | K: kcd-dim-types "Reading a text size"; U: BK-F17, AR-EB-F22 |
| PDF and DWG show the same content | differ (SM 4, SM 5; AR-07) | differ: JB EL DWGs hold AR dimensions and tags the PDFs hide; UK DWGs freeze different layers; AR-5-06 dimensions outside the viewport | SAME defect | K: AVK-K-UK-SM-F61; U: EL-JB-F20, UK-F46, AR-JB-2-F73 |
| CAD-origin sheets | AR 1:10 details, BK 1:10 details, GP, UKT details | AR 1:20 details, GP site plans, UKT profiles and SAT-03; BK details are inside Revit | SAME for AR and GP, DIFFERENT for BK | K: AR-2-F22, BK-1-F19; U: AR-EB-F39, AR-JB-2-F61, GP-SM-F28, BK-F63 |

## 10. One-project items not listed above

Other one-project items (reissue suffix `-AU-nn`, `IZMERI` types, rounding in the type, revision tokens `i1`, two stages
with two datums, one AVK general sheet) are rows in sections 1 to 9 marked DIFFERENT, KCD ONLY or UCAK ONLY.

| Project | Item | Evidence |
|---|---|---|
| KCD ONLY | EL lightning and angular dimensions, AVK-A red pipe-level text, UKT `z.a.` and `t.` spot types | K: EL-F22, AVK-A-F09, UKT-LKT-F21 |
| UCAK ONLY | Compound grid names `1A..3H` (JB), BK element tag `top / bottom (B=n)`, SAT heat-route dimensions with decimal comma | U: AR-JB-2-F66, BK-F64, NET-F65 |
| UCAK ONLY | Title block of an AutoCAD sheet inside a Revit set (AVK-01, AR-5-01), leftover layouts from other sheets in a DWG | U: AVK-JB-F42, AR-EB-F77, EL-JB-X06 |

## 11. What was not examined, and open points

- Neither study read a Revit model: every tick, offset, extension, gap, rounding and text size is derived from exports.
- KCD side: only what the installed KCD files record. This comparison did not re-open KCD PDFs or DWGs.
- UCAK side: only the verified findings. A verdict "imprecise" on a UCAK id means the verifier narrowed the finding and
  the stored text is the corrected one, quoted as stored. About a third of the cited ids carry it (most REQ-F2x and F3x,
  AR-EB-F18, AR-EB-F28, AR-JB-2-F34, AVK-EB-F52, BK-F16, GP-SM-F49 and others). Numbers from them were not re-checked
  against the PDFs.
- Conflicts between UCAK groups, left open (the rows say OPEN): JB section grid chain (AR-JB-1-F37 against AR-JB-2-F29),
  JB elevation overall (AR-JB-1-F39 against AR-JB-2-F30), JB roof plan dimensions (AR-JB-1-F26 against AR-JB-2-F31), EL
  sheet-number colour (EL-EB-F09 against REQ-X02), AVK sheet-number colour (AVK-JB-F36 and AVK-EB-F06 say 7f0000 on
  plans, REQ-X02 says black on AVK-01, an AutoCAD sheet: read as plans against AVK-01).
- Not compared: MEP modelling rules, room-chain dimensioning, IFC property sets, schedules inside models.
- Discipline coverage differs: UCAK has no UKT-LKT split (it has UKT, SAT, ELT), no ESS, UATS or EST sheets in the
  studied set, and no AVK isometrics. Rows for those series are KCD ONLY by absence.