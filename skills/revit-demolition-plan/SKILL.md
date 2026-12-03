---
name: revit-demolition-plan
description: Use when making, replicating, fixing or checking a demolition package (demontāžas plāns, griestu demontāžas plāns, demontāžas griezums, fasādes demontāža, demontāžas / demontējamie apjomi, nojaukšanas projekts) in Revit for a BŪVDIZAINS reconstruction project — phases, demolition views, e-prefixed marks (eS, eD, eL, eG, eGR, eSA…), būvniecības kārtas, demolition volume schedules, or when demolition volumes on a sheet look wrong.
---

# BŪVDIZAINS demolition plan in Revit

How the office draws "demontāžas plāns" and its volume tables, learned from 9 projects (2022–2026) and three models read through the Revit MCP. Revit calls: in Claude Code follow the `revit-api` skill; in the Projektesana app use the app's `revit_*` tools, and `send_code_to_revit` only for the §5 audit.

Evidence base (2026-11-25):

| Project | What it taught | Source |
|---|---|---|
| BD265 Ernestīnes 34 (2022–23) | early style: one plan, hand-typed legend table "Demontējamie apjomi", MBP "Nojaukšanas projekts" cover sheet | PDF |
| BD274 Cigoriņu 1 (2024) | DA demolition section, notes on each demolished part, revision clouds | PDF |
| **BD351 Lielvārde (2025)** | full phase-based setup, 3 kārtas, schedules grouped kārta→level, ceiling plans, section | PDF + `.rvt` (PR model 250714) |
| BD404 Saulkrasti (2026) | text callouts per zone ("GRĪDAS DEMONTĀŽA"), EB / JB design boundaries | PDF |
| **BD410 Lastādijas 1 (2026)** | richest mark set (18 prefixes), 4 kārtas, facade demolition sheets, one big volume sheet | PDF (model saved in Revit 2027) |
| **BD413 Šmerļa 1 (Nov 2026)** | per-kind hatch through view filters on mark prefix, one table per prefix, existing-rooms view | PDF + `.rvt` (delivered detached copy) |
| BD436 Ventspils (new) | what the office template already contains | `.rvt` |

Office template: `B:\03_Veidlapas\05_Revit_Template\R26_Jaunbūve template 2026.rte`. It already has the view template **"Demontāzas plāns"** (same ElementId 6609780 in BD351, BD413 and BD436), legend "DEMONTĀŽAS APJOMI", schedules `eS - SIENU DEMONTĀŽA` and `eG - GRĪDU UN PĀRSEGUMU DEMONTĀŽA APJOMI`, tags `Tags - Floor : Marka`, `Tags - Ceiling - Marka + H`, line pattern `Demolished`.

## 1. The sheet set

Sheet block **AR-1-02-xx** (2025+; older: AR-01-xx / AR-1). Order:

1. `N. STĀVA DEMONTĀŽAS PLĀNS` per floor (pagrabs, stāvi, bēniņi), `JUMTA (SEGUMA) DEMONTĀŽAS PLĀNS`. Fragments named `… PLĀNA FRAGMENTS`. 1:100 (1:150–1:200 for large buildings).
2. `N. STĀVA GRIESTU DEMONTĀŽAS PLĀNS` (ceiling plans; tag shows mark + height, e.g. `eGR-1 / 2.80 m`).
3. `DEMONTĀŽAS GRIEZUMS A-A UN B-B` (sections, same hatch).
4. `FASĀDES DEMONTĀŽA ASĪS C-A` (one sheet per facade) when the facade changes.
5. `DEMONTĀŽAS APJOMI` / `DEMONTĒJAMIE APJOMI` / `DEMONTĀŽAS APJOMU TABULA` — all volume tables on one sheet, last in the block (`-S`, `-05`, `-11`). Plans say `Demontējamos apjomus sk. AR-1-02-xx`.
6. MBP/full projects may open with `NOJAUKŠANAS PROJEKTS VISPĀRĪGIE RĀDĪTĀJI` (site photo, drawing list, normative list).

