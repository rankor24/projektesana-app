// Hide or show one category in one view or view template.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0; // a template id edits the template, which changes every view using it
BuiltInCategory category = BuiltInCategory.OST_Furniture;
bool hidden = true;

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
if (v.ViewTemplateId != ElementId.InvalidElementId)
    return $"ABORT: view is under template {v.ViewTemplateId.Value} {document.GetElement(v.ViewTemplateId)?.Name}";
var catId = new ElementId(category);
if (!v.CanCategoryBeHidden(catId)) return $"FAIL: {category} cannot be hidden in {v.ViewType} '{v.Name}'";
v.SetCategoryHidden(catId, hidden);
return $"{category} hidden={v.GetCategoryHidden(catId)} in {viewId}";
