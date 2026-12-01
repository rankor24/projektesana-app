// Make one view active, for tools that only work on the active view. Changes no model data.
// READ, transactionMode none (the API refuses this inside a transaction)
// INPUTS
long viewId = 0;

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var uiDoc = new UIDocument(document);
uiDoc.ActiveView = v;
return $"active view now {uiDoc.ActiveView.Id.Value} '{uiDoc.ActiveView.Name}'";
