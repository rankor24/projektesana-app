# KCD BP anomalies: do not reproduce

Defects and inconsistencies found in the issued KCD BP sheets (PDF and DWG, Daugavpils). **They are not conventions.** Do not copy them when a skill makes or edits a sheet, and run the matching check in `kcd-deliverable-checklist.md` before issuing. Where the same item is a choice nobody made, it is in `kcd-open-decisions.md` (Q-numbers).

Status: **observed on KCD BP exports**, found offline in PDFs, DWG scans and requirement texts. Nothing is live-proven in Revit. Ids: discipline group + finding (`AVK-A-F53`). Where a finding was marked imprecise by the verifier, the wording here follows the verified text.

Not examined: LBN 202-18 text, the BIP code table, sheets other than those named in the ids, any Revit model.

## 1. Numbering, title block, drawing lists

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| MARKA `SM`, ARH. NR. `PCL/2023/263` and scale `M 1:50` on a heating sheet drawn at 1:100 (different title-block family `Rakstlaukums autoruzraudziba 1 - A2 _420x594_` on an A1 sheet) | AVK-A 2 and its AU-01 issue | Use one title-block family per section; read MARKA, ARH. NR., scale back after filling | AVK-A-F53, AVK-A-F54, AVK-A-X01, AVK-A-F65 |
| Drawing list names a different sheet code than the title block, file name or DWG layout | LKT-1 lists `LKT-2-AU1`, sheet is `LKT-2-AU2`; UKT-1 lists `UKT-2`, sheet is UKT-2-AU-01 with title block still `UKT-2` dated 22.12.2023; EL-01 lists plain numbers, sheets carry `-AU`; ELT-01 lists `ELT-02` for `ELT-02-AU2` and UATS-01 lists `UATS-02`, `UATS-03` for the AU sheets (read from the ELT-01 and UATS-01 span files in this audit); GP-1/DOP-01 list base codes; CD-3 is `TS-CD-3-AU1` (PDF), `TS-CD-3-AU-2` (DWG), file `AU-01` | Regenerate the list whenever a suffix changes; one spelling | UKT-LKT-F76, EL-F14, ELT-UATS-EST-F04, ELT-UATS-EST-F05, GP-GEN-F06, GP-GEN-F62, GP-GEN-F63 |
| Drawing list shorter than the set or listing a duplicate | AR-01 has 42 rows, 43 AR sheets exist; AR-41 and AR-43 share a title and content; AR-24 and AR-25 share a title; AVK-V list omits `AVK-V 9` | List every sheet once; give duplicate-content sheets different titles or remove one | REQ-F76, AR-1-F13, AR-1-F87, AVK-V-F81 |
| Sheet-number spelling differs between title block, list and file | `AR-24-AU1` vs `AU-01`; `BK-14-AU-1` vs `AU-01`; BK-39-AU-01 title block plain `BK-39`; `AVK-V 2.` vs `AVK-V 2`; `AR-01-AU2` | Printed number = file-name tail | AR-2-X02, BK-2-F74, BK-1-F13, AVK-V-F04, REQ-F60 |
| Two author codes for one author inside a series | ESS: revised TK-2/3 and VAS-1, 2, 3, 6 coded `AS`, the other ESS files `AM`; the GIPP lists both `AM` and `AS` for the same person (Aleksandrs Mickevics), so the split is inconsistent, not shown to be wrong | One code per author within a series; ASK which | ESS-F61, REQ-F64 |
| DATUMS not updated after a revision | EL sheets keep `03.06.2024.` while revision rows read 10.09.2024, 25.10.2024, 22.01.2025; AR-24 title 10.05.2024 vs revision 17.04.24 | DATUMS = date of the newest revision row on the sheet | EL-F15, AR-2-X08 |
| AU suffix does not equal the number of revisions | AR-26-AU-01 lists two revisions, AR-36-AU-01 four, AR-42-AU-01 none; BK-02-AU-01 numbers 1 and 3 (2 skipped) | Number revisions without gaps; suffix follows the chosen scheme (Q07) | AR-2-F69, BK-2-F76 |
| Re-issued sheet missing its logo, revision row or table | AR-42-AU-01 (no logo, no row); UK-3 (revision tag, no table) and UK-4 (neither) although issued as AU-01; AVK-A-4-AU-01 stage box still `BP` | Every re-issued sheet carries its revision row | AR-2-F74, AVK-K-UK-SM-F70, AVK-K-UK-SM-F50, AVK-A-F40 |
| Damaged title block when a sheet is plotted on a smaller page | VAS-1-AU-2: logo missing, clipped duplicate OBJEKTS line, captions shrunk to 1.09 mm (A3 layout on A4) | Plot to the sheet's own size | ESS-F30 |
| Extra empty signatory row and extra date | AVK-V 8: two `IZSTRĀDĀJA:` rows, five dates instead of four | One row per role | AVK-V-F80 |
| Cancel note wording differs | AS-2: `Lapa Nr. ESS-AS ir anuleta!` (no `-2`); `AU-1ir` without space; UATS-02 cites `UATS-2-AU-1` | Quote the full old sheet number, check spacing | ESS-F27, ESS-F60, ELT-UATS-EST-F12 |
| Title-block text size changed on single sheets | BK-35 labels 1.72 / values 2.87 mm (others 1.5 / 2.5); BK-37 1.46 / 2.43; BK-37 plots about 2.6 % small | Check the PDF at 100 % | BK-1-X02, BK-1-F64 |
| Sheet title in the title block differs from the section's index | BK-15 says `1. Stavs` where BK-01 row 15 says `2. Stavs`; BK-24 block says `Slekumi BE-BE, BG-BG` but the sheet draws BF-BF and BG-BG; BK-25 lacks `BJ-BJ`; BK-37 `Tornis` vs `Macibu tornis`; LKT-3 and LKT-4 carry the identical title | Compare every RASĒJUMS value with the index | BK-1-F16, BK-2-F73, UKT-LKT-F80 |
| Cross-references to sheet numbers wrong | AR-26 says `Skatit GM-2 (AR-31)`, `GM-6 (AR-35)` while GM-2 is on AR-32 and GM-6 on AR-36; BK-19 notes jump 1 to 3 and cite `BK-2-BK-17` | Re-read every printed sheet reference | AR-2-F70, BK-1-F50, BK-2-X03 |

