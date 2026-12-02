# Output folders and versions ("Refined B") — design

Approved by Boris 2026-12-02 ("Implement Refined B design").

## Why

Agents dump outputs flat into `<data>\exports` and invent their own version names (`chk_1st_v1 … v4`). The app versions its
JSON data (`versions\`), incoming PDFs (`blobs\`) and IFC revisions, but not what the agent or the app itself outputs. Goal:
folders and names chosen by code, not by prompt rules, and every output version remembered by the app **and** the agent.

## Goals

- Real sets (deliverable-grade): `exports\<STAGE>\<YYMMDD>_<HHMM>\<set>\`, **one PDF per sheet/view** (`<number>_<name>.pdf`, office naming of `sheet-names.ts`).
- Agent self-checks: `work\checks\<topic>\<name>_v<N>.<ext>`, versions of one item, out of `exports\`.
- Agent's general files: `projects\<BD>\work\agent\` (was `<app data>\agent-work\<BD>`); old files stay readable.
- Every output version (any type: PDF, IFC, XLSX, DOCX, BCF, HTML, DWG, MD…) recorded in `outputs.json` (meta file, so each change is kept under `versions\`), with an immutable copy in `output-blobs\<sha>.<ext>` (backed up; `blobs\` is excluded from backups and PDF-only).
- Catch-all: files made by any route (Claude Code `Write`/`Bash`, `run_command`, scripts) are recorded too, as "not filed", grouped into a series by name (timestamps and `_v2`/`_01` stripped).
- Agents can see the history (`list_outputs`) and file a shell-made file (`file_output`); export tools return `{series, version, previous}`.
- Versijas "kas mainījās" lists output versions and compares each with the one before (PDF, DWG, text, IFC).

## Non-goals

- No change to how incoming sources, deliveries or IFC revisions are versioned.
- No deletion or moving of existing files in `exports\` or `agent-work\` (folders are never deleted).
- The Faili tab gets no new UI: the new folders show there as they are.

## Approaches considered

- A. Save function only: misses shell/`Write` output — the cause of the mess.
- **B. Save function + catch-all (picked)**: code-chosen folders for the app's tools, catch-all for everything else.
- C. Catch-all only: remembers everything, never tidies folders.

## Decisions (builder's calls, stated)

- Agent work folder is `work\agent\`, not all of `work\`: `work\` holds the Revit working copy and families, which the free-write area must not reach.
- Version copies are real copies, not hard links: an in-place overwrite would change a hard-linked "frozen" copy.
- Catch-all hooks thread-runner's `beforeToolCall`/`afterToolCall` (every engine passes there), snapshots `(path, size, mtime)` of `exports`, `work`, `nodevumi` and the legacy agent-work folder; new **and** changed files count. Skips temp files, `*.rvt`, Revit backups, internal folders; a file over 300 MB is recorded without a copy.
- Series key: sheet files `sheet:<file>` (so the same sheet chains across exports and delivery staging); checks `check:<topic>/<name>`; others `auto:<folder>/<name without timestamp/revision>.<ext>`.
- Stage folder: the tool's `stage` argument, else the kind of the open delivery draft, else of the latest delivery, else `WIP`.
- A new version is recorded only when the bytes differ from the series' latest.
