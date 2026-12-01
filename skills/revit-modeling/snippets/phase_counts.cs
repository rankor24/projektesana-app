// Elements of one category grouped by created phase > demolished phase ("-" = none). Shows kept, demolished, new.
// READ, transactionMode none
// INPUTS
string pathEnd = "17.12\\UCAK-AT-EB-00-M3-AR.rvt";   // end of Document.PathName
string categoryName = "OST_Walls";                    // a BuiltInCategory name

var hit = document.Application.Documents.Cast<Document>()
    .Where(x => x.PathName.EndsWith(pathEnd, StringComparison.OrdinalIgnoreCase)).ToList();
if (hit.Count != 1) return $"FAIL: {hit.Count} documents end with {pathEnd}";
var d = hit[0];
if (!Enum.TryParse(categoryName, out BuiltInCategory cat)) return "FAIL: unknown category " + categoryName;
string Ph(ElementId id) => id == ElementId.InvalidElementId ? "-" : d.GetElement(id).Name;
var rows = new FilteredElementCollector(d).OfCategory(cat).WhereElementIsNotElementType()
    .GroupBy(e => Ph(e.CreatedPhaseId) + " > " + Ph(e.DemolishedPhaseId))
    .OrderByDescending(g => g.Count()).Select(g => $"{g.Count()} | {g.Key}");
return "OK\n" + string.Join("\n", rows);
