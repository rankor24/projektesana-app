// Plane "Centrs" at Puse (= Length / 2) from Left, by a labelled dimension, so nested pediments stay centred.
// Needs reg_common_family. WRITE (family doc), transactionMode none.
T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>("famApm"); var L = G<Func<Document,string,ReferencePlane>>("uRp")(fd, "Left");
var v = G<Func<Document,ViewPlan>>("uPlan")(fd); double x = 600 / 304.8;
using (var t = new Transaction(fd, "MCP centre plane")) { t.Start();
  var c = fd.FamilyCreate.NewReferencePlane(new XYZ(x, -3, 0), new XYZ(x, 3, 0), XYZ.BasisZ, v);
  c.Name = "Centrs"; fd.Regenerate();
  var ra = new ReferenceArray(); ra.Append(L.GetReference()); ra.Append(c.GetReference());
  var d = fd.FamilyCreate.NewDimension(v, Line.CreateBound(new XYZ(0, 2, 0), new XYZ(1, 2, 0)), ra);
  d.FamilyLabel = fd.FamilyManager.get_Parameter("Puse");
  t.Commit(); }
return "OK Centrs";
