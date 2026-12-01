// One category in one view, one page: extents in view U V mm. READ, transactionMode none
long VIEW_ID = 0;
var CATEGORY = BuiltInCategory.OST_Walls;
int SKIP = 0, LIMIT = 60;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
if (view == null) return "ABORT: view not found";
double U(XYZ p) => Math.Round(p.DotProduct(view.RightDirection) * 304.8, 1);
double V(XYZ p) => Math.Round(p.DotProduct(view.UpDirection) * 304.8, 1);
string Row(Element e)
{
    var b = e.get_BoundingBox(view);
    if (b == null) return $"{e.Id.Value} | no box";
    var pts = (from x in new[] { b.Min.X, b.Max.X } from y in new[] { b.Min.Y, b.Max.Y }
        from z in new[] { b.Min.Z, b.Max.Z } select new XYZ(x, y, z)).ToList();
    return $"{e.Id.Value} | box U {pts.Min(U)}..{pts.Max(U)} V {pts.Min(V)}..{pts.Max(V)}";
}
var all = new FilteredElementCollector(document, view.Id).OfCategory(CATEGORY).WhereElementIsNotElementType()
    .Where(e => !e.IsHidden(view)).OrderBy(e => e.Id.Value).ToList();
return $"{all.Count} in view, showing {SKIP + 1} to {Math.Min(SKIP + LIMIT, all.Count)}\n"
    + string.Join("\n", all.Skip(SKIP).Take(LIMIT).Select(Row));
