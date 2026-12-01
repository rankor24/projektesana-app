// Set one parameter on one view: rename with "View Name", or set Title on Sheet or a browser organisation field.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
string paramName = ""; // exactly as Revit shows it
string value = "";

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var p = v.LookupParameter(paramName);
if (p == null) return $"FAIL: '{paramName}' is not on view {viewId}";
if (p.IsReadOnly) return $"FAIL: '{paramName}' is read-only, a view template may control it";
bool ok = p.StorageType == StorageType.String ? p.Set(value) : p.SetValueString(value);
string now = p.AsString() ?? p.AsValueString();
if (!ok) return $"FAIL: '{paramName}' refused '{value}', still '{now}'";
return $"view {viewId} '{paramName}' now '{now}'";
