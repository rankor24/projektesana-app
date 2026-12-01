# UCAK modelling recipe (Krustpils iela 10, Rīga, stage MBP, LOD 200)

Source: live Revit 2026 reads on 2026-11-02 of `UCAK-AT-JB-00-M3-AR`, `…-BK`, `…-UK` (JB, `Krustspils\12.12`) and
`UCAK-AT-EB-00-M3-AR` (17.12 and 09.01), `…-UR`, `…-BK`, `…-AVK`, `…-UK` (EB). Full detail in `ANALIZE\UCAK\U02` and `U05`.
**Status: measured in the models, nothing rebuilt in a test project.** JB = stage 1, new building. EB = stage 2, reconstruction
of the existing depot. Read `general-modeling-rules.md` first. Use this recipe for short MBP-type schedules (LOD 200).

## 1. Method in one paragraph
Walls, floors and ceilings are **compound multi-layer types** whose name is the specification; finishes are layers inside
the element, so one element per wall/floor. The existing building (EB) is **rebuilt in the AR model with phases**
(`Existing` created, demolished in `New Construction`) and drawn on demolition plans with a phase filter. Coordinates come
from the **location of the internal origin**, not from marker families.

## 2. Type code table (JB and EB differ; check the model, never assume)
| Code | Meaning | Example |
|---|---|---|
| `IS-nn` | internal partition | `IS-04 - BAUROC starpsiena 200mm` (205 mm, 3 layers); `IS-05.1 - Monolītā dz/b siena - 250mm - C30/37` (1 layer) |
| `ISS-nn` | shaft wall | `ISS-01.1 Metāla karkasa šahtsiena, b=75mm` |
| `AS-n.m` | external wall, ventilated façade | `AS-1.2 - FIBO 300mm, akmens vate, ventfasāde NCS S 3560-R, b=500mm` (505 mm, 5 layers) |
| `PR-n.m` | parapet | `PR-1.3 - Mūra parapets, akmens vate, Stacbond N-8000` (657 mm) |
| `CK-01`, `CK-01.1` | plinth, visible and hidden part | 410 mm, 3 layers |
| `G-n`, `sG-n` | floors | `G-1.1 - Vinils 2.st - 4.st` (370 mm, 4 layers); `G-5` sports floor 550 mm; `sG-3 - Lifta grīda` |
| `J-n` | roofs | `J-1 Sporta zāles jumts` 252 mm; `J-2 Plakans jumts` 452 mm |
| `GR-n` | ceilings | `GR-2 - CEWOOD griesti + skaņas izolācija, b=135mm` |
| `FS-n`, `SV-n`, `FDA-n` | curtain-wall façade, glass partition, decorative façade | `FS-1 - Schueco FWS-50 S - 1200mm` |
| `L-n`, `D-n`, `SV-D-n` | windows (family `VUGD_logs`), doors | `L-2 neverams dzb, 1000x2800` |
EB adds `IS-01`, `IS-02a/b/c/d` (75/80/150 mm plasterboard systems), `IS-07` fire-rated partition, `AS-01` façade, and single-layer
existing types `esoša_ārsiena_250/300/400`, `esoša_iekšsiena_100/130/150/250`, `esošie Logi` (windows modelled as 25 mm curtain panels).
Naming rule: `<code> - <system>, <colour or fire class>, b=<mm>`. **The mm in the name can differ from the type width
(`b=500mm` is 505 mm): read the width, not the name.** Acoustic and fire data sit in the name (`Rw=62`, `REI-60`, `EI60`).
**Latin letters only:** `IS-02а` and `IS-02с` in AR EB contain Cyrillic а/с (366 walls) and break name filters. Check with `odd_type_names.cs`.
`u` prefix (`uIS-1`, `uD-1`) occurs in JB; its meaning is not documented.

## 3. Levels, coordinates
- JB levels: `ZEMES LĪMENIS −300`, `JB - 1. STĀVS 0.000` (0), `2. STĀVS 4.300`, `3. 8.200`, `4. 12.100`, `JUMTS 15.700`, `JUMTS 19.020`.
  EB levels: `PAZEMES STĀVS −4.490`, `DEPO GRĪDAS LĪMENIS −1.600`, `1.STĀVS 0.000`, `3.270`, `6.570`, `9.870`, `JUMTS 13.320`.
  The elevation is in the name; it goes stale when a level moves (BK EB has `JB-JUMTS 17.720` at 17 970).
- **BK levels are structure-based:** same names as AR but −150 mm on floors (4150/8050/11950) and −400 on the upper roof.
  Decide one rule (level = finished floor or structure top) in the BIP.
