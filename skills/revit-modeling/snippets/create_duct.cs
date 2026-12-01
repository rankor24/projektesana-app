// Create one rectangular or oval duct. Z is above the level. WRITE, transactionMode auto
// INPUTS
long systemTypeId = 0, ductTypeId = 0, levelId = 0;
double x1 = 0, y1 = 0, z1Mm = 3000;
double x2 = 5000, y2 = 0, z2Mm = 3000;
double widthMm = 400, heightMm = 200;

double mm = 1 / 304.8;
var level = (Level)document.GetElement(new ElementId(levelId));
double z = level.ProjectElevation;
var start = new XYZ(x1 * mm, y1 * mm, z + z1Mm * mm);
var end = new XYZ(x2 * mm, y2 * mm, z + z2Mm * mm);
using var sub = new SubTransaction(document);
sub.Start();
var duct = Autodesk.Revit.DB.Mechanical.Duct.Create(
    document, new ElementId(systemTypeId), new ElementId(ductTypeId), level.Id, start, end);
var width = duct.get_Parameter(BuiltInParameter.RBS_CURVE_WIDTH_PARAM);
var height = duct.get_Parameter(BuiltInParameter.RBS_CURVE_HEIGHT_PARAM);
width.Set(widthMm * mm);
height.Set(heightMm * mm);
document.Regenerate();
double w = width.AsDouble() / mm, h = height.AsDouble() / mm, offset = duct.LevelOffset / mm;
var line = ((LocationCurve)duct.Location).Curve;
double gap = (line.GetEndPoint(0).DistanceTo(start) + line.GetEndPoint(1).DistanceTo(end)) / mm;
bool good = Math.Abs(w - widthMm) <= 0.5 && Math.Abs(h - heightMm) <= 0.5 && gap <= 1
    && (z1Mm != z2Mm || Math.Abs(offset - z1Mm) <= 1);
if (good) sub.Commit();
else sub.RollBack();
return good ? $"OK duct {duct.Id.Value}, offset {offset:F0}"
    : $"FAIL: {w:F0} x {h:F0}, offset {offset:F0}, ends {gap:F0} off, rolled back";
