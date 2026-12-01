# KCD BP deliverable checklist

Run top to bottom before issuing a KCD BP drawing set (Daugavpils, stage BP, Latvian sheets exported from Revit to PDF and DWG). One row is one check. Mark each pass, fail or ASK.

Status: **observed on KCD BP exports** (PDFs and DWGs read offline) and in the requirement documents. Nothing here is live-proven in Revit. Tags: **[REQ]** stated in a requirement document; **[OBS]** seen on issued sheets only, so a practice and not a rule; **ASK Qnn** the sheets or documents conflict, see `kcd-open-decisions.md`, do not choose silently. Ids (`AR-2-F50`) are verified findings, prefix = discipline group. Defects not to copy: `kcd-anomalies-to-avoid.md`.

**Scope.** No requirement document fixes sheet size, scale format, fonts, text height, line weights, colours, CAD layers, dimension style or title-block layout (`REQ-F79`, `REQ-X07`). Only revision handling is fixed (`REQ-F34`, `REQ-F35`). So "pass" for a format row means: the same as the issued sheets of the same section.

**Audits you can run read-only** (UNPROVEN, compile-checked only): `audit_sheet_field_variants.cs` for rows 2.x, `audit_sheet_scales.cs` for row 3.3. Both read sheet and title-block parameters only. Project Information fields are shared by all sheets (`sheet-layout.md`) and cannot differ in one model: read them with `read_sheet_params.cs`, and ask before changing one.

Where a row repeats a defect list, the lists live in `kcd-anomalies-to-avoid.md` and the choices in `kcd-open-decisions.md`; this file keeps the check only.

