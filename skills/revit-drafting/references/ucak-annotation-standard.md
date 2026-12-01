# UCAK MBP annotation standard (observed on exports)

Project UCAK, Krustpils iela 10, Rīga, stage MBP, two construction stages: EB (2nd stage, rebuilt fire depot) and JB
(1st stage, new building). Read when drawing, tagging, annotating or sheeting a UCAK discipline model.
Sister file for the first project: `kcd-annotation-standard.md`. Facts true in both projects are marked SAME,
project values are marked DIFF. Ids like `AR-JB-1-F23` are verified finding ids of the UCAK export study.

**Status: every rule is "observed on UCAK MBP exports" (PDF and DWG read offline). None is live-proven in Revit.**
Group codes: AR (AR-EB, AR-JB-1, AR-JB-2), AVK, BK, EL, UK, NET (UKT, LKT, SAT, ELT), GP-SM (GP, TS-L, SM), REQ.

## How to use it

1. **Match the marka and stage you are in**, as in KCD. EB and JB of one marka also differ (dates, scale text, title).
2. **Never copy KCD values.** STADIJA, ARH. NR., cadastre, address, datum, dimension rounding, level decimals,
   sheet numbering and view-title form are project settings. Read them from this project (REQ-F22..F27).
3. **Convention vs anomaly.** Rows marked ANOMALY are defects of the issued set. Do not copy them; ask.
4. **Model-driven**, as in KCD (REQ-F10). Typed text on exports (plan levels, notes, MĒROGS) is practice, not a licence.
5. **Print size vs Revit size.** Divide PDF text size by the font factor. Same as KCD: Arial 1.41, Arial Narrow
   dimension text 1.41 (2.0 mm prints 2.88, AR-EB-F87), Arial Narrow title block and bold room tags 1.29 to 1.3.
   New: Times New Roman 1.52 (3.0 mm prints 4.57; AVK-EB-F20, AVK-JB-F21). Other fonts: `kcd-annotation-standard.md`
   section 1.
6. **UCAK sets mix origins.** Revit sheets exported with ProSheets and PDF24; AutoCAD sheets for AR-5-05..07
   details, AVK-01, SM-01, SM-05, GP, UK plans, UKT, SAT, ELT; ZWCAD for EL. A Revit skill reproduces the look,
   not the CAD internals (REQ-F19, GP-SM-F28, UK-F59).

## 1. Sheet types, sizes, scales

Sizes are PDF mm, width x height, cut to content (strips); height is fixed 297, 420.2 or 594.1.
Per-discipline tables: `ucak-discipline-sheets.md`. Summary:

| Item | UCAK value | vs KCD | Ids |
|---|---|---|---|
| Main floor plans (AR, EL, GP-02) | strip 1188.9x420.2 (EL 1189x420) | DIFF: KCD plans 841 wide | AR-EB-F02, EL-EB-F05, REQ-F29 |
| AVK plans | 1000.1x420.2 (EB), 1170.2x420.2 (JB) full floors; roof and crops smaller | DIFF | AVK-EB-F02, AVK-JB-F03 |
| UK plans | 1200.1x420.2 | DIFF (KCD 848.4x420) | UK-F01, UK-F53 |
| BK | EB cut to content (420x297 to 841.1x594); JB 00-01/00-02 594x420, 00-03/00-04 841.1x594, drawing sheets 10, 20, 40 A0 1189x841 | DIFF | BK-F03 |
| Details | A4 297x209.9 at 1:20 (AR JB), AR-EB 1:10 on 594.1x420.2 | DIFF (KCD 1:10) | AR-JB-2-F01, AR-EB-F03 |
| General and table sheets | 420.2x297 or 594.1x297 | SAME idea | AR-JB-1-F01 |
| Scales fixed by TS | networks 1:250, TS section 1:200, architecture 1:100, engineering 1:100-1:10 | NEW | REQ-F11 |
| Typical view scales | plans 1:100 (EB demolition 1:200 and 1:100), facades 1:200 (EB) or 1:100 (JB), SM plan 1:20 (EB 1:25), GP/TS-L 1:500, TS-L-12/13 1:50, insolation 1:500, UKT profiles `Mhor. 1:500 / Mver. 1:100` (SAT-03 `Mh 1:500; Mv 1:50`) | | AR-EB-F03, AR-JB-2-F67, GP-SM-F01, NET-F02 |

GP-02 prints 1:500; the TS states no scale for the general plan itself (REQ-F49). Ask before changing it.

## 2. Title block (rakstlauks)

One right-hand column, about 70 mm wide at A3 and A2 (about 50 mm on A4 details, text about 0.7 of A3), bottom right.
Width was inferred from legend viewports and PNGs, not measured (AR-EB-F06, AR-JB-2-F07, GP-SM-F09). SAME as KCD:
field set and order, text sizes. Fields top to bottom (AR-JB-2-F04, REQ-F27): revision table, designer logo block
(Būvdizains on AR and GP; AVK "SIA LIONX design", UK, BK, SAT own blocks; REQ-F27), STADIJA, OBJEKTS (3 bold lines),
ADRESE, KADASTRA NR, BŪVNIECĪBAS IEROSINĀTĀJS, MARKA, BŪVPROJEKTA VADĪTĀJS, BŪVPROJEKTA DAĻAS VADĪTĀJS,
IZSTRĀDĀJA (2 rows), RASĒJUMS, DATUMS with ARH. NR./PASŪT.NR., LAPA, MĒROGS, LAPAS NR.

