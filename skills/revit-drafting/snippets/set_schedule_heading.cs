// Set the column heading of one field in one schedule.
// WRITE, transactionMode auto
// INPUTS
long scheduleId = 0;
string fieldName = ""; // from the "used" line of read_schedule_fields
string heading = "";

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var def = s.Definition;
var field = Enumerable.Range(0, def.GetFieldCount()).Select(i => def.GetField(i))
    .FirstOrDefault(f => f.GetName() == fieldName);
if (field == null) return $"FAIL: '{fieldName}' is not a column of this schedule";
string before = field.ColumnHeading;
field.ColumnHeading = heading;
return $"'{fieldName}' heading '{before}' -> '{field.ColumnHeading}' on {scheduleId}";