Every plan sheet carries: **Pieņemtie apzīmējumi** legend (right column), **Piezīmes**, existing-situation room table `N. STĀVA ESOŠĀS SITUĀCIJAS TELPU EKSPLIKĀCIJA` (telpu grupa, nr, klasifikācijas kods, platība, nosaukums — rooms of phase Existing), and when kārtas exist the block `BŪVES DALĪJUMS KĀRTĀS` (dashed colour line + one-sentence scope per kārta, footnote `*Būvniecības kārtas ir iespējams veikt paralēli`).

Standard notes (BD413/BD351 wording): 1 mm/m units · 2 ±0.000 = projected 1st-floor clean floor = LAS +xx.xx · 3 read all documentation first · 4 read with other parts · **5 "Demontāžas apjomus precizēt pēc konstrukciju atsegšanas."** · 6 do not measure the drawing, ask BPV.

## 2. What it looks like

| Item | Look | How Revit makes it |
|---|---|---|
| Existing kept wall | light grey solid cut fill, black outline | phase override **Existing** |
| Existing column | darker grey square | same |
| **Demolished wall / door / window / ceiling / floor** | **red dashed outline + red diagonal cross-hatch**; doors red dashed swing | phase override **Demolished** (Manage → Phases → Graphic Overrides; material `Phase - Demo` RGB 255,0,0; line pattern `Demolished`). Values read from PDFs — the API cannot read phase overrides |
| Different hatch per demolition kind (BD413) | pale red RGB 255,170,170 / 255,121,121 patterns: `+ CROSS` raised floor, `Stahl` stairs, `ZIGZAG` sills, `Triangles`/`Substrate` floor finishes, `Kvadrāti 6x6` / `Wood - Finish` / `Masonry - Concrete Block` / `/ Dash skewed` ceiling kinds | view filters on Type Mark **BeginsWith** `eP-`, `eK-`, `ePA-` … (surface pattern override) in the view template; matching filled regions `M_Demontējam…` in the legend |
| Demolished dimension | red dimension type `2mm - Arial N - RED`; kept: `2 mm - Reals - Arial N - BLACK` | two dimension types |
| Marks | boxed tag `eS-180`, `eD-1`, `eGR-1 2.80 m` | `Tags - Wall - Marka`, `Tags - Floor : Marka`, `Tags - Ceiling - Marka + H : Marka + Augst.`, door tag |
| Design boundary | orange long dash `Projektēšanas robeža` (RGB 247,123,0, w6) | detail line style |
| Kārta boundary | dashed colour lines + coloured text `3. KĀRTA │ 1. KĀRTA` | detail line styles `GREEN/ZILS/VIO - 5 - Dashed` (BD351); BD410: 1 green, 2 cyan, 3 blue, 4 magenta |
| Facade demolition (BD410) | red hatches: annex `////`, plaster dotted, roof sheet cross, windows ✕ boxes, leader notes ("Logu demontāža", "Fasādes apmetuma saudzīga nokalšana…") | drafted on elevations (filled regions + notes); model not verifiable (Revit 2027 file) |

## 3. Revit setup (what to build)

**Phases:** exactly `Existing → New Construction`. Everything that exists is modelled with Phase Created = Existing. Everything removed gets **Phase Demolished = New Construction** (Demolish tool or the property).

**Demolition views:** Phase = New Construction, Phase Filter = **Show Demolition** (New hidden, Existing + Demolished shown overridden), view template `Demontāzas plāns` (Coarse, Hidden Line, cut 1200, hides Room Tags/Elevations/Parts; controls the phase filter, not the phase). Ceiling plans and sections: same phase + filter. Existing-rooms table view: phase **Existing**, filter `Complete No Overrides` (BD413 `… DEMONTĀŽAS EKSPLIKĀCIJA`). Working copies are named `… DARBA PLĀNS demontāža`.