| Field | UCAK value (observed) | vs KCD | Ids |
|---|---|---|---|
| Labels | AR prints fuller wording `BŪVPROJEKTA VADĪTĀJS:`, `IZSTRĀDĀJA:`, revision header `IZMAIŅAS: / DATUMS: / APRAKSTS: / IZMAIŅAS VEICA:`; colons on all but MĒROGS and LAPAS NR (GP: also ARH. NR.). AVK, BK, SM-02..04 keep `IZM. IZDARĪJA`; EL prints `IZMAIŅAS VEICA` (EL-EB-F11) | DIFF wording, SAME order | AR-JB-1-X01, GP-SM-F04, EL-EB-F11 |
| STADIJA | `MBP` (Arial Black 3.22-3.25) | DIFF (KCD BP) | AR-EB-F07, REQ-F27 |
| ARH. NR./PASŪT.NR. | `BD360-2025`; blank on TS-L-11 (ANOMALY) | DIFF (KCD NVA) | GP-SM-X02 |
| ADRESE | `Krustpils iela 10, Rīga, LV-1073, Latvija` (AR-EB lacks `, Latvija`). Postcode 1035 and 3035 occur in other documents: ASK | DIFF | REQ-F27, REQ-F44 |
| KADASTRA NR | printed as `Nr. 0100 121 2166` (AR, AVK, BK, EL, SM-01/05), `0100 121 2166` (SM-02..04), `01001212166` (GP, TS-L, SAT), the pair `0100 121 2219; 0100 121 1294` (all JB UK sheets and EB UK-01). ASK which form | DIFF | REQ-F45, GP-SM-F06, UK-X05 |
| OBJEKTS | AR-JB: `Valsts ugunsdzēsības un glābšanas dienesta / Ugunsdrošības un civilās aizsardzības koledžas / mācību komplekss`; AR-EB AR-1..AR-6 print `ciivilās` and AR-EB-F76 shows AR-7-x differ (ANOMALY; the `koledžas` omission is stated in REQ-F47 for AR-EB generally) | DIFF | AR-JB-2-F04, REQ-F47, AR-EB-F61 |
| Client | `Nodrošinājuma valsts aģentūra`, `Čiekurkalna 1. līnija 1 k-2, Rīga, LV-1026`, `reģ. nr. 90009112024`; first line 7f0000 on AVK plans and SM-02..04, black on EL, UKT, SAT, ELT, GP/TS and SM-01/05 (AR-EB, AR-JB, BK, UK not recorded) | SAME text, colour varies | AR-EB-F07, AVK-JB-F36, EL-EB-F07, NET-X01, GP-SM-X03 |
| MARKA | section code (`AR`, `AVK`, `BK`, `EL`, `UK`, `GP`, `TS`, `SM`, `UKT`, `SAT`, `ELT`); JB SM-02..04 print `AVK` (ANOMALY) | SAME | GP-SM-F07 |
| LAPA | sheet mark, Arial Black 3.22-3.25; colour 7f0000 on AR-EB, AVK plans, BK, EL-1..13 (EB and JB), UKT, GP-02, TS-L, SM-02..04; black on AR-JB, UK, SAT, ELT, EL-14 (EB), AVK-01, GP-01, SM-01/05 | SAME 7f0000 where used, DIFF split | REQ-F28, AR-JB-2-F03, EL-EB-F08, EL-JB-F06, AVK-EB-X01, NET-F41, GP-SM-X03 |
| DATUMS | no single form: `dd.mm.yyyy.` (GP, AVK, SAT, AR-EB, EL-EB, UKT, BK-EB), `dd.mm.yyyy` (UK), `yyyy.mm.dd` (BK-JB), Revit print stamps `m/d/yyyy hh:mm` (AR-JB, EL-JB) and `dd.mm.yyyy hh:mm:ss` (AR-EB). The stamp is the PDF creation time, not an issue date. ASK one form | DIFF (KCD dd.mm.yyyy) | REQ-F46, AR-JB-2-F08, AR-EB-X03 |
| MĒROGS | typed: `1:100` (AR-EB, EL-EB, UK plans), `M1:100` (AR-JB 2-01 and 3-01 only), `M  1 : 100` (AVK-V), `b/m`, `B/M` (UKT-01, UKT-11 `B/M`), BK empty; empty on 20 of 22 AR-JB sheets | DIFF forms, SAME typed and wrong at times | AR-EB-F62, AR-JB-2-F10, AVK-JB-F41, EL-JB-F04 |
| LAPAS NR. | empty (AR, BK, UKT); `1/1` or filled with the sheet number on AVK A, K and V-08; SM-01 `01`, SM-05 `05`; SAT-01 `Kopā lapas:9` | SAME mostly empty | AVK-EB-F68, GP-SM-F03, NET-X02 |
| RASĒJUMS | zone-specific: `<EB|JB>. <TITLE>. <n>. BŪVNIECĪBAS KĀRTA`, EB suffix `2.`, JB `1.`; punctuation varies per marka (AR-JB `JB. 4. STĀVA PLĀNS. 1. BŪVNIECĪBAS KĀRTA`, AR-EB `EB. 2. STĀVA PLĀNS 2. BŪVNIECĪBAS KĀRTA`, AVK `JB. Apkure. 1. stāva plāns. 1. būvniecības kārta`); insolation sheets and GP have no prefix | DIFF (KCD: viewport title only) | REQ-F50, AR-EB-F04, AVK-JB-F38, AR-JB-1-F10 |

