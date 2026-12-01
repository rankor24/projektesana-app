// Console row host (line-based): Solis, Malas atkape = Solis / 2, Skaits = rounddown(Length / Solis), min 2.
// Doc "famKH". WRITE (family doc), mode none. Next: build_console_planes.cs, build_console_array.cs.
double solisMm = 750;

var h = document.Application.NewFamilyDocument(
  @"C:\ProgramData\Autodesk\RVT 2026\Family Templates\English\Metric Generic Model line based.rft");
var fm = h.FamilyManager; var g = GroupTypeId.Geometry;
using (var t = new Transaction(h, "MCP console host")) { t.Start();
  var s = fm.AddParameter("Solis", g, SpecTypeId.Length, false); fm.Set(s, solisMm / 304.8);
  var a = fm.AddParameter("Malas atkape", g, SpecTypeId.Length, false); fm.SetFormula(a, "Solis / 2");
  var n = fm.AddParameter("Skaits", g, SpecTypeId.Int.Integer, true);
  fm.SetFormula(n, "if(rounddown(Length / Solis) < 2, 2, rounddown(Length / Solis))");
  t.Commit(); }
AppDomain.CurrentDomain.SetData("famKH", h);
return "famKH ready";
