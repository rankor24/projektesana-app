// Move one element by a vector. ABORT if it is not where expected, so a resend cannot move it twice.
// WRITE, transactionMode auto
// INPUTS
long elementId = 0;
double dxMm = 0, dyMm = 0, dzMm = 0;
double expectMinXMm = 0, expectMinYMm = 0, expectMinZMm = 0;   // box min before the move, from element_info.cs

double mm = 1 / 304.8;
var e = document.GetElement(new ElementId(elementId));
if (e == null || e.Pinned) return $"FAIL: {elementId} is missing or pinned";
var before = e.get_BoundingBox(null)?.Min;
if (before == null) return $"FAIL: {elementId} has no box to guard or measure the move";
var expected = new XYZ(expectMinXMm * mm, expectMinYMm * mm, expectMinZMm * mm);
if (before.DistanceTo(expected) > mm)
    return $"ABORT: box min is ({before.X / mm:F1}, {before.Y / mm:F1}, {before.Z / mm:F1}). Reconcile first";
var vector = new XYZ(dxMm * mm, dyMm * mm, dzMm * mm);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    ElementTransformUtils.MoveElement(document, e.Id, vector);
    document.Regenerate();
    var shift = e.get_BoundingBox(null).Min - before;
    bool moved = shift.DistanceTo(vector) <= mm;
    if (moved) sub.Commit();
    else sub.RollBack();
    string measured = $"({shift.X / mm:F0}, {shift.Y / mm:F0}, {shift.Z / mm:F0}) mm";
    return moved ? $"OK {elementId} moved, measured {measured}" : $"FAIL: measured {measured}, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
