// Set one view's detail level. Aborts if the view does not allow the change.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
ViewDetailLevel level = ViewDetailLevel.Medium; // Coarse, Medium, Fine

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
if (!v.CanModifyDetailLevel())
    return $"ABORT: detail level of view {viewId} cannot be changed, template {v.ViewTemplateId.Value}";
var before = v.DetailLevel;
v.DetailLevel = level;
return $"view {viewId} detail {before} -> {v.DetailLevel}";
