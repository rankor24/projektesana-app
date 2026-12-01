# UCAK MBP deliverable checklist

Run top to bottom before issuing a UCAK MBP drawing set (Krustpils iela 10, Rīga; Latvian sheets from Revit to PDF
and DWG; EB = 2nd stage, JB = 1st stage). One row is one check: mark pass, fail or ASK.

Status: **observed on UCAK MBP exports** and in the requirement documents. Nothing here is live-proven in Revit.
Tags: **[REQ]** stated in a requirement document (technical specification TS, GIPP template, explanatory note SA-3);
**[OBS]** seen on issued sheets only, a practice and not a rule; **ASK** documents or sheets conflict, do not choose
silently. Ids are verified finding ids (prefix = discipline group). Sister file: `kcd-deliverable-checklist.md`.

**Scope.** No supplied document fixes sheet size, font, text height, line weight, colour, CAD layers, dimension style or
title-block layout (REQ-F20, REQ-F25). Only paint colours are regulated. "Pass" for a format row means: same as the
issued sheets of the same marka and stage. The EIR (BIM requirements annex) and annexes Nr. 11-15 were not supplied.

**Audits you can run read-only** (UNPROVEN, compile-checked only): `audit_sheet_field_variants.cs` for rows 2.x,
`check_sheet_scales.cs` for row 3.3. Project Information fields are shared by all sheets of one model; read them with
`read_sheet_params.cs` and ask before changing one. One Revit model per discipline and zone (REQ-F07), so each model
needs its own run.

## 1. Names and numbers

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 1.1 | [REQ] File name has 8 hyphen fields: project, author, zone, level, file type, section, number, title | `UCAK-<AT|AG|OL|RV|EM...>-<EB|JB|ZZ>-<00|01..05>-M2-<section>-<number>-<title>`; models `M3` without number and title. Do not parse blindly: GIPP has duplicate numbers (AR-0002 shared by 10 sheets), leading spaces, level stored as number | REQ-F03, F39, F40, F41 |
| 1.2 | [REQ] Drawing type `M2` (KCD `RA`), project code 4 letters `UCAK` | Fields read from this project's GIPP, not from KCD | REQ-F23 |
| 1.3 | Zone code | JB new building, EB existing DEPO, ZZ site-wide. Floor-specific sheets use level `01..05`, others `00`; AR insolation floors 1, 2, 3 coded 01, 02, 00 (ANOMALY). ASK level code rule | REQ-F02, F24, F43 |
| 1.4 | Author code | Two letters of the responsible person; `GC` and `EM` are both Edgars Mucenieks, `AG` and `AV` map to two people each. ASK before choosing | REQ-F04, F42 |
| 1.5 | PDF and DWG of one sheet share one name | [OBS] delivered PDFs mostly do not follow the GIPP pattern (18 `ucak-`, 90 `bd360-`, 134 no prefix); renamed 2026 sheets use `ucak-at-jb-00-m2-ar-22-6-03-i1-jb-...`; the field after `ar-` (22) differs from the GIPP 4-digit number. ASK which pattern | REQ-F31, F38 |
| 1.6 | PDF and DWG both exist per sheet | [OBS] 244 PDFs, 225 DWGs; the gap is mostly AVK, EL, SM, SAT, UKT, GP, ELT; some PDFs are text documents | REQ-F51 |
| 1.7 | Sheet mark printed in LAPA equals the sheet number in the drawing list and the file name tail | AR-<group>-<nn>, BK-<group>-<nn>, AVK-A-02, EL-3, UK-06, SM-02, GP-02-1i, TS-L-05. Fails: AVK file names say `AVK-A-1`; EB UK DWG layouts differ from the printed number | AVK-JB-X02, UK-F33, REQ-F30 |
| 1.8 | Revision token | one spelling per set: AR `-i1`, GP `-1i`, SA-3 `1i`. ASK | REQ-F43 |
| 1.9 | Drawing list on the general sheet lists every issued sheet once, with titles equal to the sheet titles | Regenerate after any add or delete. Seen stale: AR-EB (two rows numbered 35, reference to AR-2-14), AVK-EB and AVK-JB (K, V, A numbers listed that do not exist), UK-01, EL-1 (scale column wrong), GP-01 lists GP-03 not issued | AR-EB-F01, AR-EB-F77, AR-EB-F79, AVK-EB-F45, AVK-JB-F53, EL-EB-F68, GP-SM-X04 |
| 1.10 | Delivery folder | [REQ] `E:\KC\03.03.04.MBP\<section>\<DWG|PDF|DOC>\[<EB|JB>\]` with xref subfolders | REQ-F52 |
| 1.11 | GIPP model rows | [REQ] for AR, UK, BK, AVK per zone one IFC and one RVT, one federated SMC `UCAK-BV-ZZ-00-M3-BIM`; unified coordinate system for every stage and section (except drawings) | REQ-F07, F08 |

