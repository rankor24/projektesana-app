// Add one filter to one schedule, on an existing column.
// WRITE, transactionMode auto
// INPUTS (fill the one value the field takes; Has... filter types take none)
long scheduleId = 0;
string fieldName = "";
ScheduleFilterType filterType = ScheduleFilterType.Equal;
string textValue = "";   // text fields
int? intValue = null;    // integer and Yes/No, Yes = 1
double? lengthMm = null; // length fields
double? rawValue = null; // other numbers, internal units (area in ft2)
long elementValue = 0;   // element fields, e.g. Level

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var def = s.Definition;
var field = Enumerable.Range(0, def.GetFieldCount()).Select(i => def.GetField(i))
    .FirstOrDefault(f => f.GetName() == fieldName);
if (field == null) return $"FAIL: '{fieldName}' is not a column";
var id = field.FieldId;
var filter = filterType.ToString().StartsWith("Has") ? new ScheduleFilter(id, filterType)
    : elementValue != 0 ? new ScheduleFilter(id, filterType, new ElementId(elementValue))
    : intValue.HasValue ? new ScheduleFilter(id, filterType, intValue.Value)
    : lengthMm.HasValue ? new ScheduleFilter(id, filterType, lengthMm.Value / 304.8)
    : rawValue.HasValue ? new ScheduleFilter(id, filterType, rawValue.Value)
    : new ScheduleFilter(id, filterType, textValue);
def.AddFilter(filter);
return $"filter on '{fieldName}' added, {def.GetFilterCount()} filters";