**Text sizes (PDF mm, Arial Narrow):** captions 1.55-1.68 (AR 1.64, GP/AVK/SAT 1.55 or 1.64, BK 1.63, UK 1.68), values
2.54-2.79, OBJEKTS 3.59-3.6 bold, STADIJA and LAPA Arial Black 3.22-3.25 (AR-EB 3.24), MARKA Arial Black 2.97-3.07 (REQ-F28).
SAME as KCD within rounding (KCD 1.63 / 2.6 / 3.58 / 3.25 / 3.0). The family is reused; do not retype per sheet.

**Name rows and signatories** (AR): Aigars Tereško, Lūcija Marija Turka-Kampāne, Ričards Ruseckis (EB); Aigars Tereško,
Arvīds Apelis, Lūcija Marija Turka-Kampāne (JB). Every name row carries the same stamp (AR-EB-F07, AR-JB-1-F08).
These are values to read from the sheet, not to generate.

**Percent completion** is required on every drawing by the TS but absent from the title block on all 8 sampled sheets
(REQ-F14, REQ-F48). Same gap as KCD. ASK where to show it.

## 3. Sheet numbering, file names, revisions

| Item | UCAK pattern | Ids |
|---|---|---|
| AR | `AR-<group>-<nn>[-<sub>][-i<rev>]`: 1 general (EB also 1-02-n demolition), 2 plans, 3 sections, 4 facades, 5 details, 6 specifications and tables, 7 insolation and visualisations. Group-6 numbers differ by zone (AR-6-03 floor/ceiling/roof types in JB, doors in EB; finishes AR-6-09-x JB, AR-6-11-x EB) | AR-JB-1-F03, REQ-F30 |
| BK | `BK-<00|10|20|40>-<nn>`, same numbers in EB and JB | BK-F02, BK-F47 |
| AVK | one running series: EB `AVK-01`, `AVK-A-02..05`, `AVK-V-06..10`, `AVK-K-11..15`; JB `AVK-01`, `AVK-A-02..06`, `AVK-V-07..12`, `AVK-K-13..18` | AVK-EB-F01, AVK-JB-F38 |
| EL | `EL-<n>` no zero padding, restarts per stage (EB 1..14, JB 1..16) | EL-EB-F09, EL-JB-F01 |
| UK | `UK-01..` per stage (EB 01..09, JB 01..11), water sheets first, then sewer | UK-F02, UK-F32 |
| GP, SM, NET | `GP-01`, `GP-02` (printed `GP-02-1i`), `TS-L-04..13`; `SM-01..05` per stage; `UKT-01..11`, `SAT-01..09`, `ELT-1..3` | GP-SM-F03, NET-F64 |
| File name | GIPP: 8 hyphen fields `UCAK-<author 2>-<zone>-<level 2>-M2-<section>-<number>-<title>`; drawings `M2`, models `M3` (KCD `RA`). Delivered names often differ; the 2026 renames use `ucak-at-jb-00-m2-ar-22-6-03-i1-jb-...` | REQ-F03, REQ-F23, REQ-F31 |
| Revision suffix | `-i1` on AR (`AR-7-01-i1`), `-1i` on GP and in SA-3 (`GP-02-1i`, `AR-1-01-1i`): ANOMALY, ASK one spelling. KCD used `-AU-01` | REQ-F43, AR-JB-1-F03 |

GIPP names are not reliable to parse: duplicate numbers (22 distinct stems for 71 AR rows), leading spaces, level stored
as number (REQ-F39..F41). Zone codes: JB new building, EB existing DEPO, ZZ site-wide (REQ-F02).

**Revision table** (above the logo, newest row on top, header row at the bottom): AR columns IZMAIŅAS | DATUMS |
APRAKSTS | IZMAIŅAS VEICA, e.g. row `i1 | 30.01.2026 | Rasējuma noformēšanas korekcijas | Arvīds Apelis`. Change marked
by a red scalloped cloud (ff0000, 0.17 mm; KCD 0.08-0.09) around the title block plus a red-brown triangle tag `i1`
(c83c32, Arial 3.34) with a leader. Non-revised sheets have empty tables. BK, UK and AVK plans have no filled
revision row; GP-02 has a red row (`1 | 28.01.2026 | Precizēts EST trases izvietojums.`). Structure SAME as KCD, tag text
`i1` not `1.` (AR-JB-1-F11, AR-JB-2-F11, AR-JB-2-F12, GP-SM-F08).