## 2. Title block

Layout: `ucak-annotation-standard.md` section 2. Fields differ per marka and stage; read each set.

| # | Field | Check | Evidence |
|---|---|---|---|
| 2.1 | STADIJA | `MBP` (Arial Black 3.22-3.25). EL specification prints `P.R`: not a drawing | REQ-F27, EL-JB-F59 |
| 2.2 | OBJEKTS | 3 lines identical across markas: `Valsts ugunsdzēsības un glābšanas dienesta / Ugunsdrošības un civilās aizsardzības koledžas / mācību komplekss`. AR-EB AR-1..AR-6 print `ciivilās` (REQ-F47 adds the `koledžas` omission); spell-check | REQ-F47, AR-EB-F61 |
| 2.3 | ADRESE | `Krustpils iela 10, Rīga, LV-1073, Latvija`. Documents also say LV-1035 (GIPP, SA-3 cover) and LV-3035 (SA-3 header). ASK | REQ-F44 |
| 2.4 | KADASTRA NR | one spelling per set. Forms: `01001212166`, `0100 121 2166`, `Nr. 0100 121 2166`, TS pair `2219` and `1294`; SA-3 gives `01001212219001` for DEPO. ASK; do not copy from a neighbour sheet | REQ-F45, UK-X05 |
| 2.5 | ARH. NR./PASŪT.NR. | `BD360-2025` on every sheet; blank on TS-L-11 (fail) | GP-SM-X02 |
| 2.6 | MARKA | equals the section; JB SM-02..04 print `AVK`; AVK-V-08 prints overlapping `AR/AVK` | GP-SM-F07, AVK-EB-F06..F13 |
| 2.7 | BŪVNIECĪBAS IEROSINĀTĀJS | `Nodrošinājuma valsts aģentūra`, `Čiekurkalna 1. līnija 1 k-2, Rīga, LV-1026`; one or two spans differs per marka | REQ-F47 |
| 2.8 | Name rows | every row filled once; dates equal the issue date, not the print stamp | AVK-EB-F06..F13, AR-EB-X03 |
| 2.9 | DATUMS | one date format and one issue date for the set. Seen: `dd.mm.yyyy.`, `dd.mm.yyyy`, `yyyy.mm.dd`, `m/d/yyyy hh:mm` (print time). TS defines none. ASK | REQ-F46, AR-JB-2-F08 |
| 2.10 | LAPA colour | copy the marka: 7f0000 on AR-EB, AVK plans, BK, EL-1..13, GP-02, TS-L, UKT, SM-02..04; black on AR-JB, UK, SAT, ELT, EL-14, AVK-01, GP-01, SM-01/05 | REQ-F28, EL-EB-F08, EL-JB-F06, AVK-EB-X01, NET-F41, GP-SM-X03 |
| 2.11 | MĒROGS | see 3.3 | |
| 2.12 | LAPAS NR. | empty is the norm; [REQ] percent completion must show on every drawing and is absent on all 8 sampled sheets. ASK where | REQ-F14, REQ-F48 |
| 2.13 | RASĒJUMS | `<EB|JB>. <TITLE>. <n>. BŪVNIECĪBAS KĀRTA`, suffix on every zone-specific sheet (missing on AR-EB 6-04 and 6-11-x); GP none; punctuation per marka. Titles of BK-00-03 and 00-04 identical (fail) | REQ-F50, AR-EB-X02, BK-F72 |
| 2.14 | Revision table | AR columns IZMAIŅAS / DATUMS / APRAKSTS / IZMAIŅAS VEICA; cloud, tag `i1` and row agree (as on AR-JB i1 sheets); TS requires VDV revision numbers equal to the drawing list and changes shown on every drawing | REQ-F14, AR-JB-2-F11 |
| 2.15 | Title-block family | name equals paper size; A4 detail sheets use the 0.7-scaled variant | AR-JB-2-F07, EL-EB-F69 |
| 2.16 | Whole-sheet read-back | run `audit_sheet_field_variants.cs` per model; constants (address, cadastre, STADIJA, ARH. NR., client) show one value | REQ-F44, F45 |

