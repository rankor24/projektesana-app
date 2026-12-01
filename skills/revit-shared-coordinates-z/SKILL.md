---
name: revit-shared-coordinates-z
description: Use when a Revit model's IFC export shows Global Z = 0 or a wrong absolute height while other discipline models are correct, when models must be aligned to a reference model's shared coordinates, or when project base point / survey point / shared elevation differ between federated models.
---

# Revit shared coordinates and IFC Global Z

## The mechanism (verified against exports)

IFC Global Z comes from the **shared elevation at the model's internal origin**, not from where the project base point sits. Two models can show the same shared level heights in Revit and still export different Global Z:

| | Correct (reference) | Exports Z = 0 |
|---|---|---|
| Internal origin shared Elev | **H** (e.g. +9.45) | 0 |
| Project base point internal Z | 0 | **H** |
| Ground floor level internal | 0 | H |

Copying the reference's IFC export setup (`IncludeSiteElevation`, placement) is necessary but **not sufficient** — it did not change Global Z on its own. The fix is moving the model content down by H internally and putting H into the shared elevation.

**In the Projektesana app:** its code sandbox refuses code that reaches other open documents, so `read_coordinates.cs` and `copy_ifc_setup.cs` (they read the reference model through `Application.Documents`) run only in Claude Code. In the app, read the reference model's values while it is the active model (`revit_read_parameters`, `list_phases`, the project/survey point parameters), then switch back and run `move_model_z.cs` on the working copy.

## Files (all `send_code_to_revit`)

| File | Writes | Use |
|---|---|---|
| `read_coordinates.cs` | no | every open model: origin shared E/N/Elev/angle, base/survey points, levels, links, saved IFC setups |
| `copy_ifc_setup.cs` | yes (setup only) | same export setup in every model |
| `move_model_z.cs` | yes (geometry) | rigid move of the **active** model by −H + shared elevation +H, with guard and full verification |

## Workflow

1. Open the reference model and the wrong ones in one Revit session. Run `read_coordinates.cs`. Read values **from Revit**, not from IFC files, when Boris says so. Fill the table above per model.
2. Ask the one question that decides the method: is the geometry at the same internal height as the reference? (Compare a level's internal elevation.) If yes → only the setup/coordinates differ. If it is offset by H → `move_model_z.cs`.
3. Back up the `.rvt` to `.claude\work\backup_<date>_<topic>\` before any move.
4. Make the target model the active window. Run `move_model_z.cs` once. Its guard aborts if the guard level is not at the expected before-height — re-sending is safe; a second move is not possible.
5. Check the report: `NOT rigid` must be 0, or every listed element explained (MEP connections re-snapping < 1 mm is acceptable — report it). Levels must equal the reference's.
   **Acceptance test Boris uses: the displayed level values must not change.** If the level type measures from Survey Point, 1.stāvs reads 9450 before and must read 9450 after (absolute height is unchanged; only the internal origin is re-based). Read `LEVEL_ELEV.AsValueString()` before and after — a level showing 0 afterwards means a double move or an unclipped survey point.
6. `copy_ifc_setup.cs` from the reference. Save and export only when Boris authorized it (otherwise report the unsaved state); the export uses that setup from the right 3D view, then check Global Z.

## Traps

- **Never trust an in-script `RollBack()` report.** A run that said "ROLLED BACK" left the model moved; the next run moved it again (−2H). Only the guard + fresh read prevents this.
- If a model was moved twice: use Revit **Undo** (dropdown, named MCP entries) back to the original, verify with `read_coordinates.cs`, or restore the backup. A moved-back-by-code model may have stretched MEP runs.
- Repair without Undo: open the backup copy in the background (`OpenDocumentFile` on a *copy*, never the live path) and move each level / element / link to `backup − H` by element ID, then verify every element against the backup. Residual passes on connected ducts oscillate (solver drags neighbours) — elements that still differ afterwards must be compared against the last save too, to separate earlier damage or user edits from new damage. Do not "restore" differing elements without asking: some are Boris's edits.
- **Target state Boris wants (matches AR):** internal origin = project base point = 1.stāvs, shared Elev H there, and levels *display* H (1.stāvs 9450). Get the display by setting the level types' Elevation Base to **Survey Point** (survey point clipped at shared 0) — never by moving the base point: the IFC exporter measures elements from the base point, so a base point at −H exports the model H too high (seen 2026-10-26, AVK-A).
- **The MCP wraps every call in a transaction on the ACTIVE document.** Your own `new Transaction(d)` works only on a non-active document; if Boris switches windows and the target becomes active, `Start()` throws ("Exception has been thrown by the target of an invocation") and `IsModifiable` reads True — nothing is stuck, just drop your own transaction. Check `document.Title` at the top of every call.
- Move non-level-hosted stragglers **one at a time**: a set move of connected equipment threw, and moving one dragged its connected neighbours (two Alfa-Laval heat exchangers ended −2H). Re-check against the backup after every mutation.
- Send **small calls** (Boris's rule): guard + one mutation per call, separate short verification read.
- Pinned links block moves — the script unpins, moves, re-pins. IFC links and RVT links both move with the model.
- Large models: keep bounding-box scans out of diagnosis calls (60 s limit, then Revit is busy and every call times out).
- Workshared models: diagnose central access, ownership and permissions first; an unreachable central needs a detached copy, and detaching only with Boris's OK (see `revit-api`).
- Unsaved detached copy: the move is lost without Save As — say so, and Save As only to the destination Boris names.
