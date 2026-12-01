// Create one empty drafting view.
// WRITE, transactionMode auto
// INPUTS
long viewFamilyTypeId = 0; // ViewFamily Drafting
string name = "";
int scale = 20;

var v = ViewDrafting.Create(document, new ElementId(viewFamilyTypeId));
v.Name = name;
if (v.ViewTemplateId == ElementId.InvalidElementId) v.Scale = scale;
return $"drafting view {v.Id.Value} '{v.Name}' 1:{v.Scale}";
