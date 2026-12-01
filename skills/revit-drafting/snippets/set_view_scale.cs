// Set one view's scale. A template may control it, so the value is read back.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
int scale = 100; // denominator: 100 = 1:100

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
int before = v.Scale;
v.Scale = scale;
if (v.Scale != scale) return $"FAIL: view {viewId} stayed 1:{v.Scale}, template {v.ViewTemplateId.Value}";
return $"view {viewId} 1:{before} -> 1:{v.Scale}, template {v.ViewTemplateId.Value}";