## 4. View titles and scale labels

| Form | Used for | Ids |
|---|---|---|
| Bold underlined capitals (Arial Narrow Bold, PDF 4.23 mm) over `M  1 : 100` (two spaces each side of the digits, regular 3.5 mm), top-left of the plan | AR plans, sections, facades, roof; UK plans (JB 3rd floor has none); EL plans (not uniform, EL-JB-F14) | AR-JB-2-F57, UK-F34, UK-F60, EL-JB-F14 |
| Plan titles carry the level: `JB - 1. STĀVS 0.000`, `JB - 2. STĀVS 4.300`, `JB - 3. STĀVS GALERIJA. 8.200`, `EB - 1. STĀVS 0.00` | AR-JB, EL-JB, SM | AR-JB-1-F12, REQ-F32 |
| Details: `M- COKOLA MEZGLS` bold 2.96 over `M  1 : 20` 2.47 | AR-JB A4 details | AR-JB-1-F12 |
| Circled view number, level name (PDF 8.46 mm) and ` 1 : 100` (5.62 mm) | AVK-V plans only | AVK-EB-F12 |
| Large bold number in a box, name Arial 4.23, scale ` 1 : 100` Arial Italic 2.82 | BK Revit views | BK-F34 |
| `Mhor. 1:500 / Mver. 1:100` top-left | UKT profile sheets (UKT-03..10) | NET-F02 |
| Centred upper-case title (4.89 mm) with `M 1:500` | TS-L site plans | GP-SM-F10 |
| None | AVK A and K plans, EL-JB EL-6/7, UK JB 3rd floor (ANOMALY), insolation sheets | AVK-EB-F12, EL-JB-F14, UK-F34 |

UCAK AR plan form equals KCD BK (underlined) and differs from KCD AR (plain 2-line, `M 1:100`). The printed title is
the viewport title, not the Revit view name; set it with `set_view_param.cs` (Title on Sheet). The level in a title must
equal the level mark in the plan (EL-JB EL-4 title 4.150 against marks +4.300: ANOMALY; BK slab marks are
structural tops and differ from the storey nominal in the title, BK-F26: say so, do not "fix").

## 5. Notes blocks

| Marka | Block | Ids |
|---|---|---|
| AR-1-01 | `PIEZĪMES:` 11 notes, `VISPĀRĪGAS PIEZĪMES:` 9 notes, drawing list, normative list | AR-JB-1-F62, AR-EB-F48 |
| AR plans (JB) | right column `VISPĀRĪGAS PIEZĪMES:` (bold underlined 2.84): 1 `Izmēri norādīti milimetros, augstuma atzīmes metros.` 2 `±0.000 = projektējamā 1.stāva tīrās grīdas līmenis = LAS +9.35`, 3 pre-construction check, 4 read with other parts, 5 contradictions to BPV, 6 control measurements on site, 7 equivalent materials, 8 manufacturer instructions, 9 finishes by author supervision. No "read, do not scale" note | AR-JB-2-F16, AR-JB-1-F13, AR-JB-2-F17 |
| AR-EB sheets | own short `Piezīmes.` block per sheet (4 to 6 notes); AR-1-01 note 5 `Rasējumu nemērīt.` | AR-EB-F48, AR-EB-F49 |
| AR details A4 | one note `Piezīmes: 1. Norādītie risinājumi ir principiāli. Savienojumus, stiprinājumus un materiālus precizēt BP izstrādes laikā.` | AR-JB-1-F14 |
| EL | sheet-specific `Piezīmes:` only on EL-2, 3, 4, 11, 12, 13 (EB; none on EL-5..10); JB unit and datum sentences only on EL-13, 15, 16. KCD repeated 13 identical notes | EL-EB-F44, EL-EB-F45, EL-JB-F16 |
| UK | 4 notes on UK-01 only, no unit note on plans | UK-F57 |
| AVK | 5 notes on AVK-01 only; plans carry none | AVK-JB-F44 |
| GP, TS-L | `Piezīmes:` free text bottom left (unit note `Izmēri doti metros (m), kritumi procentos (%)` on TS-L-04, 05, 06, 09, 10); `Rasējumus nemērīt!` only TS-L-06, 07, 08 | GP-SM-F32 |
| UKT | 2 numbered notes: `Esošo komunikāciju augstuma atzīmes pārbaudīt dabā pirms montāžas uzsākšanas.`, `Pirms tranšējas rakšanas esošie kabeļi jāatšurfē.` (spans of UKT_LKT-2 EB and JB re-read) | NET-F02 |

Datum: JB zero +9.35 LAS, EB zero +10.97 LAS (GP-02 note 2; BK-00-01 EB `+10.97m (LAS-2000,5)`). Two zeros, KCD had one.
The AR-EB sheets carry no datum note on the 2-01 sheet (REQ-F32, BK-F25). Cross-discipline hand-off text is not
established on UCAK beyond UK `uz 1.st.` continuations (UK-F20).

