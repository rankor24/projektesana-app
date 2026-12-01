// Place one schedule on one sheet at a point. One placement per call.
// WRITE, transactionMode auto
// INPUTS (mm on the sheet)
long sheetId = 0;
long scheduleId = 0;
double x = 0, y = 0;

var sheet = document.GetElement(new ElementId(sheetId)) as ViewSheet;
if (sheet == null) return $"FAIL: {sheetId} is not a sheet";
using var sub = new SubTransaction(document);
sub.Start();
var inst = ScheduleSheetInstance.Create(document, sheet.Id, new ElementId(scheduleId), new XYZ(x, y, 0) / 304.8);
document.Regenerate();
var b = inst.get_BoundingBox(sheet);
if (b == null)
{
    sub.RollBack();
    return "FAIL: schedule has no box on the sheet, rolled back";
}
sub.Commit();
return $"schedule instance {inst.Id.Value} on {sheet.SheetNumber}, "
    + $"min ({b.Min.X * 304.8:F0}, {b.Min.Y * 304.8:F0}) max ({b.Max.X * 304.8:F0}, {b.Max.Y * 304.8:F0})";
