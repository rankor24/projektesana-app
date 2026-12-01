# Source evidence and limits

Title: 3D views for door sections. UUID: fd1f8ea7-19f8-44a1-85f0-e29917672e25. User identified cloud session at 12:48, C--Users-BD30, 30 replies. Exact UUID/title were found in local backup under a different encoded project folder; cloud service was not independently queried.

Transcript: C:\Users\B30.PROJECT\.claude_bak\projects\C--Users-B30-PROJECT\fd1f8ea7-19f8-44a1-85f0-e29917672e25.jsonl
Title metadata: adjacent fd1f8ea7-19f8-44a1-85f0-e29917672e25\custom-title.json.
Read 2026-11-12; recorded tool timestamps 2026-11-11. Physical JSONL line numbers below refer to this backup, which contains replay/API records.

## Verified record

- Initial survey DUN8_M3_UR_00001_01: 238 native doors, no Revit links, unique filled Marks (lines 51-60). Per-door section-box views were created in small batches, separately from geometry corrections.
- User requested D-22 through D-32 (line 300); seven existed (survey 310-320).
- Inward planes and cloud-to-model transform were tested live (366-419). Transformed ranges matched query regions, raw coordinates did not.
- Two rays agreed on each model head (468-469). Scan samples came from DUN8-1.rcp and Samazināts.rcs; DUN8-2.rcp returned zero (441-442, 498-499, 515-522).
- User chose grouped targets (566), then asked to apply and review remaining doors (591). Later requests ended in ECONNRESET/retries (622-691). No subsequent height-write/readback is evidenced. Do not claim corrections completed or all 238 doors measured. Reconcile live state before continuation.

## Recorded results (mm)

All heights relative to insertion datum, coincident with level and zero sill for these doors. Summary columns reproduce the rounded session report, not new calculations.

| Mark | Model opening | DUN8-1 peak/edge | Samazināts peak/edge | Summary peak/edge | User target |
|---|---:|---:|---:|---:|---|
| D-22 | 2210 | 2191/2175 | 2181/2165 | 2186/2170 | stay |
| D-24 | 2087 | 2184/2175 | 2176/2165 | 2180/2170 | 2180 |
| D-25 | 2087 | 2202/2190 | 2192/2180 | 2197/2185 | 2180 |
| D-26 | 2087 | 2243/2215 | 2228/2205 | 2235/2210 | 2180 |
| D-27 | 2087 | 2115/2095 | 2107/2085 | 2111/2090 | unspecified; keep pending |
| D-30 | 2087 | 2074/2050 | 2063/2045 | 2069/2048 | stay |
| D-32 | 2087 | 2160/2150 | 2153/2145 | 2156/2148 | 2180 |

User wrote “so we dont make literally all sizes, we make each 100mm” alongside explicit 2180 decisions (566). Preserve grouping intent and explicit targets; do not mechanically round 2180 to 2200.

## Proposed correction, not completed

Parameter survey (572-573): D-24/D-25 original type shared by 100 doors; D-26/D-27/D-30 type by 48; D-32 type by 17; D-22 type by 4. Proposal: three new types with names containing widths 984, 884, 784, assigning only D-24, D-25, D-26, D-32. D-32 parameter width was 800 despite type-name width 784: names are not geometry.

Proposed Height/Rough Height=2180, leaf=2133 preserved a 47 mm offset in the affected plain-door types. D-22's different Family had Height=2200, Rough Height=2210, leaf=2150. Offsets vary and the proposed write was not verified.

Assistant lacked visual cloud inspection and reported 8-15 mm cloud disagreement. Thin-wall doors (120-150 mm) could include frame/trim; D-26 independent check was requested but no result recorded. The proposal called B:\ read-only; current permissions were not checked here. No save of height corrections is evidenced.
