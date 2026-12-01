# MEP recipes

Read `SKILL.md` first. Each row is one chain: the read named there with the picks, then `place_chain.cs` with the strings it printed. Categories: OST_PipeCurves, OST_DuctCurves, OST_PipeFitting, OST_DuctFitting, OST_CableTray, OST_Conduit.

| Job | Reads | PICKS | LINE direction |
|---|---|---|---|
| Pipe length along the run | `list_elements` | `pick_refs`: `(pipe,"-"),(pipe,"+")`, the end caps, `DIR` along the pipe | along the pipe, offset to one side |
| Run across a fitting | `list_elements`, `list_family_refs` on the fitting | `pick_refs`: end cap of each pipe and `(fit,"Center (Front/Back)")`. Strings go in chain order. Unproven | along the run |
| Centreline spacing: pipe, duct, tray, conduit | `list_elements` | No read: `place_mep_chain.cs` with `IDS` in order. Not `place_chain.cs`, see below | across the runs |
| Run centre to grid | `list_elements` | No read: `place_mep_chain.cs` with the run and grid in `IDS` | across the run |
| Rectangular duct sides | `list_elements` | `pick_refs`: `(duct,"+"),(duct,"-")` | across the duct |
| Fitting centre | `list_family_refs` | `pick_refs` with the plane name first, then `pick_mep_refs` with `origin` | along the run |

## How references work here

- **Do not send MEP centre references through strings.** Horizun recorded two pipe centreline references, parsed and valid, refused by `NewDimension` with "Invalid number of references" on Revit 2025 (`DimensionReferenceRules.cs:444-451`), and its docs widen that to 2024-2027. Held directly on Revit 2026.1, the `curve` reference (the kind Horizun tested) and `new Reference(element)` both gave exact values here. The version and the string are both possible causes, and neither was isolated. `place_mep_chain.cs` uses `new Reference(element)`, held directly.
- **The run must be drawn in the view.** Check it first: a run above the view range's top has no `curve`, prints NO REFERENCE, and its dimension fails the hidden check even when the value is right. Live: pipe at 2000 mm with top of range 1800. Geometry held only a Solid until the pipe moved to 1000 mm.
- Bad, live on Revit 2026.1: `GetEndPointReference` of the geometry curve. The reference exists, then `NewDimension` throws "The references are not geometric references", held directly or through a string. So there are no end picks. Use the end caps with `+` and `-`. Thread 9134853 reports otherwise for its own case.
- Bad: `LocationCurve.Curve.GetEndPointReference` returns null. `Line.CreateBound` from location points gives "Invalid Number of references".
- Connectors cannot give a Reference. Use `Connector.Origin` only as a point for arithmetic.
- `create_dimensions` validates nothing and cannot request a face or curve reference. Do not use it for runs.
- Fitting plane names vary by family and possibly language. Try the names `list_family_refs.cs` prints, in this order: `Center (Left/Right)`, `Center (Front/Back)`, `Centerline`, `Center`. Then `origin`.
- Pipe end caps measure pipe ends, not fitting centres.
- An `origin` dimension worked on orthogonal conduit fittings in one report, and went unstable on mechanical equipment in another. Prefer a family plane.
- Elbows not on one axis gave no visible dimension in one report.
- Insulation: element references gave a wrong offset in one report. Never use `:9:LINEAR` or `:17:LINEAR` magic indices without reading them from a hand-made dimension first.
- Linked models: unproven, see the table below. Duct to linked wall worked once in Dynamo, linked pipes did not.

## Learning a run type

When a technique fails, ask for one hand-made dimension on that run, then:

1. `read_dim_refs.cs` prints what Revit really referenced.
2. Reuse the printed string once in `place_chain.cs`.
3. If it validates, write the technique into the Status here.

## PROVEN LIVE

Revit 2026.1, 2026-10-30, plan view, straight level runs, exact expected values.

