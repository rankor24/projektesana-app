---
name: foto-fiksacija-plan
description: Plot site-survey photo locations on supplied boundary, site, inventory or floor plans and create an offline interactive viewer with clickable photo previews. Use for foto fiksācija, photo-location plans, or mapping inspection photos to drawings.
---

# Foto-fiksacija-plan

Create a plan-based photo viewer: clicking a camera node opens the matching photo, filename and available location metadata. Default to a self-contained local HTML file beside the supplied survey photos. Add a PDF only when requested. Preserve original photos and drawings; do not publish project material to a service without the user's request.

## Project independence

Discover inputs from the current request. Project title, folders, photo-set names and count, survey date, plan document and page, crop, coordinate system, calibration and selected IDs belong in that project's configuration or manifest. Do not assume a particular address, client, folder naming convention, photographer, country or survey date. Keep project configurations, manifests, photos, drawings and generated viewers outside the installed skill. An existing project is a reference only when the user identifies it for reuse.

## Inspect and choose the plan

- Read the supplied folders. Identify the relevant document, page, buildings, floors and coordinate system from their contents. Render relevant PDF pages for inspection; use the PDF skill for PDF deliverables.
- Exterior surveys normally fit a boundary/site plan containing building outlines. Interior photos need floor/room evidence: GPS alone does not identify a room or floor. Respect the user's focus; if interiors are secondary, prioritize exterior photos.
- Make numbered contact sheets and extract original EXIF, including HEIC. Correct image orientation. Capture time and GPS can be in nested EXIF IFDs rather than top-level tags.
- Select photos visually for the requested exterior or interior scope. For exterior work distinguish outdoor photos from window views, interior equipment, and photos of plans. Record selected IDs; GPS availability does not determine whether a photo belongs in the selection.

## Position the photos

- Convert recorded WGS84 latitude/longitude into the plan's verified projected CRS. LKS-92 TM is EPSG:3059 for appropriate Latvian plans; verify it from the document rather than assuming it from the address.
- Calibrate each new plan using at least three well-separated, non-collinear coordinate anchors when available. Extra anchors permit a residual check. Never reuse another project's anchors, crop, scale or page number.
- A verified north-up plan can alternatively use a known coordinate anchor and the original source scale. Label registration as approximate. PDF rendering DPI and an enlarged page are not the drawing scale. Prefer anchors when a scan's original scale is uncertain.
- Keep GPS positions as recorded. Do not silently snap them to facades or treat them as surveyed points. Show reported horizontal positioning error when present; missing accuracy means unknown, not zero.
- Camera bearing is optional. Check true versus magnetic reference. Do not present magnetic bearings as true. Rotate true-bearing arrows through the plan calibration; omit unknown directions.
- For missing GPS, use a manual location supported by visible features, a known route or user information. Label it and its confidence. Ask only for evidence required to resolve remaining photos while continuing independent work. Do not guess precise rooms from similar corridors.

## Build and verify

Use [scripts/photo_plan.py](scripts/photo_plan.py) and [assets/viewer.html](assets/viewer.html). Read the helper's `--help` and relevant subcommand help. Discover bundled Python through `load_workspace_dependencies` when available. Dependencies: `Pillow`, `pillow-heif`, `pymupdf`, `pyproj`; install only missing packages.

1. `scan --set "Survey 1=<photo-folder>" --set "Survey 2=<photo-folder>" --work <task-work-folder>` extracts metadata to `photos.json` and generates numbered contact sheets and cached JPEG previews. Set names come from the current inputs. It accepts one or more sets and leaves originals unchanged.
2. Inspect photos and the rendered plan. Prepare project-specific configuration using the schema below; `include_ids` is the visually reviewed selection.
3. `build --manifest <work/photos.json> --config <config.json> --output <project-output/viewer.html>` embeds the plan and selected previews, and writes an adjacent CSV index.
4. Check selected counts, unique IDs, missing previews, registration and points outside the crop. Investigate outliers; retain and explain uncertainty rather than hiding it.
5. When browser interaction is available and permitted, test a locally served copy: nodes open the correct photos, clusters expose every photo, search/filters work, zoom/pan preserve alignment, and enlarged previews close. Otherwise use file-based validation and state that browser interaction was not checked. Respect user restrictions on computer use. Stop any temporary server afterward. Do not bypass restrictions on `file:` browser navigation; hand over the HTML for the user to open normally.

Keep the plan dominant, support zoom/pan and selectable groups at coincident locations, and provide readable controls and keyboard-accessible nodes. Embed plan imagery and photo previews so the viewer works offline without a server. Describe previews as previews, not full-resolution originals.

Return a clickable absolute file link and brief opening instructions. State material location limitations. If a browser screenshot was saved, include a useful preview.

## Configuration schema

JSON paths are absolute or relative to the configuration file. PDF pages are **one-based**. Crop and anchor x/y values use the PDF page's displayed coordinates in points: x right, y down. Manual overrides use those same coordinates.

```json
{
  "title": "<current project title>",
  "survey_date": "",
  "plan_pdf": "<absolute PDF path>",
  "page": 1,
  "crop": [100, 300, 480, 600],
  "source_label": "<current plan title and page>",
  "crs": "<verified projected CRS in metres>",
  "include_ids": ["A001", "B001"],
  "calibration": {
    "method": "anchors",
    "anchors": [
      {"e": 500000, "n": 300000, "x": 150, "y": 450},
      {"e": 500100, "n": 300000, "x": 290, "y": 450},
      {"e": 500000, "n": 300100, "x": 150, "y": 310}
    ]
  },
  "manual_positions": {
    "B001": {"x": 300, "y": 410, "confidence": "approximate", "reason": "Entrance matched visually"}
  }
}
```

These values illustrate the schema; replace placeholders and determine page, crop and calibration from the current drawing. Leave the date empty when unknown. There is no default geographic CRS. For the north-up alternative use `{"method":"north_up_scale","scale_denominator":2000,"anchor":{"e":500000,"n":300000,"x":150,"y":450}}` as `calibration`, replacing the sample scale and anchor. It assumes 1 PDF point = 1/72 inch and that the original page retains its stated scale. Do not use it on a resized scan without independent verification.

For floor plans without geographic coordinates use `{"method":"manual_only"}` as `calibration`, omit `crs`, and supply an evidence-supported `manual_positions` entry for every selected ID. No GPS-to-room inference is performed.

The helper flags selected photos with missing GPS and no manual position instead of silently omitting them. Keep project photographs and hard-coded project paths out of this skill.
