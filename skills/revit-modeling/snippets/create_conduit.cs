// Create one conduit. Z is above the level. WRITE, transactionMode auto
// INPUTS
long conduitTypeId = 0, levelId = 0;
double x1 = 0, y1 = 0, z1Mm = 3000;
double x2 = 5000, y2 = 0, z2Mm = 3000;
double diameterMm = 25;

double mm = 1 / 304.8;
if (conduitTypeId <= 0 || !(document.GetElement(new ElementId(levelId)) is Level level))
    return "FAIL: check conduitTypeId and levelId";
var start = new XYZ(x1 * mm, y1 * mm, level.ProjectElevation + z1Mm * mm);
var end = new XYZ(x2 * mm, y2 * mm, level.ProjectElevation + z2Mm * mm);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var conduit = Autodesk.Revit.DB.Electrical.Conduit.Create(
        document, new ElementId(conduitTypeId), start, end, level.Id);
    var dia = conduit.get_Parameter(BuiltInParameter.RBS_CONDUIT_DIAMETER_PARAM);
    dia.Set(diameterMm * mm);
    document.Regenerate();
    double got = dia.AsDouble() / mm, offset = conduit.LevelOffset / mm;
    var line = ((LocationCurve)conduit.Location).Curve;
    double gap = (line.GetEndPoint(0).DistanceTo(start) + line.GetEndPoint(1).DistanceTo(end)) / mm;
    bool good = Math.Abs(got - diameterMm) <= 0.5 && gap <= 1 && (z1Mm != z2Mm || Math.Abs(offset - z1Mm) <= 1);
    if (good) sub.Commit();
    else sub.RollBack();
    string size = $"dia {got:F1}, offset {offset:F0}";
    return good ? $"OK conduit {conduit.Id.Value}, {size}" : $"FAIL: {size}, ends {gap:F0} mm off, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
