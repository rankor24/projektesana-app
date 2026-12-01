// Create one sloped footprint roof. WRITE, transactionMode auto
// INPUTS
long roofTypeId = 0, levelId = 0;
(double x, double y)[] outline = { (0, 0), (8000, 0), (8000, 6000), (0, 6000) };
double slopeDeg = 30;
XYZ axis = XYZ.BasisX;   // edges along it slope. Or XYZ.BasisY, or null for all

double mm = 1 / 304.8;
var level = (Level)document.GetElement(new ElementId(levelId));
if (!(document.GetElement(new ElementId(roofTypeId)) is RoofType roofType)) return "FAIL: check roofTypeId";
var pts = outline.Select(p => new XYZ(p.x * mm, p.y * mm, level.ProjectElevation)).ToList();
var edges = new CurveArray();
for (int i = 0; i < pts.Count; i++) edges.Append(Line.CreateBound(pts[i], pts[(i + 1) % pts.Count]));
using var sub = new SubTransaction(document);
sub.Start();
var roof = document.Create.NewFootPrintRoof(edges, level, roofType, out ModelCurveArray curves);
int sloped = 0;
foreach (ModelCurve c in curves)
{
    bool slopes = axis == null || Math.Abs(((Line)c.GeometryCurve).Direction.DotProduct(axis)) > 0.99;
    roof.set_DefinesSlope(c, slopes);
    if (!slopes) continue;
    roof.set_SlopeAngle(c, Math.Tan(slopeDeg * Math.PI / 180));
    sloped++;
}
document.Regenerate();
double top = (roof.get_BoundingBox(null).Max.Z - level.ProjectElevation) / mm;   // throws if no geometry
if (sloped > 0) sub.Commit();
else sub.RollBack();
return sloped > 0 ? $"OK roof {roof.Id.Value}, {sloped} sloped edges, top {top:F0} above level"
    : "FAIL: no edge along the axis, rolled back";
