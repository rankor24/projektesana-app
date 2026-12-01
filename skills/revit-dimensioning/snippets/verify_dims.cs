// Check given dimensions against the validity rules, bad first. READ, transactionMode none
long VIEW_ID = 0;
long[] DIM_IDS = { 0 };

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
if (view == null) return "ABORT: view not found";
if (DIM_IDS.Length == 0) return "ABORT: no ids given, use verify_view_dims.cs";
var seen = new FilteredElementCollector(document, view.Id).OfClass(typeof(Dimension)).ToElementIds();
string Check(long id)
{
    if (!(document.GetElement(new ElementId(id)) is Dimension d)) return $"BAD not found | {id}";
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
    return $"{state} | {id} | {d.DimensionType.Name} | {(shape == "Linear" ? mm + " mm" : shape)}";
}
return string.Join("\n", DIM_IDS.Select(Check).OrderBy(r => r.StartsWith("ok")));
