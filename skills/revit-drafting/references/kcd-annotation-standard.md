# KCD BP annotation standard (observed on exports)

Project KCD, Daugavpils, stage BP. Read when drawing, tagging, annotating or sheeting a KCD discipline model.

**Status: every rule here is "observed on KCD BP exports". None is live-proven in Revit.** It was read from the
issued PDFs and DWGs, plus Revit settings of the UKT model that were handed to the study and not confirmed (section 12).
An evidence audit re-checked every row against the verified findings and the raw scans. Ids like `AR-1-F42` are finding ids
from the 2026-10-30 export study. Group codes: AR, BK, AVK-A (heating), AVK-V (ventilation), AVK-K (air cooling),
UK (internal water and sewer), SM (boiler room), UKT/LKT (external water, sewer, rain), EL, ELT, EST, ESS, UATS, GP.

## How to use it

1. **Match the marka you are working in.** Each marka has its own habits. Copy from an issued sheet of the same marka
   (`read_sheet_layout.cs`, `read_text_types.cs`), do not blend markas.
2. **Convention vs anomaly.** Rows marked "ANOMALY" are inconsistencies the study found in the issued set. Do not
   copy them. Where the set disagrees with itself the rule says so, and you ask the user which to follow.
3. **Names below are what the exports show**, not Revit type names in the model. `SKILL.md` rule applies: use the
   model's own types, say so if one is missing.
4. **Annotations must be model-driven.** The client BIM requirement says references, leaders, level marks and
   dimension lines must be based on model elements, drawings come from the 3D model, and 2D additions must not
   change the design (REQ-F01, REQ-F02, REQ-F03, UKT-LKT-F74). Tag and spot-dimension; do not retype values as text.
   Where exports show typed text (some levels, notes) that is the observed practice, not a licence to type model data.

## 1. Reading sizes from exports

Printed PDF text size is larger than the Revit text size. Divide the PDF size by:

| Font | Divide by | Evidence |
|---|---|---|
| Arial, Century Gothic, Tahoma, Helvetica | about 1.41 (2.5 mm text prints 3.53) | UKT-LKT-F59, ELT-UATS-EST-F19, EL-F44, ESS-F44, AVK-K-UK-SM-F43 (Helvetica), ELT-UATS-EST-F20 (Tahoma) |
| Arial Narrow | about 1.3 | ELT-UATS-EST-F19, ELT-UATS-EST-F10 |
| Text type with width factor 0.9 (2.2 mm) | about 1.29 (prints 2.84) | UKT-LKT-F59 |
| ISOCPEUR | about 1.55 | AVK-K-UK-SM-F43 (medium) |
| Calibri tables | about 1.55 (3.16 mm DWG text prints 4.94) | ELT-UATS-EST-F48 |

- Printed text size is constant across view scales: Revit text types are paper sizes (AVK-V-F13, AR-2-F66).
- Observed on the ESS sheets: where the DWG plan viewport is not exactly 0.01 the printed text is smaller. CI-2 and VN-2
  (viewport 0.0092) print room number text at 1.92 mm against 2.1 mm on AS-2 and PK-2 (ESS-F17, ESS-X01). Check the real
  viewport scale.
- Observed on the AutoCAD-plotted BK 1:10 detail sheets: dimension text is 2.79 mm font size in the PDF (435 values on
  12 sheets). BK-37 shows 2.72, which the study reads as a sheet plotted at about 1:10.26 (BK-1-F17, BK-1-F64).

## 2. Sheet types, sizes, scales per marka

Paper sizes are custom strips cut to content; the PDFs add about 7.4 mm on the long side of nominal sizes
(AVK-V-F03). Sizes are mm width x height in the PDF.

| Marka | Sheet roles (observed) | Size | Scale | Ids |
|---|---|---|---|---|
| AR | plans, sections, elevations (Revit); specification and quantity tables; 1:50 glazing and stairs; 1:10 build-ups and junctions (AutoCAD) | 841.0x420.2 plans, 841.0x297 sections, 841.0x420.2 or 594.1x420.2 elevations, 420.2x297 details, AR-01 490x297 | 1:100, 1:50, 1:10, 1:20 | AR-1-F02, AR-2-F02, AR-1-F03..F14 |
| BK | cover and index BK-01; plans; sections; 1:10 joint details (AutoCAD); stair and tower boards; specification BK-39 | A3 details; 841.0x420.2 plans; 1188.9x420.2 foundation plan; 841.0x594.1 elevations | 1:100, 1:50, 1:20, 1:10 | BK-1-F01, BK-1-F04, BK-1-F09, BK-2-F04 |
| AVK-A | general BK 1; plans 2, 3; underfloor plans 4, 5; isometric 6 | A3 427.4x297; A1 848.4x594; A2 601.4x420 | 1:100; isometric B / M | AVK-A-F01 |
| AVK-V | V-1 general; plans V-2, V-3; sections V-4 (B, C, A); isometrics V-5..V-8 | 601.4x420; 848.4x420; 848.4x594; 427.4x297 | 1:100; isometrics 1:70, 1:80, 1:85 | AVK-V-F02, AVK-V-F03, AVK-V-F56 |
| AVK-K | general, 2 plans, isometric | A3; 594.1x420.2 plans | 1:100 | AVK-K-UK-SM-F01 |
| SM | general, boiler plan, scheme, 2 sections, 3D | 601.1x420.2; 427.4x297 | 1:50 plan and sections, 3D about 1:35 | AVK-K-UK-SM-F02, F58 |
| UK | general, 2 floor plans per system, axonometrics, roof plan | 848.4x420, 601.4x420, 427.4x297 | plans 1:100, axonometrics `M b/m` | AVK-K-UK-SM-F03 |
| UKT, LKT | A4 general; 1:500 plan; 1:100 longitudinal profile strips; principle details | 841x420 strips, 420x297, 594x297, A4 portrait | 1:500, 1:100, details B/M | UKT-LKT-F02, F03 |
| EL | one sheet per system per storey where that system exists (roof: power and lightning only), panel schedules, imported schemes | 841.1x420 plans; A3 | 1:100 | EL-F01..F04 |
| ELT, EST | ELT-02 site plan; EST-2 general plan; EST-3 structure on building plan | 841.1x420; 594.1x420.2 | ELT-02 1:250; EST-2 1:500; EST-3 none printed | ELT-UATS-EST-F01, F02, F07 |
| UATS, ESS | plans per floor; structure scheme; specification | A1 841x594 plans; A3 others | 1:100 | ELT-UATS-EST-F03, ESS-F02 |
| GP | GP-1 general; GP-2 master plan; CD-3 vertical; CD-4 surfaces; L-5, L-6 | A3 (GP-1); A2 (GP-2, CD-4, L-6); A1 841x594.1 (CD-3); 841x420.2 (L-5) | none; 1:500; 1:250; 1:500; 1:500 (L-5 also two 1:200 details); 1:500 | GP-GEN-F01, F02 |

