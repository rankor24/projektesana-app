// Validity of every dimension one view owns, bad first. READ, transactionMode none
long VIEW_ID = 0;
int LIMIT = 40;

var view = (View)document.GetElement(new ElementId(VIEW_ID));
var dims = new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(view.Id))
    .OfClass(typeof(Dimension)).Cast<Dimension>();
var seen = new FilteredElementCollector(document, view.Id).OfClass(typeof(Dimension)).ToElementIds();
string Check(Dimension d)
{
    var vals = d.Segments.Cast<DimensionSegment>().Select(s => s.Value ?? -1).DefaultIfEmpty(d.Value ?? -1).ToList();
    string shape = d is SpotDimension ? "spot" : d.DimensionShape.ToString();
    string mm = string.Join(" ", vals.Select(v => Math.Round(v * 304.8, 1)));
    var why = new List<string>();
    if (shape != "spot" && vals.Any(v => v <= 0)) why.Add("value");
    if (d.OwnerViewId != view.Id) why.Add("owner view");
    if (d.IsHidden(view) || !seen.Contains(d.Id)) why.Add("hidden");
    if (d.get_BoundingBox(view) == null) why.Add("no bbox");
    if (!d.IsValid) why.Add("invalid");
    string state = why.Count == 0 ? "ok" : "BAD " + string.Join(",", why);
    return $"{state} | {d.Id.Value} | {d.DimensionType.Name} | {(shape == "Linear" ? mm + " mm" : shape)}";
}
var rows = dims.Select(Check).OrderBy(r => r.StartsWith("ok")).ToList();
int bad = rows.Count(r => r.StartsWith("BAD"));
return $"{rows.Count} checked, {bad} bad, {Math.Max(0, rows.Count - LIMIT)} omitted\n"
    + string.Join("\n", rows.Take(LIMIT));