## 3. Format, scale, export

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 3.1 | Sheet size | [OBS] no size rule; strips cut to content (see discipline sheet tables); AVK, EL, UK, GP-02 follow the building length | REQ-F29 |
| 3.2 | [REQ] Formats | bis.gov.lv: `*.dwg` and `*.pdf`; paper MBP 3 copies (LBN 202-18) plus electronic; file server previews ifc, dwg, jpeg, pdf; Sadales Tīkls wants pdf pages, route plans and schemes as dwg, specifications xls | REQ-F13, F21 |
| 3.3 | Scale text | equals the viewport scale on single-scale sheets (`check_sheet_scales.cs`); `b/m` or `B/M` on general and scheme sheets. Wrong in the issued set: AR-EB 2-03, 2-04, 2-05, 3-02, 5-01; EL-11; EL-1 list for EL-12/13; SAT-01 `M1:100` on about 1:570; SM-02 EB 1:25 listed 1:20. UCAK leaves MĒROGS empty on most AR-JB sheets: fill it (skill rule), flag the difference | AR-EB-F61, EL-EB-F67, NET-F73, GP-SM-A02, AR-JB-2-F10 |
| 3.4 | [REQ] Scales by section | networks 1:250; TS 1:200; architecture 1:100; engineering 1:100 to 1:10. GP-02 at 1:500 is a deviation only if it is the TS: ASK | REQ-F11, F49 |
| 3.5 | View title | present on every plan; level in the title equals the plan level mark. Fails: UK JB 3rd floor, AVK-V-09 default title, EL-JB EL-4 (4.150 vs +4.300) | UK-F34, AVK-JB-F58, EL-JB-F18 |
| 3.6 | PDF versus DWG parity | same model state and visibility. Fails: EL-JB DWG holds AR dimensions and tags the PDF hides; EL-2/3 DWG lacks symbol layers; AVK-V DWG levels differ from file name; UK frozen `A-ANNO-DIMS` | EL-JB-F20, F55, AVK-EB-F53, UK-F46 |
| 3.7 | DWG export | Revit AIA layers (`G-ANNO-TTLB`, `A-ANNO-DIMS`, `P-PIPE-____-OTLN`); title block flat text; BK-JB DWG in metres (INSUNITS 6) vs EB mm: state units to the receiver | AR-EB-F71, BK-F17 |
| 3.8 | PDF quality | plotted at 100 % (EL-13 prints about 1.41x); notes not clipped by the title block (EL-12); rotated pages read; no stray temp paths in PDF title | EL-EB-F70, F71, AR-EB-X03 |
| 3.9 | IFC | [REQ] unified coordinate system; LOD 200; schema version and property-set file not stated: ASK | REQ-F08, F09, REQ-X01 |

