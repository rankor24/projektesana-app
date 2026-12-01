// Add one existing filter to one view or view template and set whether it shows.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;   // a template id edits the template, which changes every view using it
long filterId = 0; // from read_view_filters
bool visible = true;

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
if (v.ViewTemplateId != ElementId.InvalidElementId)
    return $"ABORT: view is under template {v.ViewTemplateId.Value} {document.GetElement(v.ViewTemplateId)?.Name}";
var id = new ElementId(filterId);
if (!v.IsFilterApplied(id)) v.AddFilter(id);
v.SetFilterVisibility(id, visible);
return $"filter {filterId} {document.GetElement(id)?.Name} visible={v.GetFilterVisibility(id)} on {viewId}";
