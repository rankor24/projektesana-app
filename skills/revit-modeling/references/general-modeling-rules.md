# General modelling rules (cross-project)

Distilled from two studied projects: KCD (Daugavpils, stage BP, 16 models) and UCAK (Krustpils, stage MBP, JB and EB models).
Project facts live in `kcd-modeling.md` and `ucak-modeling.md`; regulation values in `lbn-model-rules.md`; checks in
`coordination-checks.md`. **Status: measured on exports and live models of those two projects; not yet built from scratch.**
A third project must extend this file (and `revit-drafting/references/project-comparison.md`), not replace it.

## A. Name the project and stage before modelling
| Ask or read | Why |
|---|---|
| Stage (MBP / BP / TP) and the LOD the TS demands | MBP = LOD 200 (UCAK TS); UCAK at LOD 200 used compound elements, KCD at BP used layered ones |
| Which stage models exist (JB new build / EB existing) | EB needs the existing-building method (section E) |
| BIP and the coordinate table | origin, rotation, elevation datum, level rule |
| File-name rule | `<PROJECT>-<author code>-<JB\|EB\|TR\|ZZ>-<level>-<M3\|M2\|…>-<section>` (GIPP/EIR) |
| Tender annexes (attribute list, classification, GIPP) | parameter set and deliverable names; they are not always in the project folder |

## B. Choose the method by stage
| Need | Method | Seen in |
|---|---|---|
| Short MBP schedule, LOD 200, specification in the sheet | compound multi-layer wall/floor/ceiling types, spec in the type name | UCAK |
| Finish quantities per room, finish schedules from the model, longer stage | structure element + separate 1 mm / 10 mm finish elements, strict floor pairing | KCD |
| Existing building to reconstruct | phases Existing / New Construction, demolished phase, phase filters | UCAK EB |
| MEP must pass walls | at BP: face-based void per layer; at MBP: agreed crossing list and sleeves later | KCD / UCAK |
Never mix methods inside one model without writing the rule in the BIP.

## C. Coordinates and levels
1. Write the rule before the first element: where PBP and Survey Point sit, the true-north rotation, ±0.00 elevation, and the
   file that publishes grids and levels first. Everyone acquires from that file.
2. `Level.Elevation` is relative to the Project Base Point, not the internal origin. The same physical level can read 0 in one
   model and 104 200 in another (KCD). Compare in world coordinates, never by the displayed number.
3. Two ways were seen to carry the coordinate system: base-point marker families at the BIP coordinates with PBP raised to ±0.00
   (KCD), or the location of the internal origin with PBP = SP = origin (UCAK). Pick one per project and say so.
4. **Prove it with grid intersections**, same-named grids in world coordinates: KCD ≤ 1 mm; UCAK JB the same transform;
   UCAK EB AR 17.12 vs BK 43.6 mm (repaired to 0 mm in 09.01). Tolerance to accept: state it in the BIP (suggest ≤ 5 mm).
5. Every model of one stage needs the same origin and rotation. A model with no grids cannot be proven: add two grids or a marker.
6. Structure levels vs finished levels: BK UCAK is −150 mm below AR with the same level names. Choose the rule once and put the
   offset in the level name or a parameter.
7. A level name that carries its elevation (`JB - 2. STĀVS 4.300`) goes stale when the level moves: change both together, or
   keep elevations out of names.
8. Pin grids and levels after sharing (neither reference project did).

## D. Type naming
1. One code table per project, identical in: type name, `Type Mark`, `03_Tips`-style parameter, legend, finish table, TS schedule.
2. Name = `<code> - <system>, <class or colour>, b=<mm>`; the mm can differ from the compound width, so schedules read the width.
3. Latin letters only. Cyrillic а/с inside `IS-02а`, `IS-02с` made 366 walls invisible to filters (UCAK EB).
4. Filters: by type-name prefix (KCD `A-`) needs strict naming; by element group (UCAK) needs type parameters. Decide with the template.
5. Use the client's `NN_` shared parameters (`01_Nosaukums`, `25_Telpas numurs`, `70_Klasifikācijas kods`); duplicate names with
   different GUIDs are a trap. Fill identity fields to 100 %.

