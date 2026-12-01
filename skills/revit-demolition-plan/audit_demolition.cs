// audit_demolition.cs — READ-ONLY. Run with send_code_to_revit, transactionMode "none".
// Checks a model against the BŪVDIZAINS demolition-plan rules (see SKILL.md):
//   - demolished elements: Type Mark present, starts with "e", known prefix, kārta filled, not Temporary
//   - demolition views on New Construction + a phase filter that shows Demolished
//   - Revit-generated wall pieces (hidden phase params) that no schedule can list
//   - demolition schedules without a 'Phase Demolished' filter
// Tested 2026-11-25 on BD351 Lielvārde, BD413 Šmerļa, BD436 Ventspils (Revit 2026).
// Works on the ACTIVE document only (Projektesana's sandbox refuses code that reaches other open documents).
// To check another open model, make it the active one first.
// INPUTS
string KARTA_PARAM = "BŪVNIECĪBAS KĀRTA";
string[] KNOWN = { "eS-", "eIS-", "eISS-", "eSA-", "eAS-", "eD-", "eL-", "eV-", "eG-", "eGS-", "eP-", "eGR-", "eJ-", "eK-", "eM-", "ePA-", "eAP-", "eLT-", "eLF-", "eJL-", "eTJ-", "eIP-", "eVI-", "eKP-" };
int LIST_LIMIT = 40;              // max offending elements listed per group

Document doc = document;

var sb = new System.Text.StringBuilder();
sb.AppendLine("DOC " + doc.Title);
var phases = doc.Phases.Cast<Phase>().ToList();
sb.AppendLine("Phases: " + string.Join(" → ", phases.Select(p => p.Name)));

var demo = new FilteredElementCollector(doc).WhereElementIsNotElementType()
  .Where(e => { var p = e.get_Parameter(BuiltInParameter.PHASE_DEMOLISHED); return p != null && p.AsElementId() != ElementId.InvalidElementId; })
  .Where(e => e.Category != null && e.Category.CategoryType == CategoryType.Model)
  .ToList();
sb.AppendLine("Demolished model elements: " + demo.Count);

bool usesKarta = demo.Any(e => e.LookupParameter(KARTA_PARAM) != null && !string.IsNullOrEmpty(e.LookupParameter(KARTA_PARAM).AsString()));

var noMark = new System.Collections.Generic.List<string>();
var badPrefix = new System.Collections.Generic.List<string>();
var noKarta = new System.Collections.Generic.List<string>();
var samePhase = new System.Collections.Generic.List<string>();
var byPrefix = new System.Collections.Generic.Dictionary<string, int>();

foreach (var e in demo) {
  var t = doc.GetElement(e.GetTypeId());
  string tm = t?.get_Parameter(BuiltInParameter.ALL_MODEL_TYPE_MARK)?.AsString() ?? "";
  string label = e.Id.Value + " " + e.Category.Name + " '" + (t == null ? "-" : t.Name) + "' TM='" + tm + "'";
  // curtain panels / mullions / runs ride along with their host — skip mark checks
  long cid = e.Category.Id.Value;
  bool subPart = e is Panel || e is Mullion || cid == (long)BuiltInCategory.OST_StairsRuns || cid == (long)BuiltInCategory.OST_StairsLandings || cid == (long)BuiltInCategory.OST_CurtainGrids;
  if (!subPart) {
    if (string.IsNullOrWhiteSpace(tm)) noMark.Add(label);
    else if (!tm.StartsWith("e")) badPrefix.Add(label);
    else {
      var pre = KNOWN.Where(k => tm.StartsWith(k)).OrderByDescending(k => k.Length).FirstOrDefault() ?? "(unknown " + tm + ")";
      byPrefix[pre] = byPrefix.ContainsKey(pre) ? byPrefix[pre] + 1 : 1;
    }
  }
  if (usesKarta && !subPart) {
    var kp = e.LookupParameter(KARTA_PARAM);
    if (kp == null || string.IsNullOrWhiteSpace(kp.AsString())) noKarta.Add(label);
  }
  var pc = e.get_Parameter(BuiltInParameter.PHASE_CREATED)?.AsElementId();
  var pd = e.get_Parameter(BuiltInParameter.PHASE_DEMOLISHED)?.AsElementId();
  if (pc != null && pc == pd) samePhase.Add(label);
}

sb.AppendLine("== Count by mark prefix (what the schedules will see)");
foreach (var kv in byPrefix.OrderBy(k => k.Key)) sb.AppendLine("  " + kv.Key + " " + kv.Value);
void Dump(string title, System.Collections.Generic.List<string> l) {
  sb.AppendLine("== " + title + ": " + l.Count + (l.Count == 0 ? "  OK" : ""));
  foreach (var s in l.Take(LIST_LIMIT)) sb.AppendLine("  " + s);
  if (l.Count > LIST_LIMIT) sb.AppendLine("  ... +" + (l.Count - LIST_LIMIT));
}
Dump("NO TYPE MARK (no tag text; dropped by prefix-filtered schedules)", noMark);
Dump("MARK WITHOUT 'e' PREFIX (wrong tag; dropped by prefix-filtered schedules)", badPrefix);
if (usesKarta) Dump("NO " + KARTA_PARAM + " (falls into a blank group)", noKarta);
else sb.AppendLine("== " + KARTA_PARAM + ": not used in this model");
Dump("CREATED+DEMOLISHED IN SAME PHASE = Temporary (hidden by 'Show Demolition', not in demo volumes)", samePhase);

