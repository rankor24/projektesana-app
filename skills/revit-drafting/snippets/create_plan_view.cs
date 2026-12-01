// Create one plan view on one level; the view family type decides floor, ceiling or structural.
// WRITE, transactionMode auto
// INPUTS
long viewFamilyTypeId = 0; // from read_view_family_types
long levelId = 0;
string name = "";
int scale = 100;

var v = ViewPlan.Create(document, new ElementId(viewFamilyTypeId), new ElementId(levelId));
v.Name = name;
if (v.ViewTemplateId == ElementId.InvalidElementId) v.Scale = scale;
return $"view {v.Id.Value} '{v.Name}' 1:{v.Scale} template {v.ViewTemplateId.Value}";