Leader notes: plain sentences 1.6-2.0 mm with thin leaders ending in a dot or none (AR-EB-F58); layer lines in details
`<n>. <material>, b=<thickness>mm` (no space before mm; AR-JB-2-F60); red uppercase `JĀPAREDZ ...` notes on the AR-JB
roof plan (d20000, 3.51 mm, AR-JB-2-F71); blue 0000ff ArialMT about 4.0 mm lightning callouts with a white box
(two lines `Kompensators` and `Al Ø8mm`; EL-EB-F33, EL-JB-F39).

## 6. Legends (apzīmējumi)

Heading upper case `PIEŅEMTIE APZĪMĒJUMI` on AR (KCD AR used title case), BK-style capitals, bold 3.5 mm, top of the
right column above the notes; rows are the symbols and tag types used on that sheet type (AR-JB-2-F15, AR-EB-F51).

| Marka | Heading and content | Ids |
|---|---|---|
| AR | rows: `Augstuma atzīme plānā` (`±0.000`), `Telpu eksplikācijas apzīmējumi`, wall hatches, then tag-type rows `G-`, `D-`, `uD-`, `AD-`, `L-`, `FS-`, `FDA-`, `AS-`, `IS-`, `ISS-`, `SV-`, `JS-`, `IE-`, `K-`; door and window sheets add the mark key (`u` fire-rated, `v` openable). Sample values must match the sheet (legend `+7.85`, `Mūra sienas` against plan `±0.000`, `Esošās sienas`: ANOMALY) | AR-JB-1-F15, F16, F17, F71 |
| EL | master legend on EL-1 only (EB headings `Pieņemtie nestandarta apzīmējumi` on the roof and EL-1 pages; the EB 2nd and 3rd floor plans carry `Iekārtu apzīmējumi` (Apzīmējums | Skaidrojumi); spans re-read); power plans repeat a blue-framed table `Apzīmējums plānā | Apraksts un tehniskie dati` at bottom centre (EL-3, 5, 7, 10) | EL-EB-F47, EL-JB-F32 |
| UK | `APZĪMĒJUMI:`, 2 columns, bottom of every plan sheet (right on EB, left on JB), line sample per system. Legend colour must equal plan colour (JB K1 plan b85c5c vs brown legend) | UK-F27, UK-F56 |
| AVK | all three legends on AVK-01 only | AVK-JB-F43 |
| GP, TS-L | `PIEŅEMTIE APZĪMĒJUMI` swatch left, text right, right column | GP-SM-F24 |
| SM-01 | 3-column table `Apzīmēj. | Simbols | Skaidrojums` (NV, PV, TV, F, DV, AA, ...) | GP-SM-F51 |
| UKT, SAT | UKT-01 line samples with ID rings; SAT `Nosacītie apzīmējumi` short keys | NET-F37 |
| BK load sheets | `Apzīmējumi:` hatch legend with gk, qk in kN/m² | BK-F40 |

Spelling: some exports lose diacritics (UKT-01 `PIENEMTIE`); the study findings fold some EL text to ASCII.
Type Latvian with diacritics (REQ-F54).

## 7. Tags per discipline

Revit size = PDF size / font factor. Leaders: AR wall and section tags have a thick black bar across the wall at the
leader end (FDA tags a dot); other tags thin straight leaders without arrowheads (AR-JB-1-F18, AVK-EB-F37).

### AR

| Item | Pattern | Ids |
|---|---|---|
| Wall | boxed bold Arial Narrow about 2.0 mm: `AS-1.1`, `AS-2.3`, `IS-03a`, `IS-04.2`, `ISS-1`, `uIS-`, `FS-`, `FDA-`; padding inconsistent (`IS-04`, `AS-1.2`): check against schedule keys | AR-JB-1-F18, AR-JB-2-F40, F80 |
| Door | rounded pill, mark `D-5`, `uD-1` (u fire), `AD-` (exterior) about 1.8 mm, `910 x 2300` line about 1.0 mm below, no unit; family `Tags - Durvis - Garš tags ar marku` | AR-JB-1-F19, AR-EB-F54 |
| Window, curtain wall | rectangle bold `L-1v`, `uL-12v` (v openable) | AR-EB-F54 |
| Room | number only in a box, `<floor>- <nn>` with a space after the hyphen (`2- 37`, `3- 34.1`), bold about 2.0 mm (EB grey 353535 2.5 mm); area `21.9 m²` separate text; name and area live in the explication table. Family `Tags - Room_NR - Tikai NR` | AR-EB-F52, AR-JB-1-F20 |
| Furniture | small rounded pill `M-9`, `M-25`, tied to `MĒBEĻU SPECIFIKĀCIJA`; furniture and sanitary fixtures are modelled in AR. `M-` is furniture here, railings in KCD | AR-JB-1-F21 |
| Section build-ups | boxed `G-1.1`, `sG-1`, `GR-2`, `CK-1`, `PR-1`; ceiling tags add a line `3.81 m` (2 decimals, ` m`); roof tag `J-2` hexagon with area `256.4 m²` | AR-JB-1-F22, AR-JB-2-F38 |
| Facade | field marks `1-1`..`1-4` bold about 3.8 mm, small `FS-1.2`, `FSv-1`; colour passport and `FASĀDES APJOMU SPECIFIKĀCIJA` | AR-JB-1-F40, AR-JB-2-F70 |
| Roof | JB: slope `N.N%` blue 0000ff Ebrima Bold (a few integers `3%`), rotated along the fall, underlined with arrow, drains 00a6ff dots. EB: integer percent `3%` with an arrow, blue 0000aa Ebrima, drains red dots with boxed `ILP`, `ALP`; check odd values (81%, 13%) | AR-JB-1-F25, AR-EB-F73, AR-EB-F75, AR-JB-2-F51 |
| Grid | circle both ends, Arial Narrow; JB labels block+letter `1A..3H` and letters `A..K`, primed `C'`; EB numerals | AR-JB-1-F43 |
| Section/detail marks | JB section heads: black circle with view number over sheet number (`1 / AR-3-01`); detail callout: grey rounded-rectangle boundary joined by a leader to a blue 003bbd circle with the detail sheet number (EB circle shows detail number over `AR-5-01`). Plan section marks not verified | AR-JB-1-F42, AR-EB-F57 |