Plan sheet layout and viewport sizes: `references/sheet-layout.md`, section "KCD BP observed".

## 3. Title block (rakstlauks)

One right-hand column, bottom right. About 70 mm wide on AR, ELT/UATS/EST and UKT (AR-1-F64, ELT-UATS-EST-F09;
UKT frame and block sizes: `references/sheet-layout.md`). BK is roughly 16 to 20 % of the sheet width (BK-2-F13)
and GP roughly 9 to 13 % (GP-GEN-F05), so do not assume 70 mm there.

**Fields, top to bottom** (AR-1-F64, ELT-UATS-EST-F09, BK-2-F13, GP-GEN-F05, REQ-F80):
revision table (IZMAIŅAS, DATUMS, APRAKSTS, IZM. IZDARĪJA), designer logo block, STADIJA, OBJEKTS (3 lines),
ADRESE, KADASTRA NR, BŪVNIECĪBAS IEROSINĀTĀJS, MARKA, BŪVPROJ. VAD., BŪVPROJ. DAĻAS VAD., IZSTRĀDĀJA (up to 3
name rows, each with date), RASĒJUMS (sheet title), DATUMS, ARH. NR./PASŪT.NR., LAPA (sheet number), MĒROGS, LAPAS NR.
Own span scan of page 1 (all markas): every label prints with its Latvian letters and a trailing colon (`OBJEKTS:`,
`STADIJA:`, `RASĒJUMS:`, `BŪVPROJ. VAD.:`, `BŪVPROJ. DAĻAS VAD.:`, `IZSTRĀDĀJA:`, `KADASTRA NR:`), except `MĒROGS` and
`LAPAS NR.`. ASCII forms such as `RASEJUMS` and `MEROGS` in the study's findings are its own folding, not print. Copy the
label of the family. BK differs: the designer row reads `BŪVPROJEKTA DAĻAS PROJEKTĒTĀJS:` (Revit sheets) or
`BŪVPROJEKTA DAĻAS IZSTRĀDĀTĀJS:` (AutoCAD sheets), the cadastre label is `KADASTRA APZ:` on most BK sheets and
`KADASTRA NR:` on BK-36 (BK-2-F13, BK-2-F75, own scan).

| Field | Observed value | Ids |
|---|---|---|
| STADIJA | `BP` on the BP-stage sheets counted (AR 43/43, EL 24/24, BK 39/39, AVK-V 8/8); `AU` only on AVK-A-2-AU-01 and SM-2-AU-01 (own span scan agrees). ANOMALY: `BP (izmaiņas)` on GP-2 and CD-4 but `BP` on CD-3; `BP` kept on UK-2..5-AU-01 | REQ-F81, GP-GEN-F07, AVK-K-UK-SM-F50 |
| OBJEKTS | 3 bold lines: `Katastrofu pārvaldības centra jaunbūve ar papildus telpām Iekšlietu ministrijas iestāžu vajadzībām` and the address `Siguldas ielā 20, Daugavpils` (spelling as read by ELT-UATS-EST-F09). The wording varies: `papildus` (ELT, UATS, EST) or `papildu` (AVK-V-2): copy from a sheet of the same marka | ELT-UATS-EST-F09, AVK-V-F05, REQ-F48 |
| ADRESE | `Siguldas iela 20, Daugavpils, LV-5420` (AVK-V-2, BK-04, ELT-02 DWG). GP-GEN-F66 reports other postcodes in BA (LV-5417) and VD-10 (LV-5404) that are not title blocks | AVK-V-F05, BK-2-F13, ELT-UATS-EST-F10, GP-GEN-F66 |
| KADASTRA NR | **Two values in the issued set.** Span re-scan of page 1 of the RA and M3 PDFs in this audit (a text match; EST-1, EST-3 and VAS-6 gave no match): `05000050516` on AR-02..43, all BK sheets, EL-01..24, ELT-01/03/04, ESS, UATS, EST-4, EST-5, DOP-0001; `05000060616` on AR-01, AVK-A, AVK-K, AVK-V, UK, UKT, LKT, SM-1..5. GP-GEN-F59 reports `05000050516` on GP-2, CD-4, DOP-01 and `05000060616` on GP-1, CD-3, L-5, L-6. The requirement document gives `05000060616` (REQ-F48). Ask the user which; do not choose | REQ-F81, REQ-F48, GP-GEN-F59, AVK-V-F06, AVK-K-UK-SM-F06 |
| BŪVNIECĪBAS IEROSINĀTĀJS | Nodrošinājuma valsts aģentūra, Ciekurkalna 1. līnija 1 k-2, Rīga, LV-1026, reģ.nr. 90009112024 (spelling varies by marka: `Čiekurkalna 1. līnija 1 k-2` AR/EL, `1.līnija 1, k-2` AVK, `1. līnija, k-2` BK; `reg.nr.` vs `Reg. Nr. LV`); client name dark red `7f0000` (UKT, EL, ELT/UATS/EST) | REQ-F81, BK-2-F75, ESS-F05, UKT-LKT-F49, EL-F11 |
| MARKA | the section code as printed (`AR`, `BK`, `AVK`, `SM`, `UK`, `UKT`, `LKT`, `EL`, `ESS`, `GP`, `DOP` seen), Arial Black about 3.0 mm | AVK-K-UK-SM-F07, GP-GEN-F06, UKT-LKT-F49 |
| ARH. NR./PASŪT.NR. | `NVA` on most sheets; `PCL/2023/263` on SM-1..5 and AVK-A 2 (own span scan; REQ-F55 lists fewer); `BD307-2023` on BK | AVK-K-UK-SM-F07, REQ-F55, BK-1-F11 |
| LAPA | sheet number, Arial Black about 3.2 mm. Colour differs: `7f0000` on AR Revit sheets, EL, UKT, LKT, ELT-01/02, UATS-06, BK non-AU sheets; black on AR-01 and AVK-V 2; `262626` on BK AU sheets; red `ff0000` on revised UATS-02/03 and ESS AU sheets | AR-1-F65, AR-1-X01, REQ-F80, BK-2-F14, ELT-UATS-EST-F59, ESS-F04 |
| MĒROGS | see rule below | |
| LAPAS NR. | empty on every sheet checked in ELT, UATS, EST, ESS (30 sheets), BK and UKT/LKT; not checked on the other markas. Leave empty | ELT-UATS-EST-X01, ESS-F08, BK-2-F14, UKT-LKT-F50 |
| Dates | title block `dd.mm.yyyy`. The trailing full stop differs (ANOMALY): present on EL, ELT, GP, BK Revit sheets and BK-36, and on UKT and LKT-3, 4, 6, 7, 8 (own span scan of page 1); absent on AR (except AR-01), AVK-A, AVK-V, UK, SM, UATS. Revision table dates `dd.mm.yy` on AR | AR-1-F68, AR-1-X01, BK-1-F14, EL-F10, GP-GEN-F07, ESS-F07 |

