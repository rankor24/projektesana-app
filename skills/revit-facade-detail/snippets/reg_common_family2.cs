// Shared family-editing helpers (part 2): uNew(template name) new family doc, uAs(doc, element, bip, param)
// associate an element parameter with a family parameter. SETUP, transactionMode none.
var D = AppDomain.CurrentDomain;
Func<string,Document> nw = t => document.Application.NewFamilyDocument(
  @"C:\ProgramData\Autodesk\RVT 2026\Family Templates\English\" + t + ".rft");
Action<Document,Element,BuiltInParameter,string> asc = (d, e, b, n) =>
  d.FamilyManager.AssociateElementParameterToFamilyParameter(e.get_Parameter(b), d.FamilyManager.get_Parameter(n));
D.SetData("uNew", nw); D.SetData("uAs", asc);
return "uNew uAs registered";
