// List elements of one category on one level: id, type name, location in mm.
// READ, transactionMode none
// INPUTS
string categoryName = "OST_Walls";   // a BuiltInCategory name
long levelId = 0;                    // from list_levels.cs
int limit = 60;

double ftToMm = 304.8;
string Pt(XYZ v) => $"({v.X * ftToMm:F0}, {v.Y * ftToMm:F0}, {v.Z * ftToMm:F0})";
if (!Enum.TryParse(categoryName, out BuiltInCategory category)) return "FAIL: unknown category " + categoryName;
if (!(document.GetElement(new ElementId(levelId)) is Level)) return $"FAIL: {levelId} is not a level";
var found = new FilteredElementCollector(document)
    .OfCategory(category).WhereElementIsNotElementType()
    .WherePasses(new ElementLevelFilter(new ElementId(levelId)))
    .ToList();
var rows = found.Take(limit).Select(e =>
{
    string at = e.Location is LocationCurve lc ? Pt(lc.Curve.GetEndPoint(0)) + " to " + Pt(lc.Curve.GetEndPoint(1))
        : e.Location is LocationPoint lp ? Pt(lp.Point) : "no location";
    return $"{e.Id.Value} | {document.GetElement(e.GetTypeId())?.Name} | {at}";
});
return $"{found.Count} found, {Math.Max(0, found.Count - limit)} omitted\n" + string.Join("\n", rows);
