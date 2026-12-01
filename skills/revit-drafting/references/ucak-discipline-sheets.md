# UCAK MBP discipline sheet cheat sheet

Project UCAK (Krustpils iela 10, Rīga), stage MBP, EB = 2nd stage, JB = 1st stage. Per discipline and stage: sheet set,
sizes, scales, annotation load, traps, model-side implications, PDF versus DWG. Companion of `discipline-sheets.md` (KCD).
Cross-cutting rules, tag patterns and title block: `ucak-annotation-standard.md`. Pre-issue: `ucak-deliverable-checklist.md`.

**Status: observed on UCAK MBP exports, none live-proven in Revit.** Ids are verified finding ids. Sizes are PDF mm.
"Dims" = linear dimensions printed. Origin: R = Revit export, C = AutoCAD, Z = ZWCAD (REQ-F19).

## 1. Project-wide facts

| Fact | Value | Ids |
|---|---|---|
| Stages and zones | MBP delivered once, built in two stages: JB 1st (demolition of old warehouse, new UCAK building, networks), EB 2nd (reconstruction of existing fire depot DEPO); ZZ site-wide. TS L1151 once says three stages (ASK) | REQ-F01, F02, X01 |
| Models | only AR, BK, AVK, UK (plus UR survey, EB): one RVT and one IFC per discipline and zone, plus one federated SMC. So one Revit file per discipline and zone | REQ-F06, F07 |
| LOD | 200 (BIMForum 2017) for all parts; existing buildings LOD 200 from inventory, main nodes finer | REQ-F09 |
| Zero marks | JB ±0.000 = +9.35 LAS-2000,5; EB ±0.000 = +10.97 LAS | REQ-F32 |
| Plot, counts, delivery | origins per sheet: `ucak-annotation-standard.md` item 6; PDF and DWG counts and delivery: `ucak-deliverable-checklist.md` rows 1.6, 3.2 | REQ-F19, F51, F13 |

## 2. Per-discipline blocks

### AR (architecture), Revit

| Item | EB (2nd stage) | JB (1st stage) | Ids |
|---|---|---|---|
| Sheet set | 36 sheets: 1 general and demolition (1-01, 1-02-1..6), 2 plans (2-01..06, 2-06 basement), 3 sections (2), 4 facades (2), 5 details (5-01), 6 specifications (6-01..10, 6-11-1..3), 7 visualisations (7-1..5) | 44 sheets: 1 general, 2 plans (2-01..05), 3 section(s), 4 facades, 5 details (5-05..07 A4 1:20), 6 specifications, 7 insolation (7-01..04, 1:500) and visualisations (7-05..09) | AR-EB-F01, AR-JB-1-F04 |
| Sizes | plans 1188.9x420.2; demolition 639.9x297 or 1188.9x420.2; 594.1x420.2 (AR-2-06, AR-4-01, AR-5-01); 594.1x297 (AR-3-02, AR-4-02, AR-6-01, AR-7-x); 420.2x297; 209.9x297 and 297x420.2 tables | 1188.9x420.2 plans, section, roof; 841x297 roof plan and elevations (one JB group); facade 1489.1x594.1; 594.1x420.2 insolation, specs; 420.2x297; A4 297x209.9 | AR-EB-F02, AR-JB-1-F01, AR-JB-2-F01 |
| Scales | plans 1:100, demolition 1:200 and 1:100, section A-A 1:100, B-B 1:200, facades 1:200, details 1:10, type specs 1:50 | plans, section, roof 1:100, spec sketches M1:50, details 1:20, insolation 1:500 | AR-EB-F03, AR-JB-2-F01 |
| Right column (plans) | legend, `Piezīmes.` block, revision table, title block; two tables `N. STĀVA TELPU EKSPLIKĀCIJA` and `TELPU RAKSTURLIELUMI N. stāvs` | legend, `VISPĀRĪGAS PIEZĪMES:` 9 notes, revision table, title block; explication tables bottom right (confirmed by AR-JB 2-02 render) | AR-EB-F50, AR-JB-2-F13 |
| Dims | 2nd and 3rd floor plans 141 and 215 mostly clear-room strings; floor 1 (AR-2-01) only plan with a 7-bay grid chain plus overall below; sections 3 local clear heights; AR-4-01 one 1790; roof none; type `2mm - Arial N - Light gray` rounded to 5 mm | plan strings nearest the wall first: openings, piers, grid chain, overall (95900), pitch 6-10 mm at 1:100; interior strings clear span plus wall thickness (`5200 | 150 | 2630 | 150 | 2350`); type ROUND 10; sections only slab-to-slab heights; roof plan, elevations, tables none | AR-EB-F16, F18, F29, AR-JB-2-F20, F24, F29 |
| Annotation load | level marks plain text on plans, 2-decimal spot elevations on sections and facades, roof slope and drain tags | room tags, wall tags AS-/IS-, door pills with size line, 69 furniture tags on floor 4, ceiling heights in section tags | AR-EB-F43, AR-JB-1-F21 |

