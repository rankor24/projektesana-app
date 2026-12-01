// List the fields one schedule can use, and the ones it already has.
// READ, transactionMode none
// INPUTS
long scheduleId = 0;
string nameContains = "";
int maxRows = 40;

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var def = s.Definition;
var used = Enumerable.Range(0, def.GetFieldCount()).Select(i => def.GetField(i).GetName()).ToList();
var names = def.GetSchedulableFields().Select(f => f.GetName(document))
    .Where(n => n.IndexOf(nameContains, StringComparison.OrdinalIgnoreCase) >= 0)
    .Distinct().OrderBy(n => n).ToList();
return $"used: {string.Join(" | ", used)}\n{names.Count} available, {Math.Max(0, names.Count - maxRows)} omitted\n"
    + string.Join("\n", names.Take(maxRows));
