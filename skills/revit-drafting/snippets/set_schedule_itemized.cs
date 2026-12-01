// Turn itemizing on or off for one schedule. false combines grouped elements onto one row, for count schedules.
// WRITE, transactionMode auto
// INPUTS
long scheduleId = 0;
bool itemize = false;

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var def = s.Definition;
bool before = def.IsItemized;
def.IsItemized = itemize;
return $"schedule {scheduleId} itemized {before} -> {def.IsItemized}, {def.GetSortGroupFieldCount()} sort levels";
