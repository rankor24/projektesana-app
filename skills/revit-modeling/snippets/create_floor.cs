// Create one floor or structural slab from a straight-edged outline. WRITE, transactionMode auto
// INPUTS
long floorTypeId = 0, levelId = 0;
(double x, double y)[] outline = { (0, 0), (6000, 0), (6000, 4000), (0, 4000) };
double offsetMm = 0;
bool structural = false;

double mm = 1 / 304.8;
var level = document.GetElement(new ElementId(levelId)) as Level;
if (level == null) return $"FAIL: {levelId} is not a level";
try
{
    var pts = outline.Select(p => new XYZ(p.x * mm, p.y * mm, level.ProjectElevation)).ToList();
    var edges = pts.Select((p, i) => (Curve)Line.CreateBound(p, pts[(i + 1) % pts.Count])).ToList();
    var loops = new List<CurveLoop> { CurveLoop.Create(edges) };
    if (!BoundaryValidation.IsValidHorizontalBoundary(loops)) return "FAIL: outline is open or crosses itself";
    using var sub = new SubTransaction(document);
    sub.Start();
    var floor = Floor.Create(document, loops, new ElementId(floorTypeId), level.Id, structural, null, 0);
    floor.get_Parameter(BuiltInParameter.FLOOR_HEIGHTABOVELEVEL_PARAM).Set(offsetMm * mm);
    document.Regenerate();
    double area = floor.get_Parameter(BuiltInParameter.HOST_AREA_COMPUTED).AsDouble();
    double m2 = UnitUtils.ConvertFromInternalUnits(area, UnitTypeId.SquareMeters);
    if (m2 > 0) sub.Commit();
    else sub.RollBack();
    return m2 > 0 ? $"OK floor {floor.Id.Value}, area {m2:F2} m2" : "FAIL: floor has no area, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
