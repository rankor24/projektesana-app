// Add one mitred corner sweep to famCor along (-leg,0)->(0,0)->(0,leg); Revit mitres the turn. legMm = 2 leaves
// only the wedge outside both face lines (no seams, trap 3). Profile in XY: X = -proj, Y = z. Needs
// reg_common_family. WRITE (family doc), transactionMode none.
string flag = "Cokols"; double legMm = 2;
string pts = "0,-500;60,-500;60,40;30,70;30,100;0,100";

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>("famCor"); double lg = legMm / 304.8;
var As = G<Action<Document,Element,BuiltInParameter,string>>("uAs");
var caa = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop")(pts, (a, z) => new XYZ(-a, z, 0) / 304.8);
var path = new CurveArray();
path.Append(Line.CreateBound(new XYZ(-lg, 0, 0), XYZ.Zero)); path.Append(Line.CreateBound(XYZ.Zero, new XYZ(0, lg, 0)));
using (var t = new Transaction(fd, "MCP corner sweep")) { t.Start();
  var sp = SketchPlane.Create(fd, Plane.CreateByNormalAndOrigin(XYZ.BasisZ, XYZ.Zero));
  var pr = fd.Application.Create.NewCurveLoopsProfile(caa);
  var e = fd.FamilyCreate.NewSweep(true, path, sp, pr, 0, ProfilePlaneLocation.Start);
  As(fd, e, BuiltInParameter.IS_VISIBLE_PARAM, flag); As(fd, e, BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  t.Commit(); }
return "OK corner sweep " + flag;