**Text sizes (PDF mm, Arial Narrow family), observed on UKT, LKT, AVK-V and EL:** captions 1.63, values 2.6 (bold
for most), OBJEKTS 3.58 bold, STADIJA Arial Black 3.25, MARKA Arial Black 3.0, sheet number Arial Black 3.25
(UKT-LKT-F49, AVK-V-F05, EL-F11). BK sheets use captions 1.5, values 2.5, project name 3.5 (BK-2-F13).

**MĒROGS rule.** Observed forms: `100` (AR, EL, BK-19, BK-18), `1:100` (UKT, LKT, ESS, BK-36), `M 1:100` (AVK, SM, UK),
`M1:100` (BK), `B/M` or `b/m` or `B / M` for no single scale (UKT, LKT, AVK-A 1 and 6, EL-24). It is typed, not derived
from the views, and often wrong (AVK-A 2 reads `M 1:50` on a 1:100 plan; AVK-V all sheets `M 1:100` although V-5, V-6, V-8 are
1:70 to 1:85; SM 4 `M 1:100` for two 1:50 views; UK-1, UK-4, UK-8 `M b/m` printed over `M 1:100`). Sheets with
several scales or none are handled differently per marka: `B/M` (UKT, LKT, AVK-A 1 and 6, EL-24), `BM` (AR-27), empty
(AR-17, 19, 21, 23, 25; ELT, UATS, EST scheme sheets). **Working rule (the study's recommendation, not a client
document): follow the form the marka already uses, fill the real viewport scale on single-scale sheets, and for mixed
or unscaled sheets use the marka's own convention.**
Ids: AR-1-F66, AVK-A-F54, AVK-V-F59, AVK-K-UK-SM-F09, AVK-K-UK-SM-X01, BK-2-F17, EL-F12, UKT-LKT-F50, UKT-LKT-F02.

**Sheet number (LAPA) and file name.**
- Number forms by marka: `AR-05`, `BK-17`, `EL-02`, `UKT-3`, `LKT-3`, `UK-2`, `AVK-A 3` (space), `AVK-K 2`, `SM 4`,
  `AVK-V 2.` (trailing stop in the title block), `ESS-AS-2`, `UATS-02`, `GP-2`, `TS-CD-3`.
- After reissue a suffix: `-AU-01` (AR, BK), `-AU1`, `-AU2` (EL, UKT, LKT, GP-CD-3), `-AU-1` (UATS, EST, ESS), `-AU-3` (GP-2).
  Use the marka's own spelling and make title block, file name and the drawing list agree. ANOMALY list: AR-24 prints
  `AR-24-AU1` against file `AU-01`; BK-14 prints `AU-1`; BK-39-AU-01 prints plain `BK-39`; the EL-01 drawing list lacks
  the -AU suffixes. Ids: AR-2-F50, BK-2-F14, BK-1-F13, EL-F09, EL-F14, ELT-UATS-EST-F05, GP-GEN-F06, ESS-F04.
- File name: `KCD-<author 2 letters>-<zone 2>-<level 2>-RA-<section>-<number>[-AU-NN]`, for example
  `KCD-GG-JB-00-RA-AR-05-AU-01`, `KCD-OP-TR-00-RA-UKT-UKT-3`. Eight hyphen groups, `ZZ` if a group does not apply
  (REQ-F04), `RA` for drawings and `M3` for models as used in the exports, every sheet delivered as PDF and editable DWG
  (REQ-F12). PDF and DWG names do not always match in the issued set (BK-09 and BK-39, ESS VAS-1: BK-1-F02, ESS-F04).
  Level codes 00, 01, 02, P1 are defined (REQ-F06); the author codes are person initials and the zone codes JB and TR
  are defined in no document (REQ-F64, REQ-F65): confirm with the user. Refs: REQ-F05, REQ-F07, REQ-F11, REQ-F66
  (`M3` is also misused for some 2D PDFs in the set).

## 4. Revisions

Same structure on the AR, BK, AVK, UK, SM, UKT, LKT, EL, ELT, UATS, EST and ESS sheets examined: a table above the
title block, header row at the bottom, **newest row on top**, columns IZMAIŅAS (number), DATUMS, APRAKSTS, IZM.
IZDARĪJA (AR-1-X06, AVK-K-UK-SM-F08, UKT-LKT-F51, EL-F10, BK-2-F15). BK AutoCAD sheets read PARAKSTS in the last column
(BK-2-F15). GP records changes in a separate change table `IZMAIŅU TABULA` (GP-GEN-F09).
The client requirement (REQ-F35) asks for: revision number, developer, description and date on the sheet, the change
circled with a revision line in an easily noticed colour carrying the revision number, a short reason above the title
block, and the change shown in all related drawings (REQ-F34 also defines numbering 001, 001-1, 001-2 and letters
001-A for author supervision, which the issued sheets do not follow: AVK-K-UK-SM-F50).

