// Split one straight pipe or duct at a distance from its start. Run before connect_tee.cs.
// WRITE, transactionMode auto
// INPUTS
long curveId = 0;
double distanceMm = 1000;   // measured from the curve start, see list_on_level.cs

double mm = 1 / 304.8;
var e = document.GetElement(new ElementId(curveId));
bool isPipe = e is Autodesk.Revit.DB.Plumbing.Pipe;
if (!isPipe && !(e is Autodesk.Revit.DB.Mechanical.Duct)) return $"FAIL: {curveId} is not a pipe or duct";
var line = (e.Location as LocationCurve)?.Curve as Line;
if (line == null) return $"FAIL: {curveId} is not straight";
if (distanceMm <= 0 || distanceMm * mm >= line.Length)
    return $"FAIL: distance is outside the length {line.Length / mm:F0}";
var point = line.GetEndPoint(0) + line.Direction * (distanceMm * mm);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    ElementId piece = isPipe ? Autodesk.Revit.DB.Plumbing.PlumbingUtils.BreakCurve(document, e.Id, point)
        : Autodesk.Revit.DB.Mechanical.MechanicalUtils.BreakCurve(document, e.Id, point);
    document.Regenerate();
    bool split = piece != ElementId.InvalidElementId;
    if (split) sub.Commit();
    else sub.RollBack();
    return split ? $"OK split {curveId}, new segment {piece.Value}" : "FAIL: no new segment, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