## 2. Scale, view titles, section marks

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| Title-block scale does not match the viewports | AVK-V all sheets `M 1:100` with isometrics at 1:70/1:80/1:85; SM 4 `M 1:100` with two 1:50 views; SM 5 `M 1:100` for 1:35; UK-1/4/8 `M 1:100` overprinted with `M b/m`; EL-13 `100` for about 1:200; BK-33 `1:20` for 1:50/1:20/1:10 views; BK-35 `1:10` in the title block and no scale label on its six views; AVK-A 2 `M 1:50` | Run `audit_sheet_scales.cs`; fill `B/M` or the real scale | AVK-V-F59, AVK-K-UK-SM-F58, AVK-K-UK-SM-X01, EL-F64, BK-1-F15, BK-1-X01, AVK-A-F54 |
| Plan without view title, or title over the drawing | AVK-A 2 no title; AVK-V-5/6 no title; ESS AS-2 title overprints room tag IC-3; EL-11 title wraps over `1 : 100` | Title outside the plan, one per view | AVK-A-F41, AVK-V-F09, ESS-F58, EL-F73 |
| View-title style differs on one sheet or set | AR-21 plain vs AR-23 bold; BK-18 `Griezums` vs `GRIEZUMS`; AVK-V `STĀVA PLĀNS` vs `STĀVS PLĀNS`; `1. STAVA PLANS` vs sentence case in sheet name | One style per set | AR-1-F09, BK-2-F83, AVK-V-F76 |
| Leftover section views and references | AVK-V: `Griezums A Copy 1`, `Section 11`, `Section 4`, `---`; BK section-head letters printed twice (grey 373737 and black); plan marks `A-B` vs detail `AB-AB` | Report duplicated views before export; delete only ids the user names (`delete_element` rule in `revit-drafting`) | AVK-V-F55, BK-2-F84, BK-1-F67 |
| Stray objects | `×` marks on AR-09 and AR-25; stray `112` in red on AR-24; stray bubbles `B'` and `1'` on ESS-TK-2 (17 heads, others 11); doubled grid heads from two linked models on EL-03, 06, 08, 09, 10, 11 | Show grids from one source, one size | AR-1-F88, AR-2-F75, ESS-F57, EL-F58 |
| Grid bubbles overlap | GP grids 3 and 4, 0.70 m apart, read `34` on five sheets | Flag; do not offset silently (the same overlap is on all five GP plan sheets) | GP-GEN-F67 |
| Grids missing on some plans of one set | AVK-A: sheet 4 has bubbles, 2, 3, 5 none | Same on every plan of a set | AVK-A-F66 |

