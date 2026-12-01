# Coordination checks between models (read-only)

Three tests learned on KCD (16 models) and UCAK (JB and EB). All run with `transactionMode none` and read other open documents
through `document.Application.Documents`, selected by `PathName`. Calibration numbers are from those two projects.

## 1. Are two models in the same world position? (`doc_position.cs`, `grid_world.cs`)
1. `doc_position.cs` per model: shared position of the internal origin (E, N, Z, rotation), PBP, levels. Same stage should show
   the same origin and rotation, or a documented reason.
2. `grid_world.cs` per model with the same two grid names; compare E/N. Never compare midpoints of grid lines (length differs);
   compare **intersections**. Subtract the numbers by hand.
3. Calibration: KCD all 16 models ≤ 1 mm at grid A/1. UCAK JB: AR, BK, UK share one transform. UCAK EB: AR 17.12 vs BK up to 43.6 mm
   (rotation 125.0553° vs 125.0897°); AR 09.01 vs BK 0 mm on five intersections.
4. A model with no grids (UCAK UK, AVK) cannot be proven this way: add two grids or compare a shared element.
5. Level elevations are relative to the PBP; the same height can read 0 or 104 200. Compare world Z (`doc_position.cs` Z + level), not the label.

## 2. Does one discipline's structure overlap another's? (long-form method, no snippet yet)
Method used for KCD (BK vs AR) and UCAK JB: bounding-box prefilter between BK columns and AR basic walls ≥ 30 mm, then
`BooleanOperationsUtils.ExecuteBooleanOperation(a, b, Intersect)`, volume > 1e-4 ft³ counts as a hit; sum volume by AR wall type.
Valid only when both models share origin and rotation (identity transform); otherwise transform one model first.
Calibration: KCD 307 hits / ~98 m³, all with AR plinth/foundation walls (`AS-3_COKOLS`, `Pamati 300`); UCAK JB 206 hits / 7.48 m³
(plinth `CK-01.1` 2.68 m³, façade `AS-1.1` 1.87 m³). The cause was not checked; AR duplicating concrete that BK models is a hypothesis.
Limits: columns vs walls only; slabs, beams and foundations untested. Run it in chunks; 183 columns × 498 solids took 0.6 s.

## 3. Do MEP run through walls? (`mep_wall_crossings.cs`)
Centreline of each duct/pipe against retained basic walls (`DemolishedPhaseId` unset) of the architectural model: a **crossing**
needs an opening, sleeve or accepted exception. It does not check duct width, insulation or clearance.
Calibration (long-form version, AR EB 17.12 vs AVK EB 17.12): ducts 266 of 1795 cross, mostly metal-stud `IS-01` (174);
pipes 464 of 2473, 460 of them under Ø50; 14 duct and 24 pipe crossings of the fire-rated `IS-07`.
KCD (walls ≥ 30 mm, centrelines): 20 of 723 ducts, 68 of 4634 heating pipes, 164 of 436 water pipes, 46 of 265 sewage pipes cross.
Order of work: fire-rated walls first, then pipes ≥ Ø50 and all ducts, then small pipes by agreement.
**The compact snippet was run in Revit only on a model with no pipes; its counts have not been compared with the long-form numbers.**
Run it on the same pair first and compare with the calibration above before relying on it.

## 4. Other checks that cost one call
- `phase_counts.cs`: kept / demolished / new element counts for a category in an existing-building model.
- `odd_type_names.cs`: types with Cyrillic letters (the `IS-02а` trap). The dummy type `Точка 1mm` shows up in many models.
- Sheets vs PDFs: list sheets with title-block width × height, then read each PDF's `/MediaBox` (ISO points × 25.4/72) from the
  first 3 MB of the file; compare ignoring rotation. UCAK JB: 9 of 44 mismatched; EB: 5 of 36. A PDF text layer was absent in the
  5 files tested (Word COM returned 1 character).
- IFC size check: UCAK UK 27 MB model → 123 MB IFC suggests linked geometry was exported (unproven).

## 5. Not yet done (do next, with a pair of models open)
Re-run the crossing snippet against the calibration numbers; write a snippet for the BK-vs-AR overlap; MEP vs floors and beams;
IFC clash run in Solibri/Navisworks; the compliance schedule from `lbn-model-rules.md` §6.
