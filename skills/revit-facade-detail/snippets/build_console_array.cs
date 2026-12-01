// SaveAs famKon to its file FIRST (else the nested family is named "FamilyN"), then load it into famKH and place
// it on K1 at the fascia face, locked to K1. Then build_console_array2.cs.
// Needs reg_common_family + reg_load_options. WRITE (family doc), transactionMode none.
double fasciaY = -150, topZ = 4430;   // mm; the instance offset sets the final height in the project

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var h = G<Document>("famKH"); var k1 = G<Func<Document,string,ReferencePlane>>("uRp")(h, "K1");
var fam = G<Document>("famKon").LoadFamily(h, G<IFamilyLoadOptions>("loadOpt"));
var sym = h.GetElement(fam.GetFamilySymbolIds().First()) as FamilySymbol; long id;
using (var t = new Transaction(h, "MCP console place")) { t.Start(); if (!sym.IsActive) sym.Activate();
  var p = new XYZ(k1.BubbleEnd.X, fasciaY / 304.8, topZ / 304.8);
  var fi = h.FamilyCreate.NewFamilyInstance(p, sym, Autodesk.Revit.DB.Structure.StructuralType.NonStructural);
  h.Regenerate();
  var r = fi.GetReferences(FamilyInstanceReferenceType.CenterLeftRight).First();
  h.FamilyCreate.NewAlignment(G<Func<Document,ViewPlan>>("uPlan")(h), k1.GetReference(), r);
  id = fi.Id.Value; t.Commit(); }
AppDomain.CurrentDomain.SetData("konFirst", id);
return "OK console " + id + " on K1";
