---
name: revit-api
description: Use for any Revit task through the Revit MCP — reading or changing a live model, send_code_to_revit, walls, rooms, levels, grids, views, sheets, tags, dimensions, parameters, families, IFC settings, coordinates, or when an MCP call to Revit times out, hangs, or returns nothing.
---

# Revit MCP + Revit API

Terse, exact, element IDs in every result.

<!-- Merged 2026-12-01: this PC's version (2026-10-19, Boris's rulings, measured batch sizes) + the work PC's version (2026-11-23,
     session routing, save/detach policy, host-agnostic tool discovery). Backup of the old copy: C:\Users\BD30\.claude\work\skills-backup-20261201 -->

## Servers

| Server | Prefix | Use |
|---|---|---|
| `mcp-server-for-revit` (Būvdizains fork: Node + DLL add-in, Revit 2024–2026) | `mcp__mcp-server-for-revit__` (Codex: `mcp__mcp_server_for_revit__`) | Default. Full read/write + `send_code_to_revit` |
| `revitmcp` (pyRevit, Revit 2027) | `mcp__revitmcp__` | Read-only queries. Optional; not installed on every PC |

Tools are deferred: in Claude Code load them with `ToolSearch` (`select:<name>`) before the first call; in Codex filter `ALL_TOOLS` and call the selected `tools` function. The add-in starts by itself when Revit opens; the ribbon shows **MCP ON :8080** (8081… for a second Revit). A plain "Revit MCP Switch" label means startup is off or failed: diagnose (below) before asking Boris to click. Install/update on a PC: `revit-mcp-setup` skill.

**Several Revits open:** every call refuses until a session is chosen — see the next section. The choice lasts for this agent session; Claude and Codex choose separately. Before any write, confirm the selected session's `activeDocument` is the model Boris means.

## Automatic startup, model opening, and session selection

The add-in listens on the first free localhost port in **8080–8089**. Each Revit process has its own endpoint; use the instance registry, not an assumed port. One Node MCP server routes to the separate Revit processes.

- `list_revit_instances` (pid, version, port, open models, active view), then select the session matching the requested model yourself (`select_revit_instance` with `match` = model name or version, or `pid`). Do not ask Boris to switch ports, click the ribbon or pick a session when the target is clear.
- Requested file not open: open it (`open_document`; a central with `detach` only when Boris allowed it — inside the Projektēšana app never: detach and openCentralDirectly are refused there; change the open model itself and the app asks Boris once, never saving or syncing it). An explicit request to work on that file authorizes opening it. Two documents in one process share one port; a second port needs a second Revit process.
- After opening: select its session, verify live title and full path. If two models share a view name or ID, verify routing by document identity and PID.
- Switch with `select_revit_instance` before the next operation; re-list after a Revit process closes or restarts (PID and port change).
- Discovery fails: check the process, the instance files, `settings.autoStart` and the latest plugin log first; ask Boris only for a blocking prompt or an unavailable control.
- Opening a model does not authorize saving, upgrading, detaching, synchronizing or closing unsaved work.

Verified 2026-10-19 with two Revit 2026 processes: listeners on 8080 and 8081, A → B → A routing confirmed by PID, title and path; both documents unmodified.

## Reference files

- `revit-mcp-tools.md` — every MCP tool, args, units (MCP tools take **mm**)
- `revit-api-core.md` — execution wrapper, core classes, units (API is **feet**)
- `revit-api-recipes.md` — snippets; `recipe-mep-view-split.md`; `recipe-wall-elevation-sheets.md`

Task skills: `revit-modeling` (model elements), `revit-drafting` (views, sheets, tags, schedules), `revit-dimensioning` (dimensions, spot elevations), `revit-room-dimension-chains`, `revit-demolition-plan`, `revit-grids`, `revit-inventory-plan`, `revit-facade-detail`, `revit-create-windows`, `revit-family-cleanup`, `revit-door-height-point-cloud`, `revit-ifc-export-classes`, `revit-shared-coordinates-z`, `ifc-property-set-txt`, `revit-batch-upgrade`, `revit-mcp-setup`.

## How `send_code_to_revit` really runs (verified in plugin source)