Traps:
- EB title block MĒROGS wrong on AR-2-03, 2-04, 2-05, 3-02, 5-01; sheet list numbers two rows 35; list references non-existent AR-2-14; `ciivilās` (AR-EB-F61, F76..F79).
- EB RASĒJUMS suffix missing on AR-6-04, AR-6-11-1/2/3; AR-7-x carry `VIZUALIZĀCIJAS.` with a stop (AR-EB-X02).
- JB title-block stamp is the print time (`12/5/2025 11:35`); MĒROGS filled on 2 of 22 sheets (AR-JB-2-F08, F10).
- JB door size disagreements D-5 910/930; window uL-4 1200 vs 2400; roof title vs view title; duplicated slope labels (AR-JB-1-F64..F68).
- Details AR-5-01 (EB) and AR-5-05..07 (JB) are CAD drawings with typed overrides (`min. 150`), MULTILEADER notes, and DWG dimensions outside the viewport that never print (AR-EB-F36..F38, AR-JB-2-F73).
- Insolation (AR-7-01..04) and visualisations (AR-7-05..09) are shadow views or raster renders with only a title block (AR-JB-1-F61, F63).

Model side: furniture and sanitary fixtures in the AR model (tags and lists read them); room parameters feed
explication (area, volume, users, ceiling type); wall, floor, ceiling and roof types carry the type marks; JB plans link
the EB AR and AVK models (inferred, AR-JB-1-F58). PDF versus DWG: the AR-EB DWG carries per-scale dimension layers
(`A-ANNO-DIMS-100/-200/-10`); AutoCAD-origin detail sheets differ between PDF and DWG (AR-JB-2-F59).

### BK (structure), Revit

| Item | EB | JB | Ids |
|---|---|---|---|
| Sheets | 8: BK-00-01, 00-02, 10-01..04, 20-01, 20-02; local fragment sheets for the existing building, grid windows in the titles (`asīs E..F/1..3`) | 10: BK-00-01..04, 10-01, 20-01..03, 40-01, 40-02; whole-building plans and sections | BK-F01, F04 |
| Sizes | 420x297; 594x297; 594x420.1; 841.1x420.1; 841.1x594 | 594x420; 841.1x594; 1189x841 (A0) | BK-F03 |
| Scales | plans 1:100, opening details 1:10, stair and wall sections 1:50 | plans, sections 1:100, foundation details 1:50, load schemes 1:200 | BK-F06 |
| Dims | 2.5 mm Arial, integer; existing structure rounded 10 with ` *` suffix, new structure exact; opening plans four starred strings per opening; B1-B1 section chains equal level differences | grid chain bottom, vertical chain left, local core strings; sections nearly none | BK-F07..F15 |
| Tags | marks and profiles (see annotation standard), plan slab flags, `▼ ▲ (B=n)` | same | BK-F23, F24, F28 |

Traps: MĒROGS empty, scale only in view titles (BK-F06); default `Section 51`, `Section 54` names (EB 10-04, 20-01); JB sheets 00-03 and 00-04 have identical titles; `Kopā::` typo; BS1, SL2 marks duplicated in two tables; typed overrides `max 400`, `1m*`; JB dates `yyyy.mm.dd`, EB `dd.mm.yyyy.`; BK PDFs have no creator tag (BK-F33, F35, F71..F73, REQ-F19).
Model side: Mark and Type complete (`DK1`, `PC400x400`, `HCS220`, `D360`); EB existing elements flagged for rounded dimension types; BK-JB DWG is in metres (INSUNITS 6, text 0.25, dimlfac 1000), EB in mm (BK-F17, F19).

### AVK (heating A, ventilation V, climate K), Revit plans plus AutoCAD general sheet

