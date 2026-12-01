// Nested console body (shared Generic Model; origin = console top at the fascia face; goes -Y out, -Z down).
// Shared so Materials is set in the project (trap 9). Doc "famKon". Needs reg_common_family. Family doc, mode none.
string body = "0,0;-470,0;-470,-110;-400,-150;-300,-200;-200,-280;-120,-380;-60,-450;0,-450";   // y,z mm
double hw = 90;   // half width

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Func<string,Document>>("uNew")("Metric Generic Model"); var fm = fd.FamilyManager;
var caa = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop")(body, (y, z) => new XYZ(0, y, z) / 304.8);
var lr = G<Func<Document,string,ReferencePlane>>("uRp")(fd, "X");
using (var t = new Transaction(fd, "MCP console")) { t.Start();
  fm.NewType("BD427"); fd.OwnerFamily.get_Parameter(BuiltInParameter.FAMILY_SHARED).Set(1);
  fm.AddParameter("Materials", GroupTypeId.Materials, SpecTypeId.Reference.Material, false);
  var e = fd.FamilyCreate.NewExtrusion(true, caa, SketchPlane.Create(fd, lr.Id), hw / 304.8);
  e.get_Parameter(BuiltInParameter.EXTRUSION_START_PARAM).Set(-hw / 304.8);
  G<Action<Document,Element,BuiltInParameter,string>>("uAs")(fd, e, BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  t.Commit(); }
AppDomain.CurrentDomain.SetData("famKon", fd);
return "famKon ready";