`ExecuteCodeEventHandler.cs` pastes your code into `static object Execute(Document document, object[] parameters)` and runs it inside `new Transaction(ActiveUIDocument.Document, "MCP: send_code_to_revit")` — one undo step with that name. `transactionMode: "none"` skips the wrapper (for code that must run outside a transaction or manages its own). Consequences of the default `"auto"`:

| Fact | Rule |
|---|---|
| Wrapper transaction covers the **active** document only | Active doc: no `Transaction` of your own (nested Start throws). **Other open docs** (`document.Application.Documents`) need their own `Transaction(d, "MCP: …")` Start/Commit — multi-model batches worked this way, one document per call, guarded. Reading other docs needs no transaction. (Projektesana's sandbox refuses `.Documents`: there, make the target active.) |
| Code sits inside a method body | No `using` directives (compile error). Write `Autodesk.Revit.DB.Architecture.Room`, etc. Local functions, tuples, LINQ all fine |
| Any uncaught exception rolls back the whole active-doc call | `try/catch` per element; return a report string |
| Caller times out at **60 s**, but the code keeps running inside Revit and commits | A timeout is not a failure and not a stop. Next call queues behind it. Re-read live state before any further write |
| A Revit error dialog blocks the event loop | Every following call times out. Ask Boris to read the dialog and click **Cancel** (never "Delete Element(s)") |
| `SubTransaction` works inside the wrapper | Use it to try → validate → `RollBack()` per candidate |

## Workflow

1. Read first: `document.Title`, `PathName`, `IsWorkshared`/detached state, active view; other open docs only when needed to find the target. Confirm the target model by title — `document` is whatever window is active.
2. Diagnostic snippet → small pilot → batch. Keep each call well under 60 s: one document per call. Ceilings that ran without timeouts in past jobs (2026-05…10): ≤ ~100 element writes or ≤ 12 view creations per call, scans split by category for 50k+ element models. Time the pilot and go smaller when it is slow (the work-PC pass of 2026-11-23 preferred one view per call with a readback); these are ceilings, not targets.
3. Mutations that must not run twice (moves, offsets, renumbering): start with a **precondition guard** that returns `ABORT: …` if the model is not in the expected before-state. Never trust an in-script `RollBack()` report — verify with a fresh read.
4. After every write: fresh read-only verification call. After a timeout: read-only reconcile before anything else.
5. Report: what changed, element counts/IDs, **saved or not**. Never save unless asked; a detached copy with empty `PathName` needs Save As to a destination Boris names.

## Model state traps

- Workshared model: diagnose the actual error, central access and ownership first — a workshared model with access edits normally. Central on another server / unreachable: writes fail or roll back → ask Boris to reopen with **Detach from Central** (detaching only with his OK).
- **Code that kills Revit** (native AccessViolation: no try/catch, no rollback, unsaved work lost). Known: writing `Prefix`/`Suffix`/`Above`/`Below`/`ValueOverride` on a dimension or spot created in the same call before `document.Regenerate()` (2026-12-03; details in `revit-dimensioning` Traps). The Revit MCP refuses it before running. Save before risky batches.
- `ElementId.Value` (long), not `IntegerValue`. `new ElementId(123L)`.
- `BasicFileInfo.SavedInVersion` is gone in 2026 → `.Format`.
- Angles that display `90.00°` can be off by 0.002° — compare with tolerance ≤ 1e-6 rad when geometry "should" be parallel.
- View filters hide graphically, but `FilteredElementCollector(doc, viewId)` still returns hidden elements — evaluate the filter yourself when counting what a view shows. The same holds for a schedule: its collector can return rows its own filters hide.

## Working with Boris (his rulings)

- Do exactly the stated scope, order, and views. "Replace all" = delete all in scope, then place (in scope only: never delete beyond the named views or elements). "Stop" = no further Revit calls of any kind, including checks.
- When told to place, place — report checks in one line, don't stall in audits. When he asks for an audit, the audit is the deliverable: full evidence.
- Never invent a new method mid-job when a proven one exists in a skill; follow the skill's code. If it fails on this model, stop and say why before switching method.
- Inspect attached files (Excel, PDF, images) before answering; re-inspect after he edits them.
- Revit is at its limit on long batches: one sheet/view batch at a time, mutation and readback in separate calls.