**Kārtas:** instance text parameter **`BŪVNIECĪBAS KĀRTA`** = `1. kārta` / `2. kārta` … on every demolished element (BD351: project parameter bound to all model categories). Use it to group schedules and in 3D view filters `1./2./3. BŪVN KĀRTA` (solid surface colours 0,255,166 / 0,0,255 / 255,0,255). Boundaries on plans are drawn by hand with detail lines.

**Marks:** Type Mark on a dedicated "existing" type (`ESOŠĀ 180mm` → `eS-180`; `Esošās 900` → `eD-1`, Description `Esošās durvis - 900mm`). Prefix `e` = esošs/demontējams. Observed dictionary:

| Prefix | Meaning | Unit | Seen in |
|---|---|---|---|
| eS | wall (BD351 by thickness eS-180; BD410 by material eS-1…4) | m³ (+m²) | 351, 410 |
| eIS / eISS | internal wall | m³ | 413 |
| eSA / eAS | widening / cutting a wall opening | m³ | 410 eSA, 413 eAS |
| eD | door | gb | all |
| eL | window | gb | 351, 410 |
| eV | shop-window (vitrīna) | m² | 410 |
| eG | floor / slab build-up (413: floor finish) | m² | 351, 410, 413 |
| eGS | floor covering | m² | 410 |
| eP | raised floor on existing slab | m² | 413 |
| eGR | ceiling | m² | all |
| eJ | roof covering | m² | 410 |
| eK | stairs | gb | 410, 413 |
| eM | railing | m | 410 |
| ePA | window sill | m | 413 |
| eAP | finish / plaster | m² | 410 |
| eLT | gutter / downpipe | m | 410 |
| eLF | lift cabin | gb | 410 |
| eJL | roof hatch | gb | 410 |
| eTJ | entrance canopy | gb | 410 |
| eIP | entrance portal | gb | 410 |
| eVI | roof ventilation opening | gb | 413 |

Conflicts to settle with Boris before a new project: opening = `eSA` (BD410) or `eAS` (BD413); walls numbered by thickness or by type; `eG` = construction or finish. Suggested default (mine, not an office rule): BD410 set, `eSA`, walls `eS-1…n` by build-up, `eG` construction / `eGS` covering.

**Schedules (one per prefix, all on the volumes sheet):** columns `MARKA | APRAKSTS | MĒRVIENĪBA | DAUDZUMS` (+ `PLATUMS X AUGSTUMS, MM` for doors/windows). `MĒRVIENĪBA` is a type text parameter (`m3`, `m2`, `gb`, `m`). Not itemized, grand total `KOPĀ:`, grouped by `BŪVNIECĪBAS KĀRTA` (header + footer subtotal) when kārtas exist, optionally then by Level. **Filters — all three, always:**

