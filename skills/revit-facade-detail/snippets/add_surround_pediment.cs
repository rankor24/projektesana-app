// Load a pediment doc (build_pediment*.cs) into famApm, place it on plane Centrs at the frieze top, lock it to
// Centrs, tie its visibility to a flag. Needs reg_common_family. WRITE (family doc), transactionMode none.
string pedName = "BD427 - Frontons"; string flag = "Frontons"; double baseZ = 2500;

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fd = G<Document>("famApm"); var c = G<Func<Document,string,ReferencePlane>>("uRp")(fd, "Centrs");
var fam = G<Document>(pedName).LoadFamily(fd, G<IFamilyLoadOptions>("loadOpt"));
var sym = fd.GetElement(fam.GetFamilySymbolIds().First()) as FamilySymbol; long id;
using (var t = new Transaction(fd, "MCP ped place")) { t.Start(); if (!sym.IsActive) sym.Activate();
  var fi = fd.FamilyCreate.NewFamilyInstance(new XYZ(c.BubbleEnd.X, 0, baseZ / 304.8), sym,
    Autodesk.Revit.DB.Structure.StructuralType.NonStructural);
  fd.Regenerate();
  var r = fi.GetReferences(FamilyInstanceReferenceType.CenterLeftRight).First();
  fd.FamilyCreate.NewAlignment(G<Func<Document,ViewPlan>>("uPlan")(fd), c.GetReference(), r);
  G<Action<Document,Element,BuiltInParameter,string>>("uAs")(fd, fi, BuiltInParameter.IS_VISIBLE_PARAM, flag);
  id = fi.Id.Value; t.Commit(); }
return "OK " + pedName + " instance " + id;