| Style | Where | Ids |
|---|---|---|
| Red revision cloud (0.08 to 0.09 mm), red boxed number `1.` with an arrow or leader | AR, EL, UKT, LKT, UK-5 | AR-1-F51, EL-F59, UKT-LKT-F52, AVK-K-UK-SM-F35 |
| Red cloud with bare red numbers `1`, `2` (4.23 mm PDF) | SM 2-AU | AVK-K-UK-SM-F35 |
| Magenta cloud (0.18 mm strokes measured on AVK-A 2) with bare magenta number, ArialMT 4.23 mm PDF | AVK-A 2, AVK-V V-2, UK-2, UK-3 | AVK-A-F21, AVK-V-F08, AVK-K-UK-SM-F35 |
| Grey cloud with grey number | BK Revit AU sheets | BK-2-F55 |
| Red rectangle with large red numeral (not a cloud) | GP | GP-GEN-F09 |
| Red note above the title block: `Lapā Nr. <X>-AU-1 ir veikta 1. izmaiņa. Lapa Nr. <X> ir anulēta!` (as printed on UATS-02 and ESS-AS-2; the sheet number inside the note varies), sheet number turned red | UATS-02/03, EST-1/2/3, ESS AU plans | ELT-UATS-EST-F12, ESS-F27 |

Pick one style per marka and keep it. ELT-02 was revised with a different style from UATS and EST; follow the marka's
own precedent. On UKT and LKT the signature dates in the title block are changed to the revision date (UKT-LKT-F51);
on AR the title-block date differs from sheet to sheet (AR-1-F68). Drawing lists on first sheets are typed and fall
behind: EL-01 lacks the -AU suffixes (EL-F14), LKT-1 still lists LKT-2-AU1 for LKT-2-AU2 (UKT-LKT-F72), AR-01 writes
`AU1` without the hyphen (AR-1-F65), the AVK-V 1 list omits AVK-V 9 (AVK-V-F81). Keep the list in sync.

## 5. View titles and scale labels

| Form | Used for | Ids |
|---|---|---|
| Plain 2-line text: name in capitals, line 2 `M 1:100`, Arial 2.5 mm Revit size, top-left of the plan | AR, EL plans (EL: ArialMT 3.53 mm PDF) | AR-1-F56, EL-F04 |
| Underlined name (Ebrima 5.64 mm PDF) over `M  1 : 100` (Ebrima 3.51 mm, two spaces) | BK Revit views (BK-17, BK-19) | BK-1-F08, BK-1-F54, BK-2-F17 |
| Circle with view number, name (8.47 mm PDF) and ` 1 : 100` (5.64 mm PDF, leading space) | AVK-V plans and sections (not isometrics), EL-12 sections (title below the view); ESS plans print the same family at 8.38 / 5.59 | AVK-V-F09, EL-F05, ESS-F58 |
| View number, name, underlined ` 1 : 100` under the plan | AVK-A plans | AVK-A-F41 |
| `Griezums A` 8.5 mm in a circle over `1 : 50` (5.6 mm) | SM sections | AVK-K-UK-SM-F55 |
| Name inline bold and scale regular: `SS-1 / 1:50` | AR detail and system views | AR-1-F56 |
| No view title at all | UKT and LKT profile sections (identified by node labels), isometrics V-5, V-6 | UKT-LKT-X02, AVK-V-F09 |

The sheet title is the viewport title text, not the view name: Revit view names such as `A-A`, `East`,
`+3.45 2. STĀVS ...` differ from the printed titles, and on UKT and LKT the view names lag behind the node labels
printed on the sheet (AR-1-F80, AR-2-F64, EL-F28, UKT-LKT-X04). Set the viewport title separately (`set_view_param.cs`,
Title on Sheet). Do not leave a plan without its view title (AVK-A-F54). ANOMALY:
a long view title overprinting a room tag or the scale label (ESS-F58, EL-F73); keep the title outside the plan.

## 6. Notes blocks (PIEZĪMES)

All are plain text notes or notes viewports with numbered lines. Observed standard blocks:

| Marka | Block | Placement and size | Ids |
|---|---|---|---|
| AR | heading `Vispārīgas piezīmes:` (own scan; the findings quote the notes viewport title `Vispārīgās piezīmes`), 15 numbered notes, identical on the Revit sheets read (10 sheets in AR-1-F39, 11 in AR-2-F39) (1 units: `Projekta AR daļā visi izmēri doti milimetros, augstuma atzīmes metros.`; 2 and 3 relative zero; 6 `Norādītos mērus drīkst lasīt, bet nedrīkst pārmērīt.`; 9 `Izmērus precizēt uz vietas`). Absent on AutoCAD detail sheets. AR-01 has its own 8 notes | right column above the revision table, Arial 2.0 mm Revit size, viewport about 73 to 81 x 150 mm at 1:100 | AR-1-F55, AR-2-F39, REQ-F83 |
| AVK-A | `PIEZĪMES`, 12 notes in a table (N.p.k., Apraksts) on sheets 1, 2, 3, 6 only; with the insulation series table `CAURUĻVADU IZOLĀCIJAS SĒRIJAS` | 3.0 mm PDF | AVK-A-F29, AVK-A-F04 |
| AVK-V | 6-note block on V-2..V-7, not V-1 and V-8; note 6 `Rasējumu nedrīkst mērīt, tikai lasīt dotos izmērus`; note 2 defines heights | ISOCPEUR | AVK-V-F40, AVK-V-F02 |
| UK | numbered `PIEZĪMES`: note 1 `Projektā augstuma atzīmes dotas metros, izmēri plānos - milimetros;`, note 2 `+0.000 = 1st floor`; 14 notes on UK-1..4, 13 on UK-5..8. ANOMALY: note 2 says `pēc LAS` on UK-1..4 and `pēc arhitektūras plāniem` on UK-5..8 | 2.0 mm | AVK-K-UK-SM-F33, F68 |
| BK | `Piezīmes:` numbered, datum `Atzīme ±0.000 atbilst atzīmei 104,200 LAS.`, lap length 35d, `Skatīt kopā ar lapām BK-nn-BK-nn` | Arial 2.85 mm PDF | BK-1-F49, BK-2-F51 |
| EL | `PIEZĪMES:` 13 notes (17 on lightning sheets), identical on cable-tray, lighting, power, roof sheets | Century Gothic 2.0 mm, bottom right | EL-F39, EL-F40 |
| GP | 7-note block (GP-2 has 9): 1 `Visi izmēri norādīti metros;`, 2 datum, 3 `Rasējumus nemērīt! Par pareiziem uzskatīt norādītos izmērus. Šaubu gadījumā konsultēties ar būvprojekta autoru;` (own scan of GP-2) | Arial Narrow 2.0 mm | GP-GEN-F32, GP-GEN-F60 |
| UKT, LKT | 4 notes in their own notes viewport: plan sheet reference, `Dotas absolūtās augstuma atzīmes;`, `* atzīme precizējama;`, geotechnical study reference. UKT 2.0 mm, LKT 3.5 mm: ANOMALY, choose one | notes viewport | UKT-LKT-F38, X07 |

