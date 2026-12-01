// Cut one vertical opening in one floor, ceiling or roof from a straight-edged outline.
// WRITE, transactionMode auto
// INPUTS
long hostId = 0;
(double x, double y)[] outline = { (1000, 1000), (2000, 1000), (2000, 2000), (1000, 2000) };

double mm = 1 / 304.8;
var host = document.GetElement(new ElementId(hostId));
if (!(host is Floor) && !(host is Ceiling) && !(host is RoofBase))
    return $"FAIL: {hostId} is not a floor, ceiling or roof";
var area = host.get_Parameter(BuiltInParameter.HOST_AREA_COMPUTED);
double before = area?.AsDouble() ?? 0;
double z = host.get_BoundingBox(null).Max.Z;
try
{
    var pts = outline.Select(p => new XYZ(p.x * mm, p.y * mm, z)).ToList();
    var profile = new CurveArray();
    for (int i = 0; i < pts.Count; i++) profile.Append(Line.CreateBound(pts[i], pts[(i + 1) % pts.Count]));
    using var sub = new SubTransaction(document);
    sub.Start();
    var opening = document.Create.NewOpening(host, profile, false);
    document.Regenerate();
    bool cut = (area?.AsDouble() ?? 0) < before;
    if (cut) sub.Commit();
    else sub.RollBack();
    return cut ? $"OK opening {opening.Id.Value} in {hostId}"
        : "FAIL: host area did not drop, rolled back. Outline may miss the host";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
