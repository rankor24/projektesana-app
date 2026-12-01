// Draw one connected run of detail lines in one view.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates; points are projected onto the view plane)
long viewId = 0;
long lineStyleId = 0; // graphics style id from read_line_styles; 0 = default
double[][] points = { new double[] { 0, 0, 0 }, new double[] { 1000, 0, 0 } };

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var style = document.GetElement(new ElementId(lineStyleId)) as GraphicsStyle;
if (lineStyleId != 0 && style == null) return $"FAIL: {lineStyleId} is not a graphics style";
XYZ n = v.ViewDirection, onPlane = v is ViewPlan ? new XYZ(0, 0, v.GenLevel.ProjectElevation) : v.Origin;
var pts = points.Select(p => new XYZ(p[0], p[1], p[2]) / 304.8).Select(q => q - n * n.DotProduct(q - onPlane)).ToList();
var ids = new List<long>();
double length = 0;
for (int i = 0; i + 1 < pts.Count; i++)
{
    var c = document.Create.NewDetailCurve(v, Line.CreateBound(pts[i], pts[i + 1]));
    if (style != null) c.LineStyle = style;
    ids.Add(c.Id.Value);
    length += c.GeometryCurve.Length * 304.8;
}
return $"{ids.Count} detail lines, {length:F0} mm: {string.Join(", ", ids)}";