| Item | EB | JB | Ids |
|---|---|---|---|
| Sheets | 14 plans + AVK-01: A-02..05, V-06..10, K-11..15; two A4 text documents | 17 plans + AVK-01: A-02..06, V-07..12, K-13..18; two documents | AVK-EB-F01, AVK-JB-F01 |
| Sizes | 1000.1x420.2 full floors, 899.9x420.2, 420.2x297; AVK-01 841x420.2 | 1170.2x420.2 full floors, 841x420.2 roof, 420.2x297 crops; AVK-01 950x420.2 | AVK-EB-F02, AVK-JB-F02 |
| Scale | all plans 1:100 (DXF viewport 0.01); AVK-01 `B/M` | same; AVK-01 second viewport 0.0114 | AVK-JB-F04 |
| Dims, levels | none (dim_count 0 on 14 plans, 0 DIMENSION in 18 JB DWGs); no spot elevations | same | AVK-EB-F15, AVK-JB-F06, F08 |
| Plan content | pure drawing plus tags; no legend, notes, explication. AVK-01 holds equipment tables, three legends, 5 notes, schemes, drawing list | same | AVK-EB-F46, AVK-JB-F44 |

Traps: drawing list stale (EB off by one for K and lists V-11, A-16, V-17, K-18; JB lists K-12..K-19, A-17, V-18, lacks V-12) (AVK-EB-F45, AVK-JB-F53); V-08 shows extra names and overprinted `AR/AVK`; V-06, V-08..V-10 untagged in EB; duplicate duct plus device tag on one fan (V-12), default view title (V-09); number formats `n=2.8` vs legend `n=3,1`, `L13140`; AVK-01 scheme draws S21 blue, plans none (AVK-EB-F44, AVK-JB-F54..F58); file names say `AVK-A-1`, not the sheet mark (AVK-JB-X02).
Model side: one plan per discipline per level, named `<level name with elevation> <A|K|V>`; system abbreviations S11, S21, A11, P1, N2, IE1, IZ1 and insulation types tied to pipe size; filters colour systems; crops for A-06, K-16, V-12 with own grid heads (AVK-JB-F05, AVK-EB-F14).
PDF versus DWG: ventilation DWGs V-06..V-10 hold floors 1..roof while PDFs V-07..V-10 hold floors 1..4 and V-06 is the depot (check levels per file); K-14 has 2.77 million hairlines; all systems on one layer separated by entity colour; AVK-01 DWG is AutoCAD with imported PDF (AVK-EB-F49..F55, AVK-JB-F27..F30).

### UK (internal water and sewer), AutoCAD plot from Revit exports

| Item | EB | JB | Ids |
|---|---|---|---|
| Sheets | UK-01 + water floors 1-4 (UK-02..05) + sewer floors 1-4 (UK-06..09); no roof sheet | UK-01 + water 1-4 (02..05), water roof 06, sewer 1-4 (07..10), sewer roof 11 | UK-F02, F05 |
| Sizes | plans 1200.1x420.2; UK-01 420.2x297 | same | UK-F01 |
| Scale | 1:100; UK-01 `B/M` in the title block (`b/m` in its list) | same | UK-F04, UK-F31 |
| Dims | 0 | 3 (JB UK-07: 4600, 1500, 2025 grid-to-outlet) | UK-F06, F07 |
| Content | legend bottom right, no unit or datum note on plans; UK-01 holds list, design basis, 4 notes, 16-row legend, prose | legend bottom left | UK-F04, F56, F57 |

Traps: `EB UK-09` titled 3rd floor; EB DWG layout names differ from printed numbers; UK-01 list and tables are outlined single-stroke vector text (PDF text extraction misses them); 9 to 485 dimensions of the AR link on frozen `A-ANNO-DIMS` that never plot; JB 3rd-floor sheets have no view title (UK-F34); cadastre mixed `0100 121 2166` with `2219 / 1294`; no principle fire-water scheme although the TS asks one (UK-F03, F33, UK-X01, UK-F46).
Model side: water pipework only partly traceable to Revit (few lines plus hundreds of P-PIPE entities), sewer is Revit pipe (thousands). Build all pipes as Revit systems if model-driven annotation is required; systems Ū1, S3, S4, U2, K1, K2, K3 (UK-F42, F47). Riser tags are plain text in the DWG, so a Revit tag parameter is unproven.