## 3. Levels, datum, slopes

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| Datum value differs | `104.0` (AR-01, DOP-0001, DOP-01, TD-BK-SA), `104.20` (GP-1, BK-01), `+104.20`, `104,200`, `+104.200` | See Q10 | REQ-F56, GP-GEN-F60, BK-1-F40, BK-2-F71 |
| Zero mark spelled several ways | `±0.000`, `+/-0.000`, `+-0.000`, `%%p0,000` (control code left in PDF text), `±0.00` beside `±0.000` | One spelling per set (Q21); the plan marker uses the glyph U+00B1 | REQ-F52, BK-1-F68, GP-GEN-F64, AVK-V-F49 |
| Unsigned or mixed-sign level text | `Parapets P-1 uz atz. 4.200` (x3) beside `uz atz. +3.520`; `uz atz 7.650`; BK-37 `-0,700`, `+15,100`, `9,250`; BK-24 comma wedge flags and point labels on one sheet | Sign and separator uniform on a sheet | AR-1-F85, AR-2-F72, BK-1-F36, BK-2-X02 |
| Same level, different values | Tower top `+14.906` / `+14.800` / `+14.805`; roof `+6.291` (AR-08) vs `+6.290` (AR-06); `+6.890` vs `+6.885`; BK roof slab `6.650` (view title, index) vs `6.550` (slab tags, BK-29, BK-39); AVK-A riser `+2.935` vs `+2.800` between issues | Read both from the model; one value | AR-2-F71, AR-1-F89, BK-1-F66, AVK-A-F12 |
| Level prefix scheme not applied consistently | UKT-3 pipe levels bare while UKT-4/LKT use `t. `; `t.101.77` without space and `t.` for a cover on LKT-6 where profiles use `z.a.`; cover tops as bare numbers on LKT-3, LKT-5, UKT-3; levels typed in imported CAD that disagree (100.58 on LKT-6 only) | Spot-elevation type per role: cover `z.a. `, invert `t. `, other bare | UKT-LKT-F77, UKT-LKT-X03, UKT-LKT-F87 |
| Slope separator mixed | `4,0%` beside `2.5%`; `0,5%` and `1,0%` vs `2.7%` vs `1.36%` | One separator per sheet | AR-1-F85, AR-2-F72, AR-2-F28 |
| Level annotations on the PDF but not the DWG, or the reverse | AR-07 DWG has +5.100, +4.150, +6.840; AR-08 DWG has +7.645 and +5.100 against PDF +7.650 and +5.325; AR-10 DWG +12.900, +14.500, -0.900 vs PDF -0.700; SM 4 DWG has 2650 twice and 100, PDF lacks them; SM 5 DWG four, PDF three | Compare before issue | AR-1-F89, AR-2-F76, AVK-K-UK-SM-F61, AVK-K-UK-SM-X03 |
| Five level notations in one MEP set | AVK-K 4 `+3.060 m`, UK-4 `3.05`, UK-8 `t. -0,86`, UK-5/8 `+102,67 m LAS`, SM mm; AVK-K notes say `montāžas augstums 2,4m` | One notation per set | AVK-K-UK-SM-F23, AVK-K-UK-SM-X08 |
| Spot values with unnecessary precision | 19 of 100 AVK-V spot elevations not multiples of 5 (2789, 4322, 5404) | Keep model values; do not round by hand | AVK-V-F50 |

## 4. Dimensions

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| Same chain, different types and text sizes | AR-04 right vertical chain `Diagonal - 2.5mm Arial` 2.5 mm, rest `IZMERI` 2.0 mm; AR-06 all grid chains 2.5 mm | One type per chain role | AR-2-F12, AR-2-X07 |
| Type name does not give the size | `1-100_2mm_Transparent` prints 1.5 mm; `Diagonal - 2.5mm Arial` prints 2.05 mm (BK-03) and 2.56 mm (BK-16/20) | Read the type's text size in the model | AR-2-F16, BK-1-F65, BK-2-F69 |
| Degenerate or overridden dimension | UK-7 `0483` (a 0.11 mm dimension over a 483 mm one); `7 735` typed against a measured 7811.7 mm; BK-35 DIMLFAC 0.1 on 48 of 81 dimensions | Report zero-length segments (delete only by the `revit-dimensioning` rule); never type a value override | AVK-K-UK-SM-F59, AVK-K-UK-SM-F60, BK-1-F63 |
| Colliding dimension text | BK-35 `30300` (30 and 300 overprinted); hatch through `1200`, `900` on BK-02; `1050150` on BK-20; `W11 W11` small chains on UKT/LKT | Move text before export | BK-1-F70, BK-2-F77, UKT-LKT-F86 |
| Same style name, different geometry | `AB_attalumi` witness extension 0.164 on UKT-3 and 0.787 on LKT exports | Check the type before reuse | UKT-LKT-F14 |
| Dimension set not closed | Crossing-utility chains on UKT-4 not continuous; UKT-3 OD110 runs 10.64 + 8.84 + 31.34 = 50.82 m vs 50.7 m in UKT-1; UKT-4 OD200 51.20 vs 48.8 + 2.5 | Segments sum to the printed total | UKT-LKT-F17, UKT-LKT-F82 |

