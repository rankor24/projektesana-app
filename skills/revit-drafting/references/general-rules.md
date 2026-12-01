# General rules for any project, and how to learn the next one

Read when you start on a Revit model of a project that is not yet in the skills, or before you apply a rule from a
project file to a different project. Written for `revit-drafting` and `revit-dimensioning`.

**Status: observed on KCD BP and UCAK MBP exports, none live-proven in Revit.** A rule is here only if both projects show
it. Ids are finding ids: **K:** KCD, **U:** UCAK (both studies have `REQ-F..` ids, read the prefix). The evidence table is
`project-comparison.md`, section numbers below point into it. The study found no Revit parameter values: every number a
rule tells you to measure must be read in the model with the snippets named in section B.

## A. Know which project you are in

| Project | Signals on a sheet or in the model | Project files |
|---|---|---|
| KCD, Daugavpils, stage BP | STADIJA `BP`, ARH. NR. `NVA` (BK `BD307-2023`, SM `PCL/2023/263`), Siguldas iela 20 Daugavpils | `kcd-*` files |
| UCAK, Krustpils iela 10 Rīga, stage MBP, two construction stages | STADIJA `MBP`, ARH. NR. `BD360-2025`, sheet title ends `1. BŪVNIECĪBAS KĀRTA` (JB) or `2. BŪVNIECĪBAS KĀRTA` (EB) | `ucak-*` files |
| Anything else | none of the above | no project file: use section B and ask |

Sources: K: REQ-F81, REQ-F55; U: GP-SM-F05, REQ-F36. Say the project to the user before applying any value. If the title
block and the file names disagree, ask. Several construction stages inside one project (UCAK EB and JB) are separate models
with their own zero level and sometimes their own conventions: identify the stage as well (U: REQ-F32, AR-EB-F05).

## B. Rules that held in both projects

Each rule says what to do. "Read" means read it in the model first, then keep it.

### Where a convention comes from

1. **The requirement documents will not tell you the format.** Neither project's documents fix sheet size, font, text height,
   line weight, colour, layers, dimension style or title-block layout (K: REQ-F79; U: REQ-F20, REQ-F25). Copy an issued sheet
   of the same marka (section). Never decide a format from the brief alone. Comparison section 1.
2. **Copy per marka, not per project.** Sheet-number colour, client-name colour, view-title style, tag fonts, text sizes,
   dimension text size and legend wording differed between markas inside each project (K: annotation-standard sections 3,
   5, 9; U: REQ-X02, NET-X01, EL-EB-F54). Find the neighbouring sheet of the same marka and the same stage, then copy it.
3. **A type name is not a specification.** The same name carried 2.5 Arial, 2.5 Arial Narrow or 2.0 Arial Narrow text in different KCD
   models. UCAK type names encode size, font, colour and rounding (`2 mm - Reals - Arial N - BLACK - ROUND 10`), and the KCD
   name `Diagonal - 2.5mm Arial` recurs on UCAK SM at 2.5 mm, so a name seen in one project cannot be trusted in the other
   (K: kcd-dim-types "The one rule"; U: AR-JB-1-F27, GP-SM-F41). Read the type (`list_dim_types.cs`, `read_dim_type.cs`)
   before use.
4. **Measure text size from the model, not from the print.** The print factor depends on the font and the style: Arial 1.41,
   ISOCPEUR 1.55, Times New Roman 1.52, Arial Narrow 1.41 on dimension text and 1.29 on UCAK bold room tags (K: kcd-dim-types;
   U: AR-EB-F87, AVK-EB-F21, UK-F62). The KCD files disagree on Arial Narrow: `kcd-annotation-standard.md` section 1
   says about 1.3, `kcd-dim-types.md` 1.41. Read the Revit text type with `read_text_types.cs`; divide a printed size by a
   factor only to get a first guess, and say so.
5. **Never carry a value from one project into another.** Stage code, ARH. NR., address, cadastre number, datum, client
   details, sheet-number form and revision suffix are project facts (comparison sections 1 and 3). Read them from an issued
   sheet of the project and use that sheet's title-block family. Project Information fields are shared by all sheets: ask
   before changing one (`sheet-layout.md`).

### Dimensions

6. **Dimension anatomy.** On Revit AR, BK, EL, UK sheets: text above the line and aligned with it, oblique ticks, no
   arrowheads on linear dimensions, horizontal text left to right and vertical text bottom to top. Millimetres, integer,
   no unit, no thousands separator (K: kcd-conventions section 2; U: AR-EB-F87, AR-JB-1-F36, BK-F57). Site plans are metres
   with 2 decimals, but graphics differ: KCD oblique ticks, UCAK AutoCAD style with filled arrowheads (comparison section 5).
   Read units and suffix per sheet type: a ` mm` suffix on UCAK SM and a ` m` suffix on KCD UKT are type settings.
