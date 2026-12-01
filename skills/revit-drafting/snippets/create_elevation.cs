// Create one elevation: a new marker at a plan point with one view on it. Direction is read back.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates)
long viewFamilyTypeId = 0; // ViewFamily Elevation
long planViewId = 0;       // plan where the marker shows
double x = 0, y = 0;
int index = 0;             // 0 to 3, sets the direction
string name = "";
int scale = 50;

var plan = document.GetElement(new ElementId(planViewId)) as ViewPlan;
if (plan == null) return $"FAIL: {planViewId} is not a plan view";
var point = new XYZ(x / 304.8, y / 304.8, plan.GenLevel.ProjectElevation);
var marker = ElevationMarker.CreateElevationMarker(document, new ElementId(viewFamilyTypeId), point, scale);
var v = marker.CreateElevation(document, plan.Id, index);
v.Name = name;
XYZ look = v.ViewDirection.Negate();
return $"marker {marker.Id.Value} view {v.Id.Value} '{v.Name}' 1:{v.Scale} looks ({look.X:F3}, {look.Y:F3})";
