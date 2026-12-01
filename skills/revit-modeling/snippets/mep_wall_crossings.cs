// MEP centrelines crossing retained basic walls of another document (same origin).
// READ, transactionMode none
// INPUTS
string wallsPath = "17.12\\UCAK-AT-EB-00-M3-AR.rvt";
string mepPath = "17.12\\UCAK-OL-EB-00-M3-AVK.rvt";
string categoryName = "OST_DuctCurves";
Document Doc(string s) => document.Application.Documents.Cast<Document>()
    .Single(x => x.PathName.EndsWith(s, StringComparison.OrdinalIgnoreCase));
Document wd = Doc(wallsPath), md = Doc(mepPath);
if (!Enum.TryParse(categoryName, out BuiltInCategory cat)) return "FAIL: category";
SolidCurveIntersectionOptions o = new(); int n = 0; var hit = new List<string>();
foreach (var e in new FilteredElementCollector(md).OfCategory(cat).WhereElementIsNotElementType())
{
    var c = (e.Location as LocationCurve)?.Curve as Line; var b = e.get_BoundingBox(null);
    if (c == null || b == null) continue; n++;
    var w = new FilteredElementCollector(wd).OfClass(typeof(Wall))
        .WherePasses(new BoundingBoxIntersectsFilter(new Outline(b.Min, b.Max))).Cast<Wall>()
        .FirstOrDefault(x => x.WallType.Kind == WallKind.Basic && x.DemolishedPhaseId.Value < 0
            && x.get_Geometry(new Options()).OfType<Solid>()
                .Any(s => s.Volume > 0 && s.IntersectWithCurve(c, o).SegmentCount > 0));
    if (w != null) hit.Add(w.WallType.Name);
}
return $"OK {n} curves, {hit.Count} cross\n" + string.Join("\n",
    hit.GroupBy(h => h).OrderByDescending(g => g.Count()).Take(4).Select(g => g.Count() + " | " + g.Key));