// Start the window surround family (line-based; Length = window width + 2 x 150; z = 0 at the sill; out = -Y).
// Flags Apmale, Frontons, Frontons plats, Palodze; Frize = or(Frontons, Frontons plats); Materials; Puse = L/2.
// Doc kept as "famApm". WRITE (family doc), transactionMode none. Next: surround_centre_plane.cs, then
// add_run_extrusion.cs (docKey famApm): head "0,2000;40,2000;40,2150;0,2150" Apmale, frieze
// "0,2150;20,2150;20,2500;0,2500" Frize, sill "0,-90;80,-90;80,-30;60,0;0,0" Palodze; then add_surround_jambs.cs,
// build_pediment(_gable).cs x2, add_surround_pediment.cs x2, save_family_doc.cs.
var fd = document.Application.NewFamilyDocument(
  @"C:\ProgramData\Autodesk\RVT 2026\Family Templates\English\Metric Generic Model line based.rft");
var fm = fd.FamilyManager;
using (var t = new Transaction(fd, "MCP surround params")) { t.Start();
  foreach (var n in new[]{ "Apmale", "Frontons", "Frontons plats", "Palodze" })
    fm.AddParameter(n, GroupTypeId.Visibility, SpecTypeId.Boolean.YesNo, true);
  var f = fm.AddParameter("Frize", GroupTypeId.Visibility, SpecTypeId.Boolean.YesNo, true);
  fm.SetFormula(f, "or(Frontons, Frontons plats)");
  fm.AddParameter("Materials", GroupTypeId.Materials, SpecTypeId.Reference.Material, false);
  var pu = fm.AddParameter("Puse", GroupTypeId.Geometry, SpecTypeId.Length, true); fm.SetFormula(pu, "Length / 2");
  t.Commit(); }
AppDomain.CurrentDomain.SetData("famApm", fd);
return "famApm ready";
