// Create one straight round duct. Z is an offset above the level. WRITE, transactionMode auto
// INPUTS
long systemTypeId = 0, ductTypeId = 0, levelId = 0;
double x1 = 0, y1 = 0, z1Mm = 3000;
double x2 = 5000, y2 = 0, z2Mm = 3000;
double diameterMm = 200;

double mm = 1 / 304.8;
if (!(document.GetElement(new ElementId(levelId)) is Level level)) return $"FAIL: {levelId} is not a level";
var start = new XYZ(x1 * mm, y1 * mm, level.ProjectElevation + z1Mm * mm);
var end = new XYZ(x2 * mm, y2 * mm, level.ProjectElevation + z2Mm * mm);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var duct = Autodesk.Revit.DB.Mechanical.Duct.Create(
        document, new ElementId(systemTypeId), new ElementId(ductTypeId), level.Id, start, end);
    duct.get_Parameter(BuiltInParameter.RBS_CURVE_DIAMETER_PARAM).Set(diameterMm * mm);
    document.Regenerate();
    double got = duct.Diameter / mm, offset = duct.LevelOffset / mm;
    var line = ((LocationCurve)duct.Location).Curve;
    double endsOff = (line.GetEndPoint(0).DistanceTo(start) + line.GetEndPoint(1).DistanceTo(end)) / mm;
    bool good = Math.Abs(got - diameterMm) <= 0.5 && endsOff <= 1 && (z1Mm != z2Mm || Math.Abs(offset - z1Mm) <= 1);
    if (good) sub.Commit();
    else sub.RollBack();
    string size = $"dia {got:F1}, offset {offset:F0}";
    return good ? $"OK duct {duct.Id.Value}, {size}" : $"FAIL: {size}, ends {endsOff:F0} mm off, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