## 5. Tags, labels, legends, notes

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| Legend does not match the plan | Ceiling `GR-1` vs `C-n`; UK `Du` vs `DU`; UK swatch colours vs pipe colours; AVK-V legend colours vs ducts; VAS-1 cable colours vs VAS-2/VAS-4 | Legend built from the same types | AR-1-F86, AVK-K-UK-SM-X06, AVK-K-UK-SM-F62, AVK-V-F29, ESS-F39 |
| Overprinted text | AVK-A 2 and 6; AVK-V `AHIA 630 / 5335 m³/h` over `1350x700`, leader across `DVS-P-125`; SM 2-AU, 4, 5 equipment marks printed twice (red boxed tag with a black text under it; a second tag or an export artefact is not established); UKT-5/6/7 note blocks; BK-03 labels run into section arrows | Check after export | AVK-A-F57, AVK-V-F78, AVK-K-UK-SM-F72, UKT-LKT-F83, BK-1-F70 |
| Placeholder or empty values left | `<varies>` (EL-06 schedule, AVK-A 6); `0.0 L/s` on air-vent labels; `-0 m³/h`, `+0 m³/h`, `0 m³/h`; room label `Name`; room 1.19 `Not Placed`; `FBS xx-3-6`; truncated cells `...` | Resolve or remove before export | EL-F48, AVK-A-F57, AVK-A-F58, AVK-V-F77, AR-2-F75, ESS-F20, BK-2-F82, EL-X04 |
| Tag text inconsistent for the same object | Riser tags with and without insulation code; `d1000mm`, `d1000 mm`, `OD 250 mm,`, `OD250`, `DN200` vs `OD200`; `U1` with and without macron; diameter with and without a space (`O 110` next to `O110` as extracted, UK-5/UK-8); `HCE220_1`, `HCE 220_3`, `HCE 265-2`; `FBS 24-3-6` beside `FBS 1250-500-350`; rebar `103(Ø16 B500B)` vs `101 Ø16 B500B` | One pattern per tag type | AVK-A-F59, UKT-LKT-F79, AVK-K-UK-SM-F66, AVK-K-UK-SM-F67, BK-2-F78, BK-2-F82, BK-1-F43 |
| Loop or equipment ids wrong | AVK-A 4: table for M-07 labelled `C-M-06-H-01.1.x`; callouts `.1.10`, `.1.11` duplicated; SM tags ET2/ET3 vs ET3/ET4; DWB1 600 kg (SM 1) vs 630 kg (SM 2-AU); ET1/ET4 missing in SM 1 | Marks equal the schedule rows | AVK-A-X02, AVK-K-UK-SM-F63, AVK-K-UK-SM-X02 |
| Label value disagrees with the schedule | Valve labels `0.4 L/s` vs schedule 0,33 and 0,32; system flow 10,08 m3/h and 107 kW vs `106906 W, 2.9 L/s, 47.4 kPa` | Generate labels from the schedule parameter | AVK-A-F55, AVK-A-F56 |
| Identical content on different sheets | ESS-PK-4 = ESS-AS-4; AR-41 = AR-43; same 8-row collector schedule on AVK-A 2 and 3 (not filtered per floor); same 13 notes on EL sheets where they do not apply | Filter schedules per view; keep notes relevant | ESS-F35, AR-1-F13, AVK-A-X04, EL-F74 |
| Notes differ inside one series | UK-1..4 14 notes (`pēc LAS`), UK-5..8 13 notes (`pēc arhitektūras plāniem`); note numbering 1 then 3 on BK-18 and BK-20; AVK-A 1 column numbers `2 3 4 5 6 7 7 8 9 10` | One wording and clean numbering | AVK-K-UK-SM-F68, BK-2-X03, AVK-A-F62 |
| Legend typos repeated on every AVK-A sheet with a full legend (AVK-A-F68); ESS and AVK-V examples as listed | `arejais diamers`, `Uponor_Manifold_VaroM_FM 8X`, `atpakalgaita` vs `Atgaitas cauruluvadi`; `PIENEMTIE APZIMEJUMI` without macron on VN-4, TK-4; trailing space in `PIEŅEMTIE APZĪMĒJUMI` | Ask, then fix the legend view once | AVK-A-F68, ESS-F60, AVK-V-F79 |