- Shared position of the internal origin (PBP = SP = internal origin): JB E 511 605.695 N 308 702.451 Z 9.489 m, rot 33.3953°;
  EB E 511 606.192 N 308 706.116 Z 11.079 m, rot 125.0897° (AR EB 09.01 and BK EB). Same origin and rotation in all models of one
  stage, or the world positions drift (AR EB 17.12 was 44 mm off BK EB; fixed in 09.01). Prove with `grid_world.cs`.
- A model with **no grids** (UK, AVK) cannot be proven by grid intersections; add at least two grids or a marker.

## 4. Views and sheets that go with the model
- Plan view range: top +2300, cut **+1200**, bottom 0, depth 0 (EB demolition plans: top +1800). Detail Fine, discipline Coordination.
- Template `00_STĀVU PLĀNI` carries 10 filters by element group (`VISAS SIENAS`, `VISI PĀRSEGUMI`, `GRĪDA - MONOL`, `KOLONNAS`,
  `MĒBELES`…), not by type-name prefix. Sections `00_GRIEZUMI`; sun study `INSOLACIJA` 1:500.
- Title block `Būvdizaina Rakstlaukums 2025`, extended A2 strip 1189 × 420 for plans; sheet params `Merogs2`, `DAĻA`.
- Sheet number `AR-<group>-<nn>`: 1 general, 2 plans, 3 sections, 4 elevations, 5 details, 6 specifications, 7 insolation and visuals.
  Running number in the client file name = position in the sorted sheet list (see `ANALIZE\UCAK\U01` §6).
- Exchange sheets live in the model: `xRef_AR-2-nn` (DWG backgrounds for MEP), `SP-AR_AVK` (task), `UPP-nn` (fire drawings),
  `AR-METS-n`. Keep them visibly apart from the issue set.
- Legends as drawing furniture: `pA- STĀVA PLĀNS` (key plan), `VP- VISPĀRĪGĀS PIEZĪMES`, `pA- DEMONTĀŽAS APZĪM`.
- Window schedule: category Windows, not itemized, fields Type Mark / Description / Count / opening W×H / Image / notes, sorted by
  Type Mark, no filter.

## 5. Existing building by phases (EB)
- Phases `Existing`, `New Construction`. Element fate = created phase > demolished phase: Existing>New Construction (demolished,
  440 walls), Existing>none (kept, 181), New Construction>none (new, 1535). Same for floors and doors.
- Demolition plan: view phase `New Construction`, phase filter **Show Demolition**, range top 1800 / cut 1200 / bottom 0 / depth 0,
  scale 1:100, legend viewport for the demolition symbols; a second plan in phase `Existing` with `Show Complete` carries tags.
  Phase filters present: Show All, Show Complete, Show Demolition, Existing Only, Complete No Overrides, Show New, Show Demo+New,
  Show Demo+New+Temp.
- Survey model (UR): 383 walls, 0 floors, 145 doors, 83 windows, 146 columns, 19 stairs, 287 generic models, same origin as AR EB.
  AR EB re-models 621 existing walls rather than reusing UR geometry (reason not documented).
- BK EB uses phases `Existing` and a custom `BK`; only new structural interventions are modelled (288 framing, 24 foundations).

## 6. Rooms, doors, windows
- 138 rooms in AR JB, 3 unplaced; rooms carry `Name`, `Number`, `01_Nosaukums`, `25_Telpas numurs`, `Ceiling Finish`; Limit Offset
  3 230 for a 2nd-floor room (finished ceiling height, not the 3.9 m storey).
- Doors: in-house `D-xx - Int.Single-Flush : Jaunas koka durvis bez loga (900x2300) WC` (38), manufacturer curtain-wall doors
  (Lehnert `SV-D-1`, 25), JELD-WEN cabinet doors 930 × 2300 (23). Windows: one family `VUGD_logs`, types `L-1…L-4`, `L-1v/L-2v`
  openable, `L-3`; roof units `VELUX_JET_Flatroof_SmokeExhaustExit`.

## 7. Measured quality problems to avoid
Links unloaded under pre-rename names and placed `<Not Shared>`; project information left as template text (UK Russian defaults,
AR date `Datums`, sheet issue date 07/28/25); project name typo `ciivilās`; UK built from a Russian ADSK template with a spare
level `Этаж 01` and no grids; sheet numbers like `AR-1-02- 1`, `AR-2- 05 - K`, `UPP - 01 (1)`; detail PDFs plotted from AutoCAD
(7 of 44 in JB); 5 visualisation sheets whose model size differs from the PDF.
Overlap measured: 206 BK column / AR wall solids (7.5 m³, mostly plinth `CK-01.1` and façade `AS-1.1`).
MEP vs AR EB walls: 266 of 1795 ducts and 464 of 2473 pipes cross a retained wall (460 pipes under Ø50; 14 + 24 crossings of the
fire-rated `IS-07`).