### EL (internal electrical), ZWCAD plus Revit-style linework

| Item | EB | JB | Ids |
|---|---|---|---|
| Sheets | EL-1..14 + Sp.EL (4 pages) + note (8 pages). Lighting EL-2 (basement), 3, 5, 7, 9; power EL-4, 6, 8, 10; roof lightning EL-11; facades EL-12, 13; scheme EL-14 | EL-1..16 + Sp.EL + note. Lighting EL-2, 4, 6, 8 (gallery), 9; power EL-3, 5, 7, 10; roof EL-11 (light), 12 (power), 13 (lightning); scheme EL-14; facades EL-15, 16 | EL-EB-F01, F02, EL-JB-F01 |
| Sizes | plans EL-3..11 1189x420; EL-1 420x297; EL-2 594x420; EL-12 598x297; EL-13, 14 841x594 | plans 1189x420; EL-1, 8, 11, 12 420x297; EL-14 841x594; EL-15 921x419.9; EL-16 841x297 | EL-EB-F04, EL-JB-F03 |
| Scale | plans 1:100, facades 1:200, EL-1 and EL-14 `B/M` | similar | EL-EB-F04 |
| Dims | none authored; AR link leftovers `900`, `1790` in grey 797979 | none on plans; roof fragments EL-11/12 and facade EL-15 carry AR-style strings (ROUND 10, grid chain with overall) | EL-EB-F21, EL-JB-F21..F26 |
| Content | per-system sheet, grey AR underlay, room tags, explication tables right of the plan, luminaire table on lighting sheets, legend on power sheets | same, legend bottom centre of power sheets | EL-EB-F42, EL-JB-F36 |

Traps: EL-11 title block 1:200 over a 1:100 view; EL-1 list shows M 1:100 for EL-12/13 which are 1:200; EL-13 prints about 1.41x (plot scale); EL-12 notes clipped by the title block; EL-14 title `SADALNES SHĒMA` vs list `SADALNES SHĒMAS` (EB), rotated page; EL-14 US-style date; EL-2/3 areas sum 4964.7 against 4964.6; EXv2 and EXv3 on plans but absent from the specification; IP20 vs IP44 legend/specification (EL-EB-F67..F71, EL-EB-X04, EL-JB-F38, F59).
PDF versus DWG: JB DWGs hold AR dimensions (1227 on EL-2/3) and wall, door, furniture tags that the PDFs hide; EL-2/3 DWG has no entities on `EL_ROZ` or `DLX` layers although the PDF draws the symbols; sheet pairs EL-2/3, 4/5, 6/7, 9/10, 11/12/13 share one DWG with one layout per sheet (EL-JB-F20, F55, F02).
Model side: if EL is modelled, link the AR model with levels -4.490, -1.600/+0.000, +3.160, +6.480, +9.895 (EB) and hide the link's dimension, wall tag and door tag categories; Type Mark on luminaires so tag and table agree (EL-EB-F28, F64).

### GP, TS-L (site), AutoCAD

| Item | Value | Ids |
|---|---|---|
| Set | GP-01 general (A3, no scale), GP-02 master plan (1188.9x420.2, 1:500, printed `GP-02-1i`), TS-L-04..09, 11 (680.2x420.2, 1:500), TS-L-10 (841x420.2), TS-L-12, 13 facades (420.2x297, 1:50); GP-03 listed but not supplied | GP-SM-F01, X04 |
| Layout | centred title (4.89 mm), `M 1:500`, legend column right, notes bottom left; TS-L-09 no view title | GP-SM-F10 |
| Dims | AutoCAD aligned, metres 2 decimals no unit, 2.5 mm, filled arrowheads, blue; TS-L-05 none; TS-L-04..11 are layouts of one DWG (126 dims) so per-sheet counts need the PDF | GP-SM-F12..F16, F13 |
| Levels | LAS 2 decimals no sign, magenta projected, datum box `±0.00=9.35`, `±0.00=10.97`; facade lines `+2.50` | GP-SM-F17, F35 |
| Traps | note 14 refers to project TMP-917128-322936 with typos (`Jāņavāŗtu`, `infrasturktūras`); TS-L-09 `uzbērums 555.0` vs `550.0`; LAPA colour split; GP-02 revision row | REQ-F49, GP-SM-A07 |

A Revit skill cannot copy GP graphics 1:1 (GP-SM-F28). Site plans also hold the survey base by SIA GEOPRO.