## 6. Schedules, quantities, numbers

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| Same quantity, different value or rounding | Lawn 2375.80 m2 (GP-2 TEP, DOP-02) vs 2375.9 (CD-4) vs `2375,80` (MS-TS); LKT lengths MS-LKT 385.6 m vs LKT-1-AU1 388.7 m; EST-5 corrugated pipe D50 rows 32 + 25 + 39 = 96 m and telecom pipe D100 48 m vs MS-EST 90 m and 47 m (summed from the EST-5 and MS-EST span files in this audit; the verified finding F49 covers only their column sets); SM 1 footer 86.56 vs sum 86.58; BK-38 `7.70` kg Vienam, `0.00` Visiem | Totals equal the sum; one source | GP-GEN-X03, UKT-LKT-F81, ELT-UATS-EST-F49, AVK-K-UK-SM-F69, BK-2-F79 |
| Same room set, different area or total | AR-02 `KOPA 1259.6 m2`, AR-04 `1259.28 m2`, AVK-V-2 `1266.7 m2`, AVK-A `1260` then `1259`, ESS floor 1 `1241.0` vs TK-2 `1252.4`; TS indicative `1 484 m2` | One Area parameter, one precision | REQ-F78, AR-2-F30, AVK-A-F63, ESS-F20 |
| Different values for one property in two sheets | External wall U `0.207` (AR-11) vs `0.219` (AR-13); roof `J1=0.138; J2=0.119` vs `0.138`; concrete `XC3 XF2` vs `XC2 XF2` vs `XC4 XF3` (BK sheets vs TD-BK-SA p5/p7/p9) | Compare before issue | AR-1-F83, BK-2-F72 |
| Schedule disagrees with tags | MS-AVK-V lists `Balance-S-100`, `Konika-...`, K-Flex 13 mm; tags `DVS-P-100`, `izol.20 mm`; zero-quantity rows; V-1 equipment table P3 vs schedule P3 | Schedule built from the same types | AVK-V-F72, AVK-V-F73, AVK-V-F74 |
| Table layout defects | Header `Numur / s` wraps; stray `\,` in `G= 1,17m3/h\,`; EST-5 row numbers 1, 2, 2, 2, 2 then 6..30 (as extracted from the EST-5 spans in this audit; the page image was not re-viewed); EL Ia `64.488941` unrounded and no unit | Fix column widths and formats | AVK-A-F67, AVK-A-F60, ELT-UATS-EST-F49, EL-F75 |
| Decimal separator mixed in one table or sheet | CD-3 earthwork `6893,00` beside `1440.37`; AVK-A cells comma, callouts point; UK `+102,67` beside `+102.97`; ESS `6x0.22` vs `4x0,22`; EL `0.3m` beside `Pn=380,0 kW` | One separator per object type (checklist 4) | GP-GEN-F65, AVK-A-F26, AVK-K-UK-SM-F66, ESS-F59, EL-F41 |

## 7. Text and spelling (Latvian)

Spell-check every legend, title, note and schedule header before export. Misspellings found in issued sheets, listed so they are not copied: `elestīgais gaisa vads`, `noradīti` (note 2) [AVK-V-F79]; `telpāmiekšlietu`, `caurļvads`, `Cauruļavdi`, `izmnatot`, SM 1 headed `AVK-V RASĒJUMU SARAKSTS`, MS-SM header `AVK-A 7` [AVK-K-UK-SM-F64]; `PROJEKTĒTJAMĀ`, `ŪKT-2/AU-1`, `izvietovjums` [UKT-LKT-F84]; `Horizontālā hidroizlācija`, `sopecifikācija`, `Dzelzbetona` vs `dzelzsbetona` [BK-2-F78]; `Mūra stienas` [BK-1-F50]; `Dz.b gridas deferomacijas suves`, `U vertiba`, `Pozicijju` [AR-2-F75]; `kompressoram` [EL-F74]; `precit zet`, `precitzet` [ESS-F60]; `DOP GENRALPLANS` vs `DOP GENERALPLANS` [GP-GEN-F64]. Latin letters only in unit strings: SM 3 has `35` + Cyrillic capital Es (U+0421) instead of `C`; diameter glyph is U+2205 on SM-2 and SM-4 but U+00D8 on SM-3 and UK [AVK-K-UK-SM-F65]. Spaces inside words in PDFs (`plat iba`, `Lodveida v arsts`) may be an export artefact (kerning, glyph mapping): check the printed page, not only extracted text [ESS-F60, AVK-A-F60, GP-GEN-F64].

