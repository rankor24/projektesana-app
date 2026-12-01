// Element types whose names contain Cyrillic letters (look-alike a, c, e, o, p, x break name filters).
// READ, transactionMode none
// INPUTS
string pathEnd = "17.12\\UCAK-AT-EB-00-M3-AR.rvt";   // end of Document.PathName
int limit = 40;

var hit = document.Application.Documents.Cast<Document>()
    .Where(x => x.PathName.EndsWith(pathEnd, StringComparison.OrdinalIgnoreCase)).ToList();
if (hit.Count != 1) return $"FAIL: {hit.Count} documents end with {pathEnd}";
var bad = new FilteredElementCollector(hit[0]).OfClass(typeof(ElementType)).Cast<ElementType>()
    .Where(t => t.Name.Any(c => c >= 0x0400 && c <= 0x04FF)).ToList();
var rows = bad.Take(limit).Select(t => $"{t.Id.Value} | {t.Category?.Name ?? t.GetType().Name} | {t.Name}");
return $"OK {bad.Count} types, {Math.Max(0, bad.Count - limit)} omitted\n" + string.Join("\n", rows);