## E. Existing buildings (stage EB)
1. TS asks an LOD 200 model from inventory file, technical inspection and 3D survey, merged into the new-build model.
2. Two ways seen: link the survey model (UR) and/or rebuild the existing building in AR with phases. UCAK rebuilt 621 existing walls
   (440 demolished) although UR had 383.
3. Phases `Existing` and `New Construction`; element fate = created > demolished phase. Demolition plan = phase `New Construction`,
   phase filter **Show Demolition**, view range top 1800 / cut 1200 / bottom 0 / depth 0.
4. Existing types: single-layer, thickness in the name (`esoša_ārsiena_250`); new types: compound. Existing windows as curtain
   panels means window schedules miss them: schedule them from the panels or model them as windows.
5. Provide a separate demolition-volumes sheet and a tag-only plan in phase `Existing`.

## F. Floors, rooms, ceilings
1. Room Bounding = Yes on walls, floors and ceilings that should bound; rooms after boundaries are final; `Name = TEXT NUMBER`.
2. Room Limit Offset = finished ceiling height, not the storey height (KCD 2 700; UCAK 3 230 on a 3.9 m storey).
3. Finish floor boundary = room boundary when finishes are separate (KCD); then floor-finish area = room area.
4. No unplaced rooms at issue (UCAK JB 3, KCD 5).
5. Room-separation lines overlapping walls give warnings; avoid them.

## G. Openings and MEP
1. Opening per layer element when layers are separate elements (KCD finish : structure openings 3 : 1).
2. Small pipes (< Ø50) crossing partitions are tolerated by agreement in both projects (460 of 464 pipe crossings in UCAK EB).
3. Check fire-rated partitions first (UCAK EB `IS-07`: 14 duct, 24 pipe crossings).
4. Duplicate void instances give "identical instances" warnings (KCD 93 pairs): place once.
5. Non-hosted sill and reveal families cut nothing and cannot clash (KCD).

## H. Links, project information, hygiene
1. Relink after a rename: links still named `BD360-…-RVT` and set `<Not Shared>` after files became `UCAK-…-M3`. Place links by shared
   coordinates, not origin to origin.
2. Unload links (or use IFC links) in issued models; a federated check runs outside Revit.
3. Project information filled before the first issue: name, number, client, status, author, date. Placeholders found: Russian
   defaults, `Datums`, `Projekta nosaukums`, issue date 07/28/25. One project name wording across all models (UCAK had 3 + a typo).
4. A model must not contain two documents with the same title in the same session without checking the path (section I).
5. Delete auto-named unused sections and `Copy` views before issue.

## I. Working through the Revit MCP in these projects (learned live)
1. **Select documents by `PathName`, never by `Title`:** two `UCAK-AT-EB-00-M3-AR` (17.12, 09.01) were open at once.
2. Read-only access to a non-active open document works through `document.Application.Documents` with `transactionMode none`;
   shared position, grids, counts, geometry and cross-document solid tests all ran that way. Writes to other open documents follow `revit-api` (own transaction); I did not test them.
3. Heavy models (AR JB 221 MB, 583 walls) answered small collector calls in well under 60 s. Four calls in a row timed out at the
   start of the session while the window title kept changing, i.e. something else was driving the same Revit (probable cause, not
   proven); they answered normally later. Wait and retry once; do not spam calls (the queue is serial).
4. Do not run parallel Revit calls; split work into one document and one question per call.
5. Wall-solid tests: prefilter by bounding box, then `Solid.IntersectWithCurve` or Boolean intersect; thousands of curves took ~2 s.

## J. Before issue (model side)
- No unplaced rooms; no duplicated instances; Mark/Type Mark unique where required.
- Grid-intersection proof between disciplines; levels and grids pinned.
- Link list clean (names, loaded state, shared positions); project information filled.
- Type names checked for look-alike letters; type code table consistent with sheets and schedules.
- Sheet numbers follow one pattern; exchange sheets separated; PDF page size = title-block size; PDF has a text layer.
- Regulation checks from `lbn-model-rules.md` run on the model (room height, corridor, door, stair, lift, accessible WC, U-values).
