// List levels low to high: id, name, Elevation (a tool's baseLevel), ProjectElevation (absolute Z).
// READ, transactionMode none
// INPUTS
int limit = 100;

double toMm = 304.8;
var levels = new FilteredElementCollector(document)
    .OfClass(typeof(Level)).Cast<Level>()
    .OrderBy(l => l.ProjectElevation).ToList();
var rows = levels.Take(limit).Select(l =>
    $"{l.Id.Value} | {l.Name} | Elevation {l.Elevation * toMm:F0} | ProjectElevation {l.ProjectElevation * toMm:F0}");
int omitted = Math.Max(0, levels.Count - limit);
return $"{document.Title}: {levels.Count} levels, {omitted} omitted\n" + string.Join("\n", rows);