1. `Phase Demolished` = `New Construction`
2. `Phase Created` = `Existing` (the template's `eS` schedule does this)
3. `Type Mark` begins with `<prefix>-`

Units: walls Volume, floors/ceilings/finishes Area, doors/windows/stairs Count, sills/gutters/railings Length. The heading must match the field (BD413 labelled a length "m2").

## 4. Replicate on a new project — order of work

1. Start from `R26_Jaunbūve template 2026.rte` (or Transfer Project Standards: view templates, filters, line styles, fill patterns; Insert Views from File for legends/schedules from a finished project such as BD351/BD413).
2. Check Manage → Phases: two phases, Graphic Overrides for Demolished as in §2 (manual; not readable/settable through the API).
3. Model existing building in **Existing**. Create existing types per kind with `e` Type Marks + Description + `MĒRVIENĪBA`.
4. Demolish. Fill `BŪVNIECĪBAS KĀRTA` if the project has kārtas.
5. Duplicate floor/ceiling plans → names `N. STĀVA DEMONTĀŽAS PLĀNS` / `… GRIESTU …`, apply `Demontāzas plāns`, phase New Construction. Tag every demolished element (mark from Type Mark — tag and schedule must read the **same** parameter; BD413 door tags read instance Mark while the schedule grouped by Type Mark → plan said `eD-10`, table said `eD-7`).
6. Add per-prefix filters to the template if kinds need different hatches; build the matching legend from filled regions.
7. Schedules per §3, placed on the volumes sheet; legend + notes + existing-rooms table + kārtas block on plans.
8. Run `audit_demolition.cs` (below). Fix every finding before the sheet goes out.

## 5. Checks — `audit_demolition.cs` (read-only)

Send the file content via `send_code_to_revit`. It only reads, so the default transaction is fine (`transactionMode: "none"` in Claude Code's Revit MCP). It checks the **active** model only — Projektesana's code sandbox refuses code that reaches other open documents, so make the model active first. Tested on BD351, BD413, BD436 (2026-11-25).

Reports: count per prefix · demolished elements with no Type Mark · marks without `e` · demolished elements without kārta · created+demolished in the same phase (Temporary, hidden by Show Demolition) · demolition views not on New Construction/Show Demolition · **Revit-generated wall pieces** · schedules without a Phase Demolished filter.

Then by hand (check 4): for each table on the volumes sheet, compare the printed total with the model sum of demolished elements of that mark. Read printed cells with `vs.GetCellText(SectionType.Body, r, c)`. A collector on a schedule (`new FilteredElementCollector(doc, scheduleId)`) can return elements the schedule's own text filter hides (verified on BD413 stairs), so never trust it alone.

## 6. Defects found in delivered sets (why the checks exist)

| Project | Defect | Effect | Cause |
|---|---|---|---|
| BD413 | `IEKŠSIENU DEMONTĒJAMIE APJOMI` printed **47.7 m³**, demolished walls are **34.8 m³** | +37 % | filter only `Type Mark begins eIS-`, phase filter Show All → kept and new walls with eIS marks counted |
| BD413 | sills `ePA-1` printed 82.9 "m2" | 35.6 m of **new** sills counted; unit wrong (it is metres) | same, no phase filter |
| BD413 | `eG-1` 20.4 m² | elements are New Construction helper floors, not demolished | helper-floor workaround |
| BD413 | door `eD-8` tagged on plan, missing in table | — | Type Mark `D-7` (no `e`) |
| BD413 | 3 walls `eISS-1` not in `eIS-` table | — | prefix `eISS-` ≠ `eIS-` |
| BD351 | 26 walls with marks `S-1` / `E` | wrong tags | type marks not set on existing types |
| BD351 | 79 demolished elements without kārta | land in a blank group | parameter not filled |
| BD351 | **147 Revit-generated wall pieces, 41.0 m³, never in any schedule** (21 % of demolished wall volume) | under-count | see below |

**Revit-generated wall pieces:** walls whose Phase Created/Demolished, Base/Top Constraint, Length and Room Bounding are hidden (33 parameters instead of 45). They draw hatched on demolition plans and can be tagged, but no schedule lists them. Test: the wall's `Parameters` set has no `BuiltInParameter.PHASE_CREATED`. 63 of 147 sit at a new or demolished door/window, the rest are thin bands (median height 120 mm). The exact Revit mechanism is **not confirmed** — treat as: count them, and either remodel those parts as ordinary walls or add the volume in a note.

## 7. Limits

- Phase Graphic Overrides cannot be read or set through the Revit API; check them in the UI.
- BD410 model is Revit 2027; its facade method is inferred from PDFs.
- Opening a central from `B:\` always with `detach` (preserve worksets); never save reference models. Inside the Projektēšana app an agent may not detach: work in the model Boris has open (the app asks once and never saves or syncs it), or ask him for a working copy.
