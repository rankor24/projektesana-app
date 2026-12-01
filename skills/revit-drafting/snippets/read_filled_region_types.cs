// List filled region types with patterns, masking and line weight.
// READ, transactionMode none
// INPUTS
int maxRows = 40;

string Pattern(ElementId id) => document.GetElement(id)?.Name ?? "none";
var types = new FilteredElementCollector(document)
    .OfClass(typeof(FilledRegionType)).Cast<FilledRegionType>()
    .OrderBy(t => t.Name).ToList();
var rows = types.Take(maxRows).Select(t => $"{t.Id.Value} | {t.Name} | fg {Pattern(t.ForegroundPatternId)} | "
    + $"bg {Pattern(t.BackgroundPatternId)} | masking {t.IsMasking} | weight {t.LineWeight}");
return $"{types.Count} filled region types, {Math.Max(0, types.Count - maxRows)} omitted\n" + string.Join("\n", rows);
