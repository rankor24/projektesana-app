# Tags by discipline

Read when a job tags more than walls and rooms. Fill `category` and `tagTypeId` in the snippets from this table. Get tag types with `get_available_family_types`, `categoryList: ["<tag category>"]`, one category per call, `limit` 40.

| Elements | Element category | Tag category | How |
|---|---|---|---|
| Walls | `OST_Walls` | `OST_WallTags` | `tag_category_in_view.cs`. `tag_all_walls` only under the guard in `SKILL.md`: it does not skip tagged walls |
| Rooms | `OST_Rooms` | `OST_RoomTags` | `tag_all_rooms` (active view, optional `roomIds`), which skips tagged rooms. Rooms use `RoomTag`, so the snippets here do not apply |
| Doors | `OST_Doors` | `OST_DoorTags` | `tag_category_in_view.cs` |
| Windows | `OST_Windows` | `OST_WindowTags` | `tag_category_in_view.cs` |
| Structural columns | `OST_StructuralColumns` | `OST_StructuralColumnTags` | `tag_category_in_view.cs` |
| Beams, framing | `OST_StructuralFraming` | `OST_StructuralFramingTags` | `tag_category_in_view.cs` |
| Foundations | `OST_StructuralFoundation` | `OST_StructuralFoundationTags` | `tag_category_in_view.cs` |
| Rebar | `OST_Rebar` | `OST_RebarTags` | `tag_element.cs`, one bar at a time. UNPROVEN: one source reports some bars reject the reference; report any that fail |
| Pipes | `OST_PipeCurves` | `OST_PipeTags` | `tag_category_in_view.cs` |
| Ducts | `OST_DuctCurves` | `OST_DuctTags` | `tag_category_in_view.cs` |
| Cable trays | `OST_CableTray` | `OST_CableTrayTags` | `tag_category_in_view.cs` |
| Mechanical equipment | `OST_MechanicalEquipment` | `OST_MechanicalEquipmentTags` | `tag_category_in_view.cs` |
| Electrical equipment | `OST_ElectricalEquipment` | `OST_ElectricalEquipmentTags` | `tag_category_in_view.cs` |
| Plumbing fixtures | `OST_PlumbingFixtures` | `OST_PlumbingFixtureTags` | `tag_category_in_view.cs` |
| Mixed categories | any | `OST_MultiCategoryTags` | Either tag snippet with the multi-category tag type |

All category names above compile against RevitAPI 2026. If `get_available_family_types` returns nothing for one, the family may simply not be loaded.

## Placement limits

- `tag_category_in_view.cs` puts the head at the element's box centre in the view. That is fine for columns and short runs and rough on door swings. Pilot `maxTags = 3`, look, then decide.
- Failed elements stay at the head of its list. Pass the printed `next skip` so the next page moves past them.
- Keynote and material tags do not count as tagged. An element hidden by a view filter still gets a tag. If `read_view_filters.cs` shows filters on the view, use `tag_element.cs` on chosen ids.
- A tag marked `did not attach` stays in the model. Remove it with `delete_element`.
- A long pipe or duct running past the crop gets a box centre that may fall outside the crop. Use `tag_element.cs` with a chosen point.
- A tag text of `?` or empty means the source parameter (usually Mark or Type Mark) is blank. Fix the data or report it; do not type over it with a text note.

## Not covered

Elements in linked models. `IndependentTag.Create` takes a link reference (`Reference.CreateLinkReference`), but no snippet here does this and `GetTaggedLocalElementIds` will not see those tags, so the "already tagged" check would miss them.

## KCD BP observed

Observed on KCD BP exports, not live-proven in Revit. Ids are finding ids from the export study. Which Revit parameter
feeds each tag is **inferred** unless stated: read the model's tag family and its label parameters before relying on
any row. Sizes are Revit text size in mm unless marked "PDF". Sheets, legends, notes: `kcd-annotation-standard.md`.

### Architecture (AR)

