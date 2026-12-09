# Versions

## What it is for
To see what changed in the project between two dates, and to compare two versions of a file: PDF with PDF, DWG with DWG, an IFC model with another IFC model. The page is in the Handover group. The comparison opens in the viewer in the main area; the lists are in four windows: **Changes**, **Models**, **Sheet changes** and **Revit** (the last three are tabs of one window at the bottom).

## What you do here
1. **Changes.** Set the dates from and to (the last 90 days at first). The list holds sources, deliverables, revisions and the app's own outputs. Filter with the buttons *source*, *deliverable*, *revision*, *output*, *data*. A click on a row opens the comparison; where it is possible, choose the **View**: *side by side*, *overlay* or *changes only*. Use **⇄ Compare two files…** for any two files (PDF, DWG, IFC, DOCX, XLSX).
2. **Models.** All IFC files of the project (input data, parts, deliverables, drafts, revisions) with origin, size and date; older ones are marked *archive*. **3D** opens a model. Tick two and press **Overlay** or **Side by side, camera linked**.
3. **Sheet changes.** At the top: the sheet pairs of the picked change (how many added, removed and moved texts and lines, changed dimensions) and a **Changes only** button. Below: all PDF and DWG of the project, per drawing. Each drawing has a PDF chain and a DWG chain of versions; tick two versions of the same kind and press **Compare**, or press **PDF ⇄** / **DWG ⇄** for the last two. Filters: *all*, *with several versions*, *PDF ≠ DWG*. States: *match*, *versions differ*, *DWG newer*, *PDF only*, *DWG only*.
4. **Revit.** Shows whether Revit is connected and which model is open. When connected: **Work copy**, **IFC export**, **Record revision**, **Read views** and the **PDF** of the chosen view. Below are the project folder's .rvt files with an **Open** button (opens in Revit, the desktop program); the one that is open is marked *open in Revit*.

## What the agent does here
- `viewer_split` splits the viewer in two; with `compare: true` it shows what changed (PDF, DWG, DOCX).
- `list_outputs` lists every output version by series (sheet sets, IFC, tables, documents).
- `revit_export_ifc`, `revit_export_pdf` and `revit_save_copy` make an IFC, a PDF and a work copy; an IFC export is recorded as the next version.
- The agent can also read this page's data with `app_read`.

## Good to know
- **Work copy** saves the open model as `<name>_WORK.rvt` in the project data folder. The agent changes a Revit model only in this copy, never in the office original.
- The *PDF = DWG* check compares the version in the name and the save time, not the drawing's content. "DWG newer" means the DWG was saved more than an hour after the PDF.
- Revit's backup files (`.0001.rvt`) are not listed, only counted.
- If the file open in Revit matches only by name (a local copy), the page says "only the name matches". A file from another folder is marked "not from this project folder".
- Without an open project all windows are empty.
