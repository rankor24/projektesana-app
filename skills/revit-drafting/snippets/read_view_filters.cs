// List the filters on one view, or every filter in the project.
// READ, transactionMode none
// INPUTS
long viewId = 0; // 0 = all project filters
int maxRows = 40;

if (viewId == 0)
{
    var all = new FilteredElementCollector(document).OfClass(typeof(ParameterFilterElement))
        .OrderBy(f => f.Name).ToList();
    return $"{all.Count} filters, {Math.Max(0, all.Count - maxRows)} omitted\n"
        + string.Join("\n", all.Take(maxRows).Select(f => $"{f.Id.Value} | {f.Name}"));
}
var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var ids = v.GetFilters();
var rows = ids.Take(maxRows).Select(id =>
    $"{id.Value} | {document.GetElement(id)?.Name} | visible {v.GetFilterVisibility(id)}");
return $"{ids.Count} filters on '{v.Name}', {Math.Max(0, ids.Count - maxRows)} omitted\n" + string.Join("\n", rows);
