// Add the recessed tympanum and the raking-cornice ring (pitch ~23 deg), then save the file. The doc stays open
// for add_surround_pediment.cs. Needs reg_common_family. WRITE (family doc), transactionMode none.
string name = "BD427 - Frontons"; string dir = @"C:\Users\B30.PROJECT\Downloads\BD427_families\";

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>(name); var hw = (int)G<double>("pedHw"); int ap = 120 + (int)(hw * 0.42);
var lp = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop");
Func<double,double,XYZ> m = (x, z) => new XYZ(x, 0, z) / 304.8;
var b = lp($"{-hw + 60},120;{hw - 60},120;0,{ap - 50}", m);
var c = lp($"{-hw},120;{hw},120;0,{ap}", m);
c.Append(lp($"{-hw + 140},170;{hw - 140},170;0,{ap - 110}", m).get_Item(0));
var As = G<Action<Document,Element,BuiltInParameter,string>>("uAs");
using (var t = new Transaction(fd, "MCP pediment gable")) { t.Start();
  var sp = SketchPlane.Create(fd, G<Func<Document,string,ReferencePlane>>("uRp")(fd, "Y").Id);
  As(fd, fd.FamilyCreate.NewExtrusion(true, b, sp, 60 / 304.8), BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  As(fd, fd.FamilyCreate.NewExtrusion(true, c, sp, 120 / 304.8), BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  t.Commit(); }
var so = new SaveAsOptions(); so.OverwriteExistingFile = true; fd.SaveAs(dir + name + ".rfa", so);
return "OK " + name + " saved, apex " + ap;
