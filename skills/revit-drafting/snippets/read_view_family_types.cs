// List view family types, needed by every view creation snippet.
// READ, transactionMode none
// INPUTS
string viewFamily = ""; // FloorPlan, CeilingPlan, StructuralPlan, Section, Elevation, Detail, Drafting; "" = all
int maxRows = 40;

var types = new FilteredElementCollector(document)
    .OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
    .Where(t => viewFamily == "" || t.ViewFamily.ToString() == viewFamily)
    .OrderBy(t => t.ViewFamily.ToString()).ThenBy(t => t.Name).ToList();
var rows = types.Take(maxRows).Select(t => $"{t.Id.Value} | {t.ViewFamily} | {t.Name} | "
    + $"default template {document.GetElement(t.DefaultTemplateId)?.Name ?? "none"}");
return $"{types.Count} view family types, {Math.Max(0, types.Count - maxRows)} omitted\n" + string.Join("\n", rows);
