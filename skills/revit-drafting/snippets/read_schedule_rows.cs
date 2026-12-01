// Read one schedule's body as displayed: a page of rows.
// READ, transactionMode none
// INPUTS
long scheduleId = 0;
int skip = 0;
int maxRows = 40;

var s = document.GetElement(new ElementId(scheduleId)) as ViewSchedule;
if (s == null) return $"FAIL: {scheduleId} is not a schedule";
var body = s.GetTableData().GetSectionData(SectionType.Body);
int rows = body.NumberOfRows, cols = body.NumberOfColumns;
var lines = Enumerable.Range(skip, Math.Max(0, Math.Min(maxRows, rows - skip)))
    .Select(r => string.Join(" | ", Enumerable.Range(0, cols).Select(c => s.GetCellText(SectionType.Body, r, c))));
return $"{rows} rows, {cols} columns, {Math.Max(0, rows - skip - maxRows)} omitted\n" + string.Join("\n", lines);
