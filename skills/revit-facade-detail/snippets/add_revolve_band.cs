// Revolve one band around a round corner column (arc walls that refuse sweeps). Doc = docKey (Generic Model with a
// type + Materials). Axis = family origin = arc centre; r0 = outer face radius; "proj,z" mm from the level; angles
// in degrees, ends buried in neighbour walls. Place at the arc centre. Needs reg_common_family. Family doc, mode none.
string docKey = "famRing"; double r0 = 501, a1 = 60, a2 = 195;
string pts = "0,-500;60,-500;60,40;30,70;30,100;0,100";

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>(docKey); var fr = G<Func<Document,string,ReferencePlane>>("uRp")(fd, "Y");
var caa = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop")(pts,
  (a, z) => new XYZ(r0 - 5 + a, 0, z) / 304.8);
using (var t = new Transaction(fd, "MCP revolve")) { t.Start();
  var e = fd.FamilyCreate.NewRevolution(true, caa, SketchPlane.Create(fd, fr.Id),
    Line.CreateBound(XYZ.Zero, XYZ.BasisZ), a1 * Math.PI / 180, a2 * Math.PI / 180);
  G<Action<Document,Element,BuiltInParameter,string>>("uAs")(fd, e, BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  t.Commit(); }
return "OK revolve " + a1 + ".." + a2;
