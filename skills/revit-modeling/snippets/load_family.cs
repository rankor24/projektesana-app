// Load one .rfa into the model and list its types with ids. Every type in the file loads.
// WRITE, transactionMode auto
// INPUTS
string familyPath = @"";   // full path to the .rfa, confirmed with the user
int limit = 40;

if (!System.IO.File.Exists(familyPath)) return $"FAIL: no file at {familyPath}";
try
{
    if (!document.LoadFamily(familyPath, out Family family) || family == null)
        return "FAIL: not loaded. The family may already be in the model; check get_available_family_types";
    var ids = family.GetFamilySymbolIds();
    var rows = ids.Take(limit).Select(id => $"{id.Value} | {document.GetElement(id).Name}");
    return $"OK loaded {family.Name}, category {family.FamilyCategory?.Name}, {ids.Count} types, "
        + $"{Math.Max(0, ids.Count - limit)} omitted\n" + string.Join("\n", rows);
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
