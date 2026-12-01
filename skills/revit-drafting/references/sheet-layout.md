# Sheet layout

Read when placing more than one view on a sheet.

## Frame

- Never assume the sheet origin. `revit-api-recipes.md` says centre and `recipe-wall-elevation-sheets.md` says lower-left corner, probably because the title block families differed. `create_sheet.cs` and `read_sheet_layout.cs` print the title block box; compute from that box.
- The box includes the frame and the stamp. Read an existing finished sheet of the same size with `read_sheet_layout.cs` to learn the office's usable area and where viewports sit.
- All sheet coordinates are mm on paper.

## Fit before placing

A view's size on paper is its crop size divided by its scale denominator.

```
paper width mm  = crop width mm  / scale
paper height mm = crop height mm / scale
```

`read_view_crop.cs` prints the crop width and height and that size on paper. Use them only when it prints `crop active True`; an inactive crop does not limit the view. Do not measure between the printed corners: on a diagonal section they mix width with far-clip depth. They are for `set_crop_region.cs`.

If the view does not fit the usable area, change the crop or scale first, or pick a larger title block type. Do not place and then shrink: the view's scale, not the viewport, sets its size.

## Order for one sheet

1. `create_sheet.cs`, note the box.
2. Fit check per view.
3. `place_viewport.cs`, one call per view.
4. `read_sheet_layout.cs` after each placement. Viewport and schedule boxes must not overlap each other or the stamp. Rows printed as `title block revision schedule` belong to the title block: leave them out of the check and do not change them.
5. `move_viewport.cs` if needed.
6. `set_viewport_type.cs` to match the type id seen on an existing sheet.
7. `read_sheet_params.cs`, then `set_sheet_param.cs`, one parameter per call.

## Rules Revit enforces

| Rule | Consequence |
|---|---|
| A non-legend view sits on one sheet only | `CanAddViewToSheet` is false; duplicate the view or use the existing placement |
| A legend can sit on many sheets | Reuse it, do not duplicate it |
| Schedules are not viewports | `place_schedule.cs`, not `place_viewport.cs`. A schedule can sit on many sheets |
| An empty view may not place | Add content or crop first |
| Project Information fields are shared by all sheets | Changing one changes every sheet. Ask first |

## Wall elevation sheets

Packing rules and sizes for exterior wall sheets live in `revit-api` `recipe-wall-elevation-sheets.md`. Reuse the rules. Its script is a long batch; split it into the one-call snippets here.

## KCD BP observed

Observed on KCD BP exports (DWG layouts and PDFs), not live-proven in Revit. Ids are finding ids. Sizes are paper mm.
Full annotation rules: `kcd-annotation-standard.md`. Use these numbers as targets, then confirm with `read_sheet_layout.cs`
on an issued sheet of the same marka.

### Usable area

| Fact | Value | Ids |
|---|---|---|
| Frame (UKT, measured on UKT-1, UKT-3, UKT-4) | inset 25 mm left, 5 mm top, right and bottom; frame lines 0.10 mm | UKT-LKT-F48, X01 |
| Title block (same UKT sheets; AR and ELT/UATS/EST are also about 70 mm wide) | about 70 mm wide, 152 mm high, bottom right; right edge at sheet width minus 5 mm | UKT-LKT-F48, AR-1-F64, ELT-UATS-EST-F09 |
| Usable width on an 841 mm strip with that frame | 841 - 25 - 5 - 70 = 741 mm (arithmetic from the two rows above) | derived |
| Main plan viewport seen at 1:100 on 841x420 sheets | AR 735.0 x 376.5 and 746.9 x 380.2; EL 730 to 761 x 347 to 388; UK-2 740.4 x 367.2 (sheet 848.4x420) | AR-2-F65, EL-F04, AVK-K-UK-SM-F47, AVK-K-UK-SM-F03 |
| Main plan viewport on AVK-A A1 sheets (848.4x594) at 1:100 | 680.9 x 317.9 (sheet 2), 730.0 x 353.6 (sheet 4) | AVK-A-F46, AVK-A-F01 |
| Main plan viewport on A1 841x594 | UATS 816 x 584 at 1:100 (scale 0.01) | ELT-UATS-EST-F52, ESS-F54 |
| Small fixed viewport | 21.2 x 12 mm at 1:1 on several Revit exports (logo or marker) | AVK-K-UK-SM-F47, EL-F04, AR-1-F74 |