| Element | Tag text and look | Ids |
|---|---|---|
| Walls | box with leader, `AS-n` exterior, `IS-n` interior, `SS-n` glazed partition (Arial Narrow Bold); Revit family `Wall Tag - 1_2_` in the DWG; 2.0 mm | AR-1-F42, AR-2-F31, AR-1-F78 |
| Floor and ceiling | hexagons `G-n` over `C-n` per room, 1.5 mm, via the multi-category tag (`M_Multi Category Tag_Forho`); legend still says `GR-n` (ANOMALY, plans use `C-n`) | AR-1-F43, AR-2-F32 |
| Roof | `J-n` in a small plain rectangle at the roof centre, 1.5 mm | AR-1-F44 |
| Doors | two lines, no frame: number plus hand letter (`38K` left leaf, `41L` right leaf) over type (`D-1`, `AD-1`); numbers run continuously through the building; rotate with the wall | AR-1-F45, AR-2-F34 |
| Windows | number over type (`24` / `L-9`), Arial Narrow, above the facade dimension row; family and type name embed the type mark and size `L-9 1000x1700` | AR-1-F46, AR-1-F79 |
| Rooms | family `M_Room Tag - Room Tag`: number `1.n` bold, area with two decimals and `m²` bold underlined, name in capitals 1.0 mm; tenant rooms `IC-n`, `VSC-n`. The client document REQ-F86 shows the area with one decimal | AR-1-F47, AR-2-F29, REQ-F86 |
| Facade finishes | digit 1 to 5 in a 3 mm outlined square with arrow leader, keyed to `FASĀDES APDARES KRĀSU PASE` | AR-1-F49, AR-2-F37 |
| Details | `PM-n` plan detail, `GM-n` section detail (5 mm title); layer references `AS-1`, `G-3`, `J-1` on a thick leader | AR-2-F46, AR-1-F48 |
| Hosted items | leader notes `Lietus ūdens notekcaurule LK-1, d100mm`, `Parapets P-1 uz atz. 4.200` | AR-1-F53, AR-2-F38, AR-1-F40 |

Type Mark catalogue behind the tags (marks flow into tags, so set them on the types): `IS` interior walls, `AS` exterior
walls, `SS` glazed partitions, `G` floors, `C` ceilings, `J` roofs, `L` windows, `V` gates, `FS` facade systems, `D`/`AD`
doors, `K` stairs, `M` railings, `JK` roof ladders, `LK` rain pipes, `T` gutters, `P` parapets (AR-2-F68, AR-1-F79).

### Structure (BK)

Tags show the element Mark or type name as annotation text, and the codes (ASP, SP, TSP, HCE, AP) are the keys of the
BK-39 specification tables, so keep the two in step (BK-1-F52, BK-2-F42..F44).

| Element | Text | Ids |
|---|---|---|
| Foundation block | `FBS 24-3-6` (decimetres L-B-H) along the wall, rotated with it, Arial about 2.85 mm PDF. ANOMALY: `FBS 1250-500-350` in mm on one block | BK-1-F45, BK-2-F46 |
| Wall panels | `SP<n>` inner, `ASP<n>` outer, `TSP<n>` tower, Arial 3.5 mm PDF with a short leader | BK-2-F42 |
| Hollow-core slab | `HCE<thickness>_<n>` rotated along the panel followed by `▼<level>` (`HCE220_10 ▼6.550`). ANOMALY: `HCE 220_3`, `HCE 265-2` | BK-2-F43, BK-2-F37, BK-1-F39 |
| Lintel | `AP-<n> ▼<level>` (`AP-1 ▼2.500`); legend row `AP-n  Fibo keramzītbetona pārsedze, 250x<length>x185` | BK-2-F44 |
| Rebar | `<pos> (Ø<d> B500B)` then `S<spacing>` or text on line 2; position groups 1-9 foundations, 101-112 first-floor joints, 201-210 second-floor joints, 301-303 tower, 401-402 balcony. Spacing and brackets vary in the set (BK-21 also prints `101 Ø16 B500B` without brackets): do not copy that form | BK-1-F43, F44, BK-2-F45 |
| Steel | `<profile> <grade>` (`SHS100x4 S355`), plate `<Tērauda loksne> -20x260 S235 l=260`, weld `z5` | BK-1-F46 |
| Concrete note | `Betons C30/37 XC3 XF2` | BK-2-F52 |

### Heating (AVK-A)

| Element | Text | Ids |
|---|---|---|
| Pipe | `<system>.<1 supply or 2 return> - d<OD>x<wall> (<material>) - <insulation code>`, e.g. `H11.1 - d35x1.5 (Fe) - IH-1`; one tag for supply and one for return on every run, each with its own straight leader and filled arrowhead (about 3 mm); ArialMT 2.82 PDF. Riser tags on AVK-A 3 omit the insulation code (ANOMALY) | AVK-A-F17, F30 |
| Manifold, cabinet, loop | manifold `M-<nn>-H-<floor>` (second line `<n> cilpas`), cabinet `K-M-<nn>-H-<floor>`, loop `C-M-<nn>-H-<floor>.<n>.<k>`. Source parameter unknown: check the model | AVK-A-F18 |
| Valves | `STAD*-<DN>` over `<flow> L/s, (<setting>)`; `SV -<DN>` | AVK-A-F19 |
| Pipe level | red free-standing text `+2.780 m` with two leaders (supply and return) | AVK-A-F09, F10 |
| Loop callout | bordered box: bold loop id (Arial Narrow 3.53 PDF), `Qh` W, `CC` mm, `L` m (2 decimals), `A` m² (2 decimals) | AVK-A-F15 |
| Rooms | boxed number only; names and integer areas in the explication schedule | AVK-A-F20 |
| Source | callout with one leader: `H11 - Siltumapgāde`, `d76.1x2.0 (Fe) - IH-1`, `106906 W, 2.9 L/s, 47.4 kPa` | AVK-A-F22 |

