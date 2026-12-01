// Cut one rectangular opening in one straight wall, measured from the wall start and base.
// WRITE, transactionMode auto
// INPUTS
long wallId = 0;
double alongMm = 1000, widthMm = 900;    // distance from the wall start, opening width
double sillMm = 900, heightMm = 1200;    // sill above wall base, opening height

double mm = 1 / 304.8;
var wall = document.GetElement(new ElementId(wallId)) as Wall;
var line = (wall?.Location as LocationCurve)?.Curve as Line;
if (line == null) return $"FAIL: {wallId} is not a straight wall";
if ((alongMm + widthMm) * mm > line.Length) return $"FAIL: opening runs past the wall end at {line.Length / mm:F0}";
var area = wall.get_Parameter(BuiltInParameter.HOST_AREA_COMPUTED);
double before = area.AsDouble();
var start = line.GetEndPoint(0) + line.Direction * (alongMm * mm) + XYZ.BasisZ * (sillMm * mm);
var end = start + line.Direction * (widthMm * mm) + XYZ.BasisZ * (heightMm * mm);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var opening = document.Create.NewOpening(wall, start, end);
    document.Regenerate();
    double m2 = UnitUtils.ConvertFromInternalUnits(before - area.AsDouble(), UnitTypeId.SquareMeters);
    if (m2 > 0) sub.Commit();
    else sub.RollBack();
    return m2 > 0 ? $"OK opening {opening.Id.Value} in wall {wallId}, wall area down {m2:F2} m2"
        : "FAIL: wall area did not drop, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
