// Rotate one element about a vertical axis, positive is counter-clockwise.
// ABORT if its plan angle is not as expected. WRITE, transactionMode auto
// INPUTS
long elementId = 0;
double pivotXMm = 0, pivotYMm = 0;
double angleDeg = 90, expectAngleDeg = 0;   // expectAngleDeg: plan angle now, from element_info.cs

double mm = 1 / 304.8;
var e = document.GetElement(new ElementId(elementId));
if (e == null || e.Pinned) return $"FAIL: {elementId} is missing or pinned";
XYZ Facing() => e.Location is LocationCurve c ? c.Curve.GetEndPoint(1) - c.Curve.GetEndPoint(0)
    : e.Location is LocationPoint p ? new XYZ(Math.Cos(p.Rotation), Math.Sin(p.Rotation), 0) : null;
double Deg(XYZ v) => Math.Atan2(v.Y, v.X) * 180 / Math.PI;
double Gap(double a, double b) => Math.Abs(Math.IEEERemainder(a - b, 360));
var before = Facing();
if (before == null) return $"FAIL: {elementId} has no plan angle";
if (Gap(Deg(before), expectAngleDeg) > 0.02) return $"ABORT: plan angle is {Deg(before):F2}";
var pivot = new XYZ(pivotXMm * mm, pivotYMm * mm, 0);
using var sub = new SubTransaction(document);
sub.Start();
var axis = Line.CreateBound(pivot, pivot + XYZ.BasisZ);
ElementTransformUtils.RotateElement(document, e.Id, axis, angleDeg * Math.PI / 180);
document.Regenerate();
double off = Gap(Deg(Facing()), Deg(before) + angleDeg);
if (off <= 0.02) sub.Commit();
else sub.RollBack();
return off <= 0.02 ? $"OK {elementId} rotated {angleDeg} deg" : $"FAIL: turn was {off:F2} deg off, rolled back";
