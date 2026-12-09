# Deliverables

## What it is for

The place where a project is handed over: you prepare the delivery files in a staging folder, check them, copy them to the office folder 1.4_Nodevumi and mark the delivery as sent. Below are the previous and planned deliverables and the TN and approval deadlines.

## What you do here

1. Press *Hand over the project*, pick the kind (MBP, BP, SKICE, DT, STARP) and the date (the folder will be named YYMMDD). A draft appears with a checklist and a staging folder; *Open folder* shows it.
2. The checklist has the groups Sheets, Model, Law, Approvals; a row is ready, justified, check, missing or optional. Rows have buttons: *Compare with Revit*, *Export sheets* (one PDF per sheet; *from scratch* replaces the existing ones), *Export IFC* (with a part, e.g. AR), *Add file*, *Coordination*, *Requirements*, *→ agent*.
3. In "Files in the deliverable" you can add (+ file) or remove a file. *Rename* offers names by the office convention (SHEET-NO_name) or BIS (NUMBER_MARK_REVISION_SHEET); *Apply* renames only in the staging folder, and *Undo the last rename* reverts it.
4. Four steps: Ready, *Prepare (check)*, *Copy to 1.4_Nodevumi…* (it first shows the exact target folder and the file count, then *Copy*), *Mark as sent*.
5. "Previous and planned deliverables": open a row to see its files and their marks under LBN 202-18; for a planned one you can change the date or press *Hand over this one*.
6. "Deadlines for technical conditions and approvals": add a TN request or an approval; the deadlines count working days; *received today* records receipt, *extended* extends the deadline to 20 working days.

## What the agent does here

- Tools: start_delivery, delivery_checklist, stage_revit_sheets, stage_ifc, stage_source_file, rename_staged, unstage_file, list_deliveries; for the output history list_outputs and file_output.
- Skills: /deliveries-plan, /sheets-out, /ifc-out, /handover-check (a verdict, hand over or not, with reasons).
- The agent cannot finish copying to 1.4_Nodevumi or marking a delivery as sent on its own: it always needs your confirmation, even in Auto mode.

## Good to know

- Agents can only read the office folder 1.4_Nodevumi. Copying overwrites nothing: if the target folder already exists, copying is refused.
- You can copy only after the check; if files changed since, press *Prepare* again.
- A delivery cannot be marked as sent while a finding with severity "error" is open.
- Every export (sheets, IFC, tables, BCF, reports) is kept as a version in the project's data folder under exports\<stage>\<date_time>\<set>, one PDF per sheet. The version history is in Versions, and a new version appears only when the file has changed.
