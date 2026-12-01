// Create one view template from an existing view's settings.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
string name = "";

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var template = v.CreateViewTemplate();
template.Name = name;
return $"template {template.Id.Value} '{template.Name}' from view {viewId}";
