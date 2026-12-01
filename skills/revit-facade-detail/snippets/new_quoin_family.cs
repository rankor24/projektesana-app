// Start a quoin / rusticated pier family: corner at origin, building in +X/+Y, blocks project -X/-Y.
// Instance: Zonas augstums, Karta skaits, H = zone / count. Type: Suve, Materials. Doc kept as "famQ".
// WRITE (family doc), transactionMode none. Next: add_quoin_courses.cs, then save_family_doc.cs.
double zoneMm = 4000, jointMm = 25; int courses = 12;

var fd = document.Application.NewFamilyDocument(
  @"C:\ProgramData\Autodesk\RVT 2026\Family Templates\English\Metric Generic Model.rft");
var fm = fd.FamilyManager; var g = GroupTypeId.Geometry; var len = SpecTypeId.Length;
using (var t = new Transaction(fd, "MCP quoin params")) { t.Start();
  fm.NewType("BD427");
  var z = fm.AddParameter("Zonas augstums", g, len, true);
  var n = fm.AddParameter("Karta skaits", g, SpecTypeId.Int.Integer, true);
  var s = fm.AddParameter("Suve", g, len, false);
  var h = fm.AddParameter("H", g, len, true);
  fm.AddParameter("Materials", GroupTypeId.Materials, SpecTypeId.Reference.Material, false);
  fm.Set(z, zoneMm / 304.8); fm.Set(n, courses); fm.Set(s, jointMm / 304.8);
  fm.SetFormula(h, "Zonas augstums / Karta skaits");
  t.Commit(); }
AppDomain.CurrentDomain.SetData("famQ", fd);
return "famQ ready";