## 4. Units, levels, numbers

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 4.1 | Dimension units by sheet type [OBS] | AR, BK, EL link: integer mm, no unit. SM sections ` mm` suffix. GP: metres 2 decimals. Heat route SAT: one decimal. AR rounded to 5 mm (EB) or 10 mm (JB); BK existing structure 10 mm with ` *` | AR-EB-F18, AR-JB-1-F28, BK-F07, GP-SM-F41 |
| 4.2 | Level marks | plans 3 decimals signed, sections and facades 2 decimals signed (AR); keep the sheet type's form; `±0.000` only in legends and notes | AR-JB-2-F35, F36 |
| 4.3 | Datum | JB +9.35 LAS, EB +10.97 LAS; each note and datum box states its own zero; a mix of 9.35 and 9.15 (SAT) is a fail. TS-L plan markers `±0.00=9.35`, `±0.00=10.97` | REQ-F32, NET-F72 |
| 4.4 | Notes | unit note present on AR plan sheets (`Izmēri norādīti milimetros, augstuma atzīmes metros.`); roof notes match the standard datum note | AR-JB-1-F64, F13 |
| 4.5 | Area format | one decimal with `m²`, volumes `m³`; sum rows equal the sum of the rows after rounding (EL-2/3 4964.7 vs 4964.6; AR KOPĀ row) | REQ-F34, EL-JB-F38 |
| 4.6 | Decimal separator | one per table: point on AR and EL, comma in SM, AVK, SAT tables | GP-SM-F53, AVK-JB-F46 |
| 4.7 | Typed overrides | none that change a measured number (`max 400`, `1m*`, `min. 150` seen) | BK-F65, AR-JB-1-X05 |
| 4.8 | Units in tables | `m³` for concrete and volume (UKT/SAT quantities showed `m2`) | NET-F76 |

## 5. Tags, legends, schedules

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 5.1 | Tag text equals schedule key | AR wall, door, window, floor tags vs specification marks (padding `IS-04` vs `AS-1.2`); BK marks vs BK-00-02 (BS1, SL2 duplicated); EL type numbers vs `Gaismekļu tabula` and `Skaits` | AR-JB-2-F80, BK-F71, EL-JB-F30 |
| 5.2 | Legend equals plan | legend colours, sample values, abbreviations match the sheet (UK K1 b85c5c, AR `+7.85`, AVK-01 S21 blue) | UK-F56, AR-JB-1-F71, AVK-JB-F24 |
| 5.3 | No placeholder values or default names | no `<varies>`, default `Space` room names, default view titles, `Section 51` | AVK-EB-F56, BK-F35 |
| 5.4 | No duplicate or overlapping tags | duct plus device tag on one fan (V-12); room tags overlapping; slope labels duplicated | AVK-JB-F57, AR-JB-1-F67 |
| 5.5 | Tag every floor | AVK-V-06, 08..10 untagged in the issued EB set | AVK-EB-F33 |
| 5.6 | Grids | AR link grids shown consistently; narrow gaps flagged (1D/2A at 450 mm) | AR-JB-2-F66 |
| 5.7 | Specification and scheme sheets | totals equal rows; heights and sizes agree (door 910/930, window 1200/2400); AR-6-05 code key complete | AR-JB-1-F65, F66 |
| 5.8 | Hide linked dimensions | EL and UK views hide the AR link's dimension, wall and door tag categories | EL-EB-F21, UK-F09 |

## 6. Open questions for the user

1. Postal code (1073, 1035, 3035) and cadastre form (REQ-F44, F45).
2. One date format and issue date for the set; date stamp vs fixed text (REQ-F46).
3. Revision token `i1` vs `1i`; file-name number pattern (4 digits vs sheet mark) (REQ-F31, F43).
4. Level code for floor-specific sheets; author codes GC/EM, AG, AV (REQ-F42, F43).
5. Where to show percent completion (REQ-F48); whether TS asks `M 1:200` for the general plan (REQ-F49).
6. IFC version and property-set file; number of stages (two or "three", TS L1151) (REQ-X01, F08).
7. Dimension rounding (5 vs 10 mm) and the meaning of ` *` on BK EB dimensions: no sheet defines it (BK-X01).
8. LAPA colour (7f0000 vs black) and client-name colour (REQ-F28, GP-SM-X03).
9. MĒROGS: fill it on every single-scale sheet, or follow the empty UCAK practice (AR-JB-2-F10).
10. Whether to reproduce CAD-origin sheets (AR-5-05..07, UK plans, GP, SM-01/05, EL-14, UKT, SAT) in Revit at all.