### Ventilation (AVK-V)

| Element | Text | Ids |
|---|---|---|
| Duct | free multi-line tag with leader: optional system line (`PN1-P`, `PN1-N`, `N3`), size (`ø200` lowercase ø U+00F8, or `400x200`, no unit), flow (`<integer> m³/h`, multiples of 5), optional `izol.<t> mm`. 2.1 mm ISOCPEUR, thin black 0.1 mm leader with shelf, no arrow | AVK-V-F14..F18 |
| Refrigerant pipe | `C1 / ∅12.7` with U+2205, one decimal, no unit | AVK-V-F22, X01 |
| Air terminal | type over flow: `DVS-P-125` / `130 m³/h` (supply `DVS-P-<size>`, extract `DVS-<size>`); several devices under one tag with several leaders | AVK-V-F19 |
| Damper, silencer, hatch | type name only (`IRIS-100`, `KOS-C 200`, `AGS 200-600`, `Tirīšanas lūka / IPLR 400`) | AVK-V-F20 |
| Equipment block | only applicable lines: mark, name, model, `N=<m³/h> m³/h, <Pa> Pa`, `Q silt./heat.-<kW> kW`, `Q dz./cool.-<kW> kW`, `N el./Power-<kW> kW ~3f`, `Mass <kg> kg`; 2.8 mm; two decimals, decimal point | AVK-V-F21 |
| Room | name, `Nr. <n>`, `<integer> m² / <volume 2 dec> m³`, `+<supply> m³/h / -<extract> m³/h`, 1.0 mm | AVK-V-F23 |

### Air cooling, boiler room, internal water and sewer (AVK-K, SM, UK)

| Element | Text | Ids |
|---|---|---|
| UK water pipe | `<system> Ø <OD> mm` (`Ū1 Ø 25 mm`, glyph U+00D8; fire water `Ū2 DN 50 mm`), 2.0 mm, thin leader | AVK-K-UK-SM-F26 |
| UK sewer | two lines `Ø 110` over `2 ‰` (decimal comma, per-mille sign), white mask behind text; riser `Ø 110 / K1 ST-1` | AVK-K-UK-SM-F28 |
| UK fixtures, valves | codes `Siz`, `Rm`, `K`, `U`, `Viz`, `DU`, `Inv.K`, `LV DN20`, 2.2 mm; the list should match the UK legend (the study found `Du` in the legend against `DU` on the plan) | AVK-K-UK-SM-F27, X06 |
| SM pipe | system code over size (`H1-1` / `DN65 mm`), ISOCPEUR 2.5 mm at 1:50, leader with elbow | AVK-K-UK-SM-F29 |
| SM equipment mark | red Arial 3.0 mm in a thin red box with white fill, leader without arrow: `AT1`, `CS1-CS5`, `SH1-SH3`, `ET1-ET3`, `DWB1`, `LG1`, `LG2`; most equal Nr. in the SM 1 schedule (ET1 and ET4 do not). On SM 2-AU, SM 4 and SM 5 the PDFs hold a coincident black text under each mark (ANOMALY, cause not established) | AVK-K-UK-SM-F30, F63, F72 |
| AVK-K unit | one long Text Note with leader per unit (model, kW, electrical data, `axbxh`, pipe sizes, refrigerant, mounting height, weight), 2.5 mm Arial, decimal comma; plan stub tags `6 mm Ø` / `12 mm Ø` | AVK-K-UK-SM-F32 |

### External networks (UKT, LKT)

