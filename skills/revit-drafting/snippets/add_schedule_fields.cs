// Add columns to one schedule, by field name, in the given order.
// WRITE, transactionMode auto
// INPUTS
long scheduleId = 0;
string[] fieldNames = { }; // exact names from read_schedule_fields

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var def = s.Definition;
var used = Enumerable.Range(0, def.GetFieldCount()).Select(i => def.GetField(i).GetName()).ToList();
var available = def.GetSchedulableFields();
var added = new List<string>();
var missing = new List<string>();
foreach (var name in fieldNames)
{
    var field = available.FirstOrDefault(f => f.GetName(document) == name);
    if (field == null)
    {
        missing.Add(name);
        continue;
    }
    if (used.Contains(name)) continue;
    def.AddField(field);
    added.Add(name);
}
return $"added {added.Count}: {string.Join(" | ", added)}\n"
    + $"not found {missing.Count}: {string.Join(" | ", missing)}\ncolumns now {def.GetFieldCount()}";
