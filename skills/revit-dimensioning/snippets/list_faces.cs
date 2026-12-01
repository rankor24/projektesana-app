// Planar faces of one element along a direction. READ, transactionMode none
long VIEW_ID = 0, ELEMENT_ID = 0;
double[] DIR = { 1, 0 };   // view U V
int LIMIT = 20;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
var e = document.GetElement(new ElementId(ELEMENT_ID));
if (view == null || e == null) return "ABORT: id not found";
var dir = (view.RightDirection * DIR[0] + view.UpDirection * DIR[1]).Normalize();
var rows = new List<(double at, string text)>();
void Scan(IEnumerable<GeometryObject> geo, Transform t, string pre)
{
    foreach (var f in geo.OfType<Solid>().SelectMany(s => s.Faces.OfType<PlanarFace>()).Where(f => f.Reference != null))
    {
        double along = t.OfVector(f.FaceNormal).DotProduct(dir);
        double at = t.OfPoint(f.Origin).DotProduct(dir) * 304.8;
        string kind = pre == "" ? "from Revit" : "hand-built";
        string text = pre + f.Reference.ConvertToStableRepresentation(document);
        if (Math.Abs(along) > 0.99999999) rows.Add((at, $"{(along > 0 ? "+" : "-")} | at {at:F1} | {kind} | {text}"));
    }
}
var top = e.get_Geometry(new Options { ComputeReferences = true }).ToList();
Scan(top, Transform.Identity, "");
foreach (var gi in top.OfType<GeometryInstance>())
    Scan(gi.GetSymbolGeometry(), gi.Transform, $"{e.UniqueId}:0:INSTANCE:");
return $"{rows.Count} faces, {Math.Max(0, rows.Count - LIMIT)} omitted\n"
    + string.Join("\n", rows.OrderBy(r => r.at).Take(LIMIT).Select(r => r.text));
