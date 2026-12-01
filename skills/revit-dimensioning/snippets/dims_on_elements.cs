// List dimensions in one view that reference given elements, to catch a duplicate before a new chain.
// READ, transactionMode none
long VIEW_ID = 0;
long[] ELEMENT_IDS = { 0 };
int LIMIT = 30;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
if (view == null) return "ABORT: view not found";
var wanted = new HashSet<long>(ELEMENT_IDS);
List<long> Ids(Dimension d) => d.References.Cast<Reference>().Select(r => r.ElementId.Value).Distinct().ToList();
string Row(Dimension d)
{
    var vals = d.Segments.Cast<DimensionSegment>().Select(s => s.Value ?? -1).DefaultIfEmpty(d.Value ?? -1);
    string mm = string.Join(" ", vals.Select(v => Math.Round(v * 304.8, 1)));
    bool linear = !(d is SpotDimension) && d.DimensionShape == DimensionShape.Linear;
    string shown = linear ? $"{mm} mm" : d.DimensionShape.ToString();
    return $"{d.Id.Value} | {d.DimensionType.Name} | {shown} | references {string.Join(" ", Ids(d))}";
}
var hits = new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(view.Id))
    .OfClass(typeof(Dimension)).Cast<Dimension>().Where(d => Ids(d).Any(wanted.Contains))
    .OrderBy(d => d.Id.Value).ToList();
return $"{hits.Count} dimensions reference these ids, {Math.Max(0, hits.Count - LIMIT)} omitted\n"
    + string.Join("\n", hits.Take(LIMIT).Select(d => Row(d)));