| Technique | Result |
|---|---|
| Centre spacing, `datum` and `curve`, both | Pipe 600 mm. Rectangular duct, round duct, cable tray and conduit 1000 mm |
| Pipe length, end caps with `-` and `+` | 6000 mm, valid and shown. Placed through the string route |

## UNPROVEN

| Technique | Rests on | First test |
|---|---|---|
| `place_mep_chain.cs` | Same call as the rolled-back live test, but this file has not run. Revit 2025 and other versions untested | One spacing chain per kind, on a throwaway project |
| `datum` and `curve` through strings | Horizun measured a refusal on Revit 2025. Never tested here | One spacing chain through `place_chain.cs`, on a throwaway project. A pass changes nothing: keep `place_mep_chain.cs` |
| Spacing in a section | Plan only so far. pyMEP's script tries this, but its proof comment refers to a plan-only spot elevation tool, and it can pass with a non-curve reference | One pipe crossing a section |
| Duct sides with `+` and `-` | Genius Loci uses `face.Reference`. The accepted forum answer used an edge end point on the top face | One rectangular duct in plan, value must equal the duct width. If invalid, read a hand-made dimension |
| Vertical risers in plan | End references gave no dimension, 8733846, unresolved | Hand-made riser to wall dimension, then `read_dim_refs.cs` |
| Sloped runs | Reverted to horizontal when moved, 77221, unresolved | One sloped pipe with end caps in plan and in a section. Compare with true and projected length |
| Pipe centreline to wall | Not solved in any source. `LocationCurve` reference failed, 11920842 | A hand-made one with `read_dim_refs.cs` first. Then, as a deliberate string test like the row above, `pick_refs`: `(pipe,"datum"),(wall,"+")`, on a throwaway project. `place_mep_chain.cs` cannot do this: it has no face reference |
| Fitting family planes | Recipes rest on `GetReferenceByName`, plane names not confirmed on any MEP family | One elbow: `list_family_refs.cs`, then one chain |
| Fitting `origin` | Undocumented string, Genius Loci, thread 77221 | One elbow on an orthogonal run |
| Linked references | One Dynamo report, no snippet builds them | Hand-made dimension to a linked wall, then `read_dim_refs.cs` for the `linked` id and string. Reuse that string once in `place_chain.cs` |
| MagiCAD families | No source | `list_family_refs.cs` on one instance of each family used |
| Sleeves | No source | Do not attempt until a hand-made example exists |

## KCD BP observed

Observed on KCD BP MEP exports, none of it live-proven in Revit. **The issued KCD MEP sheets are almost undimensioned**
(per-series counts: `kcd-conventions.md` section 1). The recipes above are for a user who asks: on KCD, say what the
project does and ask before any MEP chain. Heights on MEP sheets are spot elevations or text, not dimensions: section 5 there.

| Recipe above | KCD practice | Evidence |
|---|---|---|
| Pipe length along the run | Only on UKT and LKT profiles, node to node in the last band row: metres, 2 decimals, suffix ` m` (`10.64 m`). Not on plans | UKT-LKT-F12, F16 |
| Centreline spacing | Only EL-03: one chain over the light-rail rows, about 5 m c/c. None on any pipe or duct sheet examined. UKT, LKT crossing offsets are a short chain above the bands (`AB_attalumi`, `0.36 m`) anchored at a shaft | EL-F22, UKT-LKT-F16, F17 |
| Run centre to grid | UK-7 and SM 2-AU: item to grid, single segment | AVK-K-UK-SM-F19, F20 |
| Rectangular duct sides, fitting centre | Not seen on any issued sheet. An older DWG of AVK-V-3 held six `Diagonal - 2.5mm Arial` dimensions (4842, 607.6, 1069, 1000, 3147.8, 5208), removed before issue | AVK-V-F60, AVK-V-F61 |

- Open: what the UKT length dimensions reference. The node lines are detail lines (UKT-LKT-F71, medium confidence), but that
  the dimensions attach to them is a guess. Ask for one hand-made example and run `read_dim_refs.cs`.
