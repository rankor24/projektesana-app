// Set one plane of one plan's view range, as an offset from that plane's level. Read planes with read_view_state.
// WRITE, transactionMode auto
// INPUTS (mm)
long viewId = 0;
PlanViewPlane plane = PlanViewPlane.CutPlane; // TopClipPlane, CutPlane, BottomClipPlane, ViewDepthPlane
double offset = 1200;

var v = document.GetElement(new ElementId(viewId)) as ViewPlan;
if (v == null) return $"FAIL: {viewId} is not a plan view";
var range = v.GetViewRange();
double before = range.GetOffset(plane) * 304.8;
range.SetOffset(plane, offset / 304.8);
v.SetViewRange(range);
double now = v.GetViewRange().GetOffset(plane) * 304.8;
if (Math.Abs(now - offset) > 0.5) return $"FAIL: {plane} stayed at {now:F0} mm, template {v.ViewTemplateId.Value}";
return $"view {viewId} {plane} {before:F0} -> {now:F0} mm from {document.GetElement(range.GetLevelId(plane))?.Name}";
