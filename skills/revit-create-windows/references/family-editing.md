# Tested family-editing patterns

These patterns were exercised through Revit 2026 MCP on an Aluprof MB-86US family. They are approaches to adapt after inspecting the current family, not a fixed-ID migration script. Other families can have different profile offsets, depth directions, host cuts, and nested detail associations.

## Add a fixed top section while preserving overall size

The original family may use its `Head` plane for everything: sash height, glazing offsets, void top, and installation/insulation top. Shortening that plane without separating its responsibilities shortens the host opening too.

1. Create an **overall head** at the original head elevation. Regenerate before using its reference.
2. Reassign the original overall height dimension to a new lower-height parameter initially equal to the old height. Add a sill-to-overall-head dimension labeled with the original `Height` parameter.
3. Reconnect the overall opening and installation/insulation top constraints to the new overall head, preserving their offset dimensions. Leave lower sash/glass constraints attached to the old head.
4. Add a configurable top-height parameter and set `Lower section height = Height - Top section height`. Update nested vertical detail components formerly associated with `Height` to the lower-height parameter when they describe the lower assembly.
5. Add the fixed upper frame and one fixed glass extrusion. Constrain outer frame edges to left, right, lower head, and overall head; constrain the inner frame loop and glass to glazing inset planes.
6. Associate existing frame/glazing materials, subcategories, and depth parameters. Update the glazing area for the shortened lower panes and new upper pane.

Frame and glazing insets must come from the current profile. In the tested family, the fixed glazing inset was 48 mm and active-sash glazing inset was 67 mm. These are manufacturer-family values, not defaults for all windows.

### Reconnecting sketch-owned alignments

Deleting a sketch-owned alignment with `OwnerViewId == InvalidElementId` can raise `ElementId cannot be deleted`. In the tested family, setting the old alignment's `IsLocked = false`, then creating a new alignment against an already coincident overall-head plane, succeeded. Ordinary labeled offset dimensions were recreated with the new plane reference and their original label.

Use this only after inspecting the relevant constraint, and verify commit and flex behavior. Do not unlock unrelated constraints. If the pattern fails on another family, roll back and choose a supported sketch-edit or assembly-rebuild approach.

## Convert two lower panes to one full-width opening sash

Retain the opening sash's glass, frame/profile sweeps, handle, and symbolic graphics when they can be driven across the full width. Remove the obsolete lower fixed glass/frame and the central structural mullion; inspect dependent elements before deletion so the upper section and retained sash survive.

Drive the opening sash's path endpoint to the outer right reference. Do not assume its nominal width parameter equals its actual path span. Inspect the path and offsets first.

In the tested Aluprof family, the U-shaped frame path extended **42.1 mm beyond** the active-sash width parameter. The formula `Width of the active window sash = Width - 42.1 mm` brought that endpoint to the outer right reference. This number is valid only for that inspected profile structure.

The retained outer frame sweep had only three sides; the deleted mullion supplied the fourth. Add the missing right jamb with matching profile/depth/material, constrained to the sill, lower head, right outer edge, and right glazing inset. A simple rectangular jamb was sufficient for the requested level of detail in this session; preserve/rebuild the actual manufacturer profile when detailed sections are required.

Verify that the handle follows the new sash edge, remaining opening symbols describe the whole lower sash, and any retained nested details use the correct width/height. Update obsolete fixed-width and glazing-area formulas to describe the upper fixed pane.

## One fixed upper pane with an exterior horizontal strip

Keep the upper glass as **one continuous extrusion**. Create a shallow separate strip in the frame material, on the exterior side of the glass/frame. Do not cut the pane at the strip, and do not create a structural full-depth horizontal mullion there.

- Identify exterior/interior from the family references and handle position; do not assume a universal positive-Y exterior.
- Add a strip-center plane positioned by a drop from the overall head, then top/bottom planes offset by half its visible height.
- Label the drop dimension with a configurable length parameter. Lock the top/bottom offsets or drive them with thickness parameters.
- Constrain the strip's left/right edges to the appropriate glazing or frame edges and top/bottom edges to its planes.
- Anchor its sketch to an exterior-depth reference and extrude outward by a shallow projection.
- A strip on both faces is a separate request; do not add an interior strip automatically.

The session example used 1450 x 1750 mm overall, 450 mm lower opening section, 1300 mm upper fixed section, and a 30 mm-high strip projecting 15 mm outward, centered 400 mm below the top. These are an example inferred from that photo, not universal dimensions.

## Geometry helpers for MCP C# snippets

Use these inside a `send_code_to_revit` method body with `d` explicitly resolved to the intended family and `view` set to a suitable family elevation. They do not start or commit transactions. All arguments are in internal feet.

```csharp
CurveArray RectangleXZ(double x0, double x1, double z0, double z1, double y)
{
    var points = new[] {
        new XYZ(x0, y, z0), new XYZ(x1, y, z0),
        new XYZ(x1, y, z1), new XYZ(x0, y, z1)
    };
    var curves = new CurveArray();
    for (int i = 0; i < 4; i++)
        curves.Append(Line.CreateBound(points[i], points[(i + 1) % 4]));
    return curves;
}

// Only for an XZ sketch parallel to the elevation and already aligned planes.
void AlignRectangle(CurveArray curves, ReferencePlane left,
    ReferencePlane right, ReferencePlane bottom, ReferencePlane top)
{
    d.Regenerate();
    foreach (Curve curve in curves)
    {
        XYZ a = curve.GetEndPoint(0), b = curve.GetEndPoint(1);
        ReferencePlane plane;
        if (Math.Abs(a.Z - b.Z) < 1e-6)
            plane = Math.Abs(a.Z - bottom.BubbleEnd.Z)
                < Math.Abs(a.Z - top.BubbleEnd.Z) ? bottom : top;
        else
            plane = Math.Abs(a.X - left.BubbleEnd.X)
                < Math.Abs(a.X - right.BubbleEnd.X) ? left : right;
        d.FamilyCreate.NewAlignment(view, plane.GetReference(), curve.Reference);
    }
}
```

`Sketch.Profile` can reorder or reverse input loops. Select an inner/outer loop by its bounds if there is ambiguity, then match each edge geometrically; do not rely on the input order surviving.

For reference-hosted extrusion depth:

```csharp
var sketchPlane = SketchPlane.Create(d, depthReference.GetReference());
double normalY = sketchPlane.GetPlane().Normal.Y;
if (Math.Abs(normalY) < 0.999999)
    throw new InvalidOperationException("Expected an XZ sketch plane");
double extrusionEnd = desiredDeltaY / normalY;
```

The hosted sketch plane in the tested frame faced negative Y although its source reference plane reported positive Y. Setting the extrusion sign from the created sketch plane corrected the frame depth. Confirm its bounding box afterward; if associating an extrusion limit with a family parameter, use a matching signed formula and verify both start and end limits.

## Creating a family from a template

Choose a window template with the requested wall/face/unhosted behavior. Keep template host references and opening behavior; inspect the template rather than copying element IDs from another family. Define reference planes and type/instance parameters before geometry, then create frame loops, separate glazing solids per actual pane, sash frames for opening sections, and opening/handle graphics as requested. Verify a hosted instance when project loading/placement is part of the task.
