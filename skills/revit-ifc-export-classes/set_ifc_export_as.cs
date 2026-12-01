// send_code_to_revit — set "Export Type to IFC As" (+ predefined type) on family types,
// clear conflicting instance overrides, mark helper elements DontExport.
// Works on the active doc or any other open doc (own Transaction for non-active docs).

// ---------- INPUTS ----------
string DOC_TITLE_PREFIX = "";      // "" = active document
// family name (exact) -> IFC type class, predefined type ("" = none)
var MAP = new List<string[]> {
  // new[]{ "Family name", "IfcElectricApplianceType", "NOTDEFINED" },
};
var DONT_EXPORT_CATEGORIES = new[] { BuiltInCategory.OST_Mass };   // per-instance DontExport
// DirectShape / in-place elements have no family type: element id -> class
var INSTANCE_MAP = new Dictionary<long, string[]> {
  // { 1234567L, new[]{ "IfcChiller", "AIRCOOLED" } },
};
string[] FORBIDDEN_PREFIXES = { "IfcMedicalDevice", "IfcShadingDevice", "IfcAudioVisualAppliance", "IfcGeographicElement" }; // IFC4-only when exporting IFC2x3
// ----------------------------

var sb = new System.Text.StringBuilder();
var d = DOC_TITLE_PREFIX == "" ? document
  : document.Application.Documents.Cast<Document>().First(x => !x.IsLinked && x.Title.StartsWith(DOC_TITLE_PREFIX));
bool own = !d.Equals(document);
sb.AppendLine($"{d.Title} workshared:{d.IsWorkshared} path:'{d.PathName}' own-tx:{own}");

var instBySym = new FilteredElementCollector(d).OfClass(typeof(FamilyInstance)).Cast<FamilyInstance>()
  .GroupBy(i => i.Symbol.Id).ToDictionary(g => g.Key, g => g.ToList());          // one scan, not one per type
var fams = new FilteredElementCollector(d).OfClass(typeof(Family)).Cast<Family>()
  .GroupBy(f => f.Name).ToDictionary(g => g.Key, g => g.First());

Transaction tx = null;
if (own) { tx = new Transaction(d, "MCP: IFC export as"); tx.Start(); }
try
{
  foreach (var m in MAP)
  {
    if (!fams.TryGetValue(m[0], out var fam)) { sb.AppendLine($"MISSING family '{m[0]}'"); continue; }
    int nT = 0, nI = 0; var was = new HashSet<string>(); var errs = new List<string>();
    foreach (var sid in fam.GetFamilySymbolIds())
    {
      var s = d.GetElement(sid);
      try
      {
        var pA = s.get_Parameter(BuiltInParameter.IFC_EXPORT_ELEMENT_TYPE_AS);
        var pP = s.get_Parameter(BuiltInParameter.IFC_EXPORT_PREDEFINEDTYPE_TYPE);
        if (pA == null || pA.IsReadOnly) { errs.Add(s.Name + ":read-only"); continue; }
        if (!string.IsNullOrEmpty(pA.AsString())) was.Add(pA.AsString());
        pA.Set(m[1]); if (pP != null && !pP.IsReadOnly) pP.Set(m[2]); nT++;
        // instance-level "Export to IFC As" overrides the type — clear it so the type wins
        if (instBySym.TryGetValue(sid, out var insts)) foreach (var inst in insts)
        {
          var iA = inst.get_Parameter(BuiltInParameter.IFC_EXPORT_ELEMENT_AS);
          if (iA != null && !iA.IsReadOnly && !string.IsNullOrEmpty(iA.AsString())) { was.Add("inst:" + iA.AsString()); iA.Set(""); nI++; }
          var iP = inst.get_Parameter(BuiltInParameter.IFC_EXPORT_PREDEFINEDTYPE);
          if (iP != null && !iP.IsReadOnly && !string.IsNullOrEmpty(iP.AsString())) iP.Set("");
        }
      }
      catch (Exception e) { errs.Add(s.Name + ": " + e.Message); }
    }
    sb.AppendLine($"{m[0]} → {m[1]}/{(m[2] == "" ? "-" : m[2])} types:{nT} instCleared:{nI} was:[{string.Join(",", was)}] {string.Join("; ", errs)}");
  }
  foreach (var kv in INSTANCE_MAP)
  {
    var e = d.GetElement(new ElementId(kv.Key));
    try { e.get_Parameter(BuiltInParameter.IFC_EXPORT_ELEMENT_AS).Set(kv.Value[0]);
          e.get_Parameter(BuiltInParameter.IFC_EXPORT_PREDEFINEDTYPE)?.Set(kv.Value[1]);
          sb.AppendLine($"instance {kv.Key} {e?.Name} → {kv.Value[0]}/{kv.Value[1]}"); }
    catch (Exception ex) { sb.AppendLine($"instance {kv.Key}: {ex.Message}"); }
  }
  foreach (var cat in DONT_EXPORT_CATEGORIES)
    foreach (var e in new FilteredElementCollector(d).OfCategory(cat).WhereElementIsNotElementType().ToElements())
    { try { e.get_Parameter(BuiltInParameter.IFC_EXPORT_ELEMENT_AS).Set("DontExport"); sb.AppendLine($"DontExport {e.Category.Name} '{e.Name}' {e.Id.Value}"); }
      catch (Exception ex) { sb.AppendLine($"DontExport {e.Id.Value}: {ex.Message}"); } }
  if (own) sb.AppendLine("Commit: " + tx.Commit());
}
catch (Exception ex) { if (own && tx.HasStarted() && !tx.HasEnded()) tx.RollBack(); sb.AppendLine("FAILED, rolled back: " + ex.Message); }

// leftover classes that do not exist in IFC2x3
foreach (var t in new FilteredElementCollector(d).WhereElementIsElementType().ToElements())
{
  var v = t.get_Parameter(BuiltInParameter.IFC_EXPORT_ELEMENT_TYPE_AS)?.AsString();
  if (v != null && FORBIDDEN_PREFIXES.Any(b => v.StartsWith(b))) sb.AppendLine($"LEFTOVER '{(t as ElementType)?.FamilyName}:{t.Name}' = {v}");
}
return sb.ToString();
