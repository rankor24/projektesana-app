# Rebuild all BD427 facade detail from the saved families

Data: `bd427-facade-data.md`. One snippet per call, never two Revit calls in parallel. After each stage: export
images, look, then **save the model** (Boris asked for it after losing a day of work).

## 0. Session setup (transactionMode none, in this order)

`revit-api/snippets/guard_on.cs` → `reg_load_options.cs` → `reg_common.cs` → `reg_common_family.cs` →
`reg_common_family2.cs` → `reg_sweep_side.cs` → `reg_sweep_helper.cs` → `reg_run_helper.cs` →
`reg_rot_helper.cs` → `reg_surround_line.cs` → `reg_surround_helper.cs`.
First check the model: are any `BD427 -` families or sweeps already in it? Do not duplicate.

## 1. Load families (`load_family_file.cs`, one per call)

Profiles: `BD427 P - Cokols`, `BD427 P - Cokola josla`, `BD427 P - Starpstavu dzega`, `BD427 P - Galvena dzega`,
`BD427 P - Piebuves dzega`. Then `BD427 - Profila posms`, `BD427 - Profila sturis`, `BD427 - Kolonnas joslas Z`,
`BD427 - Stura rustika`, `BD427 - Pilastra rustika`, `BD427 - Pilastra rustika 600`, `BD427 - Dzegas konsoles`,
**then** `BD427 - Konsole` (the shared nested console; reloading it after the host replaces the old nested copy
and sets its material), `BD427 - Loga apmale`, then `BD427 - Frontons` and `BD427 - Frontons plats` (shared).

## 2. Sweep types (`make_sweep_type.cs` x5) and sweeps (`place_sweeps.cs`, up to 8 walls per call)

Use the wall lists and offsets in the data file. FAIL on a wall listed as "refuses" is expected.

## 3. Run pieces (`fRun` via a runner call), corner blocks and ring (`fRot`, quoin=false)

Runner call body: `var f = (Func<string,double,double,double,double,string,string,double,string>)` from
AppDomain "fRun"; call `f("BD427 - Profila posms", x1, y1, x2, y2, "2. STĀVS", "0001", 0)` for up to 6 rows.
Corner rows: `fRot("BD427 - Profila sturis", new double[]{x,y,nAx,nAy,nBx,nBy}, "1. STĀVS", 0, flags, false)`.
Ring: `fRot("BD427 - Kolonnas joslas Z", {746,10582,0,-1,1,0}, "1. STĀVS", 0, "", false)`.
Check: export elevations; 3D close-ups of the bay north/south corners, NE corner over the annex, grid G step.
**Save.**

## 4. Consoles (`place_console_run.cs` x12), quoins (`fRot` quoin=true + `set_instance_params.cs`)

Quoins are created with family defaults (zone 4000, 12 courses): set L2 ones to 2260 / 8.
Check every quoin leg against windows (data file notes the 600 pier). **Save.**

## 5. Surrounds (`fApm` runner, up to 8 windows per call)

Pilot 7571083 first and look at it (`shot_3d.cs` + `shot_export.cs`, box around x 1500..6000, y −1500..1500).

## 6. Final verification

Elevations (`export_elevations.cs`), 3D: SE eave corner like the KL photo (box 14500,−1500,3500 → 21500,6000,10500,
look −0.9,1,0.12), bay top north (box −1500,8500,7000 → 3000,13000,10500, look 1,−0.6,0.2), SW overview
(box −2000,−2000,−800 → 21000,26000,15000, look 1,1.2,−0.35). Delete view `MCP_tmp_fac`. **Save.**
Count (accepted, saved 2026-11-06): 68 sweeps, 20 run pieces, 10 corner blocks, 1 ring, 12 console rows
(104 consoles), 14 quoins, 39 surrounds.

## Lesson from 2026-11-06

The "lost" model was a partial save: everything up to the first cornice attempt was there, including Boris's
−660 test offsets. Always read the state first (family counts, cornice sweep z range, run offsets, console z,
L2 quoin zone) and redo only the difference. That rebuild took ~25 calls instead of ~150.
