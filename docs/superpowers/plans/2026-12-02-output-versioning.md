# Output folders and versions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Boris approved "implement"; native, one review at the end).

**Goal:** code-chosen output folders + every output version remembered by the app and the agent.

**Architecture:** one core module `src/core/outputs.ts` (paths, series keys, record/list, blob copies) used by every
producer; a catch-all in thread-runner's tool hooks records whatever else appears; Versijas and two agent tools read it.

**Tech Stack:** TypeScript, node:fs, node:test (tsx), React (renderer).

**Spec:** `docs/superpowers/specs/2026-12-02-output-versioning-design.md`

## Global Constraints

- Never delete a folder; never write into the office folder (guard `checkWrite`); never overwrite an output file (`_v<N>` / unique names).
- UI text Latvian with `tr()` keys present in `src/renderer/i18n/en`; run `test/15.2-i18n.test.ts` when UI text changes.
- Focused tests only + `npm run typecheck`.

## Review Focus

- Same bytes exported twice → no new version (test in Task 1).
- Two parallel tool calls see the same new file → recorded once (test in Task 1: record twice, one version).
- A file overwritten in place after recording → the stored copy keeps the old bytes (test in Task 1).
- Timestamped agent names (`chk_1st_v1_202612011102.pdf` … `_v4_…`) → one series (test in Task 1).
- Huge file (> 300 MB) → recorded without a copy, no crash (cap is a parameter; test with a tiny cap).

---

### Task 1: core outputs module

**Files:** Create `src/core/outputs.ts`, `test/26.1-outputs.test.ts`

**Produces:**
- `type OutputPurpose = "set" | "check" | "work"`
- `interface OutputVersion { v: number; at: string; sha256: string; size: number; path: string; blob: string | null; run: string | null; tool: string | null; agent: string | null; thread: string | null; note?: string; filed: boolean; batch?: string }`
- `interface OutputSeries { id: string; key: string; title: string; purpose: OutputPurpose; ext: string; stage?: string; set?: string; topic?: string; versions: OutputVersion[] }`
- `outputSeriesKey(fileName: string): string` — stem without timestamp (`_\d{8,14}`, `_\d{6}` YYMMDD, ISO date/time) then `seriesKey`, plus `.ext`
- `stageFolder(store, explicit?: string): string` — explicit → open draft kind → latest delivery kind → `"WIP"`
- `outputDir(store, o: { purpose; stage?; set?; topic?; at?: Date }): string` — set: `exports/<STAGE>/<YYMMDD>_<HHMM>/<set>`; check: `work/checks/<topic>`; work: `work/agent`
- `nextCheckName(dir, name, ext): { file: string; v: number }` — `<name>_v<N>.<ext>`, N = 1 + highest existing
- `recordOutput(store, abs, info: { purpose; key?; title?; stage?; set?; topic?; note?; filed: boolean; batch?; by?: string }, opts?: { maxCopyBytes?: number }): { series: OutputSeries; version: OutputVersion; previous: OutputVersion | null; added: boolean }`
- `listOutputs(store): OutputSeries[]`; `isOutputNoise(rel: string): boolean`

Tests: same bytes twice → `added=false`, 1 version; changed bytes → v2 with `previous`; overwrite source after record → blob bytes unchanged; four `chk_1st_vN_<stamp>.pdf` → one series key; cap → `blob === null`; outputDir/stageFolder shapes; noise filter (`.tmp`, `.rvt`, `checkpoints/`).

### Task 2: catch-all in thread-runner

**Files:** Create `src/core/output-watch.ts` (`snapshotOutputs(store, legacyDir?): Map<string, string>`, `diffOutputs(before, after): string[]`, `recordNew(store, rels, scope)`); Modify `src/agent/thread-runner.ts` beforeToolCall/afterToolCall. Test `test/26.2-output-watch.test.ts`: new + changed files listed, unchanged not, noise skipped.

### Task 3: producers go through outputs

**Files:** `src/agent/tools/revit-commands.ts` (revit_export_pdf per view/sheet, purpose set|check; revit_export_ifc; export_room_table), `src/revit/exports.ts` (snippet `viewNames`), `src/revit/stage.ts` (record staged sheets/IFC, key `sheet:<file>`), `src/main/handlers/revit.ts`, `compare.ts` (bcf), `coordination.ts`, `rooms.ts`, `src/agent/tools/documents.ts`, `media.ts` (record). Return `{ files, series, version, previous }`.

### Task 4: agent work folder → `projects\<BD>\work\agent`

**Files:** `src/agent/media.ts` (`workDirFor(ctx)`), `project-write.ts` (`workFolder`, `resolveRead` legacy fallback), media tool callers. Tests: `test/21.1-free-writes.test.ts`, `test/23.1-media-tools.test.ts` still pass.

### Task 5: agent tools + prompt line

**Files:** Create `src/agent/tools/outputs.ts` (`list_outputs` read, `file_output` run), register in `defs.ts`, levels; prompt paragraph. Test in `test/26.1-outputs.test.ts` for file_output copy into `work/checks/<topic>`.

### Task 6: Versijas

**Files:** `src/shared/api.ts` (`VersionRow.kind` + `"output"`), `src/shared/versions-view.ts`, `src/core/versions.ts`, `src/main/handlers/compare.ts` + `compare2d.ts` + `revit.ts` (`out:<sha>.<ext>` ref), i18n en. Tests: versions-view test + `test/15.2-i18n.test.ts`.

### Task 7: version, build, commit, push (project CLAUDE.md release rules), review thread before build.
