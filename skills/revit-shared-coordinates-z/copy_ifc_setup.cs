// send_code_to_revit — copy a saved IFC export setup from a reference model to other open models.
// Setups live in ExtensibleStorage (IFC exporter schema). Phase is re-pointed to the target's last phase.
// Copying the setup alone does NOT fix Global Z when the model's shared elevation differs — see SKILL.md.

// ---------- INPUTS ----------
string SOURCE_TITLE_PREFIX = "";            // reference model holding the setup
string SETUP_NAME = "";                     // exact setup name
string[] TARGET_TITLE_PREFIXES = new string[0];
// ----------------------------

var sb = new System.Text.StringBuilder();
var sch = Autodesk.Revit.DB.ExtensibleStorage.Schema.Lookup(new Guid("dcb88b13-594f-44f6-8f5d-ae9477305ac3"));
if (sch == null) return "ABORT: IFC exporter schema not loaded in this session";
var fld = sch.GetField("MapField");
IDictionary<string, string> Find(Document doc)
{
  foreach (var ds in new FilteredElementCollector(doc).OfClass(typeof(Autodesk.Revit.DB.ExtensibleStorage.DataStorage)).ToElements())
  { var e = ds.GetEntity(sch); if (e != null && e.IsValid()) { var mp = e.Get<IDictionary<string, string>>(fld); if (mp.TryGetValue("Name", out var n) && n == SETUP_NAME) return mp; } }
  return null;
}
var docs = document.Application.Documents.Cast<Document>().Where(x => !x.IsFamilyDocument && !x.IsLinked).ToList();
var src = docs.FirstOrDefault(x => x.Title.StartsWith(SOURCE_TITLE_PREFIX));
var map0 = src == null ? null : Find(src);
if (map0 == null) return $"ABORT: setup '{SETUP_NAME}' not found in '{SOURCE_TITLE_PREFIX}'";

foreach (var d in docs.Where(x => TARGET_TITLE_PREFIXES.Any(p => x.Title.StartsWith(p))))
{
  if (Find(d) != null) { sb.AppendLine($"{d.Title}: '{SETUP_NAME}' already present, skipped"); continue; }
  bool own = !d.Equals(document);
  Transaction tx = null; if (own) { tx = new Transaction(d, "MCP: copy IFC export setup"); tx.Start(); }
  try
  {
    var map = new Dictionary<string, string>(map0);
    var phase = d.Phases.Cast<Phase>().Last();
    map["ActivePhase"] = phase.Id.Value.ToString();
    var ds = Autodesk.Revit.DB.ExtensibleStorage.DataStorage.Create(d);
    var ent = new Autodesk.Revit.DB.ExtensibleStorage.Entity(sch);
    ent.Set<IDictionary<string, string>>(fld, map);
    ds.SetEntity(ent);
    if (own) sb.AppendLine($"{d.Title}: commit {tx.Commit()}");
    sb.AppendLine($"{d.Title}: setup created DS {ds.Id.Value}, phase '{phase.Name}'");
  }
  catch (Exception ex) { if (own && tx.HasStarted() && !tx.HasEnded()) tx.RollBack(); sb.AppendLine($"{d.Title}: FAILED {ex.Message}"); }
}
return sb.ToString();