### Plan sheet recipe (observed on AR, EL, AVK, UK, UATS, ESS, BK; each item names the markas it was seen on)

1. One large plan viewport at the left and centre at 1:100; title top-left (EL title at x about 0.096, y about
   0.052 and 0.061 of the page). On ESS the view title overprinted the plan and a room tag (ESS-F58).
2. Right column, top to bottom: legend (viewport or table), notes block, revision table, title block. AR plans: legend top
   right, 15 general notes below, revision row and title block under (image of AR-05; AR-1-F03).
3. Schedules (room explication, equipment, loop tables) go in empty parts of the plan area: explication top right on
   ESS AS/PK/TK/VAS plans (ESS-F68) or lower left of the plan on AR-02 and AR-05 (AR-1-F03, REQ-X04); AVK-A 2 and 3
   put a principle diagram and its schedule below the plan (AVK-A-F05).
4. Section markers, grid bubbles and dimension tiers sit inside the plan viewport (BK plans: bubbles on all four sides,
   2 to 3 dimension tiers per side; BK-1-F07, BK-2-F09).
5. On AR, EL, AVK-A, UK-2 and UKT/LKT the legend or notes are their own viewports, not text on the sheet (AVK-V notes
   are plain text notes: AVK-V-F68). Viewports seen: legend 87.8 x 229.4 (EL-04, EL-05), 79.8 x 138.4 (EL-06..08),
   337.6 x 106.8 and 111.5 x 79.2 (AVK-A), 76.4 x 139.9 and 153.5 x 59.3 at 1:50 (UK-2); notes block 72.6 or 80.9 x
   149.9 at 1:100 (AR). A notes viewport has its own text size, so two marka sheets print the same note at different
   sizes (UKT 2.82, LKT 4.94 PDF) (UKT-LKT-X07, AR-2-F65, EL-F04, AVK-A-F46, AVK-K-UK-SM-F47).
6. One system per plan sheet where a marka has several systems and the system exists on that storey (EL: cable trays,
   lighting, power, lightning; ESS: AS, CI, PK, TK, VN each have -2 floor 1, -3 floor 2, -4 scheme, -5 specification;
   VAS adds a -6 specification) (EL-F03, ESS-F01).

### Section and elevation sheets

- AR-07: three sections C-C, A-A, B-B at 1:100 on one 841x297 sheet, each with its grid chain and an overall dimension below
  ground line (AR-1-F04). AR-09: two facade elevations plus the colour table (AR-1-F05).
- AVK-V V-4: sections B, C, A stacked at 1:100 on A1, level heads repeated in each (AVK-V-F56, F42).
- BK-18: six 1:100 sections on A1, a level-mark stack at the left of each, grid bubbles below (BK-2-F10).
- Level marks stand in a single column outside the drawing, aligned to the element edges with thin extension lines
  (AR-1-F36, BK-1-F42).

### Longitudinal profile strips (UKT, LKT)

- One Revit section view per straight chain of pipe, named `<start node> - <end node>` (UKT `UM-2 - UM-3`, LKT
  `Griezums LK1-1 - LK1-4`), scale 1:100, linked architecture, structure and site models grey, all section viewports plus a
  separate notes viewport on one strip sheet. Counts seen: UKT-4 3, UKT-3 6, LKT-3 9, LKT-5 17 sections (UKT-LKT-F04, F06, X07).
- No view title or scale label under the sections (UKT-LKT-X02). Views behind the sheets lag the sheet labels (UKT-LKT-X04).
- Under each section: three band rows drawn with detail lines (pipe label, bedding note, length), node lines dropped to a rotated
  label (UKT-LKT-F04, F05, F71, F30, F34).