SAME as KCD: tag prefixes AS, IS, G, FS, L, D, AD, J, K (KCD ceilings `C-n`, its legend `GR-n`). DIFF: `M-` is furniture
(KCD railings), boxed tags, hexagon roof tag `J` (KCD plain rectangle), number-only room tag, `u` prefix, `ISS`, `sG`,
`CK`, `PR`, `FDA`, `IE`, size string under the door tag (AR-JB-2-F41, AR-EB-F51).

### BK

| Item | Pattern | Ids |
|---|---|---|
| Element mark | type prefix + number: `DK1`, `K1`, `K2`, `PP1`, `BR5`, `SL3`, `BS2`, `R6`, `P1`, `CF1`, `CS300`; Microsoft Sans Serif 2.5 mm width 0.9; arrowhead leader; equals the BK-00-02 schedule key | BK-F28, BK-F29 |
| Steel | profile string `HEA200`, `IPE180`, `SHS100x5`, no space, lower-case x; rotate 90 degrees for vertical, along diagonals | BK-F30, BK-X03 |
| Layer callouts | text with leader `Betona plātne 120mm` | BK-F31 |
| Plan slab level | boxed flag signed value, Arial Narrow 2.5 mm; element levels `▼-0.200 ▲-0.350 (B=150)` (JB), `▼ -1.610` over `▲ -2.010` (EB) | BK-F23, BK-F24 |
| Grid | Arial Narrow 2.0 mm, JB `1A..3H`, EB existing `A..F`, `3..14` | BK-F32 |
| Sections | rename `A1..A11`, `B1`, `D1..D4`, `C1..C3` before sheeting; heads `Section - Type 1` with number over sheet | BK-F33 |

### AVK, UK, SM

| Item | Pattern | Ids |
|---|---|---|
| Heating pipe | `<system>- <⌀><outer> +T<ins>`: `S11- ⌀22 +T25`, `A21- ⌀35 +T6`; `DN<size>` for mains; two lines underlined on one thin leader, JB supply above return, EB return (S21) above supply (S11); T25 for ⌀15-35, T32 ⌀42, T40 ⌀54, T4 floor sleeve, cooling T6/T9/T13 by size. Glyph U+2300 | AVK-EB-F22..F26, AVK-JB-F11..F16 |
| Air terminal | two underlined lines `P1- TFF-125-SW+A` over `80 m³/h` (JB `L 80 m³/h`); duct `UDV- <start size>-<end size>`; flows multiples of 5 | AVK-EB-F30..F33, AVK-JB-F13 |
| Equipment | `<type>` over `Qs=<W> W` plain; `BV-10` over `n=2.7`; room tag `<number> <name>` without area | AVK-EB-F27..F35 |
| AVK text | one Revit size 3.0 mm Times New Roman (prints 4.57), flat MTEXT | AVK-EB-F20 |
| UK riser | `St.K1-n` over `DN110`; water `St.Ū1-n`, `St.S3-n`, `St.S4-n` stacked; thin leader no arrow; about 1.8 mm; no per-segment size tags (inlet `OD63` EB, `OD80` JB) | UK-F15, F17, F18, F51 |
| UK text | `uz 1.st.`, `U2 uz 2.st.`, `Izvads K1-2 / OD160 / t.-1.40 no pirmā stāva grīdas virsmas`; fire cabinet `UK-n` | UK-F14, F20, F22 |
| SM | `<type>-<DN>` (`NV-65`, `F-65`), `AVP-32`, `MAGNA3 40-150 F`, pipes `S1- DN65 +T80`; Times New Roman 3.0 mm, plain leader, underline only for accessories and S-tags; level head `JB - 1. STĀVS` with `0.000` and a second line `0 mm` | GP-SM-F42, F44 |

SAME as KCD: AVK without dimensions; terminal tag type over integer flow. DIFF: tag grammar with `+T` insulation, font,
colour, no legend or notes on plans (AVK-EB-F67, AVK-EB-F46). Diameter glyph and `+T` meaning are not defined on the sheet
(`+T` is probably insulation mm, SM-01 note 4): confirm before generating tag families (GP-SM-A06).

