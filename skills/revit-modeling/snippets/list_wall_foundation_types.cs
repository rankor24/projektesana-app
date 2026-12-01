// List wall foundation types with ids. get_available_family_types is not expected to return them.
// READ, transactionMode none
// INPUTS
int limit = 30;

var found = new FilteredElementCollector(document)
    .OfClass(typeof(WallFoundationType)).Cast<WallFoundationType>()
    .OrderBy(t => t.Name).ToList();
if (found.Count == 0) return "MISSING: no wall foundation types in this model";
var rows = found.Take(limit).Select(t => $"{t.Id.Value} | {t.FamilyName} | {t.Name}");
return $"{found.Count} found, {Math.Max(0, found.Count - limit)} omitted\n" + string.Join("\n", rows);
