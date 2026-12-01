# Architectural recipes

Read `SKILL.md` first. Each row is one chain: `pick_refs.cs` with the picks, then `place_chain.cs` with the strings it printed. Room clear dimensions: `revit-room-dimension-chains`.

| Job | View | Reads | PICKS | LINE direction |
|---|---|---|---|---|
| Wall face string | plan | `list_elements` OST_Walls | `(wall,"+")` or `(wall,"-")` per wall | across the walls |
| Wall centre or core string | plan | `list_elements`, `read_dim_refs` on a hand-made one | `(wall,"core:1")`, pilot first | across the walls |
| Opening centres | plan, elevation | `list_elements` OST_Doors, OST_Windows | `(door,"CenterLeftRight")` | along the host wall |
| Opening jambs | plan, elevation | as above, then `list_family_refs` | `(door,"Left"),(door,"Right")` | along the host wall |
| Jamb, family has no plane | plan | `list_faces` on the host wall, DIR along the wall | None: the two strings beside the opening go straight into `REFS` | along the host wall |
| Mixed exterior string | plan | the reads above | `(grid,"datum"),(wall,"+"),(door,"CenterLeftRight"),(wall,"-")` | along the facade |
| Grids | plan, section | `list_elements` OST_Grids | `(grid,"datum")` per grid | across the grids |
| Overall string | any | same list as the detail chain | first and last pick only | same, one tier further out |
| Level heights | section, elevation | `list_elements` OST_Levels | `(level,"datum")` | `0, 1` |
| Sill and head heights | section, elevation | `list_family_refs` on one window | `(level,"datum"),(window,"Bottom"),(window,"Top")` | `0, 1` |
| Floor and roof build-up | section | `list_elements` OST_Floors | `(floor,"-"),(floor,"+")` | `0, 1` |

## Rules

- `+` and `-` are relative to the chain direction: `+` is the extreme face looking along it.
- `ext` and `int` are not used because a flipped wall swaps them. `+` and `-` follow the drawing, not the wall's stored side.
- Tier spacing comes from a hand-made string. Tiers are one call each, nearest the building first.
- Before a new tier run `dims_on_elements.cs` with the chain's ids. Doors and windows: include the host wall, whose faces may carry their dimensions.
- An opening in a curved wall has no single chain direction: leave it to the user.

## UNPROVEN

| Technique | Rests on | First test |
|---|---|---|
| Wall `core:n` | KenLP and Genius Loci use 1 centre, 2 core outer, 3 core inner, 4 core centre. Swich records that fixed table as wrong on live walls (`script.py:432-434`) and measures the index per wall, cached by wall id, with temporary dimensions (`revit_io.py:717-819`) | Hand-made dimension to a core face, read the index with `read_dim_refs.cs`, then one pilot per wall type |
| `Left`, `Right` on other door and window families | Proven on one office door, where they gave the exact width. Depends on the family. In Swich they are only a second fallback, after the wall's jamb faces, because of suspected silent deletion | One window, compare with its width parameter |
| Sill and head planes on a window | No source uses family planes. IvanManimbao's script reaches sill and head through opening faces (no licence, method only, section views). Okuno's door command makes Bottom to Top door height only, with no level or sill | One window in an elevation |

## KCD BP observed

Observed on KCD BP AR exports, none of it live-proven in Revit. The recipes above stay valid: this says what the issued
sheets do. Sheet facts, stairs, specifications, facades, units: `kcd-conventions.md`. Types: `kcd-dim-types.md`.

| Recipe above | What the KCD AR sheets do | Evidence |
|---|---|---|
| Wall face string | AR-04, AR-05: inside rooms one string alternates clear span and wall thickness, `200 \| 2900 \| 150`. A `+` or `-` pick gives one face per wall, so take both faces of each wall from `list_faces` strings. Thickness text is dragged to a short leader | AR-1-F24, AR-2-F08 |
| Opening centres, jambs | One opening and wall-segment string a tier outside the wall (AR-04). A centred door is `925 \| 1050 \| 925` on the corridor wall (AR-05). Window tags sit between that string and the wall (AR-05) | AR-2-F06, AR-1-F24, AR-1-F23 |
| Mixed exterior string | AR-04, 1:100: four tiers outward: clear spans, openings, grid chain, overall `66400`. Pitch 5 mm then 4 mm on AR-04; 4.7 to 4.9 mm on AR-03 and AR-05, which show two horizontal tiers above and below | AR-2-F06, AR-2-X06, AR-1-F22 |
| Grids, overall string | Grid chain and overall repeat on the opposite side on AR-04. AR-02 and AR-03 carry only grid chains and overall | AR-2-F06, AR-2-F10, AR-1-F22 |
| Level heights | AR-07 sections and AR-08, AR-09 elevations use spot elevations `+0.000`, not a level chain. A section keeps the grid chain and overall below the ground line and local clear heights (`2700`, `2500`, `400`, `600`); an elevation keeps one overall between the outer grid bubbles. The AR-10 tower section dimensions storey heights `3050` x4, `2590` | AR-1-F26, AR-1-F27, AR-2-F21, AR-2-F17 |
| Sill and head heights | AR-09 E-A: sill levels are level marks (`+0.800`), not chained. Door heights are dimensioned on the AR-17 specification sheet | AR-1-F34 |
| Floor and roof build-up | The 1:10 build-up sheets are AutoCAD drawings: layer chain beside the build-up, overall below (`100 \| 50 \| 50 \| 150` over `300`). In Revit that would be a drafting view | AR-1-F31, AR-2-F22 |
