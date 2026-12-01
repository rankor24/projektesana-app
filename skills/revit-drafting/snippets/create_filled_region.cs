// Draw one filled region in one view from one closed polygon.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates, projected onto the view plane; last point joins first)
long viewId = 0;
long regionTypeId = 0;  // from read_filled_region_types
long borderStyleId = 0; // from read_line_styles; 0 = default thin lines
double[][] points = { new double[] { 0, 0, 0 }, new double[] { 1000, 0, 0 }, new double[] { 1000, 1000, 0 } };

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
XYZ n = v.ViewDirection, onPlane = v is ViewPlan ? new XYZ(0, 0, v.GenLevel.ProjectElevation) : v.Origin;
var pts = points.Select(p => new XYZ(p[0], p[1], p[2]) / 304.8).Select(q => q - n * n.DotProduct(q - onPlane)).ToList();
var loop = new CurveLoop();
for (int i = 0; i < pts.Count; i++)
    loop.Append(Line.CreateBound(pts[i], pts[(i + 1) % pts.Count]));
using var sub = new SubTransaction(document);
sub.Start();
var region = FilledRegion.Create(document, new ElementId(regionTypeId), v.Id, new List<CurveLoop> { loop });
if (borderStyleId != 0) region.SetLineStyleId(new ElementId(borderStyleId));
document.Regenerate();
if (region.get_BoundingBox(v) == null)
{
    sub.RollBack();
    return "FAIL: region has no box in the view, rolled back";
}
sub.Commit();
double area = (region.get_Parameter(BuiltInParameter.HOST_AREA_COMPUTED)?.AsDouble() ?? 0) * 0.09290304;
return $"region {region.Id.Value} in {viewId}, {area:F2} m2";