## 1. Names and numbers

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 1.1 | [REQ] File name groups: project, author, zone, level, file type, design section, number, name; hyphens; `ZZ` where a group does not apply | Groups present in the order given. [OBS] issued pattern `KCD-<author 2>-<zone 2>-<level 2>-RA-<section>-<number>[-AU-NN]`, e.g. `KCD-GG-JB-00-RA-AR-...`, `KCD-OP-TR-00-RA-UKT-UKT-3`, `KCD-AM-JB-01-RA-ESS-ESS-AS-2-AU-01`; on the drawing sheets the omitted name group is left out instead of `ZZ`, while `ZZ` is used as the author code on 8 non-drawing files (REQ-F64; seen on the BA, SA, UPP and VD documents in the scan). ASK Q01 | REQ-F04, REQ-F64, REQ-F67, AR-2-F50, UKT-LKT-F53, ESS-F03 |
| 1.2 | [REQ] Group sizes: project 3 characters (`KCD`; `NVA` for common files), author 2, zone 2, file type 2, number recommended 4 digits from 0001 | [OBS] issued numbers are 1 or 2 digits (116 two-digit, 95 one-digit, 3 four-digit, about 30 with none, of 246 PDFs). Follow the section; ASK Q01 | REQ-F05, REQ-F10, REQ-F61 |
| 1.3 | [REQ] Level code `00` whole volume, `01`, `02`, `P1` basement | [OBS] `00` on 230 of 244 files; ESS and UATS plans use `01`/`02`. Zone `JB` (206) and `TR` (38) are not defined in documents. ASK Q04 | REQ-F06, REQ-F65 |
| 1.4 | [REQ] File types listed in the requirements: `M3`, `M2`, `RA`, `MS`, `SP`, `TD` (others by agreement). [OBS] issued drawing sheets are `RA`, quantity files `MS`, text documents `TD` | [OBS] No 2D PDF named `M3-...` (AVK-A, TS-CD-3, DOP-0001..3 do). `SA` is not in the requirement type list; it sits in the type slot on some files and in `TD-...-SA` on others: copy the section. What each type means is not defined in the findings | REQ-F07, REQ-F66 |
| 1.5 | [REQ] Section code from the GIPP list (`Sadala`, 69 codes); split sections with underscore (`AVK_V`) | [OBS] sheets use hyphens (`RA-AVK-A-1`), M3 PDFs underscore; `TS-GP` and plain `TS` are not on the list, `TS-CD`, `TS-L` are. ASK Q01 | REQ-F08, REQ-F63 |
| 1.6 | PDF and DWG of one sheet have the identical name | [OBS] Same stem both sides (this is the checklist's check; the requirement only says each sheet exists as PDF and DWG). Fails: anomalies section 8. The GP-2 PDF name lacks the `-TS-` that the other GP sheets carry; its DWG name was not checked | REQ-F12, BK-1-F02, GP-GEN-F06 |
| 1.7 | Printed LAPA value equals the file-name tail | Fails: anomalies section 1. ASK Q20 | AR-2-X02, BK-2-F74, AVK-V-F04 |
| 1.8 | Revision suffix | One spelling per section (`-AU-NN`; EL uses `-AU<n>`, n = highest revision on the sheet). [REQ] the specification asks `001-1` in design stage and `001-A` in author supervision: ASK Q07 | REQ-F34, REQ-F62, EL-F09 |
| 1.9 | Author code is one per author and used the same way across a series | ESS: revised TK-2/3 and VAS-1, 2, 3, 6 are coded `AS`, the other ESS files `AM`. The GIPP lists both `AM` and `AS` for the same person (Aleksandrs Mickevics), so the mix is inconsistent inside the series but not shown to be wrong against the GIPP. ASK which code | ESS-F61, REQ-F64 |
| 1.10 | Drawing list (general sheet) | [OBS] Lists every sheet of the section once, with the printed number including the suffix; rows equal the sheets issued, suffixes included. Fails: anomalies section 1 | REQ-F76, UKT-LKT-F76, EL-F14, GP-GEN-F63, AVK-V-F81 |
| 1.11 | RASĒJUMS (sheet title) equals the drawing list entry and, for BK, the BK-01 index | Text identical (ESS titles are in capitals without an end dot; other sections not generalised). The Revit sheet name and the RASĒJUMS value are separate parameters, read both | BK-1-F16, BK-2-F73, ESS-F62, AVK-K-UK-SM-F74 |
| 1.12 | Non-drawing documents | [REQ] project-author-document type-version number-date(dd.mm.gggg)-name; Trimble release `[Numurs]-[Projekta kods]-[Autora kods]-[Nosaukums]` with `BP`/`MBP`. BP = Starpposma, Detalizetais, Apstiprinatais BIM | REQ-F09, REQ-F37 |

## 2. Title block

Layout [OBS]: right-hand stack about 70 mm wide at the bottom right; revision table above the logo; fields top to bottom: logo and firm, STADIJA, OBJEKTS (3 bold lines), ADRESE, KADASTRA NR, BŪVNIECĪBAS IEROSINĀTĀJS, MARKA, BŪVPROJ. VAD., BŪVPROJ. DAĻAS VAD., IZSTRĀDĀJA, RASĒJUMS, DATUMS with ARH. NR./PASŪT.NR., LAPA with MĒROGS and LAPAS NR. A designer block (`BŪVPROJEKTA DAĻAS PROJEKTĒTĀJS`) sits above STADIJA on the sections of other designers. On UKT/LKT the block is 70 x 152 mm in a frame inset 25 mm on the left and 5 mm top, right and bottom, frame lines 0.10 mm, block edges 0.25 mm. Viewed on UKT-3: values as in 2.3 to 2.9 below. Ids: GP-GEN-F05, REQ-F80, UKT-LKT-F48, UKT-LKT-X01, AR-1-F64.

| # | Field | Check | Evidence |
|---|---|---|---|
| 2.1 | STADIJA | `BP`. Variants on revised sheets: ASK Q16 | REQ-X01, GP-GEN-F07 |
| 2.2 | OBJEKTS | Three lines copied from an issued sheet of the section: `Katastrofu pārvaldības centra jaunbūve ar papildus telpām Iekšlietu ministrijas iestāžu vajadzībām Siguldas ielā 20, Daugavpils`. Wording varies by section: `papildus` / `Daugavpils` on the AR, BK, EL, ELT, EST, ESS and UATS sheets; `papildu` / `Daugavpilī` on the AVK-A, AVK-V, AVK-K, UK, SM, UKT, LKT and most GP sheets (span search over the scan, this audit; UKT-3 read directly). ASK Q27 | ELT-UATS-EST-F09, REQ-F80 |
| 2.3 | ADRESE | `Siguldas iela 20, Daugavpils, LV-5420` as read on the drawings checked (ELT/UATS/EST, BK, GP, UKT-3). Other documents differ: ASK Q27 | ELT-UATS-EST-F09, BK-2-F13, GP-GEN-F66 |
| 2.4 | KADASTRA NR | [REQ] documents give `05000060616`; most sheets carry another number. **ASK Q09, do not copy from a neighbour.** Label `KADASTRA NR:` (BK sheets also read `KADASTRA APZ:`) | REQ-F53, REQ-F54, REQ-F48 |
| 2.5 | BŪVNIECĪBAS IEROSINĀTĀJS | `Nodrošinājuma valsts aģentūra` (dark red 7f0000), `Čiekurkalna 1.līnija 1, k-2, Rīga, LV-1026`, `Reģ. Nr. LV 90009112024` as viewed on UKT-3. Other sheets spell it differently: ASK Q27 | REQ-F81, UKT-LKT-F49, REQ-X08 |
| 2.6 | MARKA | Equals the section of the sheet. Values read: `AR`, `BK`, `EL`, `ELT`, `EST`, `ESS`, `UATS`, `GP`, `DOP`, `AVK` (AVK-V and AVK-K), `AVK-A`, `SM`, `UK` (printed with a macron), `UKT`, `LKT`. Fail: AVK-A 2 prints `SM` | AVK-A-F53, AVK-V-F06, AVK-K-UK-SM-F07, GP-GEN-F06, ESS-F05 |
| 2.7 | BŪVPROJ. VAD., BŪVPROJ. DAĻAS VAD., IZSTRĀDĀJA | Names and dates copied from the section; each date equals the DATUMS date of the issue; no empty extra row (AVK-V-8 has two IZSTRĀDĀJA rows and five dates) | GP-GEN-F07, BK-2-F16, AVK-V-F80 |
| 2.8 | DATUMS and date format | `dd.mm.yyyy`; trailing dot varies by section (viewed on UKT-3: `22.12.2023.`). DATUMS equals the newest revision date (EL fails). ASK Q19 | REQ-F58, EL-F15, AR-2-X08 |
| 2.9 | ARH. NR./PASŪT.NR. | `NVA`. BK and SM sheets carry other values: ASK Q17 | REQ-F55, AVK-A-F53, AVK-K-UK-SM-F07 |
| 2.10 | LAPA | Section code and number in Arial Black about 3.25 mm (PDF em); colour 7f0000 on AR, EL, UKT/LKT, ESS base sheets and BK non-AU sheets (262626 on BK AU sheets), black on AVK and AR-01. ASK Q25 | REQ-X08, BK-2-F14, ESS-F06, UKT-LKT-F49 |
| 2.11 | MĒROGS | See 3.3 | |
| 2.12 | LAPAS NR. | Left empty: empty on the 30 ESS drawing sheets, ELT-02, EST-2..5, UATS-01/02/04, GP-1, GP-2, CD-3, CD-4, L-5, L-6 and DOP-02 (other sheets not checked). [REQ] the specification wants percentage completion on each drawing, not found on AR-02 and AR-04; ASK Q08 | ESS-F08, ELT-UATS-EST-X01, GP-GEN-F63, REQ-F90 |
| 2.13 | Fonts (PDF em, mm) | Captions Arial Narrow 1.63 (1.55 on ESS A1 sheets), values Arial Narrow 2.6 (bold for client, cadastre and dates on UKT/LKT; address, drawing title and designer names regular), OBJEKTS 3.58 bold, STADIJA and LAPA Arial Black 3.25, MARKA Arial Black 3.0, revision rows Arial Narrow 1.95 (EL). BK sheets: captions/values about 1.5 / 2.5 (AutoCAD, Arial per REQ-F80) and 1.64 / 2.62 (Revit). Compare with the issued sheets of the section; BK-35, BK-37 and DOP-02 deviate (see anomalies) | UKT-LKT-F49, EL-F11, BK-1-F11, BK-1-F12, ESS-F06, REQ-F80 |
| 2.14 | Title-block family | Name and size match the sheet (`A2 _420x594_` on an A1 sheet fails; `A2 (420x594)` on landscape 594x420 fails); one family per section. Families seen: `Buvdizaina Rakstlaukums Apaksuznemejiem 2023`, `Devre Rakstlaukums VUGD`, `Buvdizaina Rakstlaukums 2023`, `Rakstlaukums autoruzraudziba 1` | AVK-A-F65, AVK-A-X01, EL-F08, EL-F16, ESS-F53 |
| 2.15 | Revision table | Above the logo; four columns `IZMAIŅAS` / `DATUMS` / `APRAKSTS` / `IZM. IZDARĪJA` (BK AU sheets add `IZMAINAS Nr.`); header row at the bottom, new rows added upward; developer filled (the specification asks for the developer; AR-04-AU-02 has three columns and no developer column, AVK-A-2-AU-01 fills it) | REQ-F35, REQ-F82, AR-2-X01, BK-2-F15 |
| 2.16 | Whole-sheet read-back | Run `audit_sheet_field_variants.cs`: every sheet or title-block field that should be constant (cadastre, address, STADIJA, ARH. NR., client) shows one value, or the minority sheets are explained. Project Information is not covered, see the note above | REQ-F53, REQ-F55 |

## 3. Sheet format, scale, export

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 3.1 | Sheet size | [OBS] No size rule; sizes differ by section. AVK-V PDFs: ISO plus 7.4 mm on the long side (601.4x420, 848.4x420, 848.4x594, 427.4x297). AR Revit sheets: fixed height 297 or 420.2 with widths 499.9, 594.1, 841.0, other AR sheets A3 420.2x297. BK: A3, A2, A1 and strips 841.0x420.2 (plans) and 1188.9x420.2 (the two BK groups name different sheets for it: a foundation plan in BK-1-F04, BK-34 in BK-2-F04), A1 for the specifications. EL plans 841.1x420, ELT-02 841.1x420.0. UKT/LKT: custom strips (594x297, 841x297, 841x420), A4 portrait 210x297 for UKT-1, LKT-1, LKT-6. ASK Q30 | AVK-V-F03, AR-2-F03, BK-1-F04, BK-2-F04, EL-F02, ELT-UATS-EST-F07, UKT-LKT-F02, REQ-F89 |
| 3.2 | Formats delivered | [REQ] every sheet as PDF and as editable DWG; models IFC 2x3 plus native; schedules xlsx or csv; text documents pdf and docx; specification and estimates in Excel | REQ-F11, REQ-F12, REQ-F14 |
| 3.3 | Scale text | Equals the viewport scale, `B/M` (or blank) when views have mixed scales or none. Run `audit_sheet_scales.cs`: it flags a text with digits and no whole number equal to a viewport scale. It passes a text equal to any one viewport scale on a mixed-scale sheet, and never flags `B/M` over a single real scale: read those rows. Forms: Q18. Fails: anomalies section 2 | REQ-F59, AVK-A-F54, AVK-V-F59, AVK-K-UK-SM-F58, AVK-K-UK-SM-X01, EL-F64, BK-1-F15, BK-1-X01 |
| 3.4 | View title | [OBS] Practice per section, not a rule: AR Revit plans name in capitals then `M 1:100` (printed on AR-02/04/06/08, not on AR-10 and AR-24); AVK-V, AVK-A and EL (sections, EL-11 plans) circled or large number, name, then ` 1 : 100`; BK Revit views (BK-17, BK-19) `M  1 : 100` under an underlined Ebrima name; GP name then `1 : 500`; UKT/LKT profiles have none (node labels identify them); AVK-V isometrics V-5, V-6 and AVK-A 2 have none | AR-1-F56, AR-2-F66, AVK-V-F09, AVK-A-F41, EL-F05, BK-1-F54, GP-GEN-F33, UKT-LKT-X02 |
| 3.5 | DWG export [OBS] | AIA-style layers (`A-DETL-*`, `G-ANNO-TEXT`, `G-ANNO-DIMS`, `G-ANNO-TTLB`, `G-ANNO-SCHD`, `G-ANNO-REVC`, `S-GRID`, `P-PIPE-*`); Revit sheet DWG has Layout1 with viewports; INSUNITS 4 (mm); layout page size equals the sheet; site-plan views also exported as a model-space `Koordinatas` DWG in LKS-92 | GP-GEN-F41, GP-GEN-F46, BK-1-F62, ESS-F55, AVK-A-F65 |
| 3.6 | PDF versus DWG parity | Same revision date, sheet code, cadastre and values on both; spot-check numbers (levels, dimension counts) in both | GP-GEN-F62, GP-GEN-X05, AR-2-F76, AVK-K-UK-SM-F61 |
| 3.7 | PDF quality | Page rotation read; plotted at 100 %; no other project's folder path in the metadata; survey underlay screened. Cases: anomalies section 8 | AVK-K-UK-SM-F73, BK-1-F64, GP-GEN-F70, GP-GEN-F38 |

## 4. Units, numbers, levels

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 4.1 | Dimension units by sheet type [OBS] | AR and BK: integer mm, no unit, no thousands separator (not checked on EL or on UKT/LKT detail sheets). GP site plans: metres, point, two decimals, no unit (`15.35`, `0.70`). UKT/LKT profiles: metres, two decimals, space and `m` (`10.64 m`) | AR-1-F21, BK-2-F20, GP-GEN-F12, UKT-LKT-F12 |
| 4.2 | Level mark format [OBS] | Revit AR and BK sections and elevations: signed, three decimals, point, zero as `+0.000`; the plus-minus glyph U+00B1 for the AR-04 plan marker (`±0.000=104.200(LAS)`) and the BK datum note, while the AR general notes read `+/- 0.000`. Site plans: absolute `ddd.dd`. UKT/LKT: absolute, `z.a. ` on cover, `t. ` on invert, bare elsewhere (with exceptions, see anomalies). AVK-V, SM: millimetres, no sign. ASK Q21 | REQ-X05, AR-2-F25, GP-GEN-F24, UKT-LKT-F21, AVK-V-F44 |
| 4.3 | Datum note | Present on every sheet that shows levels (missing on BK-14 and BK-15 although both show levels): relative `±0.000` = ground floor finished floor = `+104.200` LAS; same wording and precision on all sheets (they differ today). Datum name `LAS-2000,5` is the usual spelling; BK notes also use the short `LAS`. ASK Q10 | AR-1-F39, REQ-F52, REQ-F57, BK-2-F38, BK-2-X03, BK-1-F40, REQ-F56 |
| 4.4 | One separator per object type on a sheet | Dimensions and levels point; running text may use comma (`2,5 m`); no `+102,67` next to `+102.97`, no `6893,00` next to `1440.37` | GP-GEN-F65, AVK-K-UK-SM-F66, REQ-F57 |
| 4.5 | Room area | Same precision in tag and schedule per set; tag shows number, area with `m²`, name in capitals; explication total equals the sum and equals the other sections' total. ASK Q23 | REQ-F86, AR-2-F30, ESS-F20 |
| 4.6 | Coordinates on site plans | Two lines `X 195165.32` / `Y 660036.30` (X = northing, LKS-92), two decimals, no unit | GP-GEN-F21 |
| 4.7 | Slope | Percent with a flow arrow: one decimal on GP CD-3 (`2.2%`; its legend sample shows two decimals), two on UKT/LKT (`0.20%`); sewer per mille on UK (`2 ‰`, decimal comma `0,6 ‰`) | GP-GEN-F26, UKT-LKT-F26, AVK-K-UK-SM-F28 |

## 5. Language, fonts, text sizes

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 5.1 | Language | Latvian with diacritics; headings in capitals; [REQ] element names and descriptive values in Latvian. English only where unavoidable | REQ-F26, GP-GEN-F56 |
| 5.2 | Spelling | Spell-check legends, titles, notes, schedule headers; list of past errors in `kcd-anomalies-to-avoid.md` section 7; Latin letters only in unit strings | AVK-K-UK-SM-F64, AVK-K-UK-SM-F65 |
| 5.3 | Fonts [OBS] | Arial and Arial Narrow on most sheets; Century Gothic on EL notes and tags; ISOCPEUR on AVK-V tags; Ebrima on BK Revit view titles; Tahoma only in imported survey; Calibri on specification tables | EL-F43, AVK-V-F11, BK-2-F59, UKT-LKT-F58, ESS-F43 |
| 5.4 | Reading PDF sizes | PDF em is about 1.4 x the DWG/CAD text height (mm at plot scale) for Arial and Century Gothic, about 1.3 for Arial Narrow, about 1.55 for ISOCPEUR; the mapping to the Revit Text Size parameter itself was not seen. Compare model text sizes, not PDF sizes | AR-1-F17, UKT-LKT-F59, ELT-UATS-EST-F19, EL-F44, AVK-K-UK-SM-F43 |
| 5.5 | Text sizes, derived from DWG heights and PDF em [OBS] | AR tags 2.0, G/C tags 1.5, room number and area 1.5, room name 1.0; GP body and dimensions 2.0, headings 3.0, grid labels 2.8; ESS device tags 2.5; UK pipe tags 2.0 and fixture/valve tags 2.2 (SM pipe tags 2.5); AVK-V text prints at 2.1 on the 1:70, 1:80, 1:85 isometrics as on the 1:100 plans | AR-2-F56, GP-GEN-F43, ESS-F44, AVK-K-UK-SM-F43, AVK-K-UK-SM-F44, AVK-V-F13 |

## 6. Annotation by sheet type

| # | Sheet type | Expected [OBS] | Evidence |
|---|---|---|---|
| 6.1 | AR floor plan with dimensions (AR-04) | Four horizontal tiers above the building (AR-03 and AR-05 have two): overall, grid chain, openings and wall segments, clear spans; wall `AS-n`/`IS-n`, floor `G-n`, ceiling `C-n`, door, window, room tags; legend; 15 numbered general notes; revision table | AR-2-F06, AR-2-F31, AR-2-F39, AR-1-F22 |
| 6.2 | AR furniture or zoning plan (AR-02) | Only the 11 grid and overall dimensions; room tags; explication schedule; colour keys | AR-2-F10, REQ-F85 |
| 6.3 | AR elevations and sections | Elevations (AR-08, AR-09): one overall dimension each, heights as level marks or spot levels, finish number tags and leader notes. Sections (AR-07): grid chain, overall, local clear heights, level marks | AR-2-F21, AR-1-F26, AR-1-F27 |
| 6.4 | AR general sheet (AR-01) | Site plan, drawing list, applied-norm list including `MK noteikumi Nr. 545` / `LBN 202-18`, legend `PIEŅEMTIE APZĪMĒJUMI`, notes. GP-1, AVK-A 1, UKT-1 follow the same idea | REQ-F84, REQ-F13, GP-GEN-F02, AVK-A-F03, UKT-LKT-F10 |
| 6.5 | BK plans (1:100) | Two to three dimension tiers (overall outermost; BK-02-AU-01 shows four chains), grid bubbles on four sides on the Revit plans, legend, notes including datum, element marks (`FBS`, `AP-n`, `HCE`, `SP`/`ASP`) with levels | BK-1-F26, BK-2-F27, BK-2-F42 |
| 6.6 | BK 1:10 details | Dimension chains with level marks, rebar tags `<pos> (Ø<d> B500B)`, section name and `M1:10` above | BK-1-F05, BK-1-F43 |
| 6.7 | Heating, ventilation, split-system, low-current, fire-alarm, electrical plans | **Few or no dimension strings** (AVK-A none; AVK-V none; ESS none; UATS none; EL 35 dimension objects (8 angular) in the 24-sheet set, on EL-02, 03, 09, 10, 12 only; UK only on UK-7; SM 2-AU 2 and SM 4 1; ELT-02 12 and EST-3 2). Pipe size, flow, height by tags and text. ASK Q12 before dimensioning with `revit-dimensioning` | AVK-A-F07, AVK-V-F39, ESS-F22, ELT-UATS-EST-F34, EL-F17, AVK-K-UK-SM-F16 |
| 6.8 | Spot elevations on MEP | AVK-V: sections and isometrics only, none on plans; AVK-A: red `+2.780 m` text on AVK-A 2 and 6 only, attached by two leaders with filled arrowheads (one to supply, one to return); EL and ESS: none (heights in tag or note text) | AVK-V-F47, AVK-A-F09, EL-F26, ESS-F21 |
| 6.9 | UKT/LKT profile sheets | Section per pipe chain named `<start node> - <end node>`, scale 1:100, three band rows, two dimension types, three spot-elevation classes, slope labels, 4 standard notes in a notes viewport | UKT-LKT-F04, UKT-LKT-F06, UKT-LKT-F11, UKT-LKT-F21, UKT-LKT-X07 |
| 6.10 | UKT/LKT 1:500 plan sheets | Tags and labels only, no dimensions (UK plans: dimension only on UK-7, see 6.7) | UKT-LKT-F08 |
| 6.11 | GP site plans | Grid chains (GP-2 top, bottom, east; CD-3, CD-4, L-5, L-6 bottom and east) with overall strings, element dimensions on GP-2, CD-4, L-5, spot elevations on CD-3, legend subset, note block, 15-item explication, revision table | GP-GEN-F14, GP-GEN-F16, GP-GEN-F02 |
| 6.12 | Legend | Heading and row set the same on every sheet of the section; swatch colours equal the plan; marks equal the codes printed in the plan tags. ASK Q26, Q28, Q29 | AR-1-F86, AVK-K-UK-SM-F62 |
| 6.13 | Notes block | Standard wording of the section (AR 15 on the Revit sheets, GP 7 and 9 on GP-2, EL 13 and 17 on lightning plans, UKT/LKT 4); datum note identical; "do not scale" wording follows the section. ASK Q12 | AR-2-F39, GP-GEN-F32, EL-F39, UKT-LKT-F38 |
| 6.14 | Schedules | Specification columns `Nr.` / `Nosaukums` / `Marka` / `Mērv.` / `Skaits` (ESS, UATS, EST); MS header `Projekta kods: KCD`; columns `Stāvs`, `Zona` (`JB` or `TR`) where used; filtered per view | ESS-F32, UKT-LKT-F46, AVK-V-F70, AVK-A-X04 |

## 7. Revisions

| # | Check | Pass when | Evidence |
|---|---|---|---|
| 7.1 | [REQ] Revised area outlined by a revision line in an easily noticeable colour with the revision number | Cloud or frame present for every revision row. Colours seen: red, magenta, grey. ASK Q24 | REQ-F35 |
| 7.2 | [REQ] Revision number, developer, description, date on the sheet | Row filled, developer included | REQ-F35, REQ-F82 |
| 7.3 | [REQ] Short reason above the title block | Present. Wording seen: `Lapā Nr.<new> ir veikta <n>. izmaiņa. Lapa Nr. <old> ir anulēta!` (EST-2); ESS prints it without diacritics, against 5.1 | REQ-F35, ESS-F27 |
| 7.4 | [REQ] Same change on all related sheets | Related sheets list it | REQ-F35 |
| 7.5 | Numbering | No gaps (BK-02 skips 2); each revised sheet lists only its revisions; suffix per 1.8 | BK-2-F76, EL-F10, AR-2-F69 |
| 7.6 | DATUMS, drawing list and STADIJA updated with the revision | See 1.10, 2.1, 2.8 | EL-F15, UKT-LKT-F76 |
| 7.7 | [REQ] Revisions logged on the annex `Rasejumu saraksta veidne`; signed current drawing list monthly | Annex is not in the folder; ASK Q08 | REQ-X06 |

## 8. Repeated data across sheets and documents

Compare each item on all sheets; mismatches already in the set are in `kcd-anomalies-to-avoid.md`.

| # | Item | Compare | Evidence |
|---|---|---|---|
| 8.1 | Cadastre, address, postcode, client text | Title blocks, TEP table, BA lists, TD headers | REQ-F53, GP-GEN-F66, BK-2-F70 |
| 8.2 | Datum height | All notes, TD, index sheets | REQ-F56 |
| 8.3 | Room areas and totals | AR-02, AR-04, AVK-V, AVK-A, ESS, tags versus schedules | REQ-F78, ESS-F20 |
| 8.4 | Quantities | Drawing tables versus MS and BA files; totals versus sum of rows | GP-GEN-X03, UKT-LKT-F81, AVK-K-UK-SM-F69 |
| 8.5 | Marks | Tag text versus legend versus schedule versus type names | AVK-K-UK-SM-F63, AVK-V-F72, BK-1-F45 |
| 8.6 | Levels of the same element | Section versus elevation versus plan tags | AR-2-F71, BK-1-F66 |
| 8.7 | Sheet references | Printed references versus real sheet numbers and view letters | AR-2-F70, BK-2-F73 |
| 8.8 | Values quoted in two documents | U-values, concrete classes, flows | AR-1-F83, BK-2-F72, AVK-A-F56 |

## 9. Clean-up before export

Look at each sheet in Revit, then at the exported PDF.

- Placeholders: `<varies>`, `0.0 L/s`, `-0 m³/h`, `Name`, `Not Placed`, `xx`, `...` in cells, `Copy 1`, `Section 11`, `---`.
- Overprints: tags over tags, leaders over text, title over plan, notes over grid lines, dimension text over hatch.
- Grids: one source, one size, bubbles on the same sheets across a set; no stray bubbles; overlapping bubbles are flagged, not offset silently (GP grids 3 and 4, anomalies section 2).
- Linked underlay screened pale; no second copy of a tag under the first.
- Leaders: AR leaders are straight with a filled arrowhead on area and edge notes; BK Revit leaders have none and EL cable-tray tags have none, so follow the section.
- Evidence: AVK-A-F57, AVK-V-F55, AVK-V-F78, EL-F48, EL-F58, ESS-F57, GP-GEN-F67, AVK-K-UK-SM-F72, AR-1-F54, BK-1-F48, EL-F30.

## 10. Model rules that change drawings

| # | Rule | Evidence |
|---|---|---|
| 10.1 | [REQ] 2D drawings derived from the 3D model, no contradictions; annotations (references, leaders, level marks, dimension lines) linked to model elements; change the model first, re-issue sheets; 2D may be supplemented but not change the design | REQ-F01, REQ-F02, REQ-F03 |
| 10.2 | No typed dimension override, no hand-drawn dimensions; [OBS] text overrides appear on BK for ranges and repeats (`6x150=900`, `0-50`). Report zero-length segments; delete one only by the `revit-dimensioning` rule (an id the session made or the user named) | AVK-K-UK-SM-F60, AVK-K-UK-SM-F59, BK-2-F32 |
| 10.3 | [OBS] Levels and slopes on UKT/LKT: the printed label counts equal the DXF G-ANNO-DIMS text counts (UKT-3 78, UKT-4 29, LKT-3 89, LKT-5 181), which fits Revit spot elevations and spot slopes but is inferred from the exports, not read in Revit. PDF counts on UKT-3 + UKT-4: bare 54, `z.a.` 24, `t.` 12, slopes 17. Compare per view against the sheets | UKT-LKT-F23, UKT-LKT-F28 |
| 10.4 | [REQ] IFC 2x3 with per-discipline export view and property-set txt; true LKS-92 TM and LAS-2000,5 coordinates; the ESS/UATS Internal Origin step conflicts. ASK Q06 | REQ-F14, REQ-F15, REQ-F41, REQ-F42, REQ-F75 |
| 10.5 | [REQ] Model every element shown on drawings; at LOD200/300 electrical and low-current cables need not be modelled; rooms (IfcSpace) on every level | REQ-F23, REQ-F18 |

## 11. Client checks and registers

| # | Check | Evidence |
|---|---|---|
| 11.1 | [REQ] The four client 2D checks: delivery date in VDV per schedule; file name matches the BIP list; quantity tables agree with the graphic information; drawings obtained from the BIM | REQ-F39 |
| 11.2 | [REQ] Quality-check protocol with each delivery; client reviews in Solibri; clash register kept | REQ-F40, REQ-F20 |
| 11.3 | GIPP list matches the delivered files (counts: Q14) | REQ-F77 |
| 11.4 | [REQ] Drawings at 50 % readiness go to VDV and are refreshed weekly | REQ-F36 |

Not examined by this study: LBN 202-18 text, the BIP code table, any Revit parameter name behind the title-block fields, and any Revit model.
