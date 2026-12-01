// Planes K1 / K2 at Malas atkape from Left / Right, with labelled dimensions. Regenerate before NewDimension,
// or it fails "references are not geometric references". Needs reg_common. WRITE (family doc), mode none.
T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var h = G<Document>("famKH"); var fm = h.FamilyManager; var rp = G<Func<Document,string,ReferencePlane>>("uRp");
var v = new FilteredElementCollector(h).OfClass(typeof(ViewPlan)).Cast<ViewPlan>().First(q => !q.IsTemplate);
var L = rp(h, "Left"); var R = rp(h, "Right"); var a = fm.get_Parameter("Malas atkape");
double e = h.FamilyManager.CurrentType.AsDouble(a) ?? 0.5;
using (var t = new Transaction(h, "MCP K planes")) { t.Start();
  var k1 = h.FamilyCreate.NewReferencePlane(new XYZ(e, -3, 0), new XYZ(e, 3, 0), XYZ.BasisZ, v); k1.Name = "K1";
  double x2 = R.BubbleEnd.X - e;
  var k2 = h.FamilyCreate.NewReferencePlane(new XYZ(x2, -3, 0), new XYZ(x2, 3, 0), XYZ.BasisZ, v); k2.Name = "K2";
  h.Regenerate();
  var r1 = new ReferenceArray(); r1.Append(L.GetReference()); r1.Append(k1.GetReference());
  h.FamilyCreate.NewDimension(v, Line.CreateBound(new XYZ(0, 2, 0), new XYZ(1, 2, 0)), r1).FamilyLabel = a;
  var r2 = new ReferenceArray(); r2.Append(k2.GetReference()); r2.Append(R.GetReference());
  h.FamilyCreate.NewDimension(v, Line.CreateBound(new XYZ(0, 2.5, 0), new XYZ(1, 2.5, 0)), r2).FamilyLabel = a;
  t.Commit(); }
return "OK K1/K2";
