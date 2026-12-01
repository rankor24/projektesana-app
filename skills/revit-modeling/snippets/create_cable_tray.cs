// Create one cable tray. Z above the level. WRITE, transactionMode auto
// INPUTS
long trayTypeId = 0, levelId = 0;
double x1 = 0, y1 = 0, z1Mm = 3000;
double x2 = 5000, y2 = 0, z2Mm = 3000;
double widthMm = 300, heightMm = 60;

double mm = 1 / 304.8;
if (trayTypeId <= 0 || !(document.GetElement(new ElementId(levelId)) is Level level))
    return "FAIL: check trayTypeId and levelId";
double z = level.ProjectElevation;
var start = new XYZ(x1 * mm, y1 * mm, z + z1Mm * mm);
var end = new XYZ(x2 * mm, y2 * mm, z + z2Mm * mm);
using var sub = new SubTransaction(document);
sub.Start();
var tray = Autodesk.Revit.DB.Electrical.CableTray.Create(document, new ElementId(trayTypeId), start, end, level.Id);
var width = tray.get_Parameter(BuiltInParameter.RBS_CABLETRAY_WIDTH_PARAM);
var height = tray.get_Parameter(BuiltInParameter.RBS_CABLETRAY_HEIGHT_PARAM);
width.Set(widthMm * mm);
height.Set(heightMm * mm);
document.Regenerate();
double w = width.AsDouble() / mm, h = height.AsDouble() / mm, offset = tray.LevelOffset / mm;
var line = ((LocationCurve)tray.Location).Curve;
double gap = (line.GetEndPoint(0).DistanceTo(start) + line.GetEndPoint(1).DistanceTo(end)) / mm;
bool ok = Math.Abs(w - widthMm) <= 0.5 && Math.Abs(h - heightMm) <= 0.5 && gap <= 1
    && (z1Mm != z2Mm || Math.Abs(offset - z1Mm) <= 1);
if (ok) sub.Commit();
else sub.RollBack();
return ok ? $"OK tray {tray.Id.Value}, offset {offset:F0}"
    : $"FAIL: {w:F0} x {h:F0}, offset {offset:F0}, ends {gap:F0} off, rolled back";