### EL, networks, GP

| Item | Pattern | Ids |
|---|---|---|
| Luminaire | bare type mark `1`..`13`, `AVv1`, `EXv1`, `EXv2` ArialMT about 2.6 mm; no circuit tags; equals `Lampu numerācija` of `Gaismekļu tabula`; on JB EL-2 `Skaits` equals the tag count except type 2 (68 in the table, 69 tags) | EL-EB-F36, EL-JB-F29, F30 |
| Socket | symbol with way count, legend `<n>-vietīga <mounting> kontaktligzda <U>V, <I>A, IP<nn>` | EL-JB-F32 |
| Room | `N- NN` boxed | EL-EB-F02 |
| UKT | profile band texts, node `Akas Nr.`, crossings `K2 OD160 t.7.14`, groundwater `GŪL +6.65 / 13.08.2025` | NET-F03, F62 |
| SAT | `S1, S2 - Ø76/180`, `PL1 / 90°`, `Mezgls M3`, `δ=40mm L=2.0m`; pipe `Ø76/180`, `Dn32 (Ø42/110)` | NET-F27, F28 |
| ELT | `L=30m`, `AXPK 4x150 L=30m`, `p.c. Ø75mm 450N` | NET-F66, F11 |

## 8. Level and elevation marks

| View | Format | Ids |
|---|---|---|
| AR, UK, EL, BK plans | signed metres, 3 decimals, point, no unit (`+3.160`, `-1.600`, `+4.300`, `±0.000`), boxed flag; AR-EB plan levels are plain text `G-ANNO-DIMS`; EL AR link families `Spot Elevations - Apakšā/Augšā` | AR-EB-F40, F43, EL-JB-F15, UK-F12 |
| AR sections, facades, roof | signed 2 decimals (`+4.30`, `+0.00`, `+14.11`). JB: filled black triangle on a short line, Arial prints 2.8 mm (about 2.0 Revit). EB: horizontal leader with a downward triangle, value above the line, Arial Narrow prints 3.59 mm (2.5 mm in the DWG). Zero `±0.000` only in legends and notes | AR-JB-1-F23, F24, AR-EB-F40, AR-EB-F42 |
| AR details | 3 decimals | AR-EB-F40 |
| BK sections | signed 3 decimals, Arial Italic 2.2 mm width 0.9 (`+15.700`) | BK-F22 |
| SM sections | level head `<JB|EB> - 1. STĀVS` value `0.000` / `-1.600` plus second line mm | GP-SM-F42 |
| GP, TS-L-05 | absolute LAS 2 decimals no sign; datum tag `±0.00=9.35` / `±0.00=10.97` | GP-SM-F17, F18, REQ-F32 |
| SAT sections | `c.a.+7.74`, `+9.20`; entry `+0.000`, `-1.300` with names | NET-F16 |
| UKT | band rows, 2 decimals no sign | NET-F16 |

SAME as KCD: point separator, sign shown, `±0.000` in plan legend. DIFF: KCD sections use 3 decimals. The mix 2 vs 3
decimals is observed practice per view type; copy the type of the view you are in and flag the mix. Plan marks at
2.65-2.79 mm print, level names in views (`8.200`) keep 3 decimals (AR-JB-1-F24).

## 9. Schedules and tables on sheets

| Item | Pattern | Ids |
|---|---|---|
| Room explication, AR | `VISU TELPU EKSPLIKĀCIJA` (Stāvs, Platība, Tilpums, KOPĀ) plus `N.STĀVA TELPU EKSPLIKĀCIJA` (Telpu grupa, Telpas Nr., Telpas nosaukums, Platība, Tilpums; AR-JB 4th-floor and EL-JB 3rd-storey tables add Lietotāju skaits, Griestu apdare); one decimal with unit `13.1 m²`, volumes `49.3 m³` (EB volumes two decimals `57.39 m³`); JB and EL tables under the plan; EB second table `TELPU RAKSTURLIELUMI N. stāvs` (height, volume, users, ceiling type) beside | REQ-F34, REQ-F35, AR-EB-F64, AR-JB-1-F44 |
| Specification AR-JB | `ĀRSIENU / IEKŠSIENU / PARAPETU / COKOLA / JUMTU SPECIFIKĀCIJA`: Marka, Skice M1:50, Nosaukums un sastāvs, Laukums (m² in cell); finish table with rotated 90 degree headers | AR-JB-2-F52, F54 |
| Specification AR-EB | Marka, Nosaukums un sastāvs, Skaits, Laukums, `Loga platums x augstums` as `WxH`; code key `SPECIFICĒTO ELEMENTU MARKU ATŠIFRĒJUMI` | AR-EB-F65, F66 |
| Drawing list | AR-1-01 `AR DAĻAS RASĒJUMU SARAKSTS` (NR.P.K., LAPA, LAPAS NOSAUKUMS; 44 rows JB, 36 EB with two rows numbered 35); AVK-01 `RASĒJUMA NR. / NOSAUKUMS / MĒROGS`; UK-01 `LAPAS Nr. / NOSAUKUMS / PIEZĪMES`; EL-1 `LAPU SARAKSTS`; UKT-01 `"ŪKT" MARKAS RASĒJUMU SARAKSTS`. All typed, all stale in places | AR-JB-1-F04, AVK-JB-F53, EL-JB-F48 |
| BK | one schedule per class: Marka, Tips, Skaits, Apjoms [m³], footer `Kopā:` (typo `Kopā::` also on BK and AR-JB tables, `KOPĀ::` on AR-EB); materials table | BK-F42, F73 |
| EL | `Gaismekļu tabula`: Lampu numerācija, Ražotājs, parametri, kods, Armatūra, Lūmeni, faktors, Jauda, Skaits | EL-EB-F37, F38 |
| SM-01 | equipment tables decimal comma (`0,520 MW`) | GP-SM-F53 |
| UKT/SAT | band tables are drafting views; SAT-08/09, UKT-11 are raster images; UKT, ELT specs are Excel prints | NET-F03, F07, F12 |

