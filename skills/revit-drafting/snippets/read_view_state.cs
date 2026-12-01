// One view's scale, detail level, template, directions and a plan's view range. Crop: read_view_crop.
// READ, transactionMode none
// INPUTS
long viewId = 0; // 0 = active view

var v = viewId == 0 ? document.ActiveView : document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
string Dir(XYZ d) => $"({d.X:F3}, {d.Y:F3}, {d.Z:F3})";
int? scale = v.get_Parameter(BuiltInParameter.VIEW_SCALE)?.AsInteger();
var sb = new System.Text.StringBuilder();
sb.AppendLine($"{v.Id.Value} | {v.ViewType} | {v.Name} | 1:{scale} | {v.DetailLevel}");
sb.AppendLine($"template {v.ViewTemplateId.Value} {document.GetElement(v.ViewTemplateId)?.Name}");
if (v.IsTemplate || v is ViewSchedule) return sb.ToString();
sb.AppendLine($"toward viewer {Dir(v.ViewDirection)} right {Dir(v.RightDirection)} up {Dir(v.UpDirection)}");
var range = (v as ViewPlan)?.GetViewRange();
string Off(PlanViewPlane p) => $"{range.GetOffset(p) * 304.8:F0}";
if (range != null)
    sb.AppendLine($"view range mm: top {Off(PlanViewPlane.TopClipPlane)} cut {Off(PlanViewPlane.CutPlane)} "
        + $"bottom {Off(PlanViewPlane.BottomClipPlane)} depth {Off(PlanViewPlane.ViewDepthPlane)}");
return sb.ToString();