### SM (boiler and substation room, AVK-related)

Per stage 5 A3 drawings (420.2x297): SM-01 general (`B/M`), SM-02 plan (JB 1:20, EB 1:25), SM-03 and SM-04 sections 1:20,
SM-05 principle scheme (`B/M`), plus 2-page specification, 5-page description, 31-page equipment folder (GP-SM-F02).
SM-02..04 are Revit exports (PDF24), SM-01 and SM-05 AutoCAD (GP-SM-X06, F50). Dims: sections only, type `Diagonal - 2.5mm Arial`
with ` mm` suffix (set as unit format, not override); plans and schemes none. Traps: EB SM-02 is 1:25 but listed 1:20;
EB SM-01 heat demand arithmetic `0,900+0,042+0,142` is not `0,274`; duplicate hidden level-head strings overprint; JB
SM-02..04 MARKA prints `AVK`; PDFs stored rotated 90 or 270 (GP-SM-F39..F44, A01, X01, F63). Model side: plan view
named `<JB|EB> - 1. STĀVS 0.000 SM` and levels `<JB|EB> - 1. STĀVS` (GP-SM-F48, F58).

### Networks (UKT/LKT, SAT, ELT)

| Sheet | Facts | Ids |
|---|---|---|
| UKT-01..11 | UKT-01 general with boxed drawing list and indicators; UKT-02 general plan 680.2x420.2; UKT-03..10 profiles A3 420x297, `Mhor. 1:500 / Mver. 1:100`, 9-row band table; UKT-11 raster hydrant drawing | NET-F01, F02, F03, F08 |
| SAT-01..09 | general, general plan 675x420, SAT-03 profile A2 594x420 (Mh 1:500, Mv 1:50, 10-row band table, 3 trench sections), SAT-04/05 junction assemblies 1:50, SAT-06/07 scheme plans `b/m`, SAT-08/09 raster tables | NET-F04..F07 |
| ELT-1..3 | ELT-1 general 598x297, ELT-2 plan 841x594, ELT-3 plan + principle diagram `b/m` | NET-F11 |
| Production | CAD (AutoCAD, ZWCAD); only SAT-05 shows Revit traces | NET-F56 |

Dims: node lengths, levels and slopes are table text (do not place Revit dimensions); dimensions only at crossings
(0.5 / 0.7) and node details; SAT carries dims on 01, 03..07; heating route dims one decimal, decimal comma (NET-F13..F19, F53).
Traps: SAT-01 prints `M1:100` on a plan measuring about 1:570; datum 9.35 vs 9.15; UKT-09 row 8 sum 33.6 vs Garums 34.6;
quantity table units m3 for concrete; SAT-01/06/07 route lengths 2,5/2,8 vs 2,6/2,7 (NET-F71..F76). Model side: ask
before modelling profiles or routes; model the heat entry M4 and sleeves in BK/UK/AR (NET-F57).

## 3. Cross-discipline patterns

| Pattern | Ids |
|---|---|
| One sheet per system per level (EL, UK, AVK), never combined | EL-JB-F01, UK-F02, AVK-JB-F02 |
| One general sheet carries legend, notes, list (AVK-01, UK-01, EL-1, SM-01, GP-01, AR-1-01) | AVK-EB-F46 |
| Zone-specific titles with stage prefix and suffix; sheet numbers restart per stage except AVK and BK | REQ-F01, UK-F32 |
| Strips cut to content; width follows the building, not an ISO series | AVK-JB-F03, REQ-F29 |
| Crop sheets 420.2x297 for gallery, roof fragments (EL-8, AVK-K-16, V-12, A-06) because a separate level is not on the main plan | EL-JB-F63, AVK-JB-F05 |
| Revit-origin PDFs print the Revit stamp; CAD sheets print their own date | AR-JB-2-X02 |
| Dimension load: AR heavy; BK medium; EL, AVK, UK, SM none or minimal; networks CAD | REQ-F34, AVK-JB-F06 |

## 4. Not examined

Explanatory notes and specifications (Word or Excel exports, not drawings); Revit models; the content of the SAT-08, SAT-09, UKT-11 raster pages; pages 2+ of EL specification and notes; GP-03
(not supplied); DOP, UPP, UATS, ESS, EST, UKT-LKT beyond the 12 groups; sun colours on insolation sheets.
