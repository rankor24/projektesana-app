// Add one profile extrusion to a line-based family: sketched on Left, end face locked to Right, visibility = flag.
// pts "proj,z;..." mm from the instance level. Needs reg_common_family. WRITE (family doc), transactionMode none.
string docKey = "famRun"; string flag = "Cokols";
string pts = "0,-500;60,-500;60,40;30,70;30,100;0,100";

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>(docKey); var rp = G<Func<Document,string,ReferencePlane>>("uRp");
var As = G<Action<Document,Element,BuiltInParameter,string>>("uAs");
var caa = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop")(pts, (a, z) => new XYZ(0, -a, z) / 304.8);
var L = rp(fd, "Left"); var R = rp(fd, "Right");
using (var t = new Transaction(fd, "MCP run ext")) { t.Start();
  var e = fd.FamilyCreate.NewExtrusion(true, caa, SketchPlane.Create(fd, L.Id), R.BubbleEnd.X); fd.Regenerate();
  var face = e.get_Geometry(new Options { ComputeReferences = true }).OfType<Solid>()
    .SelectMany(s => s.Faces.Cast<Face>()).OfType<PlanarFace>().First(q => q.FaceNormal.X > 0.99);
  fd.FamilyCreate.NewAlignment(G<Func<Document,ViewPlan>>("uPlan")(fd), R.GetReference(), face.Reference);
  As(fd, e, BuiltInParameter.IS_VISIBLE_PARAM, flag); As(fd, e, BuiltInParameter.MATERIAL_ID_PARAM, "Materials");
  t.Commit(); }
return "OK " + flag + " extrusion added";
