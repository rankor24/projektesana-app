# Revit

## What it is for
The app talks to Revit only through the Revit MCP: a small server that ships with the app, and an add-in inside Revit. This is how agents read the model, create elements in it and export PDF and IFC. They have no other route to Revit.

## What you do here
1. **Settings → App → Components**: the *Revit MCP* row shows the status (*connected* or *not configured*), the open document and the Revit version; with several Revit windows it lists them by pid. In the **Revit add-in** block each year (2024, 2025, 2026) shows *installed* or *not installed* and a button **install** / **update**. Close Revit before installing and restart it afterwards; an existing add-in folder is copied to a backup first.
2. **Versions → Revit**: **Work copy** saves the open model as `<name>_WORK.rvt` in the project's data folder; **IFC export**; **Record revision**; **Read views** and **PDF**. In the list *Revit files in the project folder* the file open in Revit is marked (*open in Revit*), and **Open** opens a file in Revit.
3. **Settings → Project → Paths and standard**: **Other index.js** and **Other node.exe** are needed only if the Revit MCP is not in its standard place. **Revit popups are answered by the screen helper** is on by default.
4. If an agent must work in your open model itself (not in a work copy), a card asks for permission. It covers that one document in that Revit session; a strip *Revit: open model … not saved, not synced* appears above the panels, and ✕ ends it.

## What the agent does here
- Reads: `list_revit_instances`, `get_current_view_info`, `revit_list_models`, `revit_list_views`, `revit_read_parameters`, `revit_get_schedule` etc.
- Models (modelling agents only): `operate_element`, `create_room`, `revit_create_sheet`, `revit_set_parameter`, `send_code_to_revit` etc.; exports with `revit_export_pdf`, `revit_export_ifc`, `revit_save_copy`. Each batch asks for your click unless Auto mode is on.
- **Point clouds** (BD Point Cloud): `pointcloud_list` and the reading tools (`pointcloud_plane_fit`, `pointcloud_fit_wall`, `pointcloud_find_openings`, `pointcloud_fit_pipe`, `pointcloud_clash_check` and others); with your click `pointcloud_link`, `pointcloud_align`, `pointcloud_deviation`, `pointcloud_clips`. It links .rcp, .rcs and .bdpc files. Aligning a cloud takes two steps: first only a calculation, then applying it.
- Skills: `revit-setup` (a check only, nothing changes), `revit-modeling`, `revit-drafting`, `revit-dimensioning`, `revit-door-height-point-cloud`.

## Good to know
- **The original model is not touched.** An agent changes only the project's work copy (`_WORK.rvt`) or a model you allowed. It never saves, syncs or closes your model, and the work copy of a workshared model is made only by you with the **Work copy** button.
- The add-in starts listening by itself; nothing needs pressing in Revit.
- **Popups.** The add-in and the screen helper answer with the safest choice: *Cancel*, *Close* or *No*. In Revit's error window (*cannot be ignored*) they press *Cancel* and the change does not happen. When the work copy opens with missing links they choose *Ignore and continue opening*. They never press *Delete*, *Overwrite*, *Save* or *Synchronize*. Sign-in, licence, crash and Revit warning windows are left to you. Every action is in the chat and in the file `revit-dialogs.jsonl` in the data folder.