Datum statement (AR, BK, GP, UK): relative ±0.000 equals the 1st floor finished floor, equals the LAS-2000,5 height.
ANOMALY, the value is written differently: `+104.200` on the AR Revit sheets (AR-1-F39), `104,200` with a decimal comma
on BK-02/03/16..19 (BK-2-F38), `+104.20` on GP-2, CD-3, CD-4, L-5, L-6 and `104.20 m` on GP-1 (GP-GEN-F60), `104.0 m`
on AR-01, DOP-01 and TD-BK-SA (AR-1-F84, REQ-F56). No requirement document in this study gives the height itself: the
two numbers come from issued sheets. Ask which value is right and flag the rest (REQ-F52, REQ-F56, BK-2-F71).
Cross-discipline hand-offs are text notes with a leader: `Skatīt <X> sadaļu`, `Pieslēgums pie UK-U tikliem. Skatīt UK-U sadaļu.`,
`Skatīt kopā ar UKT daļu`, `Skatīt kopā ar LKT daļu` (AVK-K-UK-SM-F34, F25; own scan of UK-5, SM-2).
Note format: numbers right-aligned `N.` with the text beside it (observed on EL: EL-F39). ANOMALY: `1.` then `3.` with
no 2 (BK-18, BK-20); on BK most notes have no space after the number (BK-2-F51).

## 7. Legends (apzīmējumi)

Legends are separate small objects reused on many sheets. UKT and ESS legends come from Revit legend views (inferred
from DXF block names; UKT viewport scale 1:500); EL legends are model-space blocks shown through a small viewport; the
AVK-V legend is one imported or drafting-view legend repeated on V-1..V-4; GP legends are a legend view at 1:200
(UKT-LKT-F44, ESS-F50, EL-F67, AVK-V-F68, GP-GEN-F34; the first four are medium confidence). Heading wording by marka
(copy it):

| Marka | Heading | Content | Ids |
|---|---|---|---|
| AR | `Pieņemtie apzīmējumi` | symbol and meaning rows: room tag stack `Telpu eksplikācijas apzīmējumi`, `±0.000` `Augstuma atzīme plānā`, hatches, column, door and window, sanitary, then tag types `AS-1` `IS-1` Sienas tipa marķējums, `G-1`, `GR-1`, `FS-1`, `SS-1`, `L-1`, `D-1`, `K-1`, `M-1`. Rows adapted per sheet type (15 on plans, short on sections) | AR-1-F59, F60 |
| BK | `PIEŅEMTIE APZĪMĒJUMI` upper case underlined, or title case `Pieņemtie apzīmējumi` (ANOMALY) | line weight sample `Pārsedze`, `AP-1..AP-7` with product, hatch swatches per wall type | BK-2-F53 (BK-02, 14, 15 upper case; BK-16, 17, 18 title case) |
| AVK-A | `APZĪMĒJUMI:` | line samples H11.1 turpgaitas (red), H11.2 atgaitas (blue dashed), Termosuve (purple), Gofra (green); manifold and loop boxes; tag-anatomy key; valve symbols; full on sheets 2, 3, 6, short on 4, 5 | AVK-A-F34 |
| AVK-V | `VENTILĀCIJA. PIEŅEMTIE APZĪMĒJUMI`, 13 rows | V-1..V-4 only | AVK-V-F27 |
| UK | `UK APZĪMĒJUMI`, 3 columns (double-line sample, code, description) top right | UK-1..6, 8, not UK-7; ANOMALY legend colour differs from plan colour (K1, T4, U2) and `Du` vs plan `DU` | AVK-K-UK-SM-F11, F62, X06 |
| UKT, LKT | `APZĪMĒJUMI:` legend view `UKT Legend` (UKT-1, UKT-2), `LKT Legend` (LKT-1; both are DXF block names) | system line sample, ring symbol with example ID, upper case descriptions `PROJEKTĒJAMĀ ...`, on the general sheet | UKT-LKT-F43, F44 |
| EL | `PIEŅEMTIE APZĪMĒJUMI`, top right; lighting: type mark, symbol, description; power: symbol, description, multiplier column | different content per sheet type | EL-F45, F46 |
| UATS, EST, ESS | UATS `Pieņemtie apzīmējumi`; EST `PIEŅEMTIE APZĪMĒJUMI EST SADAĻĀ`; ESS `Pieņemtie apzīmējumi:` (colon on most ESS sheets, ESS-F10; ESS-TK and ESS-VN print `PIEŅEMTIE APZIMĒJUMI`, a missing macron: ANOMALY, own scan); ESS one legend view per system `ESS-<SYS> apzimejumi`, not per floor | one content for all sheets of a marka (UATS-01/04 vs 02/03 differ: ANOMALY) | ELT-UATS-EST-F40, F41, ESS-F10, F49 |
| GP | `APZĪMĒJUMI` only the symbols used on that sheet | hatches, kerb lines, colours | GP-GEN-F34 |

Legend view names seen in DWG block names (ASCII is normal in block names), for the Legend pass in `SKILL.md`:
`UKT Legend`, `LKT Legend`, `ESS-AS apzimejumi` (one per system), `EL PIENEMTIE APZIMEJUMI Spēka tikli`, a view like
`Vent_ apzimejumi` on AVK-V (UKT-LKT-F44, ESS-F50, EL-F67, AVK-V-X06; the AVK-V name is inferred). The study did not
search for a formatting-standards legend like `! _ NOFORMĒŠANAS STANDARTI`.

Observed: AR, EL and GP legends list the symbols of that sheet type (AR-1-F60, EL-F46, GP-GEN-F34), while UATS, EST
legends repeat across sheets (ELT-UATS-EST-F40). Legend colours and abbreviations disagreed with the plan on UK
(AVK-K-UK-SM-F62, X06). Recommended by this audit, not an observed rule: check legend colours and abbreviations against
the plan before issue.

## 8. Schedules and tables on sheets

