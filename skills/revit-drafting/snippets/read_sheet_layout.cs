// One sheet's title block, viewport and schedule boxes in sheet mm.
// READ, transactionMode none
// INPUTS
long sheetId = 0;
int maxRows = 40;

var sheet = document.GetElement(new ElementId(sheetId)) as ViewSheet;
if (sheet == null) return $"FAIL: {sheetId} is not a sheet";
string Mm(XYZ p) => $"({p.X * 304.8:F0}, {p.Y * 304.8:F0})";
string Box(BoundingBoxXYZ b) => b == null ? "no box" : $"min {Mm(b.Min)} max {Mm(b.Max)}";
var rows = new FilteredElementCollector(document, sheet.Id).OfCategory(BuiltInCategory.OST_TitleBlocks)
    .WhereElementIsNotElementType()
    .Select(e => $"title block {e.Id.Value} '{e.Name}' {Box(e.get_BoundingBox(sheet))}").ToList();
foreach (var id in sheet.GetAllViewports())
{
    var vp = document.GetElement(id) as Viewport;
    var o = vp.GetBoxOutline();
    rows.Add($"viewport {id.Value} view {vp.ViewId.Value} type {vp.GetTypeId().Value} "
        + $"min {Mm(o.MinimumPoint)} max {Mm(o.MaximumPoint)}");
}
var schedules = new FilteredElementCollector(document, sheet.Id).OfClass(typeof(ScheduleSheetInstance));
foreach (var s in schedules.Cast<ScheduleSheetInstance>())
{
    string kind = s.IsTitleblockRevisionSchedule ? "title block revision schedule" : "schedule";
    rows.Add($"{kind} {s.Id.Value} '{s.Name}' at {Mm(s.Point)} {Box(s.get_BoundingBox(sheet))}");
}
return $"{sheet.SheetNumber} | {sheet.Name} | {rows.Count} rows, {Math.Max(0, rows.Count - maxRows)} omitted\n"
    + string.Join("\n", rows.Take(maxRows));
