// L-courses for famQ: A (+X) aL/aS, B (+Y) bS/bL (pier 150/150); i*H..(i+1)*H-Suve. Family doc, mode none.
int aL = 900, aS = 600, bL = 900, bS = 600, pr = 40, max = 14;

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>("famQ"); var fm = fd.FamilyManager;
var As = G<Action<Document,Element,BuiltInParameter,string>>("uAs");
var lp = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop");
Action<string,ForgeTypeId,string> P = (n, s, f) => fm.SetFormula(fm.AddParameter(n, GroupTypeId.Geometry, s, true), f);
using (var t = new Transaction(fd, "MCP courses")) { t.Start();
  var sp = SketchPlane.Create(fd, G<Func<Document,string,ReferencePlane>>("uRp")(fd, "Z").Id);
  for (int i = 0; i < max; i++) {
    int a = i % 2 == 0 ? aL : aS, b = i % 2 == 0 ? bS : bL; string z = "z" + i;
    var caa = lp($"{-pr},{-pr};{a},{-pr};{a},0;0,0;0,{b};{-pr},{b}", (x, y) => new XYZ(x, y, 0) / 304.8);
    P(z + "a", SpecTypeId.Length, i + " * H"); P(z + "b", SpecTypeId.Length, (i + 1) + " * H - Suve");
    P("v" + i, SpecTypeId.Boolean.YesNo, "Karta skaits > " + i);
    var e = fd.FamilyCreate.NewExtrusion(true, caa, sp, 1);
    As(fd, e, BuiltInParameter.EXTRUSION_END_PARAM, z + "b");
    As(fd, e, BuiltInParameter.EXTRUSION_START_PARAM, z + "a");
    As(fd, e, BuiltInParameter.IS_VISIBLE_PARAM, "v" + i); As(fd, e, BuiltInParameter.MATERIAL_ID_PARAM, "Materials"); }
  t.Commit(); }
return "OK " + max + " courses";
