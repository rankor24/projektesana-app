// Start the line-based "profile run" family: line along X from plane Left (0) to Right (Length), outward = -Y.
// Adds one yes/no instance flag per profile and a type Materials parameter. Keeps the doc as AppDomain "famRun".
// WRITE (family doc), transactionMode none. Next: add_run_extrusion.cs once per profile, then save + load.
string[] flags = { "Cokols", "Cokola josla", "Starpstavu dzega", "Galvena dzega" };

var fd = document.Application.NewFamilyDocument(
  @"C:\ProgramData\Autodesk\RVT 2026\Family Templates\English\Metric Generic Model line based.rft");
var fm = fd.FamilyManager;
using (var t = new Transaction(fd, "MCP run params")) { t.Start();
  foreach (var n in flags) fm.AddParameter(n, GroupTypeId.Visibility, SpecTypeId.Boolean.YesNo, true);
  fm.AddParameter("Materials", GroupTypeId.Materials, SpecTypeId.Reference.Material, false);
  t.Commit(); }
AppDomain.CurrentDomain.SetData("famRun", fd);
return "famRun ready: " + fd.Title;