| Element | Text | Ids |
|---|---|---|
| Plan node | bold underlined text with leader in the system colour (rain `004000` 1.8 mm, water `0000ff`, sewer black); IDs `LK1-n`, `G1-n`, `R-n`, `LKM-n`, `U1-n`, `UM-n`, `K1-n` | UKT-LKT-F32, F33 |
| Plan pipe label | `OD250,  PP` (no `mm`, two spaces after the comma), 1.5 mm, rotated 90 on vertical pipes | UKT-LKT-F31 |
| Profile band: pipe | two lines `OD 110 mm,` / `PE100-RC,  PN10` (2.5 mm) | UKT-LKT-F30 |
| Profile band: bedding | `150mm SMILTS PABĒRUMS` / `UN 300mm APBĒRUMS VIRS CAURULES`, 2.0 mm | UKT-LKT-F05 |
| Profile band: length | node-to-node length (e.g. `10.64 m`) | UKT-LKT-F04 |
| Under node line | `LK1-4` / `d1000mm` rotated 90 (diameter spelling varies: `d1000mm`, `d1000 mm`: ANOMALY) | UKT-LKT-F34 |
| Crossing utility | small circle, thin vertical line, rotated 1.2 mm label `LK1` / `OD250`, plus bare spot elevation | UKT-LKT-F35 |
| Fittings | `Trejgabals 45, OD250/110mm`, `Likums 45, OD110mm`, 3.0 mm PDF (about 2.1 mm Revit) on LKT-5 | UKT-LKT-F36 |

### Electrical and low-current (EL, ELT, UATS, ESS)

| Element | Text | Ids |
|---|---|---|
| EL cable tray | 3 lines, Century Gothic 2.0, horizontal, straight leader without arrow: type (`Kabeļu trepe`, `Kabeļu trepe ar vāku`, `Gaismekļu rene`) / `<w> mm x <h> mm` / `L=<mm>; H=<mm>` (H relative to the view level, may be negative) | EL-F30, F31, F29 |
| EL luminaire | `<panel>-<circuit> (<type mark>)` e.g. `SS1- 8 (G3)`, Century Gothic 1.8; often rotated 90 along rows | EL-F32 |
| EL socket | `<panel>-<circuit>` or `<panel>-<circuit> (<equipment no.>)` 2.0; suffixes `x2`, `x3`, `h1100` | EL-F33, F34 |
| EL lightning | `Zibensuztvērējs, H=1m`, `RD 8-ALU`, heating cable `Apsildes kabelis 20W/m, 200W, 10m` | EL-F37, F38 |
| UATS device | `<type><loop>/<index>` beside the symbol, no leader or box, 2.5 mm Arial black (`D1/10`, `D*2/1`, `S3/2`, `R8/1`, `AM15/1`); the UATS-04 scheme uses `<type>1.<n>` with a running index, a different numbering that the study did not establish as an error | ELT-UATS-EST-F35, X04 |
| UATS and ESS rooms | stacked: number and area (1.5 bold, `m²`) with a line, name in capitals 1.0. Area decimals differ by system (2 or 1): pick one | ELT-UATS-EST-F37, ESS-F17, F18 |
| ESS devices | AS `K0.8`, `C0.7`, `M1.7`, `DM1`, `KV1`, `P0`; CI `01/02/A-3W`; TK `01/21-D` (do not print `02-06-Ekr`); VN `03/07-VN`, camera `VN18`; VAS `T 1.4.01`, `MK 1.4.01`; thin straight leader without arrow except CI (no leader) | ESS-F12..F16, F69 |
| ELT cable run | `NYY 3x4` red rotated along the run, `pl d75`, `2 x p.c. D75mm, 450N` | ELT-UATS-EST-F43 |
| EST route | grey `545454` 3.0 leader callouts `<n> x proj. caurule d<mm> (<owner>)`, filled dark-grey arrow, changes in red | ELT-UATS-EST-F44 |

### Site plans (GP)

Boxed type codes with an arrowhead leader, description only in the specification table: pavement `ZS-1..ZS-8`, kerb
`ZA-1..ZA-4`, landscaping `ZI-1..ZI-8`, signs by 3-digit LVS code; utility connection tags `W11`, `U1`, `K1` in the line colour;
object explication numerals 1-15 boxed identically on plan and list (GP-GEN-F27..F30). Callouts are lower-case
sentences starting `projekt.`, `esošā`, `demont.` with solid arrowhead (GP-GEN-F31).

### Placement conventions seen

- Room tags differ per marka (AR and EL stacked `M_Room Tag`, AVK-A boxed number only, AVK-V four lines), so pass the
  model's own `tagTypeId` to `tag_all_rooms`; do not rely on the default.
- Tags beside the symbol with a leader (most MEP), without leader (UATS devices, ESS CI), inside the element (BK panels in elevations).
- Tag rotates with the element (door tags, BK foundation blocks, EL fixture rows, UKT plan pipe labels): AR-1-F45, BK-1-F45, EL-F32.
- Group several elements under one tag with several leaders (AVK-V terminals, AR rain pipes, GP fan leaders).
- Placeholder values on tags (`0.0 L/s`, `0 m³/h`, `<varies>`): `kcd-annotation-standard.md` section 13, item 8.