Several UCAK tables are pasted images or imported CAD (SAT-08/09, UKT-11, EL-14 scheme, UK-01 outlined text,
AVK-01, SM-01, SM-05). Prefer real schedules in Revit so counts stay model-driven. Areas one decimal with `m²`.
Decimal separator: point on AR and EL, comma in SM, AVK and SAT tables; do not mix in one table (REQ-F34, AVK-JB-F46).

## 10. Line weights, colours, fonts, DWG layers

| Item | Observed | Ids |
|---|---|---|
| AR pens | 0.08 hairline, 0.17, 0.21, 0.34, table frames 0.68; details 0.04, 0.15 grey 636466, 0.30, 0.36 | AR-JB-1-F50 |
| BK pens | 0.08, 0.09/0.10, 0.15, cut 0.30 (0.35 JB 40-01), 0.50 on EB 10-01 and JB 00-01; EB existing grey c0c0c0/666666, openings green hatch 68cb68 | BK-F48, F49 |
| Underlay | grey halftone: EL c0c0c0/505050 0.05, AVK aaaaaa 0.08 (cut walls 0.21), UK 0.04 grey. MEP underlay on AR-JB in magenta ff00ff and blue 9393ff hairline | EL-JB-F41, AVK-EB-F40, AR-JB-1-F50 |
| AVK colours | heating ff0000, ff00ff; cooling ff00ff, 8080ff; ventilation supply 0080c0, extract ff00ff (EB) or ff0000 (JB); roof 9393ff; equipment 408080; weights 0.08 and 0.17. KCD had 0.35-0.50 pipe weights and other colours: DIFF | AVK-EB-F40..F43, AVK-JB-F24 |
| UK | JB all systems 0.38: U1 0000ff, S3 ff0000, S4 ff00ff, U2 007fff, K1 b85c5c, K2 00b85c; EB K1 b85c00; EB U1, S3, S4, K1 are 0.04 hairlines (ANOMALY, use 0.38) | UK-F35..F37 |
| EL | luminaires ff00ff 0.3, escape ff0000, exit 00ff00, sockets a500dd, lightning ff0000 0.3, own text and leaders blue 0000ff, boundary red 0.7 | EL-EB-F18, EL-JB-F31 |
| Text colour | AR dimension text prints 2a2a2a (grey), tags black; AR-EB room tag 353535; AR-EB dimension type text 797979 | REQ-F34, AR-EB-F24 |
| Fonts | Arial Narrow (AR, BK dims in KCD, UCAK AR, UK, EL), Arial Black (stage, marka, sheet number), Ebrima for roof slope text, Microsoft Sans Serif BK marks, Times New Roman AVK and SM tags, Times-like in EL specification. Stray fonts (Candara, Sandris, Ebrima) are anomalies | AR-EB-F74, BK-F29, AVK-EB-F21, EL-EB-F54 |
| DWG layers | AIA-like and Revit: `A-ANNO-DIMS` (per-scale copies on AR-EB), `G-ANNO-DIMS` levels, `G-ANNO-TEXT`, `G-ANNO-TTLB`, `A-AREA-IDEN`, `S-GRID-IDEN`, AVK four-part `P-PIPE-____-OTLN/-IDEN`, `M-HVAC-DUCT-OTLN/-CNTR/-IDEN`; title block exports flat text, no attributes. BK-JB DWG INSUNITS 6 (metres), BK-EB 4 | AR-EB-F71, AVK-EB-F49, BK-F17 |

DWG pens differ from PDF pens; the PDF is a separate print (SAME as KCD). A dimension layer can be frozen in the DWG
yet plot in the PDF or the reverse (UK-F09); compare both before counting.

## 11. Not examined

Revit models (none opened); PDF pages 2+ of multi-page documents (EL specification pages 2-4, EL note pages 2-8);
GIPP, QC and delivery spreadsheets beyond names; sun colours on insolation sheets; sheet series SAT-08, SAT-09,
UKT-11 content (raster). The EIR and BIP annexes were not supplied (REQ-F20).
