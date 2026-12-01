// Place one view on one sheet, centred on a point. One viewport per call, always.
// WRITE, transactionMode auto
// INPUTS (mm on the sheet; take the frame from read_sheet_layout, the origin varies by title block)
long sheetId = 0;
long viewId = 0;
double centreX = 0, centreY = 0;

ElementId sheet = new ElementId(sheetId), view = new ElementId(viewId);
if (!Viewport.CanAddViewToSheet(document, sheet, view))
    return $"FAIL: view {viewId} cannot go on sheet {sheetId}; it may already be placed, be empty, or be a schedule";
using var sub = new SubTransaction(document);
sub.Start();
var vp = Viewport.Create(document, sheet, view, new XYZ(centreX, centreY, 0) / 304.8);
document.Regenerate();
var o = vp.GetBoxOutline();
double w = (o.MaximumPoint.X - o.MinimumPoint.X) * 304.8, h = (o.MaximumPoint.Y - o.MinimumPoint.Y) * 304.8;
if (w < 1 || h < 1)
{
    sub.RollBack();
    return $"FAIL: viewport for {viewId} had no size, rolled back";
}
sub.Commit();
return $"viewport {vp.Id.Value} view {viewId} on sheet {sheetId}, {w:F0} x {h:F0} mm, "
    + $"min ({o.MinimumPoint.X * 304.8:F0}, {o.MinimumPoint.Y * 304.8:F0})";