| Item | Pattern | Ids |
|---|---|---|
| Room explication | title `N. STĀVA TELPU EKSPLIKĀCIJA` (AR, AVK-A, AVK-V, UATS: span scan) or `1.STĀVA TELPU EKSPLIKĀCIJA` (ESS); columns Numurs (AR) or Nr. (AVK-A) or Telpas Nr. (ESS) \| Nosaukums \| Platība; last row `KOPĀ` (AR; AVK-A: `KOPA` per the findings, not re-scanned; ESS: `Kopējā platība`); tenant rooms `IC-n`, `VSC-n` last on ESS. The header `Numurs` wrapped to `Numur s` on one AR sheet, so a wider column or `Nr.` avoids it. Areas: AR-03 one decimal, AR-05 two decimals, AVK-A integer, ESS one decimal: ANOMALY, pick one. ESS: check no room reads `Not Placed` | AR-1-F61, AVK-A-F20, ESS-F19, REQ-F86 |
| Drawing list | `RASĒJUMU SARAKSTS` boxed table Rasējuma Nr. \| nosaukums \| Mērogs (UKT, LKT); `ARHITEKTŪRAS RISINĀJUMU RASĒJUMU SARAKSTS` (AR-01, 42 rows); `ELT markas rasejumu saraksts` (spelling from the findings, not re-scanned); AVK-A list with revision number and date. The lists are typed tables that fall behind (section 4), so regenerate when a sheet gets an AU suffix | AR-1-F14, UKT-LKT-F45, ELT-UATS-EST-F04, AVK-A-F21, UKT-LKT-F72 |
| Specification | AR doors/windows: `NR. \| MARKA \| PRETSKATA SKICE \| IZMĒRS \| PIEZĪMES \| SKAITS`; UATS, EST: `Nr. \| Nosaukums \| Marka \| Mērv. \| Skaits`, Calibri 3.16 mm, 0.1 mm grid, group rows bold centred, units `m`, `gab`, `kompl.` (the tables are likely Revit schedules, inferred from layer names) | AR-2-F42, ELT-UATS-EST-F48, F49 |
| Equipment | SM 1 `Nr. \| Nosaukums \| Modelis \| Siltumjauda (Q) \| Elektriskā jauda \| Masa \| Ražotājs`, 2 decimals, footer `Kopā/ Grand total: n`; AVK-V V-1 13 columns; EL `Iekārtu pieslēgumu saraksts <level>`; EL panel schedules `CKT \| Polu sk. \| MCB tips \| ...` | AVK-K-UK-SM-F13, AVK-V-F26, EL-F47, EL-F49 |
| Underfloor | one bordered callout per loop plus a `KOLEKTORU APJOMU TABULA` per manifold with a grey group row | AVK-A-F15, F35 |
| Material quantity (MS) | exported schedule, header `Projekta kods: KCD`, columns `Nr.`, `46_Sistēma`, `Stāvs` (`-`), `Zona` (`TR`), `Apraksts`, `Mērvienība`, `Daudzums`, decimal comma | UKT-LKT-F46, REQ-F33 |

Several tables on sheets are drawn text, not Revit schedules (BK-39 pasted OLE tables, GP tables other than the CD-4
ZS rows, which sit on layer G-ANNO-SCHD) (BK-1-F69, GP-GEN-X01). Whether the AVK-K 1 table is a schedule was not
verified (AVK-K-UK-SM-F56). Recommended by this audit: prefer a real schedule so counts stay model-driven. Numbers: decimal point on drawing labels and most tables, decimal comma in
AVK-A schedule cells and MS files, no thousands separator; do not mix in one table (AVK-A-F26, GP-GEN-F57,
AVK-K-UK-SM-F66).

## 9. Tags, leaders, fonts, text sizes

Tag text patterns per discipline: `references/tags-by-discipline.md` section "KCD BP observed".

**Leaders.** Straight single segments exported as plain lines. Two kinds:
- Tag leaders (pipe, duct, device tags): thin, no arrowhead for AVK-V duct tags and EL tags; ESS devices likewise
  except CI (tags file); filled arrowhead about 3 mm long for AVK-A pipe tags (medium confidence) (AVK-V-F51, EL-F36,
  AVK-A-F30).
- Text-note leaders: filled arrowhead on AR leader notes (AR-1-F53), open circle at AR pipe outlets (AR-1-F54), open
  arrowhead on AVK-V text notes (AVK-V-F51), open V arrow at the ground line (ELT-02 `z.a.`: ELT-UATS-EST-F25),
  straight leader from an underline, usually without arrowhead, on the BK AutoCAD sheets (BK-2-F50).
- One note may carry several leaders (AR-1-F53 rain-water note, BK-2-F50, AVK-V-F51, GP fan leaders GP-GEN-F28).
- White mask behind text for UK sewer, SM and crowded plans (AVK-K-UK-SM-F28, X07).

**Text sizes (Revit text size, mm), as derived from DWG heights at 1:100 or from printed sizes by section 1:**

| Marka | Items | Evidence |
|---|---|---|
| AR | notes, leaders, wall tags 2.0; floor and ceiling hexagons 1.5; room number and area bold 1.5, room name 1.0; view title 2.5; grid bubble numerals 3.0; revision numeral 4.0; detail title 5.0 | AR-1-F42..F56, AR-2-F56 |
| ESS, UATS | device tags and notes 2.5; room number and area bold 1.5; room name 1.0; grid bubbles 4.5; explication 2.5 (ESS), 2.0 (UATS); legend 2.5 | ESS-F44, ELT-UATS-EST-F18 |
| EL | notes, tags, legend, schedules Century Gothic 2.0; fixture tags 1.8; panel schedules Arial 2.38; titles Arial 2.5 | EL-F43, EL-F04, EL-F47, EL-F49 |
| AVK-A | printed 2.82 (labels, tags, room tags, legend); 3.0 (notes, tables); 3.53 (red levels, view title); 4.23 (revision numerals, grid bubbles) | AVK-A-F24, F45 |
| AVK-V | tags 2.1; room tags 1.0; equipment blocks 2.8; spot elevations 2.4; level names 3.0; notes 2.5; ISOCPEUR | AVK-V-F12 |
| UK, SM | UK tags 2.0 (fixtures 2.2); SM pipe tags 2.5 at 1:50; SM equipment marks 3.0; spot elevations 2.4 | AVK-K-UK-SM-F26, F27, F44 |
| UKT, LKT | pipe tags and node labels 2.5 (profile band), bedding and notes 2.0, plan pipe labels 1.5, crossing labels 1.2, spot elevations 2.2 width 0.9, slopes 2.0 italic, AB_attalumi 1.8 | UKT-LKT-F63, F59 |
| GP | body 2.0, headings 3.0, grid labels 2.8, utility tags 2.5, datum box 3.5 | GP-GEN-F43 |
| BK Revit | printed: tags 2.55 to 3.52, dimensions and levels 3.59 Arial Narrow, grid 4.24, view title 5.6 Ebrima | BK-1-F56 |

