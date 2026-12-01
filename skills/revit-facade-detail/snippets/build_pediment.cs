// Start a shared pediment family (origin = centre bottom on the wall face) with base cornice 120 x 120. hw = half
// the architrave outer width (flush; 1150 for a 2000 window). Needs reg_common_family. Family doc, mode none.
string name = "BD427 - Frontons"; int hw = 820;   // integer mm

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Func<string,Document>>("uNew")("Metric Generic Model"); var fm = fd.FamilyManager;
var fr = G<Func<Document,string,ReferencePlane>>("uRp")(fd, "Y");
var caa = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop")(
  $"{-hw},0;{hw},0;{hw},120;{-hw},120", (x, z) => new XYZ(x, 0, z) / 304.8);
using (var t = new Transaction(fd, "MCP pediment base")) { t.Start();
  fm.NewType("BD427"); fd.OwnerFamily.get_Parameter(BuiltInParameter.FAMILY_SHARED).Set(1);
  fm.AddParameter("Materials", GroupTypeId.Materials, SpecTypeId.Reference.Material, false);
  var e = fd.FamilyCreate.NewExtrusion(true, caa, SketchPlane.Create(fd, fr.Id), 120 / 304.8);
  G<Action<Document,Element,BuiltInParameter,string>>("uAs")(fd, e, BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  t.Commit(); }
AppDomain.CurrentDomain.SetData(name, fd); AppDomain.CurrentDomain.SetData("pedHw", (double)hw);
return "OK " + name + " base; next build_pediment_gable.cs";