7. **Rounding is a type setting. Read it.** KCD prints real geometry. UCAK AR rounds to 5 mm (EB) or 10 mm (JB) and BK
   existing structure to 10 mm with a ` *` suffix (K: AR-1-F21; U: AR-EB-F18, AR-JB-1-F30, BK-F58). Keep the rounding of the
   neighbouring chain. Tell the user that a rounded chain can miss its overall by a few millimetres (U: AR-EB-F20).
8. **Inside rooms, put the clear span and the wall thickness in one string**, for example `5200 | 150 | 2630` (K: AR-1-F24;
   U: AR-JB-1-F32). Whether a narrow value stays on the line or moves to a leader is per project: copy the neighbour.
9. **AR plan tiers run outward from the building: openings or wall segments, then the grid chain, then the overall
   outermost** (K: AR-2-F06; U: AR-JB-2-F34). KCD BK-02 differs (overall, grid, wall-end offsets, clear spans from the
   outside: K: BK-2-F27): copy the neighbouring sheet of the marka. The pitch is per project and per sheet: 2 to 5 mm on KCD AR plans, 6 to 10 mm on the UCAK JB AR plan
   (UCAK EB room strings sit 0.5 to 4 mm apart, U: AR-EB-F28): measure it from a hand-made string with `read_dim_refs.cs`, never from this file.
10. **Repeated equal spacings: one chain, each spacing its own dimension.** Never type text that changes the number. Keep
    a `<>` template only where the neighbour has one (K: BK-2-F32, AVK-K-UK-SM-F59; U: BK-F65). Check that the strings sum
    to the overall.
11. **Sections and elevations: levels by spot elevation plus local clear heights. No storey-height chain** unless the view
    already has one (K: AR-1-F26; U: AR-EB-F32, AR-JB-1-F37). Whether a grid chain sits under the section is not settled
    across the two projects: ask.
12. **MEP plans carry no dimensions by default.** Heating, ventilation and climate sheets had none in either project (K:
    AVK-A-F07, AVK-V-F39; U: AVK-EB-F16, AVK-JB-F06). UK carries a few grid-to-outlet strings (K: AVK-K-UK-SM-F19; U: UK-F52, JB only, EB has none).
    EL differed (K: 35 dimensions; U: none): ask before dimensioning any MEP or EL view, then dimension only the item named.
    Carry sizes in tags.
13. **Per-scale type copies keep text the same size on paper.** KCD AR keeps dimension text constant on paper across
    1:100, 1:50, 1:20 with one style copy per scale (K: AR-1-F18). UCAK BK shows the same result (2.5 mm on paper from DIMBLOCK
    250 at 0.01, 125 at 0.02; U: BK-F17); the finding does not say the copies are separate Revit types, and UCAK AR and other
    markas were not checked. Check this before choosing a type at a new scale. `make_dim_type.cs` only on the user's word.

### Levels

14. **State the relative zero and the unit note, and keep one zero per model.** Both projects have a note of the form
    "dimensions in millimetres, level marks in metres" and a note tying `±0.000` to the LAS-2000,5 height (K: AR-1-F81,
    AR-1-F84; U: REQ-F33, AR-JB-2-F17). The value differs and UCAK has two (JB 9.35, EB 10.97). KCD writes its own
    value several ways (`kcd-open-decisions.md` Q10). Read it from the general sheet and ask which is right.
15. **AR plan level marks are signed with 3 decimals; other views differ by marka.** BK sections are signed 3
    decimals in both projects (K: BK-1-F37; U: BK-F59). AR sections are 3 decimals in KCD and 2 in UCAK (K: AR-1-F36;
    U: AR-EB-F41). Copy the spot-elevation type of the view you are in and flag a mix to the user instead of normalising.
16. **The view name, the title and the mark must give the same level.** UCAK EL-4 title 4.150 against mark +4.300, roof
    title +19.000 against 19.020; KCD AR near-duplicates (K: AR-1-F89; U: EL-JB-F18, AR-JB-1-F64).
17. **One decimal separator per kind of text on a sheet.** Dot on marks and dimensions, comma only in running text or
    tables that the neighbour already writes with a comma (K: REQ-X05, BK-2-X02; U: AVK-JB-F46, GP-SM-F53).

### Sheets, titles, notes

