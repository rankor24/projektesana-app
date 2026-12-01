// Create one callout view in a parent plan, section, elevation or detail view.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates, opposite corners of the callout)
long parentViewId = 0;
long viewFamilyTypeId = 0; // Detail type, or the parent's ViewFamily; a ceiling plan parent needs a CeilingPlan type
double x1 = 0, y1 = 0, z1 = 0, x2 = 0, y2 = 0, z2 = 0;
string name = "";
int scale = 20;

XYZ a = new XYZ(x1, y1, z1) / 304.8, b = new XYZ(x2, y2, z2) / 304.8;
var v = ViewSection.CreateCallout(document, new ElementId(parentViewId), new ElementId(viewFamilyTypeId), a, b);
v.Name = name;
if (v.ViewTemplateId == ElementId.InvalidElementId) v.Scale = scale;
return $"callout {v.Id.Value} '{v.Name}' 1:{v.Scale} parent {parentViewId}";