## 8. Export, PDF versus DWG

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| PDF and DWG of the same sheet are different revisions | GP-1, CD-3, L-5, L-6 DWG stamped 25.10.2024 and `BP (izmaiņas)`, PDFs 21.12.2023 / 14.02.2024; CD-4 DWG 25.10.2024 vs PDF 20.09.2024; DOP-0001 DWG says sheet `AR-01` dated 22.12.2023 and cadastre 05000060616, PDF `DOP-01` 19.01.2024 and 05000050516; AVK-V BP DWG V-1 27.11.2024 vs PDF 28.01.2025 | Export both from the same state | GP-GEN-F62, GP-GEN-X05, AVK-V-F60 |
| PDF pairs with a DWG with another suffix | BK-09 PDF with BK-09-AU-01 DWG; BK-39-AU-01 PDF with BK-39 DWG; BK-36 PDF vs BK-36-AU-01 DWG | Same name both sides | BK-1-F02, BK-2-F74 |
| DWG units | INSUNITS 1 (inches) on 12 of the 20 BK DWGs of group BK-1 and on ten more 1:10 BK DWGs of group BK-2, although the geometry is mm; layout page 210x297 on ESS AS-1 and AS-5 (A3 sheets); M3 layouts of AVK-A report paper width 210 | INSUNITS 4 (mm); page setup = sheet size | BK-1-F62, BK-2-F80, ESS-F55, AVK-A-F65 |
| PDF metadata | Another project's folder path in the PDF metadata (GP-1, GP-2, CD-4, L-5, L-6; CD-3 comes from iLovePDF); page rotation 90 and renamed fonts (`Helvetica`) on PDFCreator/PDF24 exports | Check metadata and rotation of each PDF | GP-GEN-F70, AVK-K-UK-SM-F73 |
| Heavy survey underlay | 270,000 to 291,000 vector paths per GP plan sheet, survey text 1.37 mm (2.73 mm on CD-3) | Screen the underlay; print it pale | GP-GEN-F71, GP-GEN-F38 |
| Lineweights differ between PDF and DWG | AVK-V ducts 0.25 / 0.18 mm in PDF, 0.50 mm layer weight in DWG; AR DWG layer weights 0.05..0.50 vs PDF pens 0.08..0.47; the same orange boundary 0.97, 0.68, 0.47 mm | Define the pen table once | AVK-V-F33, AR-1-F73, GP-GEN-F68 |
| Revision colour lost in print | BK-03-AU-01 cloud red in the DWG (aci 1), black in the PDF; UKT-2-AU-01 AutoCAD cloud 0.59 mm and frame margins 6.8 / 7.0 mm instead of 5 | Check the PDF | BK-1-F53, UKT-LKT-F09, UKT-LKT-F85 |
| Reduced-scale plot | DOP-02 on A3 with text 0.66 to 0.70 of GP-2, label says 1:500 (real plot scale probably about 1:700, not measured; legend text is 0.56 of GP-2) | Plot at the stated scale | GP-GEN-F69 |

## 9. Model link

| Anomaly | Seen on | Do instead | Ids |
|---|---|---|---|
| Heights typed instead of model-driven | AVK-V plan note `Centra augstums h=1.95` (manual text); UKT-LKT levels typed in imported CAD; BK AutoCAD level attributes | Spot elevation or tag on the element | AVK-V-F47, UKT-LKT-F87, BK-1-F73 |
| Cables as 2D lines, quantities not traceable | ESS plans: cable length only in the spec table; UATS cable as lines | Allowed at LOD200/300 for cables (`REQ-F23`); say so | ESS-F52, ESS-F67, ELT-UATS-EST-F56 |
| Revit schedule placed with pasted tables | BK-39 (OLE objects), EL-14 and EL-24 (imported schemes), SM-3 (raster pictures) | Prefer Revit schedules | BK-1-F69, EL-F06, AVK-K-UK-SM-F76 |
