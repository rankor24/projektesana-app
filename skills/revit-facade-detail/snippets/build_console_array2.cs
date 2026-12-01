// Fit-array the first console (anchor Last) to K2, lock the copy INSIDE its Group to K2 (trap 5), label the count
// Skaits. Needs reg_common_family. WRITE (family doc), transactionMode none. Then save famKH and famKon.
T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var h = G<Document>("famKH"); var rp = G<Func<Document,string,ReferencePlane>>("uRp");
var k1 = rp(h, "K1"); var k2 = rp(h, "K2");
var v = G<Func<Document,ViewPlan>>("uPlan")(h); var first = new ElementId(G<long>("konFirst")); LinearArray arr;
using (var t = new Transaction(h, "MCP console array")) { t.Start();
  var mv = new XYZ(k2.BubbleEnd.X - k1.BubbleEnd.X, 0, 0);
  arr = LinearArray.Create(h, v, first, 2, mv, ArrayAnchorMember.Last); h.Regenerate();
  var g = h.GetElement(arr.GetCopiedMemberIds().First()) as Group;
  var last = g.GetMemberIds().Select(i => h.GetElement(i)).OfType<FamilyInstance>().First();
  var r = last.GetReferences(FamilyInstanceReferenceType.CenterLeftRight).First();
  h.FamilyCreate.NewAlignment(v, k2.GetReference(), r);
  arr.Label = h.FamilyManager.get_Parameter("Skaits");
  t.Commit(); }
return "OK array " + arr.Id.Value + " members " + arr.NumMembers;
