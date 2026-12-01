# Measurement mechanics

Learned from session fd1f8ea7-19f8-44a1-85f0-e29917672e25, native wall-hosted doors and directly linked point clouds in Revit 2026. Linked-model, curtain-panel, nested, sloped or non-wall-hosted doors need another geometry path. Use narrow read-only calls with transactionMode none. API lengths are feet; mm = 1.0 / 304.8 converts millimetres to feet.

## Sample coordinates

Let c = model-space LocationPoint, x = normalized horizontal HandOrientation, y = normalized horizontal FacingOrientation and z = XYZ.BasisZ. Validate directions. Source sample half-width hu = door width/2 - 80 mm; half-depth hv = wall width/2 + 100 mm; Z=1700..2700 mm above c. These exclude jambs and include the head region for the source doors. Adjust to actual opening width, height, trim and wall. Require positive hu. Keep the chosen datum separate from sample-box origin.

For axis a, half extent h, centre offset m, create two planes for s=+1,-1:

```csharp
Plane.CreateByNormalAndOrigin(-a * s, c + a * (m + s * h) * mm)
```

h and m are millimetres. X/Y have m=0; Z uses h=(z1-z0)/2, m=(z1+z0)/2. Six inward planes define the filter in MODEL coordinates:

```csharp
var filter = Autodesk.Revit.DB.PointClouds.PointCloudFilterFactory
    .CreateMultiPlaneFilter(planes);
var transform = pc.GetTransform();
using (var points = pc.GetPoints(filter, 0.003, 150000))
{
    foreach (Autodesk.Revit.DB.PointClouds.CloudPoint p in points)
    {
        XYZ modelPoint = transform.OfPoint(new XYZ(p.X, p.Y, p.Z));
        double relativeZmm = (modelPoint.Z - datumZ) * 304.8;
        // Accumulate this cloud's histogram and sampling diagnostics.
    }
}
```

datumZ is in model-space feet; source used c.Z. Distance 0.003 is in internal units, not 3 mm. Source coarse pilot used 0.01 and 20000 points. Caps and distances are sampling choices, not accuracy guarantees. If a cap is reached split/refine the region and assess peak stability. Dispose point collections. Catch per-cloud errors and identify clouds by full name/ID, not the same five-character prefix.

The source tested outward normals (zero points) versus inward normals (points). Raw cloud Z values included -1806 mm; transformed ranges matched the 1500..3000 mm query band. Check transformed X/Y projections and Z bounds, allowing documented sampling-boundary fuzz and rejecting unrelated outliers. Do not also transform the model-space filter into cloud coordinates.

## Histogram

1. Retain counts/bins per cloud. Source treated fewer than 50 points as insufficient; more points alone do not establish a soffit.
2. Bin floor(relativeZmm/5). Source initially chose the largest bin; verify a sharp plausible head peak and spatial continuity so a frame/ceiling is not mistaken for the soffit.
3. For peak bin k, average points within 15 mm of k*5+2.5. Trace its lower edge down adjacent bins while each preceding bin has at least 15% of peak-bin count. Edge = lowest accepted bin index * 5 mm.
4. Keep clouds separate and report spread. The source summary averaged the two covering clouds equally; related/derived scans are not necessarily independent and density is not confidence.
5. Compare peak AND edge. A +24 mm peak with an edge matching the model may be trim. An isolated minimum is not a head estimate. Resolve ambiguous surfaces with visual/independent evidence.

## Actual wall opening

Use a non-template 3D view with visible host and head inside its section box. Restrict ReferenceIntersector to the host ID, or explicitly validate hit IDs. Source used a Wall class filter, which could hit another wall; host validation is an improvement for reuse.

Source origins were c + FacingOrientation*(+/-0.3*host.Width) + XYZ.BasisZ*(500/304.8), direction XYZ.BasisZ. For other doors choose origins actually inside the opening and below its head.

```csharp
var ri = new ReferenceIntersector(host.Id, FindReferenceTarget.Face, view3D);
var hit = ri.FindNearest(origin, XYZ.BasisZ);
// Null => unresolved. Validate host, face, position and both rays.
double relativeHeadMm = (origin.Z + hit.Proximity - datumZ) * 304.8;
```

Return both ray results, host ID and datum/hit positions. If they disagree inspect wall layers, opening shape, visibility or wrong hits instead of silently averaging. Compare geometry with Height, Rough Height and sill. Source D-22 had Height=2200 but actual opening=2210 mm.

## Write limitation

Sampling and rays have recorded live results. Type isolation was only proposed. A future write needs parameter-control inspection, a regenerated pilot and actual-cut/peer verification. Height, Rough Height and Door Leaf Height are Family-specific labels; prefer known built-in/shared identities and inspect ambiguous labels. Do not hardcode the source's 47 mm leaf offset, 2180 target, type names, IDs or path into automatic writes.