**Fonts.** Arial is the project text; Arial Narrow for title block, GP, BK dimensions; Arial Black for sheet number,
stage and marka; Arial Unicode MS for AR plan dimensions; Century Gothic for EL; ISOCPEUR for AVK-V and SM tags;
Ebrima for BK view titles; Calibri for spec tables; Tahoma in survey underlays and also in the cable labels on ELT-02
and the leader notes on EST-3 (ELT-UATS-EST-F20, F21, AR-2-F57, EL-F43, AVK-V-F11, BK-2-F59). ANOMALY: a different font on one sheet; English leftovers from families (UKT-LKT-F41).
**Text colour.** On AR the note text is black except the sheet number and client name `7f0000`, grid bubble numerals
`3e3e3e` and revision tags `b00000`; other markas add AVK-A red pipe levels `ff0000`, per-system tag colours (UKT-LKT)
and in places red change marks. The sheet number colour differs by marka (section 3) (AVK-A-F09, AR-1-F57,
UKT-LKT-F55, ESS-F43).
**Language.** Latvian, sentence-case notes, capitals for headings, `d100mm` for a pipe size in AR notes (AR-1-F53).
Type Latvian with its diacritics: every title-block label, legend heading and note checked in the own page-1 span scan
prints with them. The ASCII-folded forms quoted in the study findings (ESS-F10, ESS-F05, GP-GEN-F32) are folding in the
study text, not in print; the DXF block names are ASCII by nature. Diameter glyph: `Ø` U+00D8 on UK, `ø` U+00F8 on AVK-V ducts, `∅`
U+2205 on AVK-V refrigerant pipes and on SM-2 and SM-4: keep the glyph the marka uses (AVK-V-X01, AVK-K-UK-SM-F65).
Spell-check titles, legends and notes before issue; use Latin letters in unit strings, `35°C` not a Cyrillic С
(AVK-K-UK-SM-F64, F65).

## 10. Grids and section markers

- Grid bubble: circle at both ends, numerals 1..6 horizontal, letters A..E vertical, primed `1'`, `2'`, `A'`, `B'` on the
  tower; AR, AVK-A, UK grey `3e3e3e` text 3.0 Revit size; ESS and UATS 4.5; BK red `ff0000` on BK-16 and BK-20, black on BK-02,
  14, 18 (BK-2-F48, AR-1-F50, ELT-UATS-EST-F54).
- Grids 3 and 4 are 700 mm apart: bubbles overlap and read `34` (GP), or the bubble of grid 4 is staggered higher
  (UATS-02/03). Flag it; do not silently offset (GP-GEN-F15, ELT-UATS-EST-F54).
- Observed: AVK-A sheets 2, 3, 5 of the 30.01.2025 export have no bubbles while sheet 4 has them (AVK-A-F23), and on EL
  the bubbles brought in from linked models are grey and large, with shades differing per sheet (EL-F57). Recommended by
  this audit: show bubbles consistently on all plans of a set and from one source.
- Section markers: AR black filled triangles with letter at both ends (3.5 mm PDF); BK Revit blue `003bbd` circle with section
  letter over the sheet `A-A / BK-18`; AVK-V filled arrow with circle, letter above, sheet number below; SM blue `003bbd` with
  sheet reference `SM 4` (AR-1-F50, BK-1-F47, AVK-V-F54, AVK-K-UK-SM-F55). Plan cut `A-X` pairs with detail sheet `AX-AX`
  (BK-2-F47).

## 11. Line weights and colours

Weights are mm as printed. AR Revit sheets use 0.08 hairline, 0.17, 0.21, 0.34, 0.47 (AR-2-F53); BK Revit sheets
0.08, 0.21, 0.34, 0.47 (BK-2-F57); UKT/LKT profile sheets 0.08/0.09 up to 0.70 (UKT-LKT-F54); GP site sheets up to
0.97 on the project boundary of GP-1 (GP-GEN-F39, F40). Details below are what the exports show; the Revit
mechanism (filters, overrides, line styles) is not evidenced except where stated.

| Item | Observed | Ids |
|---|---|---|
| Linked architecture underlay | halftone grey: `cccccc` 0.08 (AVK-A, EL), `aaaaaa` 0.04 (ESS, UATS), 0.08 (UK, GP) or 0.18 (SM-2), `ababab` 0.08 (AVK-K); structure or wall cuts `aaaaaa` 0.35 (AVK-A, UKT, LKT). Services in colour and black text dominate | AVK-A-F32, EL-F53, ESS-F40, ELT-UATS-EST-F17, AVK-K-UK-SM-F39, UKT-LKT-F56, GP-GEN-F38 |
| Survey underlay | washed out, hairline grey, small Tahoma | GP-GEN-F38, ELT-UATS-EST-F16 |
| Heating | supply red `ff0000`, return blue `0000ff`, thermal joint purple, sleeve green; pipes 0.35 to 0.50 (ANOMALY: differs per sheet) | AVK-A-F31 |
| Ventilation | supply `2828ff`, extract `fd00fd`, local N systems `00ff00`; duct 0.25, green 0.18; probably view filters | AVK-V-F28, F69 |
| UK | U1 `0000ff`, T3 `ff0000`, T4 `ff00ff`, U2 `0af5e3`, K3 `00ff00`, K1 `800000`, 0.18 and 0.10 | AVK-K-UK-SM-F36 |
| UKT, LKT | water `0000ff`, rain sewer `008040` 0.25, sanitary sewer black in profiles (legend shows `400000`: ANOMALY) | UKT-LKT-F55, X06 |
| EL | objects and trays green `008000` 0.10 (plans EL-02..07); lightning plans: roof conductors blue `0000ff` 0.35, down conductors red `ff0000` 0.5, earth green `008000` 0.7 on EL-09 (weights are 0.5 on the EL-12 sections) | EL-F53, F54 |
| UATS | fire cable red 0.30 over a very light grey underlay | ELT-UATS-EST-F17 |
| GP | project boundary orange dashed, plot boundary cyan, new building pale orange fill with heavy black outline, proposed spot heights red, lawn heights green | GP-GEN-F39 |
| BK | Revit plans black and grey, 0.08 base, 0.21 to 0.47 cut; blue `0000ff` panel reinforcement; AutoCAD details black 0.25 default, 0.30 rebar | BK-1-F57, F58 |
| Hierarchy (ESS) | grey background < black room tags < coloured system lines < black device tags < grid bubbles | ESS-F71 |

