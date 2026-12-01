# Latvian regulations that set model values (LBN / MK)

Retrieved from likumi.lv on 2026-11-02; full table in `ANALIZE\10_Normativie_noteikumi_modelesanai.md`.
Status: **V** = I checked the number against the fetched source text (clause given); **S** = from a summary, not re-checked,
confirm before using as a hard limit; **✗** = unresolved. Values are paraphrased; read the official text before issuing drawings.
The project TS can be stricter and then wins.

**Repealed norm:** LBN 208-15 lost force on 01.11.2021. Use **LBN 200-21** (MK Nr. 693, 19.10.2021; also replaced LBN 211-15).
Accessibility rules are inside LBN 200-21. LBN 201-15 = MK Nr. 333/2015 (amended to MK 724 of 09.12.2025). LBN 202-18 = MK 545/2018.

## 1. Thermal envelope, LBN 002-19 Table 3 (V), U in W/m²K
| Construction | Residential | Non-residential | Production |
|---|---|---|---|
| Floor and walls on ground | 0.20 | **0.25** | 0.35 |
| Floor over unheated basement / vented void | 0.30 | **0.35** | 0.40 |
| External walls | 0.23 | **0.25** | 0.30 |
| Roofs and slabs against outdoor air | 0.20 | **0.23** | 0.25 |
| External doors and gates | 1.80 | **2.00** | 2.20 |
| Windows and balcony doors | 1.10 | **1.10** | 1.30 |
| Linear thermal bridge ψ (W/mK) | 0.20 | **0.20** | 0.35 |
KCD and UCAK are non-residential (middle column); a dormitory part may fall under the first. The TS asked stricter values for KCD
(gates < 1.4, doors < 1.3, windows < 0.7). Model consequence: layer build-ups give calculated U ≤ the column; put it in the U parameter.
S: air permeability q50 (cl. 21–22), vapour rule sd(warm) ≥ 5·sd(cold) (cl. 25).

## 2. Fire, LBN 201-15
| Rule | Value | Clause | Status |
|---|---|---|---|
| Escape corridor clear width | ≥ 1.20 m; 1.00 m ≤ 50 people; 0.70 m ≤ 5 | 143–144 | V |
| Escape stair flight | ≥ 1.40 m if > 250 users; ≥ 1.20 m if > 5; ≥ 0.70 m ≤ 5 | 120 | V |
| Escape stair geometry | slope ≤ 1:1, tread ≥ 250 mm, riser ≤ 220 mm | 124–125 | V |
| Escape door clear | ≥ 0.9 × 2.0 m | 149 | V |
| Distance to exit / between exits | type V (fire service) 45 / 90 m; type VII (garage) 90 / 180 m; +50 % with extinguishing + alarm + smoke removal | Table 6 | V |
| Occupant load, type V | 10 m² per user | Table 6 | V |
| Structural resistance R/REI by degree | degrees U1a…U3 | Table 1 | **✗ column ↔ degree mapping garbled; read the official table for the degree in the UPP** |
| Compartment area, fire wall height, reaction to fire, smoke vents, separation distance | see file 10 | various | S |
| Garage clear height / gate size | no normative rule found: TS/user requirement only | — | confirmed absent |
Model: corridors ≥ 1 200 between finished faces, escape doors ≥ 900 clear (a 1 050 rough opening gives 950), add compartment and
use-type parameters to rooms, fire classes `18`/`28` come from the UPP (largest data gap in both projects).

## 3. General building requirements, LBN 200-21
| Rule | Value | Point | Status |
|---|---|---|---|
| Room clear height | offices/classrooms/public 2.7 m; residential and guest bedrooms 2.5; corridors, WC, auxiliary 2.2; technical 1.8; production 2.5 | 7.1–7.7 | V |
| Door in a public room | clear ≥ 0.9 m | 71 | V |
| Corridor for persons with disabilities | ≥ 1.5 m | 43 | V |
| Ramp | width ≥ 1.0 m; cross slope ≤ 1:30; slope 1:10 (rise ≤ 0.15), 1:12 (≤ 0.3), 1:15 (≤ 0.5), 1:20 (> 0.5); handrails 0.70/1.10 m; landings ≥ 1.2 m | 44–49 | V (46 wording ambiguous) |
| Stairs | riser 120–180 mm; tread + 2 × riser = 600–650 mm; ≥ 3 steps; handrail ≥ 1.1 m | 61–62, 64 | V |
| Lift | required in public buildings above one storey (or an alternative usable independently); door ≥ 0.9 m | 77, 83 | V |
| Accessible WC | room ≥ 1.6 × 2.2 m; 1.5 × 1.5 m manoeuvre; Ø1.5 m turning at the door; combined unit 2.2 × 2.5 m | 118–119, 122 | V |
| Fixture counts (Annex 3) | not read | 108 | ✗ |
| Guard infill | 0.12 m max (65) vs min (70): conflict | 65, 70 | ✗ |
Cross-check seen in KCD: stairs `K-3` riser 182 and `K-4` riser 191 exceed 180; doors 850 mm fail 0.9 m if on a visitor route; no lift
seen in the 2-storey building.

## 4. Acoustics, LBN 016-15 (all S; TS asked class C)
Offices: walls 51 dB R'w / 59 L'n,w, doors 31; dwelling rooms 55/52; hotel-type rooms 53/56; sports hall to foyer 50/56.
Decide with the designer which class the duty bedrooms fall in. Annex 3 changed with MK 121/2020: confirm before use.

## 5. Documentation and ID norms
LBN 202-18 sets no numeric scales, room-explication or sheet-format rules (confirmed absent). PDF, with DWG vector copies of the
general plan, floor plans and room-group plans (from 06.01.2026) (S). LBN 501-17 Annex 2 item numbers 1–42 (S, mapping unverified).
MK Nr. 500: group III = total area > 1 000 m² (S). UCAK permit: group 3 for the new build, group 2 for the depot (TS said 3 for both).

## 6. Use in checks
Room height ≥ norm; corridor clear width; door clear width on routes; stair riser/tread/2R+G; ramp slope; lift present above one storey;
accessible WC size; U-values from layer build-ups; travel distance by use type. Put results in a text parameter ("OK"/"CHECK") by script;
Revit has no conditional check on schedules by itself.