18. **Title block: keep the field order.** The order is the same in both projects (K: annotation-standard section 3; U:
    REQ-F27, EL-JB-F05). Use the model's title-block family. Check that the family name matches the sheet size (K: AVK-A-F65;
    U: EL-EB-F13). Leave LAPAS NR. empty if the neighbours do (K: ELT-UATS-EST-X01; U: NET-X02). The documents require
    percent completion on every drawing and neither project printed it: ask (K: checklist 2.12; U: REQ-F48).
19. **MĒROGS is typed text.** Set it to the real viewport scale on a single-scale sheet, and use the marka's own form
    (`1:100`, `M 1:100`, `B/M`) for sheets with several scales or none. Both projects had wrong values on several sheets
    (K: annotation-standard "MĒROGS rule"; U: AR-EB-F61, NET-F45). Run `check_sheet_scales.cs` (UNPROVEN). The KCD
    checklist and `kcd-open-decisions.md` call it `audit_sheet_scales.cs`: that file does not exist.
20. **Sheet number, file name, drawing list and DWG layout name must agree.** The typed drawing list goes stale in both
    projects: regenerate it when a sheet is added (K: annotation-standard section 4; U: AVK-JB-F43, AR-EB-F79, UK-F32).
21. **Revision: table above the title block, cloud and tag on the sheet, suffix on the sheet number
    spelled one way. KCD adds new rows upward, newest on top; UCAK sheets carry one row at most, so the order is not
    evidenced there** (K: annotation-standard section 4; U: AR-JB-2-F12). Spelling and the last-column header are per
    project (`IZM. IZDARĪJA` or `IZMAIŅAS VEICA`; `-AU-01` or `-i1`).
22. **Date: one format per project.** Both projects mixed formats and the trailing full stop. Pick the format of the issued
    sheets of the marka and ask which wins when they differ (K: REQ-F58; U: REQ-F46). Never use a Revit time stamp as DATUMS.
23. **View title: name over the scale line** on AR, BK, UK plans. BK and UK use an underlined name over `M  1 : 100` (two
    spaces) in both projects. AR differs: KCD plain capitals over `M 1:100`, UCAK bold underlined over `M  1 : 100`
    (comparison section 4). Set the viewport title separately from the Revit view name (K: AR-1-F80; U: AR-EB-F59). Do not
    leave a plan without a title where the neighbours have one.
24. **Notes and legend per sheet type, not per project.** A legend lists what the sheet shows, its colours and codes equal the
    plan's (K: annotation-standard section 7; U: AR-EB-F50, UK-F56). A general notes block exists in both projects and
    carries the unit note and the datum note (K: AR-1-F55; U: AR-JB-2-F17). Its length and repetition differ.
25. **Tags read parameters. Do not type tag text.** Use the loaded tag families and set Mark or Type Mark on the types
    (K: annotation-standard "How to use" 4; U: AR-EB-F55). The AR type-mark core `AS, IS, SS, G, GR, J, L, D, K, M` is common to
    both projects. Door and room tag shapes are not (comparison section 7).
26. **Tags and notes follow the marka's leader style.** AVK-V duct tags use thin leaders without arrowheads in
    both projects (K: AVK-V-F51; U: AVK-EB-F38, EB only). KCD AVK-A pipe tags use a filled arrowhead (K: AVK-A-F30). Remove duplicate tags and default view titles before issue (K: AVK-V-F55;
    U: AVK-JB-F57).
27. **Underlay: linked architecture as a grey halftone, services in colour on top.** Check the legend colours against the plan
    (K: AVK-A-F32, AVK-K-UK-SM-X06; U: AVK-JB-F64, UK-F56). Pen weights and system colours are per project.

### Export and checks

28. **DWG export: AIA-like layers, flat title block text, real text height = DIMBLOCK height x viewport scale** (K:
    annotation-standard section 11, kcd-dim-types; U: AR-EB-F71, BK-F60, BK-F17). Layouts also hold a small fixed 21.2 x 12 mm
    viewport at 1:1 (K: `sheet-layout.md` calls it a logo or marker; U: AVK-EB-F50, AR-JB-1-F53). Read INSUNITS: KCD
    expects 4, but many BK DWGs carry 1 (inches, `kcd-anomalies-to-avoid.md` section 8); UCAK BK-JB 6.
29. **Export PDF and DWG from one model state.** Both sets had DWGs that hold dimensions, tags or layers the PDF hides, or
    the reverse (K: AVK-K-UK-SM-F61; U: EL-JB-F20, UK-F46, AR-JB-2-F73). Compare layer states before counting dimensions.
