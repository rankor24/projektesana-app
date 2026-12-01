// One category in one view, one page: ids, U V mm, direction, wall width, level elevation.
// READ, transactionMode none
long VIEW_ID = 0;
var CATEGORY = BuiltInCategory.OST_Walls;
int SKIP = 0, LIMIT = 60;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
if (view == null) return "ABORT: view not found";
XYZ right = view.RightDirection, up = view.UpDirection;
double U(XYZ p) => Math.Round(p.DotProduct(right) * 304.8, 1);
double V(XYZ p) => Math.Round(p.DotProduct(up) * 304.8, 1);
string Row(Element e)
{
    string s = $"{e.Id.Value} | {(e as FamilyInstance)?.Symbol.FamilyName} {e.Name}";
    var c = (e as Grid)?.Curve ?? (e.Location as LocationCurve)?.Curve;
    XYZ a = c?.GetEndPoint(0), b = c?.GetEndPoint(1);
    if (c != null) s += $" | from {U(a)} {V(a)} to {U(b)} {V(b)}";
    if (c is Line l) s += $" | dir {l.Direction.DotProduct(right):F9} {l.Direction.DotProduct(up):F9}";
    if (e.Location is LocationPoint p) s += $" | at {U(p.Point)} {V(p.Point)}";
    if (e is Wall w) s += $" | width {w.Width * 304.8:F1}";
    if (e is Level lv) s += $" | elevation {lv.ProjectElevation * 304.8:F1}";
    return s;
}
var all = new FilteredElementCollector(document, view.Id).OfCategory(CATEGORY).WhereElementIsNotElementType()
    .Where(e => !e.IsHidden(view)).OrderBy(e => e.Id.Value).ToList();
return $"{all.Count} in view, showing {SKIP + 1} to {Math.Min(SKIP + LIMIT, all.Count)}\n"
    + string.Join("\n", all.Skip(SKIP).Take(LIMIT).Select(Row));
