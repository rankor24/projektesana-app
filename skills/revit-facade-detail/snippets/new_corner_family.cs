// Start the corner mitre family (Generic Model, point-placed at the outside corner, building in local -X/+Y).
// Same yes/no flags as the run family + type Materials. Keeps the doc as AppDomain "famCor".
// WRITE (family doc), transactionMode none. Next: add_corner_sweep.cs per profile, then save_family_doc.cs.
string[] flags = { "Cokols", "Cokola josla", "Starpstavu dzega", "Galvena dzega" };

var fd = document.Application.NewFamilyDocument(
  @"C:\ProgramData\Autodesk\RVT 2026\Family Templates\English\Metric Generic Model.rft");
var fm = fd.FamilyManager;
using (var t = new Transaction(fd, "MCP corner params")) { t.Start();
  fm.NewType("BD427");   // this template has no type; values can't be set without one
  foreach (var n in flags) fm.AddParameter(n, GroupTypeId.Visibility, SpecTypeId.Boolean.YesNo, true);
  fm.AddParameter("Materials", GroupTypeId.Materials, SpecTypeId.Reference.Material, false);
  t.Commit(); }
AppDomain.CurrentDomain.SetData("famCor", fd);
return "famCor ready";
