# UCAK MBP dimensioning conventions

Read `SKILL.md` first. Project: UCAK, Krustpils, stage MBP (building permit design), Latvian drawings exported from Revit
to PDF and DWG. Two construction stages: **JB** (1st stage, new building) and **EB** (2nd stage, rebuilt existing building).
**Every rule here is observed on UCAK MBP exports**: the bracket gives the finding id, the id prefix gives the discipline
(AR-EB, AR-JB-1, AR-JB-2, AVK-EB, AVK-JB, BK, EL-EB, EL-JB, UK, GP-SM, NET, REQ). None of it is live-proven in Revit and no
Revit model was read. "Own read" means a DIMBLOCK or dimstyle read with ezdxf on the DXF files while writing this file.
Where a rule rests on one sheet the text says "observed on <sheet>": do not widen it. Types and text sizes: `ucak-dim-types.md`.
The other studied project is KCD: `kcd-conventions.md`. Rules that hold in both are in section 7 only; do not carry a rule
of one project to the other without asking.

Use this file for three decisions: **should this sheet carry dimensions at all**, **how must they look**, **does this
stage or project differ from KCD**.

## 0. Read first: what differs from KCD and between stages

| Topic | KCD BP | UCAK MBP | Evidence |
|---|---|---|---|
| Rounding of Revit dimensions | Real values, not rounded | AR EB type rounds to 5 mm, AR JB and EL to 10 mm, BK EB existing structure to 10 mm with ` *`. Chains drift from their overall. Read it first: the unit-format setting is not shown by `read_dim_type.cs` (it prints type parameters only; whether units format appears there is not proven), so place one dimension and compare with the model | [AR-EB-F18], [AR-JB-2-F23], [BK-F07], own read |
| AR plan content | Four tiers of grid, opening and wall strings plus overall on AR-04 | EB floors 2 to 4: mostly clear room strings (AR-2-03 adds one overall `60245`, AR-2-04 nine stair-tower strings). JB plans and EB floor 1: grid chain and overall, JB also opening and pier tiers | [AR-EB-F14], [AR-EB-F17], [AR-EB-F30], [AR-JB-2-F20], [AR-EB-F16] |
| Tier pitch at 1:100 | KCD AR 2 mm (AR-04), 3.8 to 4.9 mm (AR-03, AR-05) | Mostly larger on AR JB (5.3 to 17 mm) and 3.5 then 6 mm on EB floor 1. Numbers per view in section 3 | [AR-JB-2-X03], [AR-JB-2-F21], [AR-JB-2-F22], [AR-EB-F17] |
| Narrow value (150) | Text dragged to a leader | `150` stays on the line. Only 1 of 236 dimensions on AR JB 4th floor uses the moved-text copy, and that one is `2130` | [AR-JB-1-F35] |
| Elevations | One overall between outer grid bubbles | EB one stray `1790`. JB 3H-1A: grid string and overall `95900`. JB A-K none | [AR-EB-F34], [AR-JB-2-F30], [AR-JB-1-F39] |
| Heating (AVK-A) | None, ask first | AVK plans none. Site heat route SAT carries dimensions | [AVK-JB-F06], [NET-F65] |
| EL | 35 dimensions on 5 sheets | None authored. Roof fragments reuse AR dimensions | [EL-EB-F22], [EL-JB-F28] |
| Section level marks | AR 3 decimals | AR sections and facades 2 decimals (JB and EB), EL facades 2 decimals, plans 3 decimals. SM sections use a level head, not a spot elevation | [AR-JB-1-F23], [AR-JB-2-F36], [AR-EB-F40], [EL-EB-F30], [GP-SM-F42] |
| Dimension text colour | Black | Grey: AR EB `797979`, AR JB `2a2a2a`, line `2a2a2a` at 0.08 mm (the JB type name says BLACK). BK dimension text prints `000000` (own span read, BK EB 20-01 and BK JB 20-01). A type or view setting: copy it from an existing dimension | [AR-EB-F22], [AR-JB-2-X06], [BK-F17] |
| Zero level | One, `+104.200` | JB `+9.35` LAS-2000,5. EB `+10.97` on BK and site sheets, `+9.35` on the AR EB note: unresolved. SAT-01 text and SAT-03 label give `+9.15` for the new building | [REQ-F32], [BK-F25], [AR-EB-F46], [NET-F72] |
| Origin of sheets | Revit AR, BK, AVK, UK | Revit AR, BK, EL link, SM sections, SAT-05. AVK-01 and the UK network are AutoCAD. GP, TS, UKT, LKT, SAT-03, 04, 06, 07 are AutoCAD or Civil 3D (ELT-2 is derived from the architect's AutoCAD general plan) | [GP-SM-F28], [NET-F56], [NET-F57], [AVK-EB-F49], [UK-F59], [NET-F55] |

Same in both projects (still "observed", not proven): section 7.

## 1. Does the sheet carry dimensions?

Counts are DWG DIMENSION entities per sheet (own read of dxfscan `dim_count`, matched to the PDF where the finding says so).
**A DWG count is not a print count**: UK DWGs hold 9 to 485 dimensions of the linked AR model on a frozen layer `A-ANNO-DIMS`
[UK-F09]; EL JB DWGs hold 11 to 1227 that the PDFs do not show [EL-JB-F20]. On EL EB the layer is off on some sheets but
`900` and `1790` still print [EL-EB-F23]. Count in the PDF, or by layer state.

| Series | Sheets | Dimensions | Rule for a new request | Evidence |
|---|---|---|---|---|
| AR EB plans | AR-2-01 82, AR-2-02 141, AR-2-03 215, AR-2-04 9, AR-2-06 1 | Yes. Clear room strings, furniture and door clearances, inside the building. Grid chain and overall only on AR-2-01 and an overall 60245 on AR-2-03 | No wall, opening or grid strings on floors 2 to 4 unless asked | [AR-EB-F14], [AR-EB-F15], [AR-EB-F28], [AR-EB-F29] |
| AR EB other | roof AR-2-05 0, demolition AR-1-02-2 1 (overall 15668), AR-1-02-1/3/4/5/6 0, all AR-6, AR-7 0 | None | Ask first | [AR-EB-F15], [AR-EB-F29] |
| AR EB sections, elevations | AR-3-01 3 (`2500`, `2950`, `3280`), AR-3-02 0, AR-4-01 1 (`1790`), AR-4-02 0 | Almost none | Ask before adding strings | [AR-EB-F31], [AR-EB-F33] |
| AR EB details | AR-5-01 103 | Yes, imported 2D detail (layer 0, 1:10), not model dimensions | Do not expect them in the model | [AR-EB-F36], [AR-EB-F38] |
| AR JB plans | AR-2-01 482, AR-2-02 258, AR-2-03 294, AR-2-04 236 | Yes. Facade tiers outside, clear spans with wall thickness inside | Section 3 | [AR-JB-2-F19], [AR-JB-1-F26] |
| AR JB roof | AR-2-05 37 (grid chain, overall, left chain). AR-2-07 (19.000) 0 | Roof geometry otherwise by slope marks | AR-2-05 only | [AR-JB-2-F31], dxfscan |
| AR JB sections | AR-3-01 9 (vertical room heights), AR-3-02 9 (grid chain `1200 2300 11850 1800`, overall `17150`, heights `3350 3460`) | Heights between slab faces. No storey chain | Section 4 | [AR-JB-2-F29], [AR-JB-1-F37] |
| AR JB elevations | AR-4-01 (3H-1A and 1A-3H) 6, AR-4-02 (A-K) 0 | Grid string and overall `95900` under the elevations only | Observed on AR-4-01 only | [AR-JB-2-F30], [AR-JB-1-F39] |
| AR JB gallery, window sketches | AR-2-06 8, AR-6-08-1 10, AR-6-08-2 8 | Few, same 2.0 mm type | Sketch viewport is 1:100 while the column says M1:50 elsewhere | [AR-JB-1-F38], [AR-JB-2-F33] |
| AR JB zero | AR-6-01, 02, 03, 04, 07, 09, 11, AR-7 | None | Do not add | [AR-JB-2-F32] |
| AR JB details | AR-5-04 164, AR-5-06 56, AR-5-05 6, AR-5-01 2 | AutoCAD-origin styles (`R-M-10`, `JOE_style`, `1_50`). AR-5-05 and 5-06 do not print | Do not rebuild as dimensions | [AR-JB-2-F61], [AR-JB-2-F73], [AR-JB-1-F52] |
| BK EB | 20-01 156, 20-02 140, 10-04 68, 10-03 90, 10-02 64, 10-01 16, 00-01 and 00-02 0 | Yes | Section 5 | [BK-F09] |
| BK JB | 20-02 257, 20-01 254, 20-03 243, 10-01 90, 00-03 27, 40-01 6, 40-02 4, 00-04 4, 00-02 0 | Yes on plans. Sections almost none | Section 5 | [BK-F09], [BK-F15] |
| AVK EB, JB | 14 plans EB, 17 plans JB and AVK-01 | None. 0 DIMENSION in all 15 EB and 18 JB DXFs | Ask first. Sizes by tag | [AVK-EB-F15], [AVK-JB-F06], [AVK-JB-F66] |
| EL EB | plans, roof EL-11, facades EL-12, EL-13, scheme EL-14 | None authored. Linked AR dimensions leak: `900` twice on EL-2, `1790` twice on EL-13 (grey `797979`) | Hide the link's dimension category | [EL-EB-F21], [EL-EB-F23] |
| EL JB | plans EL-2 to EL-10, EL-1, EL-14, EL-16 | None | Do not add | [EL-JB-F19], [EL-JB-F28] |
| EL JB roof, facade | EL-11 and EL-12 (75 in one DWG, AR roof dimensions), EL-15 6 | Reused AR dimensions, not EL work | Do not copy | [EL-JB-F21], [EL-JB-F26] |
| UK EB | UK-02 to UK-09 | None in the PDF | Do not add | [UK-F06] |
| UK JB | UK-07 3 | Grid to outlet only (`4600`, `2025`, `1500`) | Only that precedent | [UK-F07], [UK-F52] |
| SM | sections SM-03 5 (JB), 5 (EB); SM-04 2 to 3. SM-01, 02, 05 none | Vertical chain floor line to pipe axes, ` mm` suffix | Section 4.7 | [GP-SM-F38], [GP-SM-F39] |
| GP, TS | GP-02 109, TS-L-04..11 one DWG of 126, TS-L-12 and 13 0 | AutoCAD: metres, blue, filled arrows | Revit cannot copy 1:1 | [GP-SM-F12], [GP-SM-F37], [GP-SM-F28] |
| SAT | SAT-03 38, SAT-04 58, SAT-05 23, SAT-06 16, SAT-07 16, SAT-01 1, SAT-02 inherits 109 | Yes: heat route lengths, junction sizes, trench | Section 4.9 | [NET-F65] |
| UKT, LKT profiles | one DWG of 19 for the whole 16-sheet model space | Lengths are band-table text, not dimensions. The 19 are crossing clearances and one node detail | No Revit dimensions for lengths or slopes | [NET-F13], [NET-F14], [NET-F57] |
| ELT, SAT-08, 09, notes, specifications | ELT-1, 3 0; UKT-01, 11; SAT-08, 09 | None | Do not add | [NET-F21] |

Notes. AR-JB-1-F26 and AR-JB-2-F31 name the same JB set under two numberings (4th floor `236`, roof AR-2-05 `37`): counts
agree with dxfscan. The ELT-2 and SAT-02 plans inherit 109 dimensions (108 `CD-MARIS`) from the architect's general plan,
not from the network; UKT-02 holds 5 (4 `CD-MARIS`, 1 `SAT_plāns`) [NET-F21], [NET-X03].

Unit notes printed on the sheets: AR JB `1. Izmēri norādīti milimetros, augstuma atzīmes metros.` (note 2 gives `LAS +9.35`);
AR EB AR-1-01 `1. Izmēri norādīti milimetros, augstuma atzīmes metros.`, AR-4-01 `1. Visi izmēri doti milimetros, augstuma atzīmes
metros.`; GP and TS site dimensions are in metres, while TS-L-12 and TS-L-13 note 1 still says millimetres [GP-SM-F14], [GP-SM-F37].
AR JB AR-2-01 has 9 notes and none says dimensions may be read but not scaled (KCD AR note 6 says it); not checked on the other
UCAK sheets [AR-JB-2-F17].

## 2. Other rules that differ from KCD or are new

Rounding and text colour: section 0. Rules the same in both projects (ticks, text position, reading direction, mm integer,
text size, copies `_1` to `_3`, repeated spacings, vertical chains) are in section 7.

| Rule | KCD | Evidence |
|---|---|---|
| Typed overrides that change a number occur (BK `max 400` for 384, `1m*` for 1000.0, GP 5 to 6 per DWG, AR-5-01 13). Treat as anomalies: never type a different number, as in KCD | SAME | [BK-F65], [BK-F66], [GP-SM-F16], [AR-EB-F37] |
| Chains do not always close: `95900` against 20 bays summing 98280 (it equals the last 19); EL roof `18420` against 18476.59. Sum the chain before placing | DIFFERENT | [AR-JB-1-X04], [EL-JB-X04] |
| Hide the linked AR model's dimensions in MEP views (advice from DWG layer states, the Revit mechanism is inferred). On EL EB `900` and `1790` printed twice, overlapping | NEW | [EL-EB-F21], [EL-EB-F23], [UK-F59] |

## 3. Chains, tiers and offsets

Order outward from the building, nearest tier first. Model offset of a tier = paper pitch x scale denominator (8.9 mm at
1:100 = 891 mm). The pitch below comes from DEFPOINT positions in the DWG; confirm with a hand-made string
(SKILL.md step 2) and never invent spacing from this table.

| View | Tier order, nearest the object first | Pitch on paper | Evidence |
|---|---|---|---|
| AR JB 2-01 north | opening string, pier or wall-segment string, grid chain, overall `95900` | 8.9, 9.8, 6.2 mm (891, 982, 623 model mm) | [AR-JB-2-F20], [AR-JB-2-X03] |
| AR JB 2-01 south | overall outermost, grid chain, opening string, pier string at the wall face | overall to grid 5.3 mm, grid to opening string 17 mm (1705 mm) | [AR-JB-2-F21], [AR-JB-2-X03] |
| AR JB 4th floor | overall `95900` outermost, 20-bay row 5.3 mm inside it. Left side: four vertical tiers, longest outermost | 2.5, 4.0, 7.5 mm (low confidence) | [AR-JB-1-F34] |
| AR JB roof AR-2-05 | grid chain, overall below it | 7.5 mm (748 mm) | [AR-JB-2-F22] |
| AR JB section 3-02 | grid chain below the ground line, overall below it | 5.4 mm (538 mm) | [AR-JB-1-X02] |
| AR EB 2-01 | three tiers below the plan: y -6400 (`734` and a `41834` string), y -6750 (seven bays), y -7350 (`41834` overall) | 3.5 then 6.0 mm. Tier contents come from DXF defpoints, not confirmed on the page image | [AR-EB-F17], [AR-EB-X04] |
| AR EB 2-02, 2-03 | one string per room inside the outline, tiers at y 3250, 3600, 3950 | 0.5 to 4 mm, 3.5 mm between the common ones | [AR-EB-F28], [AR-EB-F27] |
| BK EB 10-04 | element runs and end offsets, overall `41830 *`, grid chain outermost | not measured | [BK-F11] |
| BK JB plans | grid chain at the bottom, vertical chain at the left, local core and bearing strings, block widths above the plan | not measured | [BK-F14] |
| EL JB roof EL-12 | vertical: grid chain nearest, overall `19250` outermost. Horizontal: no overall | not measured | [EL-JB-F21], [EL-JB-F22] |
| SM section | two strings left, `1110` outside `790` | not measured | [GP-SM-F39] |
| SAT-04 junction | overall `5300` lowest, `2685` and `2615` above | not measured | [NET-F15] |

- Where the findings give both a grid chain and an overall, the overall is outermost on AR JB, AR EB 2-01 and EL JB roof
  (vertical). **BK EB 10-04 is the exception**: grid chain outermost [BK-F11], [BK-F65]. KCD BK-15 had the overall outermost.
- Repeating on the opposite side: the 95900 overall is on both north and south of AR JB 2-01 and on the roof and both facade strings
  [AR-JB-2-F22]. Not a fixed rule for other sheets.
- UCAK pitches are mostly larger than KCD (`kcd-conventions.md` section 3). Do not apply the KCD pitch here or these values elsewhere.

## 4. Per discipline

### 4.1 AR EB (2nd stage)

- **Plans 2-02, 2-03 (observed on AR-2-02, 2-03):** clear room widths `2970`, `2860`, `2940`, depths `3725`, `6525`, `6540`,
  `3165`, door and bed clearances `850 | 2000`, bathroom `1100`, `1600`. Hotel rooms: sub-chain `150+850+230+780+840 = 2850` ties to the clear width
  `2850`, the string on all 17 rooms of AR-2-03 and 8 of 11 on AR-2-02 [AR-EB-F14], [AR-EB-F27].
- Window and door widths, wall thicknesses, grid to grid on floors 2 to 4, building overall on floors 2 and 4 are not dimensioned
  [AR-EB-F29]. 4th floor AR-2-04: nine dimensions across the stair tower (`12010 4335 1805 2690 1515 5750 1185 1805 6015`) [AR-EB-F30].
- **AR-2-01 floor 1:** the only plan with a grid chain: seven bays `5805 6057 5996 5984 6026 5964 6002` = 41834 and an overall,
  plus a `734` string; three black vertical strings `8150 1200 8150` [AR-EB-F17], [AR-EB-X04].
- Sections: three vertical clear heights beside the stair (`2500 2950 3280`), no grid chain below the line [AR-EB-F31].
- Elevations: one stray vertical `1790` on AR-4-01, no overall, grid bubbles below and level flags [AR-EB-F33].

### 4.2 AR JB (1st stage)

- **Inside rooms:** wall thickness in the same string as the clear spans: `5200 | 150 | 2630 | 150 | 2350 | 150 | 2720 | 150 | 3850`,
  vertical room depths `3850`, `3900`, `4650`. Thicknesses 150, 170, 200, 210, 250 sit in the strings [AR-JB-1-F32], [AR-JB-2-F21].
- **Facade side:** openings and piers alternate (`1150 1200 1200 1550 ...`, `1000 | 1200 | 1000`), doors repeat `930`, windows by pier and
  opening [AR-JB-1-F33]. North of AR-2-01: four tiers plus overall (section 3). Looked at the page image: the opening string sits
  between the wall and the grid chain, with ticks on the grid lines (AR-JB 2-01 north-west crop).
- **Roof AR-2-05:** top grid chain `2380 6000 5050 4600 450 ...`, overall `95900`, spans `18420` and `31150`, left chain of 12, singles `19250`,
  `3600`, `11570` [AR-JB-2-F31].
- **Sections:** AR-3-02 grid chain with overall below the ground line and clear heights `3350 3460`. AR-3-01 only vertical room
  heights in four strings (`3500`, `3500 3350`, `3350 3350`, `3810 3400 3410 3230`). No storey-height chain: storeys by level marks, ceilings
  by tag (`GR-3` over `2.80 m`) [AR-JB-1-F37], [AR-JB-2-F29], [AR-JB-2-F38].
- **Gallery:** vertical values tie to levels: `3300` = 11.50 - 8.20 [AR-JB-1-F38].
- The `REAL` type (2 decimals) is used on 29 dimensions of the 4th floor (a facade pier and opening chain `1000.00 | 1200.00 | 1000.00`
  among them); dxfscan also finds it on EL JB DWGs (1 on EL-2/3, 2 on EL-9/10) [AR-JB-1-F27], [AR-JB-1-F30], [AR-JB-1-F33].

### 4.3 BK (structure)

- **EB plans (existing structure):** every dimension to existing structure is rounded to 10 mm and ends in ` *` (`600 *`, `5800 *`,
  `41830 *`). Dimensions of new structure are exact and plain (`3300`, `706`, `914`, `5862`). The sheets carry no note explaining
  the asterisk: ask [BK-F07], [BK-X01].
- Opening plan 20-01: each panel opening is located by four starred strings about its marker (two horizontal `600 *`, two vertical
  `300 *`), plus a starred bottom grid chain and left chain. Only the demolition opening has exact strings
  (`3170`, `2850`, `2430`, `770`, `1160`, `280`) [BK-F10].
- 10-04: three tiers (section 3). `41830` = seven grid bays; the three runs sum to 42330 = 41830 + 200 + 290 + 10 [BK-F11].
- EB sections 10-02: vertical chains = level differences beside the marks (`1040 2200 1100 2200 2670 2200 900 300`), overall `12760`
  = `+9.960` minus `-2.800` [BK-F13].
- **JB plans (20-01, 02, 03):** grid chain at the bottom (`6000 5050 4600 450 5550 ...`), vertical chain at the left
  (`2100 1800 3200 6900 1750 3500`), core strings (`2900 4300 1800 6050`), bearings `200 175 125 250`. Panels, beams and columns by tag,
  not dimension [BK-F14].
- JB sections 40-01 (6) and 40-02 (4): heights by level marks. Exceptions `1050` x3, `900` at stair walls, `18050`, `1200`,
  storey heights `3900 3900 3600 2600` on B1 [BK-F15]. Do not add storey chains without asking.
- JB foundations 10-01: details f1 to f5 at 1:50 dimension each grillage in halves about the axis (`1200 | 1200`, `650 | 650`,
  `1500 | 1500`); pile plan 1:100 has strip extents only (`3375 | 900 | 2325`) [BK-F67], [BK-F68].
- JB load sheets: 00-03 has 27 and 00-04 has 4 (frame widths `30750`, `38800`, bays `6000`); BK-00-01 and 00-02 none [BK-F67].

### 4.4 AVK (heating, ventilation, cooling)

- No linear dimension and no spot elevation on any plan, EB or JB. All sizing is by tag: pipe size and insulation, duct size,
  airflow, heat output. Heights appear only in view and level names (`1. STĀVS 0.000 A`) [AVK-EB-F15], [AVK-EB-F17], [AVK-JB-F07], [AVK-JB-F08].
- Model parameters must carry what the tag prints, because there is no dimension to place [AVK-EB-F65].
- The AVK-01 general sheet has no DIMENSION entities. The `min. 150 mm` radiator hint is reported on one EB finding and
  dropped on the JB finding after a text search: not a rule [AVK-EB-F15], [AVK-JB-F07].

### 4.5 EL (electrical)

- EB plans, facades, roof and scheme: none authored. JB: none on plans, EL-1, EL-14, EL-16; lightning heights are text
  (`h=0.5m no zemes atzīmes`, 20 strings; `Al O16 L=2.0m`) [EL-EB-F21], [EL-JB-F27], [EL-EB-F63].
- No socket heights, no cable lengths on plans, no tray tags `L= H=` (KCD had them) [EL-JB-F27].
- EL-11 and EL-12 (JB roof fragments) print the AR roof dimensions in the AR type: chain below the plan `2380 6000 5050 4600 450`
  (+`5550` on EL-11), vertical chain `250 700 1210 4240 1450 1750 2300 1200 2050`, overall `19250` (A to K), room strings `11570`, `3600` [EL-JB-F21].
- EL-15 facade grid string: `1640 790 23340` and `95900`, 1.64 mm in the print against 2.65 mm on the roof fragments. Cause not
  examined (viewport scale not read) [EL-JB-F26].

### 4.6 UK (internal water and sewer)

- EB none. JB UK-07: `4600` from grid 1A to the K1-2 outlet, `2025` and `1500` at outlets K1-1 and K3-1. AutoCAD style `!AR_1-100`,
  text 250 at 0.01 = 2.5 mm, oblique ticks, layer `UK_Teksti` [UK-F07].
- No pipe length, spacing, depth, slope or trench dimension on any UK sheet. Outlet depth is a note: `Izvads K1-2 / OD160 / t.-1.40 no pirmā stāva grīdas virsmas`
  [UK-F08], [UK-F14].
- 9 to 485 AR dimensions per DWG sit on frozen `A-ANNO-DIMS`: hide the link's dimensions in Revit UK views [UK-F09], [UK-F46].

### 4.7 SM (heat substation) sections

- Vertical chain from the floor level line to pipe axes and vessels. JB SM-03 `310 790 790 1110 1600`, SM-04 `790 1600 146`; EB SM-03
  `800 1600 300 800 1600`, SM-04 `800 1600`. Type `Diagonal - 2.5mm Arial`, text above the line reading bottom to top, ` mm` suffix [GP-SM-F38], [GP-SM-F39].
- Plans, schemes and SM-01: none. Plans are placed by grid bubbles [GP-SM-F38].

### 4.8 GP, TS (site plans, AutoCAD)

- GP-02, TS-L-06, 08, 09 carry dimensions. TS-L-05 vertical plan, TS-L-12 and 13 none [GP-SM-F12], [GP-SM-F37].
- Aligned dimensions, metres, 2 decimals, point, no unit, text above the line, real text 2.5 mm (1.25 m at 1:500), filled arrowheads,
  printed blue, style `CD-MARIS`. Radii `R8.00`. The `12.00 10.00 x n` chain is the earthwork cartogram cell chain, not a tie
  [GP-SM-F14], [GP-SM-F15].
- A Revit skill cannot copy this: the sheets are AutoCAD (MULTILEADER, `00_*` layers) [GP-SM-F28].

### 4.9 SAT (heat network) and the other network sheets

- **Junction drawings 1:50:** SAT-04 integer mm, no unit, 2.5 mm text (`LAS-S`, 125 / 50), printed magenta, overall outermost
  (`5300` on the lowest tier, `2685 + 2615` above it). SAT-05 style `1_8mm`, 1.8 mm text (90 / 50), plan strings black, some section strings pink [NET-F15], [NET-F17], [NET-F50], [NET-F51].
- **Route plans SAT-06 and 07:** one aligned dimension per straight leg (`20,6 11,2 12,5 28,5 18,7 8,1 3,3`, `2,6 + 2,7`), decimal comma, one decimal,
  no unit, text parallel to the line, 2.0 mm real (1.0 m at 1:500), no overall (`99.6 m` only in SAT-01 text). SAT-01 repeats the
  labels but its DWG holds 1 DIMENSION: the labels are text there [NET-F18], [NET-F53], [NET-X04].
- **SAT-03 profile:** a chain of crossing offsets above the band table (`21.7 2.5 5.3 ...`), not a repeat of the `ATTĀLUMS` row [NET-F19]. Run lengths agree across sheets
  (`3.3 + 15.4 + 28.5 + 12.5 + 11.2 + 20.6 + 8.1 = 99.6`) [NET-F20].
- **UKT profiles:** node-to-node distances are band-row text (`6.2 4.6 20.3 2.5`, one decimal, no unit), slopes are decimal fractions
  (`0.006`). Real dimensions: crossing clearances `0.5`, `0.7` (UKT-03, 06, 07, 10) and node detail `240 190 127` (UKT-04). Do not place Revit dimensions for lengths [NET-F13], [NET-F14], [NET-F61].
- Text size differs by sheet (PDF 2.25 to 3.88 mm): read the size from the issued sheet of the same marka [NET-F22].

## 5. Number format and units

| Series | Unit and format | Example | Evidence |
|---|---|---|---|
| AR EB plans | mm, integer, rounded to 5 | `7075` for 7073, `2855` for 2856 | [AR-EB-F18] |
| AR EB `Reals` type | mm, text equals measured | `60245`, `15668` | [AR-EB-F21] |
| AR JB, EL JB roof, UK link | mm, integer, rounded to 10 (`dimrnd` 10) | `1400` for 1403.1, `2380` for 2376.588 | [AR-JB-1-F30], [EL-JB-F23], own read |
| AR JB `REAL` type | mm, 2 decimals | `697.01`, `1000.00` | [AR-JB-1-F30] |
| BK EB existing structure | mm, rounded to 10, suffix ` *` | `1490 *` for 1488.844 | [BK-F07], own read (`dimrnd` 10) |
| BK EB new structure, BK JB | mm, exact, no suffix | `706`, `5862`, `6000` | [BK-F07], own read (JB `dimrnd` unset) |
| SM sections | mm with suffix ` mm`, empty override | `790 mm` | [GP-SM-F39], own read |
| SAT junctions | mm, integer, no unit | `5300` | [NET-F15] |
| SAT-06, 07 | m, decimal comma, 1 decimal, no unit | `18,7` | [NET-F18] |
| GP, TS | m, 2 decimals, point, no unit | `5.50`, `43.00` | [GP-SM-F14] |
| UKT, SAT-03 profile | m, 1 decimal, point, no unit, in table or chain | `6.2`, `21.7` | [NET-F13], [NET-F19] |
| UKT clearances | m, 1 decimal | `0.5`, `0.7` | [NET-F14] |

- The chain drift: rounded strings do not sum to a rounded overall (AR EB `41834` prints `41835` in the grey type; BK EB `42330`
  runs against `41830 *`). Accept it or say so [AR-EB-F21], [BK-F11].
- JB BK DWGs are in metres (`INSUNITS` 6, `dimlfac` 1000, text 0.25) and EB in millimetres (`INSUNITS` 4, text 250). The printed result
  is identical. A script reading a UCAK DWG must branch on `INSUNITS` [BK-F19], own read.

## 6. Level marks, depth marks and heights

| Series | Level mark | Evidence |
|---|---|---|
| AR EB plans | Plain text note, signed 3 decimals (`+3.160`, `-1.600`, `±0.000`), no flag; legend `±0.000` boxed | [AR-EB-F40], [AR-EB-F43] |
| AR EB sections, elevations | Spot elevation, signed **2 decimals** (`+14.11`, `+10.77`), triangle flag, long level line. Families `Spot Elevations - Apakšā` and `- Augšā` | [AR-EB-F40], [AR-EB-F42], [AR-EB-F85] |
| AR JB sections, facades, roof | Filled triangle left of text on a thin line, signed 2 decimals (`+4.30`, `+0.00`, roof `+17.37`), Arial 2.8 mm printed. On the roof plan `±0.000` appears only in the legend and notes | [AR-JB-1-F23], [AR-JB-1-F24], [AR-JB-2-F35] |
| AR JB plans | Text 3 decimals (`+4.300`, `+15.700`). View titles `JB - 1. STĀVS 0.000` | [AR-JB-2-F36] |
| BK | Section: spot elevation signed 3 decimals (`+15.700`, `-0.200`), Arial Italic 2.2 mm width 0.9. Plan: boxed flag, signed value (`EM_Height Tag Floor`). Element tag `▼-0.200 ▲-0.350 (B=150)` on JB, two lines `▼ -1.610` `▲ -2.010` on EB without B | [BK-F22], [BK-F23], [BK-F24] |
| AVK | None. Level only in the view title: EB `0.00 - 1. Stāvs`, `-1.60 Depo grīda`; JB `1. STĀVS 0.000` | [AVK-EB-F13], [AVK-JB-F08] |
| EL, UK | Boxed spot elevation from the AR link, signed 3 decimals on plans (`+0.000`, `-1.600`, `+3.160`, JB `+4.300`). Facades 2 decimals (`+14.11` EB, `+17.40` JB, EL-15 plus-minus `0.000` beside `+0.00`) | [EL-EB-F28], [EL-EB-F30], [EL-JB-F15], [UK-F12] |
| SM | Level head `<JB or EB> - 1. STĀVS 0.000` over a mm line (`0 mm`, `-1600 mm`), not a spot elevation | [GP-SM-F42], [GP-SM-F43] |
| SAT sections | Signed 2 decimals absolute with `c.a.` before the sign (`+9.20`, `c.a.+7.74`). SAT-05 building marks `+0.000`, `-1.300` with open triangle | [NET-F16], [NET-F31] |
| UKT profile | Absolute, 2 decimals, no sign, no unit (`7.44`, `9.18`) | [NET-F30] |
| GP, TS | Absolute LAS, 2 decimals, no sign, magenta for projected values; building datum box `±0.00=9.35` and `±0.00=10.97` | [GP-SM-F17], [GP-SM-F18] |

- Depth is never a dimension on UK: outlet depth is the note `t.-1.40 no pirmā stāva grīdas virsmas` [UK-F14].
- Datum: JB `±0.000` = first-floor finished floor = LAS `+9.35`. EB `±0.000` = existing building first floor: `+10.97` on BK EB, GP and
  UKT-02 note, but `+9.35` on the AR EB AR-1-01 note 2 (value read from the page image). SAT-01 text and the SAT-03 label give `+9.15`
for the new building. **Unresolved: ask** [REQ-F32], [BK-F25], [GP-SM-F18], [NET-F32], [NET-F72], [AR-EB-F46].
- View titles on EB carry two decimals (`EB - 1. STĀVS 0.00`) while marks have three [REQ-F32], [UK-F34]. Avoid that mix.
- Marks on JB BK plans are structural tops, not the nominal view-title level (`+4.300` title, `+4.170` marks) [BK-F26]. EL-4 shows `4.150` in the title and
  `+4.300` in the marks: do not copy [EL-JB-F15], [EL-JB-F14], [EL-JB-F18].
- Keep the notation of the sheet type. The set mixes `+0.00` and `±0.000`, 2 and 3 decimals: copy the type of the view you are in and
  flag the mix [AR-JB-2-F36], [AR-JB-1-F24].

## 7. Common to KCD and UCAK (candidate cross-project rules)

Both projects, observed only. This is the one place for them; section 2 and `ucak-dim-types.md` hold what differs.

| Rule | Evidence UCAK | KCD |
|---|---|---|
| Native Revit linear dimensions, oblique 45 degree tick at both ends, text above the line and aligned, `<>` as the whole text, no thousands separator, no arrowheads, mm integer | [AR-EB-F24], [AR-EB-F87], [AR-JB-1-F29], [BK-F57] | `kcd-conventions.md` section 2 |
| Horizontal text left to right, vertical bottom to top, angles 0 and 90 on plans | [AR-EB-F26], [AR-JB-1-F36], [AR-JB-2-F28], [BK-F16] | same |
| Clear span and wall thickness in one string inside rooms | [AR-JB-1-F32], [AR-JB-2-F21] | section 4 AR |
| Sections: levels by spot elevation, local clear heights, no storey chain | [AR-EB-F32], [AR-JB-1-F37] | AR-07 |
| Vertical chains beside level marks equal the difference of the marks (BK EB B1-B1 `1040 2200 1100 2200 2670`, overall `12760`) | [BK-F13], [BK-F64] | BK-18, BK-20 |
| Repeated equal spacings: one chain, each spacing its own dimension (`920 *` x21, `1219` x10, `1200` x7), no `n x step` template | [BK-F12], [BK-F65] | BK-06, TS-L-5 |
| Real text size = DIMBLOCK height x viewport scale; header `dimtxt` over-reads; size on paper constant across scales | [AR-JB-2-F26], [BK-F17], [AR-EB-F35] | `kcd-dim-types.md` |
| Copies `_1`, `_2`, `_3` of a style differ in text move and per-view text style: export artefacts, not types to recreate | [AR-JB-2-F25], [AR-JB-1-F29], [EL-JB-F24] | `kcd-dim-types.md` |
| AVK plans carry no dimensions. UK almost none | [AVK-EB-F16], [UK-F52] | section 1 |
| AR, BK, UKT detail sheets drawn outside Revit are not model dimensions | [AR-EB-F39], [BK-F63], [NET-F57] | AR-28..42 |
| Level marks signed with a decimal point, zero = first-floor finished floor, no unit | [AR-EB-F40], [REQ-F33] | section 5 |
| Export PDF and DWG from the same model state (UCAK: EL JB and UK disagree) | [EL-JB-F20], [UK-F46] | SM 4, SM 5 |

## 8. Defects seen in the issued sheets: avoid

Closing chains, typed overrides, grey against black text and misnamed types are in sections 2 and 0 and in `ucak-dim-types.md`.

| Defect | Where | Evidence |
|---|---|---|
| Dimensions outside the viewport that never print (56 on AR-5-06) | AR JB | [AR-JB-2-F73] |
| Mixed decimal comma and point in one set (SAT-06 comma, SAT-03 point) | SAT | [NET-F18], [NET-F19] |
| Level mark that disagrees with the view title | EL JB EL-4 and EL-5, BK JB | [EL-JB-F18], [BK-F26] |

## 9. Open points and what was not examined

- Type names are DWG dimstyle names (underscores for spaces). The Revit names and the settings behind rounding, suffix ` *` and
  ` mm` are inferred: check one placed dimension against the model before repeating (`read_dim_type.cs` shows type parameters only).
- The meaning of ` *` on BK EB is not explained by any sheet note. The suffix source (units format on the type) is inferred
  from `dimpost` `<>` while the printed text carries it [BK-F51].
- Colour of dimension text was found in the PDFs; the Revit setting was not read.
- Page images looked at: AR JB 2-01 north-west corner and AR EB 2-02 middle strip, consistent with [AR-JB-2-F20], [AR-EB-F14].
  Every other image claim rests on the verified findings.
- Own DWG reads: AR-JB 2-01, AR-EB 2-02, BK-EB 20-01, BK-JB 20-01, SM-JB SM-03 (`dimrnd`, DIMBLOCK heights, viewport scales,
  `Normals` and `Diagonal` values reproduced in the evidence audit). Others rest on the findings. The `dimrnd` 10 and `dimtxt` 204.686
  of the AR JB 2-01 round-10 style were re-read in the skill-fit audit.
- Not examined: tier pitch of BK, SM, SAT; text size of EL-15 (viewport); UKT `1-250` and `EFK_500` styles; ELT dimension text.
- The AR EB tier order of AR-2-01 and the EB zero level disagree between findings and stay open.