- Sizes: 3 sections 420x297, 6 to 9 sections 841x420, 17 sections 841.1x420 (UKT-LKT-F02).

### General sheet (VISPĀRĪGIE RĀDĪTĀJI) and unscaled sheets

- UKT-1, LKT-1: A4 portrait, B/M, order top to bottom: legend, boxed drawing list, numbered general notes, building classification (UKT-LKT-F10).
- AR-01: site plan, 8 numbered notes, 42-row drawing list, 12-row norm list, legend; AVK-A 1 and SM 1: system or equipment
  tables with drawing list; UK-1: drawing list, norms, 19-row legend, consumption table, 14 notes (AR-1-F14, AVK-A-F03, AVK-K-UK-SM-F10).
- Principle detail and imported CAD sheets (UKT-5..7, LKT-6..8) print no scale and read MĒROGS `B/M`; EL-24 reads `b/m`,
  but EL-14..EL-18 and EL-20..EL-23 read `100` although they are unscaled; ELT, EST, UATS scheme and table sheets leave
  MĒROGS blank (UKT-LKT-F02, F07, F40, EL-F07, EL-F13, ELT-UATS-EST-F09, ESS-F08). Imported detail viewports may be at any
  scale (UKT-5 1:20 to 1:30; UKT-6 down to 1:1000; UKT-7 and LKT-8 1:5000 and 1:1000: UKT-LKT-F07).
- Scheme sheets pasted as DWG imports: ESS -4 (grey `118,118,118` layer), ELT-03, EL-24: they are not Revit-drawn (ESS-F51, ELT-UATS-EST-F46, EL-F07).

### Naming views for sheets

| Rule | Example | Ids |
|---|---|---|
| Plan view name starts with the level name | `± 0.00 1. STĀVS - Spēka tīkli`, `+3.45 2. STĀVS - Apgaismojuma tīkli`, `JUMTA PLĀNS - ZA` | EL-F27, F28 |
| Level name carries its elevation, `±` followed by a space | `± 0.00 1. STĀVS`, `+3.45 2. STĀVS`; tower `12.25 Sakaru tornis` has no sign | AVK-V-F43, EL-F27 |
| Per-system plan views and a legend view per system | `ESS-AS 1_STAVS`, `ESS-AS apzimejumi`, `AS strukturshema` | ESS-F49 |
| Dedicated print views | `AB_LKT_Print`, `AB_Plan_export_dwg` | UKT-LKT-X08 |
| View and sheet names appear in exported block names and PDF metadata, so name them deliberately | sheet `AVK-K 1`, `SM 2-AU`, `UK-2`; view `Griezums A`, `Aksonometriskā shēma Ū1` | AVK-K-UK-SM-F04, F46 |
| Printed title differs from view name; set viewport title separately | view `East` prints `FASĀDE ASĪS A-E / E-A` | AR-1-F80 |

### Scales and viewport checks

- Plans, roofs, elevations 1:100; 1:50 for specification, glazing, stair, SM and AR-20; 1:10 for junction and build-up details;
  1:500 for site and key plans; 1:20 to 1:50 for tower and stair boards (AR-2-F66, AVK-K-UK-SM-F02, BK-1-F09).
- Typed MĒROGS against real viewport scales (isometrics 1:70 to 1:85, ESS viewports 0.0092): `kcd-annotation-standard.md`
  sections 1 and 3. `check_sheet_scales.cs` flags mismatches.
- A multi-scale sheet is handled differently per marka: AR leaves MĒROGS empty (AR-17, 19, 21, 23, 25: AR-1-F66), BK-33
  prints `1:20` although it holds 1:50, 1:20 and 1:10 views (BK-1-F15), BK-34 a three-scale string (BK-2-F17); `B/M`
  is used on UKT, LKT, AVK-A 1 and 6. Label each view with its own scale, as BK-33 and AR-19 do.
  BK-35 prints no view scales at all (BK-1-X01): avoid.
- Key plan with red markers and `IZKLĀJUMS-n` labels at 1:500 on facade development sheets (AR-2-F80).
