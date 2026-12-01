# BD427 Liepāja, Atmodas 9 — accepted facade detail data (2026-11-06)

Model: Revit 2026.1, `BD427-2`. Levels: 1. STĀVS 0, 2. STĀVS 4700, 3. STĀVS 9350. Walls are per storey
(L1 walls 0→4700, L2 walls 4700→9350, annex walls 4400 high). North = +Y (grid H), south = grid A (y≈0),
west = x≈0 (street, bay), east annex x 19.6–28.2 m. Phase Existing. Material `1000_Apmetums, apdare` 6633115.
Main roof 7590148 (Boris): base L3 −300 (9050), 300 thick, eave 600 out, eave underside at the edge 8787.
His roof outline treats the west bay as a sharp rectangle x 0, y 4308–11300.

Families: `C:\Users\B30.PROJECT\Downloads\BD427_families\` (all saved, latest versions).

## Profiles (proj, z) mm — x out of the wall, y up from the profile origin

| Profile family | Points | Sweep type, offset from wall base |
|---|---|---|
| BD427 P - Cokols | 0,-500;60,-500;60,40;30,70;30,100;0,100 | BD427 - Cokols, 0 (L1 walls) |
| BD427 P - Cokola josla | 0,100;30,100;30,740;60,740;110,790;110,900;0,900 | BD427 - Cokola josla, 0 (L1 main block) |
| BD427 P - Starpstavu dzega | 0,0;60,0;60,40;140,120;140,180;40,180;40,600;90,600;90,700;0,700 | BD427 - Starpstavu dzega, 200 (L2) |
| BD427 P - Galvena dzega (v2, under the roof eave) | 0,0;600,0;600,330;640,345;665,320;680,270;680,-30;660,-60;640,-87;150,-87;150,-537;110,-567;100,-607;40,-637;40,-887;70,-907;70,-927;0,-927 | BD427 - Galvena dzega, 4087 (L2) → 7860..9132 |
| BD427 P - Piebuves dzega | 0,0;220,0;220,-80;150,-150;60,-200;60,-350;0,-350 | BD427 - Piebuves dzega, 4400 (annex) |

Run / corner / ring families use the same profiles with z measured from the instance level:
belt `0,4900..` style is L1-based in the corner family (plinth/band rel L1, belt 4900–5600, cornice 7860–9132) and
L2-based in the run family (belt 200–900, cornice 3160–4432).

## Wall sweeps (wall ids)

- Cokols (0): 7565885 7565883 7565884 7565869 7565870 7565871 7565882 7584229 7584227 7565881 7565880 7565879
  7565878 7565958 7565873 7565872 7565874 7565875 7585840 7585951
- Cokola josla (0): 7565885 7565883 7565884 7565869 7565870 7565871 7565882 7584229 7565881 7565880 7565879
  7565878 7565958 7585840 7585951 (7584227 refuses)
- Starpstavu dzega (200): 7566700 7566701 7566704 7566703 7566702 7566706 7566707 7566708 7566709 7566711
  7566712 7566713 7566714 7566748 7584234 7584231 7584233 (7584232 refuses)
- Galvena dzega (4087): 7566700 7566701 7566702 7566703 7566704 7566706 7566707 7566708 7566709 7566711
  7566713 7566714 (NOT the bay walls: the bay cornice follows the roof rectangle as run pieces)
- Piebuves dzega (4400): 7565873 7565872 7565874 7565875

## Profile-run pieces (`BD427 - Profila posms`, flags Cokols/Cokola josla/Starpstavu dzega/Galvena dzega)

| Level | start → end (mm) | flags | why |
|---|---|---|---|
| L2 | 19643,20214 → 12477,20214 | 0010 | north face of east wing (wall 7566705 runs through rooms) |
| L2 | 19643,20214 → 12477,20214 | 0001 | same, cornice |
| L1 | 752,4321 → 1150,4321 | 1100 | south bay recess return (end of wall 7565945) |
| L1 | 752,4699 → 752,4321 | 1100 | south bay recess end face |
| L1 | 930,11312 → 930,11173 | 1100 | thin pier wall 7585337 face |
| L1 | 1030,11312 → 930,11312 | 1100 | thin pier north end |
| L1 | 1030,20215 → 1030,19515 | 1100 | grid G gap (end of wall 7565940) |
| L2 | 929,11300 → 929,11083 | 0010 | thin pier 7586334 face |
| L2 | 1029,11300 → 929,11300 | 0010 | thin pier north end |
| L1 | 245,10540 → 0,10540 | 1000 / 0100 (two pieces) | bay north end face |
| L2 | 245,10540 → 0,10540 | 0010 | bay north end face |
| L1 | 0,5163 → 246,5163 | 1000 / 0100 (two pieces) | bay south end face |
| L2 | 0,5163 → 246,5163 | 0010 | bay south end face |
| L1 | 1179,20215 → 1030,20215 | 1100 | grid G step face |
| L2 | 1179,20214 → 1029,20214 | 0011 | grid G step face |
| L2 | 0,11300 → 0,4308 | 0001 | bay cornice front (roof rectangle) |
| L2 | 1029,11300 → 0,11300 | 0001 | bay cornice north return |
| L2 | 0,4308 → 1150,4308 | 0001 | bay cornice south return |

## Corner mitre blocks (`BD427 - Profila sturis`, 2 mm legs; level L1, elevation 0; normals nA, nB)

| x,y | nA | nB | flags |
|---|---|---|---|
| 19643,20214 | 1,0 | 0,1 | 0011 |
| 0,10540 | -1,0 | 0,1 | 1110 |
| 0,5163 | -1,0 | 0,-1 | 1110 |
| 930,11312 | -1,0 | 0,1 | 1100 |
| 929,11300 | -1,0 | 0,1 | 0010 |
| 752,4321 | -1,0 | 0,-1 | 1100 |
| 1030,20215 | -1,0 | 0,1 | 1100 |
| 1029,20214 | -1,0 | 0,1 | 0011 |
| 0,11300 | -1,0 | 0,1 | 0001 |
| 0,4308 | -1,0 | 0,-1 | 0001 |

Bay north column ring `BD427 - Kolonnas joslas Z` (plinth, band, belt revolves, no cornice): at 746,10582, L1,
no rotation. Column arc walls: 7584227 (L1, r294), 7584232 (L2) centre 746,10582; outer radius 501; 60°–195°.

## Console rows (`BD427 - Dzegas konsoles`, Solis 750, level L2, offset −430 → consoles 8250–8700)

1150,0→12446,0 · 12446,0→12446,1349 · 12896,1799→19643,1799 · 19643,1799→19643,20214 ·
19643,20214→12927,20214 · 12477,20664→12477,24394 · 12477,24394→9077,24394 · 8627,24593→1179,24593 ·
1179,24593→1179,20664 · 1029,20214→1029,11750 · 0,11300→0,4308 · 1150,3858→1150,0

## Quoins (quoin=true in fRot; elevation 900 from the level)

- `BD427 - Stura rustika` L1 (zone 4000, 12 courses): 1150,0 [0,-1 | -1,0] · 12446,1 [0,-1 | 1,0] ·
  19643,1799 [0,-1 | 1,0] · 19773,20215 [1,0 | 0,1] · 1179,24715 [0,1 | -1,0]
- `BD427 - Stura rustika` L2 (zone 2260, 8 courses): 1150,0 [0,-1 | -1,0] · 12446,0 [0,-1 | 1,0] ·
  19643,1799 [0,-1 | 1,0] · 19643,20214 [1,0 | 0,1] · 12477,24394 [1,0 | 0,1] · 1179,24593 [0,1 | -1,0]
- `BD427 - Pilastra rustika` (A legs 900/600, B 150): L1 1030,20215 [-1,0 | 0,1] zone 4000/12;
  L2 1029,20214 [-1,0 | 0,1] zone 2260/8
- `BD427 - Pilastra rustika 600` (A 600/450, B 150): L1 12479,24516 [0,1 | 1,0] zone 4000/12 (next to the wide
  window 7571073 and the veranda)

## Window surrounds (`BD427 - Loga apmale`, flags Apmale/Frontons/Frontons plats/Palodze)

- 1100 (architrave + frieze + pediment, main block ground floor): 7571083 7571052 7571054 7571056 7571058
  7571059 7571068 7571070 7571085 7604925 7581947
- 1010 (wide pediment, 2000 window, pediment hw 1150 flush): 7571073
- 1000 (architrave only: bay side lights + all 2nd floor): 7581945 7581949 7581817 7581818 7581831 7581833
  7581834 7581842 7581846 7581848 7581849 7581850 7581851 7581854 7581858 7581860 7581861 7581954 7581955 7581956
- 1001 (architrave + sill, plastered annex): 7571063 7571065 7571075 7571076 7571077
- 0001 (sill only, brick annex east): 7571090 7571093
- skipped: veranda glass units 7662892 7662951, all doors

## Tower ("Skatu tornis", 2026-11-06, accepted families in the same folder)

Tower walls (L3, base 9050, top 13850): 7566760 W (face x 8104), 7566771 E (x 12301), 7566774 S (y 19594),
7566785 N (y 24392). Flat roof 7589927 13850–14150, no overhang. Main roof reaches the tower faces at ~9360 (N, E)
up to ~11000 (S/W near the SW corner) — measured with SolidCurveIntersection on roof 7590148.

- Calibrated 2026-11-06 from the KL photo EF_2 with the tower as scale bar (7.30 mm/px horizontal, 8.62 mm/px vertical; tilt factor 0.85). KL room heights: 4.40 / 4.35 / tower 4.50 m.
- Sweeps: `BD427 - Tornja josla` (profile 0,0;40,0;40,30;90,80;130,120;130,200;150,215;150,250;0,250) offset
  1000 from L3 → 10350–10600; `BD427 - Tornja dzega` v2 (0,350;450,350;450,290;430,270;430,-20;410,-60;130,-60;130,-460;100,-480;90,-520;40,-540;40,-880;60,-900;60,-940;0,-940) offset 4500 → 12910–14200. Old v1:
  130,-130;100,-150;90,-190;40,-210;40,-560;60,-575;60,-600;0,-600) offset 4500 → 13250–14200 (crown 50 above roof).
- Modillions: `BD427 - Tornja konsoles` (Solis 450, nested shared `BD427 - Konsole maza` v2 290 deep x 400 tall x 200 wide, row offset −210 → 13390–13790; v1 was 250 x 280,
  fascia 130, topZ 4650 → 13720–14000), 4 rows L3 offset 0, corner to corner:
  8104,19594→12301,19594 · 12301,19594→12301,24392 · 12301,24392→8104,24392 · 8104,24392→8104,19594 (38 pcs).
- Quoins: `BD427 - Stura rustika` quoin=true, L3 elevation 1250, zone 2310, 7 courses (to the frieze 12910), corners
  8104,19594 [0,-1|-1,0] · 12301,19594 [0,-1|1,0] · 12301,24392 [1,0|0,1] · 8104,24392 [0,1|-1,0].
- Windows (added, Boris's `Logs - 4 rūtis, 1 verama` b=1200x2000 7606601): one centred per wall, sill 1250 from
  L3, facing into room 003-1: 7688577 N, 7688580 E, 7688582 S, 7688584 W. Surrounds "1000".
- Parapet: `BD427 - Tornja stabs` piers 900 sq, 1350 high (plinth 150 + 2-step cap; v1 was 1050), quoin=true at the 4 corners,
  L3 elevation 4800 (on the roof, 14150). Railings: type `BD427 - Tornja margas` (dup of Matāla margas, top rail
  800), level JUMTS PLĀNS, 60 mm inside the faces between piers. The glazed roof hatch (JUMTA LŪKA) is Boris's.
- Elevation FASĀDE F-A crop top 14984 cuts the piers (view setting, not changed).