30. **Some sheets are CAD-drawn.** AR details and site plans are AutoCAD in both projects; BK details are AutoCAD in KCD and
    Revit in UCAK. Do not expect model-driven dimensions there and do not copy their typed overrides (K: AR-2-F22; U:
    AR-EB-F39, GP-SM-F28, BK-F63).
31. **Repeated data must match across sheets and documents.** Cadastre number, postcode, datum height, room areas and totals
    were inconsistent inside each project (K: REQ-F53, checklist section 8; U: REQ-F44, REQ-F45, NET-F72, GP-SM-A01).
    List every value that appears twice and compare before issue.
32. **Anomalies in issued sets are not conventions.** Both projects' issued sheets contain misspellings, wrong scales, stale
    lists and overprinted text (K: kcd-anomalies-to-avoid; U: AR-EB-F76, AR-EB-F77, AR-EB-F61). If the only precedent is an
    anomaly, say so.

## C. Learning the next project quickly

A third project means one more `<code>-*` set of files. Work in this order and stop to ask where a step says ASK.

### 1. Read first (in this order)

1. The title block of one sheet per marka: STADIJA, ARH. NR., OBJEKTS, ADRESE, KADASTRA NR, client, MARKA, LAPA colour.
   Section A tells you if the project is known.
2. The general sheet of the project (drawing list, notes, legend): unit note, datum note, list of markas and sheets.
3. The GIPP or file-naming document and the technical specification chapter on drawings and BIM. Note what they fix and
   what they omit. Both studied projects omit format rules.
4. For each marka: one issued plan, one section, one sheet with a schedule. `read_sheet_layout.cs` on each.
5. The model's standards: `read_text_types.cs`, `read_line_styles.cs`, `read_view_templates.cs`, `list_dim_types.cs`, and the
   Legend pass in `revit-drafting` `SKILL.md`.

### 2. Measure (write the number and the sheet it came from)

| Number | Where to read it |
|---|---|
| Sheet size, viewport scale, viewport size, title-block width | `read_sheet_layout.cs`, `read_sheet_params.cs`, `read_view_state.cs` |
| Title-block family name and whether it matches the size | `get_available_family_types`, `categoryList: ["OST_TitleBlocks"]`, with `limit` |
| Dimension type: text size and font, tick, offset, extension, gap, rounding, unit, suffix, colour | `read_dim_type.cs` on each type in `list_dim_types.cs` |
| Tier pitch and side order of one hand-made chain | `read_dim_refs.cs` on one dimension per kind |
| Text types: font, size, width factor, underline, colour | `read_text_types.cs` |
| Print factor of each font in use | one known text size against its printed size on a PDF page |
| Pen weights and colours per category and system | `read_line_styles.cs`, `read_view_filters.cs`, `read_view_category.cs` |
| Level decimals, sign and mark family per sheet type | the spot-elevation types of one plan, one section, one facade |
| Which sheet types carry dimensions and how many | `verify_view_dims.cs` per view, not a DWG count: one DWG can hold several layouts |
| Whether linked-model dimensions or tags print in a view | Look in Revit (Visibility/Graphics, Revit Links). `read_view_category.cs` does not read linked elements. JB EL DWGs held hidden AR dimensions (U: EL-JB-F20) |

### 3. Ask (collect, then put to the user once)

- Which stage and which model does this sheet belong to, and which zero level applies?
- Cadastre number, postcode and datum height: which value is right where the sheets differ?
- Which date format, and the trailing full stop?
- Which revision token and suffix, and is the revision column header fixed?
- Is the dimension rounding in the type intended, and is a suffix such as ` *` or ` mm` defined anywhere?
- Which sheet types may carry dimensions (MEP, EL, sections, elevations, roof)? Dimension nothing on a sheet type that the
  neighbours leave empty until the user says so.
- Which MĒROGS form for single-scale, mixed-scale and unscaled sheets?
- Should an anomaly seen in the issued sheets be reproduced, or fixed?

### 4. Record it

Make the project files before applying values: `<code>-conventions.md` (dimensioning references) and
`<code>-annotation-standard.md` (drafting references), each marked "observed on exports, not live-proven". Put in them
only what you measured and the sheet and view it came from. Add one row per convention to `project-comparison.md` and mark
it SAME, SAME with values differing, DIFFERENT or ONE-PROJECT-ONLY against every project already studied. When a convention
becomes SAME in three projects, move it to section B above.

## D. Not covered here

Modelling rules, room dimension chains, IFC property sets, schedule construction inside the model, and everything neither
study saw (for example angular, radial and arc-length dimensions, which `revit-dimensioning` leaves out).
