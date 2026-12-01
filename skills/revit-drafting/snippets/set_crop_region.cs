// Set one view's rectangular crop from two opposite corners and turn the crop on. Aborts on a sketched crop.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates; z is ignored in a plan)
long viewId = 0;
double x1 = 0, y1 = 0, z1 = 0, x2 = 0, y2 = 0, z2 = 0;
bool? showFrame = null; // null keeps the frame as it is

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
if (v.GetCropRegionShapeManager().ShapeSet) return $"ABORT: view {viewId} has a sketched crop, nothing changed";
var crop = v.CropBox;
var toView = crop.Transform.Inverse;
XYZ a = toView.OfPoint(new XYZ(x1, y1, z1) / 304.8), b = toView.OfPoint(new XYZ(x2, y2, z2) / 304.8);
crop.Min = new XYZ(Math.Min(a.X, b.X), Math.Min(a.Y, b.Y), crop.Min.Z);
crop.Max = new XYZ(Math.Max(a.X, b.X), Math.Max(a.Y, b.Y), crop.Max.Z);
v.CropBoxActive = true;
v.CropBox = crop;
if (showFrame.HasValue) v.CropBoxVisible = showFrame.Value;
var r = v.CropBox;
return $"view {viewId} crop {(r.Max.X - r.Min.X) * 304.8:F0} x {(r.Max.Y - r.Min.Y) * 304.8:F0} mm, "
    + $"asked {Math.Abs(a.X - b.X) * 304.8:F0} x {Math.Abs(a.Y - b.Y) * 304.8:F0}, frame visible {v.CropBoxVisible}";
