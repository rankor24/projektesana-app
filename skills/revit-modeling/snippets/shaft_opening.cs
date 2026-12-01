// Cut one shaft through floors, ceilings and roofs between two levels.
// WRITE, transactionMode auto
// INPUTS
long bottomLevelId = 0, topLevelId = 0;   // from list_levels.cs
(double x, double y)[] outline = { (1000, 1000), (2000, 1000), (2000, 2000), (1000, 2000) };

double mm = 1 / 304.8;
var bottom = document.GetElement(new ElementId(bottomLevelId)) as Level;
var top = document.GetElement(new ElementId(topLevelId)) as Level;
if (bottom == null || top == null) return "FAIL: check bottomLevelId and topLevelId";
if (top.ProjectElevation <= bottom.ProjectElevation) return "FAIL: top level must be above bottom level";
try
{
    var pts = outline.Select(p => new XYZ(p.x * mm, p.y * mm, bottom.ProjectElevation)).ToList();
    var profile = new CurveArray();
    for (int i = 0; i < pts.Count; i++) profile.Append(Line.CreateBound(pts[i], pts[(i + 1) % pts.Count]));
    using var sub = new SubTransaction(document);
    sub.Start();
    var shaft = document.Create.NewOpening(bottom, top, profile);
    document.Regenerate();
    sub.Commit();
    return $"OK shaft {shaft.Id.Value}, {bottom.Name} to {top.Name}";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
