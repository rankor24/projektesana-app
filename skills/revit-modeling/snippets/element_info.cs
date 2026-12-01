// Show one element: category, type, pinned, box, plan angle. Parameters: element_params.cs.
// READ, transactionMode none
// INPUTS
long elementId = 0;

double ftToMm = 304.8;
var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: no element {elementId}";
string Pt(XYZ v) => $"({v.X * ftToMm:F1}, {v.Y * ftToMm:F1}, {v.Z * ftToMm:F1})";
var box = e.get_BoundingBox(null);
string at = box == null ? "no box" : $"box min {Pt(box.Min)} max {Pt(box.Max)}";
var curve = (e.Location as LocationCurve)?.Curve;
double? rad = curve != null
    ? Math.Atan2(curve.GetEndPoint(1).Y - curve.GetEndPoint(0).Y, curve.GetEndPoint(1).X - curve.GetEndPoint(0).X)
    : e is FamilyInstance && e.Location is LocationPoint lp ? lp.Rotation : (double?)null;
string angle = rad == null ? "no plan angle" : $"plan angle {rad * 180 / Math.PI:F2}";
string type = document.GetElement(e.GetTypeId())?.Name;
return $"{e.Id.Value} | {e.Category?.Name} | {type} | pinned {e.Pinned} | {at} | {angle}";
