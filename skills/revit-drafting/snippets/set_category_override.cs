// Replace one category's graphic overrides in one view or view template: line colour, weight, halftone.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0; // a template id edits the template, which changes every view using it
BuiltInCategory category = BuiltInCategory.OST_Walls;
int red = -1, green = 0, blue = 0; // red -1 = no colour override
int lineWeight = 0;                // 0 = no weight override
bool halftone = false;

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
if (v.ViewTemplateId != ElementId.InvalidElementId)
    return $"ABORT: view is under template {v.ViewTemplateId.Value} {document.GetElement(v.ViewTemplateId)?.Name}";
var catId = new ElementId(category);
if (!v.IsCategoryOverridable(catId)) return $"FAIL: {category} cannot be overridden in {v.ViewType} '{v.Name}'";
var ogs = new OverrideGraphicSettings();
if (red >= 0) ogs.SetProjectionLineColor(new Color((byte)red, (byte)green, (byte)blue));
if (lineWeight > 0) ogs.SetProjectionLineWeight(lineWeight);
ogs.SetHalftone(halftone);
v.SetCategoryOverrides(catId, ogs);
return $"{category} overridden in {viewId}: rgb {red},{green},{blue} weight {lineWeight} halftone {halftone}";
