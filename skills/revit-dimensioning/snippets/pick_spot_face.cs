// Reference and point for spot_elevation.cs: top, bottom or a string. READ, transactionMode none
long VIEW_ID = 0, ELEMENT_ID = 0;
string PICK = "top";      // top, bottom, or a string from list_faces.cs
double[] AT = { 0, 0 };   // view U V mm

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
var e = document.GetElement(new ElementId(ELEMENT_ID));
if (view == null || e == null) return "ABORT: id not found";
XYZ right = view.RightDirection, up = view.UpDirection, normal = view.ViewDirection;
XYZ plane = view is ViewPlan ? XYZ.BasisZ * view.GenLevel.ProjectElevation : view.Origin;
XYZ at = (right * AT[0] + up * AT[1]) / 304.8 + normal * plane.DotProduct(normal);
int sign = PICK == "top" ? 1 : PICK == "bottom" ? -1 : 0;   // 0: PICK is a string
var face = e.get_Geometry(new Options { ComputeReferences = true }).OfType<Solid>()
    .SelectMany(s => s.Faces.OfType<PlanarFace>())
    .Where(f => f.Reference != null && f.FaceNormal.Z * sign > 0.99 && f.Project(at) != null)
    .OrderByDescending(f => f.Project(at).XYZPoint.Z * sign).FirstOrDefault();
if (sign != 0 && face == null) return $"FAILED: no {PICK} face at AT";
string text = sign != 0 ? face.Reference.ConvertToStableRepresentation(document) : PICK;
XYZ pt = sign != 0 ? face.Project(at).XYZPoint : at;
string z = sign != 0 ? $"face Z {pt.Z * 304.8:F1} mm internal" : "no Z read";
double Mm(XYZ axis) => pt.DotProduct(axis) * 304.8;
return $"AT {Mm(right):F9} {Mm(up):F9} {Mm(normal):F9} | {z}\nREF {text}";
