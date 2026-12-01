# MEP order of work

Read only when modelling pipes, ducts, cable trays, conduit or connections.

## Before the first write

1. `list_mep_types.cs`. Any MISSING kind you need: see "No MEP types in the model" in `SKILL.md`. A missing curve type stops the job. A missing system type does not.
2. `mep_fitting_rules.cs` on the chosen pipe or duct type. Elbows and Junctions must have a fitting before any `connect_*` call.
3. Pick the system type by its classification, printed after the name. Do not guess from the name alone.

## Pipe or duct run

1. Create each straight with `create_pipe.cs`, `create_duct.cs` (rectangular or oval) or `create_round_duct.cs`. Ends of a corner meet at one point.
2. Pilot `connect_elbow.cs` on the first corner. It needs an angle of about 2 to 95 degrees between the runs.
3. Branch: `break_curve.cs` on the main at the branch point, then `connect_tee.cs` with both main pieces and the branch.
4. Size change in line: `connect_inline.cs`.
5. Verify with `mep_connectors.cs`: no free end except where intended. A row marked "not readable" is usually a non-end connector, not a fault.

`break_curve.cs` returns the id of the new piece. Keep it: `connect_tee.cs` needs both.

`set_system_type.cs` returns FAIL on a connected curve. Connected members most likely share the change. Tell the user the member count it reports, and set `allowSystemWide` only after they accept.

## Equipment

1. `create_point_based_element`. Family must be loaded, else `load_family.cs`.
2. `mep_connectors.cs` on the instance: connector id, position, direction.
3. `run_from_connector.cs` with an end point along the connector direction. The connector must be free. Size and system come from the connector. A fitting is added if needed.
4. If a run already ends on the connector: `connect_connectors.cs`. It reports any fitting Revit adds.

If `run_from_connector.cs` fails after creating the run, the API leaves it in place and throws. The snippet rolls that back, so nothing remains.

## Tray and conduit

`create_cable_tray.cs` and `create_conduit.cs` take no system type. Fittings come from the type, shown by `mep_fitting_rules.cs`. Routing rules apply to pipe and duct types only in these snippets. `break_curve.cs` handles pipes and ducts only. Tray and conduit connections are UNPROVEN.

## Heights

Z inputs are offsets above the snippet's level: `z1Mm`, `z2Mm`. Unequal values make a slope. Equal X and Y with unequal Z makes a riser.

Every create snippet checks both end points. Level runs also check `LevelOffset` against `z1Mm`. On a slope `LevelOffset` is documented as the start point's offset, so the snippet only prints it. Compare it with `z1Mm` by eye until this is tested.

A create FAIL prints the measured size, offset and end error. Compare them with the inputs to see which check failed. A size that differs usually means the type or segment does not offer the requested size.