// demolition views: phase + phase filter sanity
sb.AppendLine("== Demolition views");
foreach (View v in new FilteredElementCollector(doc).OfClass(typeof(View))) {
  if (v.IsTemplate || !(v.ViewType == ViewType.FloorPlan || v.ViewType == ViewType.CeilingPlan || v.ViewType == ViewType.Section || v.ViewType == ViewType.Elevation || v.ViewType == ViewType.ThreeD)) continue;
  if (!v.Name.ToUpper().Contains("DEMONT")) continue;
  var ph = doc.GetElement(v.get_Parameter(BuiltInParameter.VIEW_PHASE).AsElementId());
  var pf = doc.GetElement(v.get_Parameter(BuiltInParameter.VIEW_PHASE_FILTER).AsElementId()) as PhaseFilter;
  bool showsDemo = pf != null && pf.GetPhaseStatusPresentation(ElementOnPhaseStatus.Demolished) != PhaseStatusPresentation.DontShow;
  bool lastPhase = ph != null && ph.Id == phases.Last().Id;
  string flag = (showsDemo && lastPhase) ? "OK" : "CHECK";
  string vn = v.Name.ToUpper();
  if (flag == "CHECK" && (vn.Contains("EKSPLIK") || vn.Contains("DARBA"))) flag = "info (existing-rooms / working view)";
  sb.AppendLine("  " + flag + " " + v.ViewType + " '" + v.Name + "' phase=" + (ph?.Name ?? "-") + " pf=" + (pf?.Name ?? "-") + " tpl=" + (doc.GetElement(v.ViewTemplateId)?.Name ?? "-"));
}

// Revit-generated wall pieces: phase params are hidden (not in el.Parameters), schedules never list them,
// but they DO draw hatched on demolition plans. Language-independent test via BuiltInParameter.
bool HasVisibleParam(Element el, BuiltInParameter bip) { foreach (Parameter p in el.Parameters) if ((p.Definition as InternalDefinition)?.BuiltInParameter == bip) return true; return false; }
var ghost = demo.OfType<Wall>().Where(w => !HasVisibleParam(w, BuiltInParameter.PHASE_CREATED)).ToList();
var realWalls = demo.OfType<Wall>().Where(w => HasVisibleParam(w, BuiltInParameter.PHASE_CREATED)).ToList();
double M3(System.Collections.Generic.IEnumerable<Element> els) => els.Sum(x => x.get_Parameter(BuiltInParameter.HOST_VOLUME_COMPUTED)?.AsDouble() ?? 0) * 0.0283168466;
sb.AppendLine("== Demolished walls: schedulable " + realWalls.Count + " (" + M3(realWalls).ToString("0.0") + " m3) | Revit-generated, never scheduled " + ghost.Count + " (" + M3(ghost).ToString("0.0") + " m3)" + (ghost.Count == 0 ? "  OK" : "  -> add their volume by hand or explain in notes"));

// Demolition schedules: must filter Phase Demolished; must not contain non-demolished elements.
sb.AppendLine("== Demolition schedules");
foreach (var vs in new FilteredElementCollector(doc).OfClass(typeof(ViewSchedule)).Cast<ViewSchedule>()) {
  if (vs.IsTemplate || vs.IsTitleblockRevisionSchedule) continue;
  string n = vs.Name.ToUpper(); if (!(n.Contains("DEMONT") || n.Contains("APJOM"))) continue;
  var def = vs.Definition;
  bool phaseDemoFilter = false;
  for (int i = 0; i < def.GetFilterCount(); i++) { var f = def.GetFilter(i); if (def.GetField(f.FieldId).ParameterId.Value == (long)BuiltInParameter.PHASE_DEMOLISHED) phaseDemoFilter = true; }
  var ids = new FilteredElementCollector(doc, vs.Id).ToElementIds();
  int notDemo = 0, demoIn = 0;
  foreach (var id in ids) {
    var el = doc.GetElement(id);
    if (el?.Category == null || el.Category.Id != def.CategoryId) continue;   // skip stair runs/landings, panels etc.
    var pdd = el.get_Parameter(BuiltInParameter.PHASE_DEMOLISHED); if (pdd == null) continue;
    if (pdd.AsElementId() == ElementId.InvalidElementId) notDemo++; else demoIn++;
  }
  // NOTE: a collector on a schedule can also return elements that the schedule's own text filters hide
  // (verified false positive: BD413 stair schedule). So this is SUSPECT, confirmed only by comparing the
  // printed total with the model sum of demolished elements of that mark (see SKILL.md, check 4).
  string verdict = notDemo > 0 && !phaseDemoFilter ? "SUSPECT: no 'Phase Demolished' filter and " + notDemo + " non-demolished elements reach it -> compare printed total with model"
                 : notDemo > 0 ? "OK (phase filter present; " + notDemo + " non-demolished elements are filtered out)"
                 : !phaseDemoFilter ? "RISK: no 'Phase Demolished' filter (ok today, breaks when the mark is reused on a kept/new element)" : "OK";
  sb.AppendLine("  " + verdict + " | '" + vs.Name + "' demolished rows-elements=" + demoIn);
}
return sb.ToString();
