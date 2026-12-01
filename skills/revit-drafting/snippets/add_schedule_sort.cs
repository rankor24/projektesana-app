// Add one sort or group level to one schedule. Leaves itemizing as it is; set_schedule_itemized.cs changes that.
// WRITE, transactionMode auto
// INPUTS
long scheduleId = 0;
string fieldName = ""; // must already be a column
bool ascending = true;

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var def = s.Definition;
var field = Enumerable.Range(0, def.GetFieldCount()).Select(i => def.GetField(i))
    .FirstOrDefault(f => f.GetName() == fieldName);
if (field == null) return $"FAIL: '{fieldName}' is not a column of this schedule";
var order = ascending ? ScheduleSortOrder.Ascending : ScheduleSortOrder.Descending;
def.AddSortGroupField(new ScheduleSortGroupField(field.FieldId, order));
return $"sort on '{fieldName}' added, {def.GetSortGroupFieldCount()} sort levels, itemized {def.IsItemized}";