None of the 15 UKT and LKT PDFs has a dash pattern; dashed looking lines are built from segments (UKT-LKT-F60); other
groups were not checked for this. A DWG layer lineweight differs from the PDF pen (AR-1-F73): the PDF is a separate
print.

DWG export layers (AIA-like): `G-ANNO-TEXT` notes, `G-ANNO-TTLB` title block, `G-ANNO-SCHD` schedules, `G-ANNO-REVC`
and `G-ANNO-REVC-IDEN` revisions, `A-ANNO-DIMS` dimensions, `G-ANNO-DIMS` spot elevations and slopes, `A-AREA-IDEN` room tags,
`S-GRID` and `S-GRID-IDEN` grids, `A-DETL-THIN` table and detail lines, `P-PIPE-IDEN`, `M-HVAC-DUCT-IDEN`,
`E-ELEC-FIXT-IDEN` tags (`-IDEN` = tags of a category) (AR-1-F72, AVK-A-F42, EL-F60, UKT-LKT-F63). Title block and
schedules export flat as text, no attributes (AVK-A-F42, AVK-K-UK-SM-F42, AVK-V-F37, GP-GEN-F44). Custom line styles
become their own layers (`UATS kabelis 2024 08`). Check lineweights after export (AR-1-F72, EL-F60, GP-GEN-F41, ELT-UATS-EST-F50).
Block names expose the Revit view and family names (`Spot Elevations - ...`, `M_Room Tag - Room Tag`, `Viewport - View Title`).
GP also delivers a second model-only `Koordinatas` DWG per view in LKS-92 (GP-GEN-F44, F46).

## 12. Revit-side facts (UKT model, task-provided to the study, not reproduced by the verifier)

The UKT-LKT group was handed these Revit settings of the UKT model; the verified findings say they were task-provided
and not reproduced, so treat them as unconfirmed (UKT-LKT-F68, F69, F28). The earlier draft also listed a sheet count,
a dimension total, a Revit version, a SpotCoordinate type and a model count; none of these is in the verified findings
and they were removed.
Spot elevation types: `Target (Project)` 61, `Ab_z.a` 21, `AB_teknes atz` 13; slope type 20 (Arial 2.0 italic); the
exported spot text style is 2.2 mm at width 0.9. Linear types: `AB_attalumi` 14 (1.8 mm italic, ` m` suffix),
`Diagonal - 2.5mm Arial` 10; the DWGs use no other dimstyle. The three prefix classes (bare, `z.a. `, `t. `) map to the
three spot types by inference, not from the DXF. The PDF counts on UKT-3 and UKT-4 differ from the model counts, which
does not by itself show the model changed after issue (UKT-LKT-F28, low confidence).

## 13. Pre-issue check (anomalies the exports contain)

Run before issuing KCD sheets. Each item was found wrong somewhere in the set.

1. Cadastre number, address postcode, datum value (104.200 vs 104.0) identical on every sheet (GP-GEN-F59, F60, F66, AR-1-F84).
2. MĒROGS equals the real viewport scale (AVK-A 2, AVK-V, SM 4, SM 5, UK-1, ESS CI-2, BK-34, EL-13).
3. Sheet number, file name, drawing list and DWG layout agree; AU suffix spelled one way (section 3).
4. Revision table filled, cloud tagged, STADIJA as the marka uses it (section 4, section 3).
5. Drawing list entries and sheet titles match the first-sheet index (BK-15, BK-25, BK-37: BK-1-F16; AR-43 missing from AR-01: AR-1-F76; LKT-1: UKT-LKT-F72).
6. Legend colours and abbreviations equal the plan (UK K1, T4, U2, `Du` vs `DU`; VAS-1 and VAS-4 cable colours: ESS-F39).
7. Tags equal schedule keys: SM marks AT1, CS1-5, SH1-3, ET1-3, DWB1, LG1-2 vs SM 1 (ET1, ET4 missing); on SM 2-AU, SM 4 and SM 5 each red mark has a coincident black text, cause not established (AVK-K-UK-SM-F30, F63, F72).
8. No placeholder values on tags (`0.0 L/s`, `<varies>`, `0 m³/h`, `-0 m³/h`) (AVK-A-F58, AVK-A-F57, AVK-V-F77, AVK-V-X07, EL-F48).
9. No overlapping labels at collectors, risers, notes blocks, room tags (AVK-A-F57, UKT-LKT-F83 for UKT-5/6/7, ESS-F58).
10. Room areas equal between tag, schedule and other markas (AR 1259.6 vs AVK-V 1266.7: REQ-F78; ESS tags 21.07 vs 21.1: ESS-F18; ESS 1241.0 vs 1252.4 and the `Not Placed` room: ESS-F20).
11. Leftover views and unplaced section references deleted (`Griezums A Copy 1`, `Section 4`) (AVK-V-F55).
12. Spelling and glyphs (AVK-K-UK-SM-F64, F65); English family text removed (UKT-LKT-F41).
13. Text size per sheet type consistent across sister sheets (UKT vs LKT notes 2.0 vs 3.5; legend 1.41 vs 1.76) (UKT-LKT-X07, F44).
14. Totals equal the sum (SM 1 footer 86.56 vs 86.58: AVK-K-UK-SM-F69); the UKT-1 length summary omits the OD75 and OD250 rows that MS-UKT lists (UKT-LKT-F47); SM 1 and SM 2-AU disagree on DWB1 (AVK-K-UK-SM-X02).

## 14. Not examined

The Revit models of 15 of the 16 disciplines; how tags, legends and filters are built in Revit; any Revit parameter that
feeds a tag (inferred only: Mark, Type Mark, `46_Sistēma`); whether clouds and tags are native revision objects (inferred
for AVK, ESS); sheet exports other than BP stage; text documents TD, SA, BA, VD (not annotation); BK, EST and ELT sheets
authored in AutoCAD are reproduced only as an appearance target.
