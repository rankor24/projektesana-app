// One view's crop: active, visible, size in mm and on paper, corners in model mm.
// READ, transactionMode none
// INPUTS
long viewId = 0; // 0 = active view

var v = viewId == 0 ? document.ActiveView : document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
if (v.IsTemplate || v is ViewSchedule) return $"FAIL: {v.ViewType} '{v.Name}' has no crop";
string Mm(XYZ p) => $"({p.X * 304.8:F0}, {p.Y * 304.8:F0}, {p.Z * 304.8:F0})";
var c = v.CropBox;
if (c == null) return $"FAIL: {v.ViewType} '{v.Name}' has no crop";
double w = (c.Max.X - c.Min.X) * 304.8, h = (c.Max.Y - c.Min.Y) * 304.8;
return $"crop active {v.CropBoxActive} visible {v.CropBoxVisible} width {w:F0} height {h:F0} mm, "
    + $"on paper {w / v.Scale:F0} x {h / v.Scale:F0} mm\n"
    + $"crop corners {Mm(c.Transform.OfPoint(c.Min))} {Mm(c.Transform.OfPoint(c.Max))}";
