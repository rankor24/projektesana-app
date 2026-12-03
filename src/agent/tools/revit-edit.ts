// Free modelling tools (2.23.0, the user's request of 2026-11-30: "let agents renumber grids and add new ones", then everything else that blocked modelling).
// The Revit MCP had create_grid (only an even grid system), create_level, the create_* elements, dimensions, tags of rooms and walls, delete — but no way to rename or
// renumber grids and levels, move a level, move / copy / rotate / mirror / array elements, align them, join or cut geometry, cut openings and shafts, make stairs and
// railings, tag any element, make sections, 3D views and duplicates, place views on sheets, draw room separation and area boundaries, make materials, use worksets,
// link a model or make groups. Each is one short C# snippet through the app's own Revit client (exports.ts runSnippet, a nonce on every reply), like revit-model.ts.
//
// Units: mm and degrees in, mm out. Lists travel as records: RS (\u001e) between records, US (\u001f) between fields, so names may hold commas.
// Levels: the reads are `run`; every change is `confirm` in the table, and the gate asks no click for it but runs it only on the project's working copy (thread-runner.ts).
// Every snippet compiles against Revit 2026's API: npm run check:revit-snippets (scripts/check-revit-snippets.ts) — a snippet that does not compile fails in Revit for
// every input, which is what broke revit_set_view_settings and revit_set_parameter in 2.22.0.
import { z } from "zod";
import { runSnippet } from "../../revit/exports.js";
import { revit } from "./revit-commands.js";
import { tool, type ToolDef } from "./tool.js";

const RS = "\u001e";
const US = "\u001f";
/** Records for a snippet: each row's fields joined by US, the rows by RS. Numbers as plain invariant text; undefined becomes "". */
export const records = (rows: (string | number | undefined)[][]): string => rows.map((r) => r.map((v) => (v === undefined ? "" : String(v))).join(US)).join(RS);

/** Helpers every snippet below starts with (C#). */
const PRE = `var CI = System.Globalization.CultureInfo.InvariantCulture;
Func<string, double> num = t => double.Parse(t, CI);
Func<string, double> mm = t => double.Parse(t, CI) / 304.8;
Func<double, double> outMm = f => System.Math.Round(f * 304.8, 1);
Func<string, List<ElementId>> idList = t => t.Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries).Select(x => new ElementId(long.Parse(x.Trim()))).ToList();
Func<string, string[][]> recs = t => t.Split(new[] { '\\u001e' }, StringSplitOptions.RemoveEmptyEntries).Select(r => r.Split('\\u001f')).ToArray();
Func<string, Level> lvl = t => {
  long lid; Level found = null;
  if (long.TryParse(t, out lid)) found = document.GetElement(new ElementId(lid)) as Level;
  if (found == null) found = new FilteredElementCollector(document).OfClass(typeof(Level)).Cast<Level>().FirstOrDefault(x => string.Equals(x.Name, t, StringComparison.OrdinalIgnoreCase));
  if (found == null) throw new Exception("Nav līmeņa: " + t + " (revit_list_grids_levels)");
  return found;
};
Func<IEnumerable<ElementId>, BoundingBoxXYZ> boxOf = list => {
  double ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9;
  foreach (var bid in list) { var el = document.GetElement(bid); var bb = el == null ? null : el.get_BoundingBox(null); if (bb == null) continue; ax = System.Math.Min(ax, bb.Min.X); ay = System.Math.Min(ay, bb.Min.Y); az = System.Math.Min(az, bb.Min.Z); bx = System.Math.Max(bx, bb.Max.X); by = System.Math.Max(by, bb.Max.Y); bz = System.Math.Max(bz, bb.Max.Z); }
  if (ax > bx) throw new Exception("Elementiem nav ģeometrijas (bounding box).");
  var res = new BoundingBoxXYZ(); res.Min = new XYZ(ax, ay, az); res.Max = new XYZ(bx, by, bz); return res;
};
Func<string, string> tempTag = t => "pjtmp" + Guid.NewGuid().ToString("N").Substring(0, 6) + t;
Func<string, ElementId> phaseId = t => {
  if (t.Length == 0) return null;
  if (string.Equals(t, "none", StringComparison.OrdinalIgnoreCase)) return ElementId.InvalidElementId;
  long pid; bool isId = long.TryParse(t, out pid);
  foreach (Phase p in document.Phases) if ((isId && p.Id.Value == pid) || string.Equals(p.Name, t, StringComparison.OrdinalIgnoreCase)) return p.Id;
  throw new Exception("Nav fāzes " + t + " (list_phases).");
};
Func<Element, string, string, string> setPhase = (el, created, demolished) => {
  var c = phaseId(created); var d = phaseId(demolished); var notes = new List<string>();
  if (c != null && c != ElementId.InvalidElementId) { var pc = el.get_Parameter(BuiltInParameter.PHASE_CREATED); if (pc == null || pc.IsReadOnly) notes.Add("Phase Created nav maināma"); else pc.Set(c); }
  if (d != null) { var pd = el.get_Parameter(BuiltInParameter.PHASE_DEMOLISHED); if (pd == null || pd.IsReadOnly) notes.Add("Phase Demolished nav maināma"); else pd.Set(d); }
  return notes.Count == 0 ? null : el.Id + ": " + string.Join(", ", notes);
};
Func<string, View> viewOf = t => {
  var vv = t.Length > 0 ? document.GetElement(new ElementId(long.Parse(t))) as View : document.ActiveView;
  if (vv == null) throw new Exception("Skats nav atrasts (revit_list_views).");
  return vv;
};
Func<View, double, double, XYZ> onView = (vv, x, y) => vv is ViewPlan ? new XYZ(x / 304.8, y / 304.8, vv.Origin.Z) : vv.Origin + vv.RightDirection * (x / 304.8) + vv.UpDirection * (y / 304.8);`;

export const EDIT_SNIPPETS = {
	// no parameters: every grid (direction, position, ends) and every level (elevation, story)
	listGridsLevels: `${PRE}
var grids = new List<object>();
foreach (Grid g in new FilteredElementCollector(document).OfClass(typeof(Grid)).Cast<Grid>()) {
  var c = g.Curve; var a = c.GetEndPoint(0); var b = c.GetEndPoint(1); var ln = c as Line;
  string dir = "arc"; double? pos = null;
  if (ln != null) {
    var d = ln.Direction; bool vert = System.Math.Abs(d.Y) >= System.Math.Abs(d.X);
    dir = vert ? "vertical" : "horizontal"; pos = outMm(vert ? (a.X + b.X) / 2 : (a.Y + b.Y) / 2);
    if (System.Math.Abs(d.X) > 0.001 && System.Math.Abs(d.Y) > 0.001) dir = dir + "-skew";
  }
  grids.Add(new { id = g.Id.ToString(), name = g.Name, direction = dir, positionMm = pos, start = new[] { outMm(a.X), outMm(a.Y) }, end = new[] { outMm(b.X), outMm(b.Y) } });
}
var levels = new FilteredElementCollector(document).OfClass(typeof(Level)).Cast<Level>().OrderBy(l => l.Elevation).Select(l => {
  var st = l.get_Parameter(BuiltInParameter.LEVEL_IS_BUILDING_STORY);
  var plans = new FilteredElementCollector(document).OfClass(typeof(ViewPlan)).Cast<ViewPlan>().Where(v => !v.IsTemplate && v.GenLevel != null && v.GenLevel.Id.Equals(l.Id)).Select(v => v.Name + " (" + v.ViewType + ")").ToList();
  return new { id = l.Id.ToString(), name = l.Name, elevationMm = outMm(l.Elevation), story = st != null && st.AsInteger() == 1, views = plans };
}).ToList();
return new { grids = grids, levels = levels };`,

	// parameters: [records: "line" x1 y1 x2 y2 name | "arc" cx cy radius startDeg endDeg name]
	createGrids: `${PRE}
var made = new List<object>(); var bad = new List<string>();
foreach (var r in recs((string)parameters[0])) {
  Grid g;
  if (r[0] == "arc") g = Grid.Create(document, Arc.Create(new XYZ(mm(r[1]), mm(r[2]), 0), mm(r[3]), num(r[4]) * System.Math.PI / 180, num(r[5]) * System.Math.PI / 180, XYZ.BasisX, XYZ.BasisY));
  else g = Grid.Create(document, Line.CreateBound(new XYZ(mm(r[1]), mm(r[2]), 0), new XYZ(mm(r[3]), mm(r[4]), 0)));
  var want = r[r.Length - 1];
  if (want.Length > 0) { try { g.Name = want; } catch (Exception ex) { bad.Add(want + ": " + ex.Message); } }
  made.Add(new { id = g.Id.ToString(), name = g.Name });
}
return new { created = made, nameRefused = bad };`,

	// parameters: [records: elementId newName]; all or nothing (a name that is taken rolls the whole batch back); swaps work (two passes)
	renameElements: `${PRE}
var items = recs((string)parameters[0]).Select(r => new { e = document.GetElement(new ElementId(long.Parse(r[0]))), name = r[1] }).ToList();
var missing = items.Where(x => x.e == null).Count();
if (missing > 0) throw new Exception(missing + " elementi nav atrasti.");
if (items.Select(x => x.e.Id.ToString()).Distinct().Count() != items.Count) throw new Exception("Viens elements sarakstā divreiz.");
var old = items.Select(x => x.e.Name).ToList();
for (int i = 0; i < items.Count; i++) items[i].e.Name = tempTag("-" + i);
var done = new List<object>();
for (int i = 0; i < items.Count; i++) {
  try { items[i].e.Name = items[i].name; }
  catch (Exception ex) { throw new Exception("Nosaukumu " + items[i].name + " nevar dot (" + ex.Message + "). Nekas netika pārdēvēts."); }
  done.Add(new { id = items[i].e.Id.ToString(), from = old[i], to = items[i].name });
}
return new { renamed = done };`,

	// parameters: [direction vertical|horizontal, start label (1, A, …), order asc|desc, skip I and O (true|""), grid ids (csv, "" = all of that direction), prefix]
	renumberGrids: `${PRE}
var dirWant = (string)parameters[0]; var start = (string)parameters[1]; bool desc = (string)parameters[2] == "desc"; bool skipIO = (string)parameters[3] == "true";
var only = idList((string)parameters[4]); var prefix = (string)parameters[5];
var all = new FilteredElementCollector(document).OfClass(typeof(Grid)).Cast<Grid>().ToList();
var picked = new List<KeyValuePair<double, Grid>>();
foreach (var g in all) {
  if (only.Count > 0 && !only.Contains(g.Id)) continue;
  var ln = g.Curve as Line; if (ln == null) continue;
  var d = ln.Direction; bool vert = System.Math.Abs(d.Y) >= System.Math.Abs(d.X);
  if ((dirWant == "vertical") != vert) continue;
  var a = ln.GetEndPoint(0); var b = ln.GetEndPoint(1);
  picked.Add(new KeyValuePair<double, Grid>(vert ? (a.X + b.X) / 2 : (a.Y + b.Y) / 2, g));
}
if (picked.Count == 0) throw new Exception("Nav taisnu " + dirWant + " asu (revit_list_grids_levels).");
var ordered = (desc ? picked.OrderByDescending(p => p.Key) : picked.OrderBy(p => p.Key)).ToList();
var labels = new List<string>();
int n0;
if (int.TryParse(start, out n0)) { for (int k = 0; labels.Count < ordered.Count; k++) labels.Add(prefix + (n0 + k)); }
else {
  Func<int, string> col = n => { var s = ""; n++; while (n > 0) { int m = (n - 1) % 26; s = (char)('A' + m) + s; n = (n - 1) / 26; } return s; };
  int k = 0; foreach (var ch in start.ToUpperInvariant()) { if (ch < 'A' || ch > 'Z') throw new Exception("Sākums ir skaitlis vai burti: " + start); k = k * 26 + (ch - 'A' + 1); }
  k--;
  while (labels.Count < ordered.Count) { var l = col(k++); if (skipIO && (l.IndexOf('I') >= 0 || l.IndexOf('O') >= 0)) continue; labels.Add(prefix + l); }
}
var mine = new HashSet<string>(ordered.Select(p => p.Value.Id.ToString()));
var clash = all.Where(g => !mine.Contains(g.Id.ToString()) && labels.Contains(g.Name)).Select(g => g.Name + " (" + g.Id + ")").ToList();
if (clash.Count > 0) throw new Exception("Šie nosaukumi jau ir citām asīm: " + string.Join(", ", clash) + ". Iekļauj tās gridIds vai pārdēvē tās vispirms.");
var old = ordered.Select(p => p.Value.Name).ToList();
for (int i = 0; i < ordered.Count; i++) ordered[i].Value.Name = tempTag("-" + i);
var res = new List<object>();
for (int i = 0; i < ordered.Count; i++) { ordered[i].Value.Name = labels[i]; res.Add(new { id = ordered[i].Value.Id.ToString(), from = old[i], to = labels[i], positionMm = outMm(ordered[i].Key) }); }
return new { direction = dirWant, renumbered = res };`,

	// parameters: [records: levelId name elevationMm (each "" = unchanged), rename the level's plan views with it (true|"")]
	editLevels: `${PRE}
var items = recs((string)parameters[0]).Select(r => new { l = document.GetElement(new ElementId(long.Parse(r[0]))) as Level, name = r.Length > 1 ? r[1] : "", elev = r.Length > 2 ? r[2] : "" }).ToList();
if (items.Any(x => x.l == null)) throw new Exception("Ne visi id ir līmeņi (revit_list_grids_levels).");
var oldNames = items.Select(x => x.l.Name).ToList();
var changes = new List<string>();
foreach (var x in items) if (x.elev.Length > 0) { x.l.Elevation = mm(x.elev); changes.Add(x.l.Name + ": " + x.elev + " mm"); }
var named = Enumerable.Range(0, items.Count).Where(i => items[i].name.Length > 0 && items[i].name != oldNames[i]).ToList();
foreach (var i in named) items[i].l.Name = tempTag("-" + i);
foreach (var i in named) { try { items[i].l.Name = items[i].name; } catch (Exception ex) { throw new Exception("Līmeņa nosaukumu " + items[i].name + " nevar dot (" + ex.Message + "). Nekas netika mainīts."); } changes.Add(oldNames[i] + " -> " + items[i].name); }
var views = new List<string>();
if ((string)parameters[1] == "true") {
  foreach (var i in named) {
    foreach (var v in new FilteredElementCollector(document).OfClass(typeof(ViewPlan)).Cast<ViewPlan>().Where(v => !v.IsTemplate && v.GenLevel != null && v.GenLevel.Id.Equals(items[i].l.Id) && v.Name == oldNames[i]).ToList()) {
      try { v.Name = items[i].name; views.Add(v.ViewType + ": " + items[i].name); } catch (Exception ex) { views.Add(v.ViewType + " " + v.Name + ": nepārdēvēts (" + ex.Message + ")"); }
    }
  }
}
return new { changed = changes, views = views };`,

	// parameters: [op move|copy|array|rotate|mirror|copy_to_levels, ids csv, dx, dy, dz, angleDeg, cx, cy, x1, y1, x2, y2, count, mirror keeps the original (true|false), target levels (ids or names joined by |), from level]
	transform: `${PRE}
var op = (string)parameters[0]; var ids = idList((string)parameters[1]);
if (ids.Count == 0) throw new Exception("Dod elementIds.");
Func<int, double> P = at => ((string)parameters[at]).Length == 0 ? 0 : mm((string)parameters[at]);
var vec = new XYZ(P(2), P(3), P(4));
var made = new List<ElementId>(); var notes = new List<string>();
if (op == "move") ElementTransformUtils.MoveElements(document, ids, vec);
else if (op == "copy") made.AddRange(ElementTransformUtils.CopyElements(document, ids, vec));
else if (op == "array") { int cnt = int.Parse((string)parameters[12]); for (int i = 1; i < cnt; i++) made.AddRange(ElementTransformUtils.CopyElements(document, ids, vec.Multiply(i))); }
else if (op == "rotate") {
  XYZ c;
  if (((string)parameters[6]).Length > 0) c = new XYZ(P(6), P(7), 0);
  else { var bb = boxOf(ids); c = new XYZ((bb.Min.X + bb.Max.X) / 2, (bb.Min.Y + bb.Max.Y) / 2, 0); notes.Add("centrs: " + outMm(c.X) + ", " + outMm(c.Y)); }
  ElementTransformUtils.RotateElements(document, ids, Line.CreateBound(c, c + XYZ.BasisZ), num((string)parameters[5]) * System.Math.PI / 180);
}
else if (op == "mirror") {
  var a = new XYZ(P(8), P(9), 0); var b = new XYZ(P(10), P(11), 0);
  if (a.DistanceTo(b) < 1e-6) throw new Exception("Spoguļass punkti sakrīt.");
  var plane = Plane.CreateByNormalAndOrigin((b - a).Normalize().CrossProduct(XYZ.BasisZ), a);
  made.AddRange(ElementTransformUtils.MirrorElements(document, ids, plane, (string)parameters[13] != "false"));
}
else if (op == "copy_to_levels") {
  var src = ids.Select(i => document.GetElement(i)).Where(e => e != null).ToList();
  var allLevels = new FilteredElementCollector(document).OfClass(typeof(Level)).Cast<Level>().ToList();
  Func<double, Level> atElev = zz => allLevels.FirstOrDefault(l => System.Math.Abs(l.Elevation - zz) < 0.004);
  var basePairs = new[] { new[] { BuiltInParameter.WALL_BASE_CONSTRAINT, BuiltInParameter.WALL_BASE_OFFSET }, new[] { BuiltInParameter.FAMILY_LEVEL_PARAM, BuiltInParameter.INSTANCE_ELEVATION_PARAM }, new[] { BuiltInParameter.FAMILY_BASE_LEVEL_PARAM, BuiltInParameter.FAMILY_BASE_LEVEL_OFFSET_PARAM }, new[] { BuiltInParameter.LEVEL_PARAM, BuiltInParameter.FLOOR_HEIGHTABOVELEVEL_PARAM }, new[] { BuiltInParameter.ROOF_BASE_LEVEL_PARAM, BuiltInParameter.ROOF_LEVEL_OFFSET_PARAM }, new[] { BuiltInParameter.SCHEDULE_LEVEL_PARAM, BuiltInParameter.INSTANCE_ELEVATION_PARAM } };
  var topPairs = new[] { new[] { BuiltInParameter.WALL_HEIGHT_TYPE, BuiltInParameter.WALL_TOP_OFFSET }, new[] { BuiltInParameter.FAMILY_TOP_LEVEL_PARAM, BuiltInParameter.FAMILY_TOP_LEVEL_OFFSET_PARAM } };
  Func<Element, Level> levelOf = e => {
    var l = document.GetElement(e.LevelId) as Level; if (l != null) return l;
    foreach (var pr in basePairs) { var p = e.get_Parameter(pr[0]); if (p != null && p.StorageType == StorageType.ElementId) { l = document.GetElement(p.AsElementId()) as Level; if (l != null) return l; } }
    return null;
  };
  Level from = ((string)parameters[15]).Length > 0 ? lvl((string)parameters[15]) : src.Select(levelOf).FirstOrDefault(l => l != null);
  if (from == null) throw new Exception("Nevar noteikt elementu līmeni; dod fromLevel.");
  Func<Element, XYZ> anchor = e => { var lp = e.Location as LocationPoint; if (lp != null) return lp.Point; var lc = e.Location as LocationCurve; if (lc != null) return lc.Curve.GetEndPoint(0); var bb = e.get_BoundingBox(null); return bb != null ? bb.Min : XYZ.Zero; };
  foreach (var tn in ((string)parameters[14]).Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries)) {
    var target = lvl(tn.Trim()); double dz = target.Elevation - from.Elevation;
    var copies = ElementTransformUtils.CopyElements(document, ids, new XYZ(0, 0, dz));
    made.AddRange(copies);
    var used = new HashSet<string>();
    foreach (var cid in copies) {
      var c = document.GetElement(cid); if (c == null) continue;
      var ca = anchor(c);
      var o = src.FirstOrDefault(e => !used.Contains(e.Id.ToString()) && e.GetTypeId().Equals(c.GetTypeId()) && e.Category != null && c.Category != null && e.Category.Id.Equals(c.Category.Id) && new XYZ(anchor(e).X - ca.X, anchor(e).Y - ca.Y, 0).GetLength() < 0.01);
      if (o == null) continue;
      used.Add(o.Id.ToString());
      foreach (var pr in basePairs) {
        var cp = c.get_Parameter(pr[0]); var opr = o.get_Parameter(pr[0]);
        if (cp == null || opr == null || cp.IsReadOnly || cp.StorageType != StorageType.ElementId) continue;
        var ol = document.GetElement(opr.AsElementId()) as Level; if (ol == null) continue;
        var nl = atElev(ol.Elevation + dz) ?? (ol.Id.Equals(from.Id) ? target : null); if (nl == null) continue;
        var off = o.get_Parameter(pr[1]); cp.Set(nl.Id);
        var coff = c.get_Parameter(pr[1]); if (off != null && coff != null && !coff.IsReadOnly) coff.Set(off.AsDouble());
      }
      foreach (var pr in topPairs) {
        var cp = c.get_Parameter(pr[0]); var opr = o.get_Parameter(pr[0]);
        if (cp == null || opr == null || cp.IsReadOnly || cp.StorageType != StorageType.ElementId) continue;
        var ol = document.GetElement(opr.AsElementId()) as Level; if (ol == null) continue;
        var nl = atElev(ol.Elevation + dz);
        if (nl != null) { cp.Set(nl.Id); var off = o.get_Parameter(pr[1]); var coff = c.get_Parameter(pr[1]); if (off != null && coff != null && !coff.IsReadOnly) coff.Set(off.AsDouble()); }
        else if (pr[0] == BuiltInParameter.WALL_HEIGHT_TYPE) { var h = o.get_Parameter(BuiltInParameter.WALL_USER_HEIGHT_PARAM); cp.Set(ElementId.InvalidElementId); var ch = c.get_Parameter(BuiltInParameter.WALL_USER_HEIGHT_PARAM); if (h != null && ch != null && !ch.IsReadOnly) ch.Set(h.AsDouble()); notes.Add(c.Id + ": augšas līmeņa virs " + target.Name + " nav, siena bez augšas saites"); }
      }
    }
    notes.Add(target.Name + ": " + copies.Count + " kopijas");
  }
}
else throw new Exception("Nezināma darbība: " + op);
return new { op = op, created = made.Select(x => x.ToString()).ToList(), notes = notes };`,

	// parameters: [ids csv, axis x|y|z, edge min|max|center, target mm or "", reference element id or "" (a grid, a level or any element), mode each|group]
	align: `${PRE}
var ids = idList((string)parameters[0]); var axis = (string)parameters[1]; var edge = (string)parameters[2]; var mode = (string)parameters[5];
Func<BoundingBoxXYZ, double> pick = bb => {
  double lo = axis == "x" ? bb.Min.X : axis == "y" ? bb.Min.Y : bb.Min.Z; double hi = axis == "x" ? bb.Max.X : axis == "y" ? bb.Max.Y : bb.Max.Z;
  return edge == "min" ? lo : edge == "max" ? hi : (lo + hi) / 2;
};
double target;
if (((string)parameters[4]).Length > 0) {
  var re = document.GetElement(new ElementId(long.Parse((string)parameters[4])));
  if (re == null) throw new Exception("Atsauces elements nav atrasts.");
  var g = re as Grid; var l = re as Level;
  if (g != null) {
    var a = g.Curve.GetEndPoint(0); var b = g.Curve.GetEndPoint(1);
    if (axis == "z") throw new Exception("Ass dod x vai y, ne z.");
    if (axis == "x" && System.Math.Abs(a.X - b.X) > 0.01) throw new Exception("Ass " + g.Name + " nav vertikāla: x pēc tās nevar.");
    if (axis == "y" && System.Math.Abs(a.Y - b.Y) > 0.01) throw new Exception("Ass " + g.Name + " nav horizontāla: y pēc tās nevar.");
    target = axis == "x" ? (a.X + b.X) / 2 : (a.Y + b.Y) / 2;
  }
  else if (l != null) { if (axis != "z") throw new Exception("Līmenis dod tikai z."); target = l.Elevation; }
  else target = pick(boxOf(new[] { re.Id }));
}
else target = mm((string)parameters[3]);
Func<double, XYZ> along = dd => axis == "x" ? new XYZ(dd, 0, 0) : axis == "y" ? new XYZ(0, dd, 0) : new XYZ(0, 0, dd);
var moved = new List<object>();
if (mode == "group") { var dd = target - pick(boxOf(ids)); if (System.Math.Abs(dd) > 1e-6) ElementTransformUtils.MoveElements(document, ids, along(dd)); moved.Add(new { ids = ids.Count, deltaMm = outMm(dd) }); }
else foreach (var id in ids) {
  var dd = target - pick(boxOf(new[] { id }));
  if (System.Math.Abs(dd) > 1e-6) ElementTransformUtils.MoveElement(document, id, along(dd));
  moved.Add(new { id = id.ToString(), deltaMm = outMm(dd) });
}
return new { targetMm = outMm(target), moved = moved };`,

	// parameters: [op join|unjoin|switch|cut|uncut, element id, others csv ("" = every wall, floor, roof, ceiling, column, beam, foundation, generic model that touches it)]
	joinGeometry: `${PRE}
var op = (string)parameters[0];
var a = document.GetElement(new ElementId(long.Parse((string)parameters[1])));
if (a == null) throw new Exception("Elements nav atrasts.");
var others = idList((string)parameters[2]);
if (others.Count == 0) {
  var cats = new[] { BuiltInCategory.OST_Walls, BuiltInCategory.OST_Floors, BuiltInCategory.OST_Roofs, BuiltInCategory.OST_Ceilings, BuiltInCategory.OST_StructuralColumns, BuiltInCategory.OST_Columns, BuiltInCategory.OST_StructuralFraming, BuiltInCategory.OST_StructuralFoundation, BuiltInCategory.OST_GenericModel };
  var bb = a.get_BoundingBox(null); if (bb == null) throw new Exception("Elementam nav ģeometrijas.");
  others = new FilteredElementCollector(document).WhereElementIsNotElementType().WherePasses(new BoundingBoxIntersectsFilter(new Outline(bb.Min, bb.Max))).WherePasses(new ElementIntersectsElementFilter(a))
    .Where(x => !x.Id.Equals(a.Id) && x.Category != null && cats.Contains(x.Category.BuiltInCategory)).Select(x => x.Id).ToList();
}
var done = new List<string>(); var skipped = new List<string>();
foreach (var bid in others) {
  var b = document.GetElement(bid); if (b == null) { skipped.Add(bid + ": nav atrasts"); continue; }
  try {
    bool joined = JoinGeometryUtils.AreElementsJoined(document, a, b);
    if (op == "join") { if (joined) { skipped.Add(bid + ": jau savienots"); continue; } JoinGeometryUtils.JoinGeometry(document, a, b); }
    else if (op == "unjoin") { if (!joined) { skipped.Add(bid + ": nav savienots"); continue; } JoinGeometryUtils.UnjoinGeometry(document, a, b); }
    else if (op == "switch") { if (!joined) { skipped.Add(bid + ": nav savienots"); continue; } JoinGeometryUtils.SwitchJoinOrder(document, a, b); }
    else if (op == "cut") { CutFailureReason why; if (!SolidSolidCutUtils.CanElementCutElement(b, a, out why)) { skipped.Add(bid + ": nevar griezt (" + why + ")"); continue; } SolidSolidCutUtils.AddCutBetweenSolids(document, a, b); }
    else if (op == "uncut") SolidSolidCutUtils.RemoveCutBetweenSolids(document, a, b);
    else throw new Exception("Nezināma darbība: " + op);
    done.Add(bid.ToString());
  } catch (Autodesk.Revit.Exceptions.ApplicationException ex) { skipped.Add(bid + ": " + ex.Message); }
}
return new { op = op, element = a.Id.ToString(), done = done, skipped = skipped };`,

	// parameters: [kind wall|host|shaft, host id, offsetMm along the wall from its start, widthMm, sillMm, heightMm, polygon records x y, base level, top level, phase, phase demolished]
	createOpening: `${PRE}
var kind = (string)parameters[0];
Func<string, double, CurveArray> poly = (txt, zz) => {
  var pts = recs(txt).Select(r => new XYZ(mm(r[0]), mm(r[1]), zz)).ToList();
  if (pts.Count < 3) throw new Exception("Kontūrai vajag vismaz 3 punktus.");
  var ca = new CurveArray(); for (int i = 0; i < pts.Count; i++) ca.Append(Line.CreateBound(pts[i], pts[(i + 1) % pts.Count])); return ca;
};
Element o;
if (kind == "wall") {
  var w = document.GetElement(new ElementId(long.Parse((string)parameters[1]))) as Wall;
  if (w == null) throw new Exception("Tā nav siena.");
  var ln = ((LocationCurve)w.Location).Curve as Line;
  if (ln == null) throw new Exception("Liektai sienai atveri ar šo rīku nevar.");
  var lv = document.GetElement(w.LevelId) as Level;
  var bo = w.get_Parameter(BuiltInParameter.WALL_BASE_OFFSET);
  double zb = (lv != null ? lv.Elevation : 0) + (bo != null ? bo.AsDouble() : 0);
  var s = ln.GetEndPoint(0) + ln.Direction * mm((string)parameters[2]); var e = s + ln.Direction * mm((string)parameters[3]);
  double sill = mm((string)parameters[4]);
  o = document.Create.NewOpening(w, new XYZ(s.X, s.Y, zb + sill), new XYZ(e.X, e.Y, zb + sill + mm((string)parameters[5])));
}
else if (kind == "shaft") { var b = lvl((string)parameters[7]); var t = lvl((string)parameters[8]); o = document.Create.NewOpening(b, t, poly((string)parameters[6], b.Elevation)); }
else {
  var h = document.GetElement(new ElementId(long.Parse((string)parameters[1])));
  if (h == null) throw new Exception("Saimnieks nav atrasts.");
  var lv = document.GetElement(h.LevelId) as Level;
  o = document.Create.NewOpening(h, poly((string)parameters[6], lv != null ? lv.Elevation : 0), true);
}
var phaseNote = setPhase(o, (string)parameters[9], (string)parameters[10]);
return new { kind = kind, id = o.Id.ToString(), phaseNote = phaseNote };`,

	// Its own transactions are named "MCP: …": the add-in's DialogGuard handles the warnings and errors of a transaction by that prefix; "Projektesana: …" left a stair error
	// window open in Revit on 2026-11-30 (the re-review).
	// transactionMode none (its own edit scope and transactions). parameters: [base level, top level, runs records x1 y1 x2 y2, widthMm, stairs type name, railings (true|""), railing type name, risers, phase, phase demolished]
	createStairs: `${PRE}
var b = lvl((string)parameters[0]); var t = lvl((string)parameters[1]);
phaseId((string)parameters[8]); phaseId((string)parameters[9]);
if (t.Elevation <= b.Elevation) throw new Exception("Augšējam līmenim jābūt virs apakšējā.");
var fpType = AppDomain.CurrentDomain.GetAssemblies().Select(asm => asm.GetType("RevitMCPCommandSet.Utils.DeleteWarningSuperUtils", false)).FirstOrDefault(x => x != null);
if (fpType == null) throw new Exception("Revit MCP spraudnī nav kļūdu apstrādātāja kāpnēm; lieto send_code_to_revit.");
var fp = (IFailuresPreprocessor)Activator.CreateInstance(fpType);
ElementId sid; var runIds = new List<string>(); var landings = 0;
using (var scope = new StairsEditScope(document, "MCP: kāpnes")) {
  sid = scope.Start(b.Id, t.Id);
  using (var tr = new Transaction(document, "MCP: kāpņu gaitas")) {
    tr.Start();
    var typeName = (string)parameters[4];
    if (typeName.Length > 0) {
      var st = new FilteredElementCollector(document).OfClass(typeof(Autodesk.Revit.DB.Architecture.StairsType)).FirstOrDefault(x => string.Equals(x.Name, typeName, StringComparison.OrdinalIgnoreCase));
      if (st == null) throw new Exception("Nav kāpņu tipa " + typeName + " (get_available_family_types).");
      document.GetElement(sid).ChangeTypeId(st.Id);
    }
    var stairs = (Autodesk.Revit.DB.Architecture.Stairs)document.GetElement(sid);
    if (((string)parameters[7]).Length > 0) stairs.DesiredRisersNumber = int.Parse((string)parameters[7]);
    double zz = b.Elevation; Autodesk.Revit.DB.Architecture.StairsRun prev = null;
    foreach (var r in recs((string)parameters[2])) {
      var path = Line.CreateBound(new XYZ(mm(r[0]), mm(r[1]), zz), new XYZ(mm(r[2]), mm(r[3]), zz));
      var run = Autodesk.Revit.DB.Architecture.StairsRun.CreateStraightRun(document, sid, path, Autodesk.Revit.DB.Architecture.StairsRunJustification.Center);
      if (((string)parameters[3]).Length > 0) run.ActualRunWidth = mm((string)parameters[3]);
      if (prev != null) landings += Autodesk.Revit.DB.Architecture.StairsLanding.CreateAutomaticLanding(document, prev.Id, run.Id).Count;
      prev = run; zz = b.Elevation + run.TopElevation; runIds.Add(run.Id.ToString());
    }
    if (prev == null) throw new Exception("Dod vismaz vienu gaitu (runs).");
    // Revit may roll the step back on an error (the add-in's DialogGuard answers it by the "MCP" name): then the stair is not made, and the scope is cancelled
    var runStatus = tr.Commit();
    if (runStatus != TransactionStatus.Committed) throw new Exception("Revit atcēla kāpņu gaitas (" + runStatus + "): to kļūdas vai brīdinājumi neļāva tās izveidot. Kāpnes netika izveidotas, modelī nekas nepalika; maini gaitas (garums, platums, pakāpienu skaits, līmeņi) un mēģini vēlreiz (get_dialog_state rāda Revit kļūdu).");
  }
  scope.Commit(fp);
}
// checked after the commit too: a rollback there leaves no stair, or a stair without some of its runs
var madeCheck = document.GetElement(sid) as Autodesk.Revit.DB.Architecture.Stairs;
if (madeCheck == null) throw new Exception("Revit atcēla kāpnes, tās apstiprinot (kļūdas dēļ): modelī to nav. Maini gaitas vai līmeņus un mēģini vēlreiz (get_dialog_state rāda Revit kļūdu).");
var lostRuns = runIds.Where(x => document.GetElement(new ElementId(long.Parse(x))) == null).ToList();
if (lostRuns.Count > 0) throw new Exception("Revit atcēla " + lostRuns.Count + " no " + runIds.Count + " gaitām: kāpnes " + sid + " ir modelī, bet ne visas gaitas. Pārbaudi tās vai izdzēs šīs kāpnes (delete_element) un mēģini vēlreiz.");
var rails = new List<string>(); string railNote = null;
if ((string)parameters[5] == "true") {
  using (var tr = new Transaction(document, "MCP: margas")) {
    tr.Start();
    var rtName = (string)parameters[6];
    var rt = new FilteredElementCollector(document).OfClass(typeof(Autodesk.Revit.DB.Architecture.RailingType)).FirstOrDefault(x => rtName.Length == 0 || string.Equals(x.Name, rtName, StringComparison.OrdinalIgnoreCase));
    if (rt == null) railNote = "nav margu tipa " + rtName;
    else {
      try { rails = Autodesk.Revit.DB.Architecture.Railing.Create(document, sid, rt.Id, Autodesk.Revit.DB.Architecture.RailingPlacementPosition.Treads).Select(x => x.ToString()).ToList(); }
      catch (Exception ex) { railNote = ex.Message; }
    }
    var railStatus = tr.Commit();
    if (railStatus != TransactionStatus.Committed) { railNote = "Revit atcēla margas (" + railStatus + ")"; rails = new List<string>(); }
  }
}
var made = (Autodesk.Revit.DB.Architecture.Stairs)document.GetElement(sid);
var phaseNotes = new List<string>();
if (((string)parameters[8]).Length > 0 || ((string)parameters[9]).Length > 0) {
  using (var tr = new Transaction(document, "MCP: kāpņu fāze")) {
    tr.Start();
    // the stair, its runs and landings, and its railings: each carries its own phase
    var parts = new List<ElementId> { sid };
    parts.AddRange(made.GetStairsRuns()); parts.AddRange(made.GetStairsLandings());
    parts.AddRange(rails.Select(x => new ElementId(long.Parse(x))));
    foreach (var pid in parts) { var pe = document.GetElement(pid); if (pe == null) continue; var n = setPhase(pe, (string)parameters[8], (string)parameters[9]); if (n != null && pid == sid) phaseNotes.Add(n); }
    var phaseStatus = tr.Commit();
    if (phaseStatus != TransactionStatus.Committed) phaseNotes.Add("Revit atcēla fāzes maiņu (" + phaseStatus + "): kāpnes palika noklusējuma fāzē; maini to ar set_element_phase");
  }
}
return new { stairsId = sid.ToString(), runs = runIds, landings = landings, risers = made.ActualRisersNumber, riserMm = outMm(made.ActualRiserHeight), treadMm = outMm(made.ActualTreadDepth), railings = rails, railingNote = railNote, phaseNotes = phaseNotes };`,

	// parameters: [path records x y, level, railing type name, closed (true|""), phase, phase demolished]
	createRailing: `${PRE}
var lv = lvl((string)parameters[1]);
var pts = recs((string)parameters[0]).Select(r => new XYZ(mm(r[0]), mm(r[1]), lv.Elevation)).ToList();
if (pts.Count < 2) throw new Exception("Ceļam vajag vismaz 2 punktus.");
var loop = new CurveLoop();
for (int i = 0; i + 1 < pts.Count; i++) loop.Append(Line.CreateBound(pts[i], pts[i + 1]));
if ((string)parameters[3] == "true") loop.Append(Line.CreateBound(pts[pts.Count - 1], pts[0]));
var rtName = (string)parameters[2];
var rt = new FilteredElementCollector(document).OfClass(typeof(Autodesk.Revit.DB.Architecture.RailingType)).FirstOrDefault(x => rtName.Length == 0 || string.Equals(x.Name, rtName, StringComparison.OrdinalIgnoreCase));
if (rt == null) throw new Exception("Nav margu tipa " + rtName + ".");
var rail = Autodesk.Revit.DB.Architecture.Railing.Create(document, loop, rt.Id, lv.Id);
if (rail == null) throw new Exception("Revit margas neizveidoja.");
var phaseNote = setPhase(rail, (string)parameters[4], (string)parameters[5]);
return new { id = rail.Id.ToString(), type = rt.Name, phaseNote = phaseNote };`,

	// parameters: [view id or "" (active), ids csv, leader (true|""), orientation horizontal|vertical, tag type name, offset x mm, offset y mm]
	tagElements: `${PRE}
var v = ((string)parameters[0]).Length > 0 ? document.GetElement(new ElementId(long.Parse((string)parameters[0]))) as View : document.ActiveView;
if (v == null) throw new Exception("Skats nav atrasts.");
bool leader = (string)parameters[2] == "true";
var orient = (string)parameters[3] == "vertical" ? TagOrientation.Vertical : TagOrientation.Horizontal;
var tagName = (string)parameters[4];
var shift = new XYZ(((string)parameters[5]).Length > 0 ? mm((string)parameters[5]) : 0, ((string)parameters[6]).Length > 0 ? mm((string)parameters[6]) : 0, 0);
var made = new List<string>(); var skipped = new List<string>();
foreach (var id in idList((string)parameters[1])) {
  var e = document.GetElement(id); if (e == null) { skipped.Add(id + ": nav atrasts"); continue; }
  XYZ pt; var lp = e.Location as LocationPoint; var lc = e.Location as LocationCurve;
  if (lp != null) pt = lp.Point; else if (lc != null) pt = lc.Curve.Evaluate(0.5, true); else { var bb = e.get_BoundingBox(v) ?? e.get_BoundingBox(null); if (bb == null) { skipped.Add(id + ": nav ģeometrijas"); continue; } pt = (bb.Min + bb.Max) / 2; }
  pt = pt + shift;
  try {
    var room = e as Autodesk.Revit.DB.Architecture.Room; var area = e as Area;
    if (room != null) made.Add(document.Create.NewRoomTag(new LinkElementId(e.Id), new UV(pt.X, pt.Y), v.Id).Id.ToString());
    else if (area != null) { var ap = v as ViewPlan; if (ap == null) { skipped.Add(id + ": laukumu marķē laukumu plānā"); continue; } made.Add(document.Create.NewAreaTag(ap, area, new UV(pt.X, pt.Y)).Id.ToString()); }
    else if (tagName.Length > 0) {
      var sym = new FilteredElementCollector(document).OfClass(typeof(FamilySymbol)).Cast<FamilySymbol>().FirstOrDefault(x => x.Category != null && x.Category.CategoryType == CategoryType.Annotation && (string.Equals(x.Name, tagName, StringComparison.OrdinalIgnoreCase) || string.Equals(x.FamilyName + ": " + x.Name, tagName, StringComparison.OrdinalIgnoreCase)));
      if (sym == null) throw new Exception("Nav marķējuma tipa " + tagName);
      made.Add(IndependentTag.Create(document, sym.Id, v.Id, new Reference(e), leader, orient, pt).Id.ToString());
    }
    else made.Add(IndependentTag.Create(document, v.Id, new Reference(e), leader, TagMode.TM_ADDBY_CATEGORY, orient, pt).Id.ToString());
  } catch (Exception ex) { skipped.Add(id + ": " + ex.Message); }
}
return new { view = v.Name, tags = made, skipped = skipped };`,

	// parameters: [kind plan|ceiling|structural|3d|section|duplicate, level or view id, name, x1, y1, x2, y2, depthMm, bottomMm, topMm, duplicate option duplicate|detailing|dependent, ids csv for a 3D section box, view template name]
	createView: `${PRE}
var kind = (string)parameters[0]; var refArg = (string)parameters[1];
Func<ViewFamily, ViewFamilyType> vft = fam => { var x = new FilteredElementCollector(document).OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>().FirstOrDefault(f => f.ViewFamily == fam); if (x == null) throw new Exception("Modelī nav skata tipa " + fam); return x; };
View v;
if (kind == "plan" || kind == "ceiling" || kind == "structural") {
  var fam = kind == "plan" ? ViewFamily.FloorPlan : kind == "ceiling" ? ViewFamily.CeilingPlan : ViewFamily.StructuralPlan;
  v = ViewPlan.Create(document, vft(fam).Id, lvl(refArg).Id);
}
else if (kind == "3d") {
  var v3 = View3D.CreateIsometric(document, vft(ViewFamily.ThreeDimensional).Id);
  var boxIds = idList((string)parameters[11]);
  if (boxIds.Count > 0) { var bb = boxOf(boxIds); var pad = new XYZ(1, 1, 1); var sb = new BoundingBoxXYZ(); sb.Min = bb.Min - pad; sb.Max = bb.Max + pad; v3.SetSectionBox(sb); v3.IsSectionBoxActive = true; }
  v = v3;
}
else if (kind == "section") {
  var a = new XYZ(mm((string)parameters[3]), mm((string)parameters[4]), 0); var b = new XYZ(mm((string)parameters[5]), mm((string)parameters[6]), 0);
  double len = a.DistanceTo(b); if (len < 1e-6) throw new Exception("Griezuma līnijas punkti sakrīt.");
  var dir = (b - a).Normalize();
  var tf = Transform.Identity; tf.Origin = (a + b) / 2; tf.BasisX = dir; tf.BasisY = XYZ.BasisZ; tf.BasisZ = dir.CrossProduct(XYZ.BasisZ);
  var box = new BoundingBoxXYZ(); box.Transform = tf;
  box.Min = new XYZ(-len / 2, mm((string)parameters[8]), -mm((string)parameters[7])); box.Max = new XYZ(len / 2, mm((string)parameters[9]), 0);
  v = ViewSection.CreateSection(document, vft(ViewFamily.Section).Id, box);
}
else if (kind == "duplicate") {
  var src = document.GetElement(new ElementId(long.Parse(refArg))) as View;
  if (src == null) throw new Exception("Skats nav atrasts.");
  var opt = (string)parameters[10] == "dependent" ? ViewDuplicateOption.AsDependent : (string)parameters[10] == "detailing" ? ViewDuplicateOption.WithDetailing : ViewDuplicateOption.Duplicate;
  if (!src.CanViewBeDuplicated(opt)) throw new Exception("Šo skatu tā dublēt nevar: " + opt);
  v = document.GetElement(src.Duplicate(opt)) as View;
}
else throw new Exception("Nezināms skata veids: " + kind);
var nm = (string)parameters[2];
if (nm.Length > 0) v.Name = nm;
var tpl = (string)parameters[12];
if (tpl.Length > 0) { var tv = new FilteredElementCollector(document).OfClass(typeof(View)).Cast<View>().FirstOrDefault(x => x.IsTemplate && string.Equals(x.Name, tpl, StringComparison.OrdinalIgnoreCase)); if (tv == null) throw new Exception("Nav skata veidnes " + tpl); v.ViewTemplateId = tv.Id; }
return new { id = v.Id.ToString(), name = v.Name, type = v.ViewType.ToString() };`,

	// parameters: [sheet id, records viewId xMm yMm (position of the view's centre on the sheet)]
	placeViews: `${PRE}
var sheet = document.GetElement(new ElementId(long.Parse((string)parameters[0]))) as ViewSheet;
if (sheet == null) throw new Exception("Lapa nav atrasta (revit_list_views kind=sheet).");
var placed = new List<object>(); var skipped = new List<string>();
foreach (var r in recs((string)parameters[1])) {
  var vid = new ElementId(long.Parse(r[0])); var pt = new XYZ(mm(r[1]), mm(r[2]), 0);
  var v = document.GetElement(vid) as View; if (v == null) { skipped.Add(r[0] + ": skats nav atrasts"); continue; }
  if (v is ViewSchedule) { placed.Add(new { view = v.Name, id = ScheduleSheetInstance.Create(document, sheet.Id, vid, pt).Id.ToString() }); continue; }
  if (!Viewport.CanAddViewToSheet(document, sheet.Id, vid)) { skipped.Add(v.Name + ": jau uz citas lapas vai šo skatu lapā likt nevar"); continue; }
  placed.Add(new { view = v.Name, id = Viewport.Create(document, sheet.Id, vid, pt).Id.ToString() });
}
return new { sheet = sheet.SheetNumber + " " + sheet.Name, placed = placed, skipped = skipped };`,

	// parameters: [kind room|area, plan view id, lines records x1 y1 x2 y2, area points records x y]
	boundaries: `${PRE}
var kind = (string)parameters[0];
var v = document.GetElement(new ElementId(long.Parse((string)parameters[1]))) as ViewPlan;
if (v == null || v.GenLevel == null) throw new Exception("Dod plāna skatu (laukumiem: laukumu plānu).");
if (kind == "area" && v.ViewType != ViewType.AreaPlan) throw new Exception("Laukumu robežas zīmē laukumu plānā (ViewType AreaPlan).");
double zz = v.GenLevel.Elevation;
var sp = SketchPlane.Create(document, Plane.CreateByNormalAndOrigin(XYZ.BasisZ, new XYZ(0, 0, zz)));
var lines = recs((string)parameters[2]).Select(r => Line.CreateBound(new XYZ(mm(r[0]), mm(r[1]), zz), new XYZ(mm(r[2]), mm(r[3]), zz))).ToList();
var made = new List<string>();
if (kind == "room") { var ca = new CurveArray(); foreach (var l in lines) ca.Append(l); if (lines.Count > 0) foreach (ModelCurve mc in document.Create.NewRoomBoundaryLines(sp, ca, v)) made.Add(mc.Id.ToString()); }
else foreach (var l in lines) made.Add(document.Create.NewAreaBoundaryLine(sp, l, v).Id.ToString());
var areas = new List<string>();
if (kind == "area") { document.Regenerate(); foreach (var r in recs((string)parameters[3])) areas.Add(document.Create.NewArea(v, new UV(mm(r[0]), mm(r[1]))).Id.ToString()); }
return new { kind = kind, lines = made, areas = areas };`,

	// parameters: [name contains]
	listMaterials: `${PRE}
var q = ((string)parameters[0]).ToLowerInvariant();
var res = new FilteredElementCollector(document).OfClass(typeof(Material)).Cast<Material>().Where(m => q.Length == 0 || m.Name.ToLowerInvariant().Contains(q)).OrderBy(m => m.Name).Take(300)
  .Select(m => new { id = m.Id.ToString(), name = m.Name, materialClass = m.MaterialClass, color = m.Color.IsValid ? string.Format("#{0:X2}{1:X2}{2:X2}", m.Color.Red, m.Color.Green, m.Color.Blue) : null, transparency = m.Transparency }).ToList();
return new { shown = res.Count, materials = res };`,

	// parameters: [op create|duplicate|set, name (the new one for create; the existing one otherwise), new name (duplicate), colour #RRGGBB, transparency 0..100, material class]
	editMaterial: `${PRE}
var op = (string)parameters[0]; var name = (string)parameters[1];
Func<string, Material> find = n => new FilteredElementCollector(document).OfClass(typeof(Material)).Cast<Material>().FirstOrDefault(m => string.Equals(m.Name, n, StringComparison.OrdinalIgnoreCase));
Material mat;
if (op == "create") { if (find(name) != null) throw new Exception("Materiāls " + name + " jau ir."); mat = document.GetElement(Material.Create(document, name)) as Material; }
else {
  mat = find(name); if (mat == null) throw new Exception("Nav materiāla " + name + " (revit_list_materials).");
  if (op == "duplicate") { var nn = (string)parameters[2]; if (nn.Length == 0) throw new Exception("Dod newName."); if (find(nn) != null) throw new Exception("Materiāls " + nn + " jau ir."); mat = mat.Duplicate(nn); }
  else if (op != "set") throw new Exception("Nezināma darbība: " + op);
}
var col = ((string)parameters[3]).TrimStart('#');
if (col.Length == 6) mat.Color = new Color(Convert.ToByte(col.Substring(0, 2), 16), Convert.ToByte(col.Substring(2, 2), 16), Convert.ToByte(col.Substring(4, 2), 16));
if (((string)parameters[4]).Length > 0) mat.Transparency = int.Parse((string)parameters[4]);
if (((string)parameters[5]).Length > 0) mat.MaterialClass = (string)parameters[5];
return new { id = mat.Id.ToString(), name = mat.Name, materialClass = mat.MaterialClass, transparency = mat.Transparency };`,

	// no parameters
	listWorksets: `if (!document.IsWorkshared) return new { workshared = false, worksets = new List<object>() };
var active = document.GetWorksetTable().GetActiveWorksetId();
var res = new FilteredWorksetCollector(document).OfKind(WorksetKind.UserWorkset).ToWorksets().Select(w => (object)new { id = w.Id.IntegerValue, name = w.Name, open = w.IsOpen, editable = w.IsEditable, owner = w.Owner, active = w.Id == active }).ToList();
return new { workshared = true, worksets = res };`,

	// parameters: [names to create joined by |, workset name to put the elements on, ids csv]
	setWorkset: `${PRE}
if (!document.IsWorkshared) throw new Exception("Modelis nav koplietots (worksharing izslēgts): darba kopu nav.");
var made = new List<string>();
foreach (var n in ((string)parameters[0]).Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries)) {
  if (!WorksetTable.IsWorksetNameUnique(document, n.Trim())) continue;
  made.Add(Workset.Create(document, n.Trim()).Name);
}
var moved = 0; var skipped = new List<string>();
var wsName = (string)parameters[1];
if (wsName.Length > 0) {
  var ws = new FilteredWorksetCollector(document).OfKind(WorksetKind.UserWorkset).ToWorksets().FirstOrDefault(w => string.Equals(w.Name, wsName, StringComparison.OrdinalIgnoreCase));
  if (ws == null) throw new Exception("Nav darba kopas " + wsName + " (revit_list_worksets).");
  foreach (var id in idList((string)parameters[2])) {
    var e = document.GetElement(id); var p = e == null ? null : e.get_Parameter(BuiltInParameter.ELEM_PARTITION_PARAM);
    if (p == null || p.IsReadOnly) { skipped.Add(id + ": darba kopu mainīt nevar"); continue; }
    p.Set(ws.Id.IntegerValue); moved++;
  }
}
return new { created = made, moved = moved, skipped = skipped };`,

	// parameters: [full path of the .rvt, placement shared|origin]
	linkModel: `${PRE}
var path = (string)parameters[0];
if (!System.IO.File.Exists(path)) throw new Exception("Fails nav atrasts: " + path);
var res = RevitLinkType.Create(document, ModelPathUtils.ConvertUserVisiblePathToModelPath(path), new RevitLinkOptions(false));
var inst = RevitLinkInstance.Create(document, res.ElementId, (string)parameters[1] == "shared" ? ImportPlacement.Shared : ImportPlacement.Origin);
return new { typeId = res.ElementId.ToString(), instanceId = inst.Id.ToString(), loaded = res.LoadResult.ToString() };`,

	// parameters: [op create|ungroup|place, ids csv (create), name (create: the group's type name; place: the group type), group id (ungroup), x mm, y mm, level (place)]
	groups: `${PRE}
var op = (string)parameters[0];
if (op == "create") {
  var ids = idList((string)parameters[1]); if (ids.Count == 0) throw new Exception("Dod elementIds.");
  var g = document.Create.NewGroup(ids);
  if (((string)parameters[2]).Length > 0) g.GroupType.Name = (string)parameters[2];
  return new { op = op, groupId = g.Id.ToString(), type = g.GroupType.Name, members = g.GetMemberIds().Count };
}
if (op == "ungroup") {
  var g = document.GetElement(new ElementId(long.Parse((string)parameters[3]))) as Group;
  if (g == null) throw new Exception("Tā nav grupa.");
  return new { op = op, members = g.UngroupMembers().Select(x => x.ToString()).ToList() };
}
if (op == "place") {
  var gt = new FilteredElementCollector(document).OfClass(typeof(GroupType)).Cast<GroupType>().FirstOrDefault(x => string.Equals(x.Name, (string)parameters[2], StringComparison.OrdinalIgnoreCase));
  if (gt == null) throw new Exception("Nav grupas tipa " + (string)parameters[2]);
  double zz = ((string)parameters[6]).Length > 0 ? lvl((string)parameters[6]).Elevation : 0;
  var g = document.Create.PlaceGroup(new XYZ(mm((string)parameters[4]), mm((string)parameters[5]), zz), gt);
  return new { op = op, groupId = g.Id.ToString(), type = gt.Name };
}
throw new Exception("Nezināma darbība: " + op);`,

	// parameters: [view id or "" (active), records x y text rotationDeg, text type name]. x, y in mm: model coordinates in a plan, along the view from its origin elsewhere.
	textNotes: `${PRE}
var v = viewOf((string)parameters[0]);
var typeName = (string)parameters[2];
ElementId tid;
if (typeName.Length > 0) {
  var tt = new FilteredElementCollector(document).OfClass(typeof(TextNoteType)).FirstOrDefault(x => string.Equals(x.Name, typeName, StringComparison.OrdinalIgnoreCase));
  if (tt == null) throw new Exception("Nav teksta tipa " + typeName + " (ir: " + string.Join(", ", new FilteredElementCollector(document).OfClass(typeof(TextNoteType)).Select(x => x.Name).OrderBy(x => x).Take(40)) + ").");
  tid = tt.Id;
} else tid = document.GetDefaultElementTypeId(ElementTypeGroup.TextNoteType);
var made = new List<string>();
foreach (var r in recs((string)parameters[1])) {
  var o = new TextNoteOptions(tid);
  if (r.Length > 3 && r[3].Length > 0) o.Rotation = num(r[3]) * System.Math.PI / 180;
  made.Add(TextNote.Create(document, v.Id, onView(v, num(r[0]), num(r[1])), r[2], o).Id.ToString());
}
return new { view = v.Name, notes = made, type = document.GetElement(tid).Name };`,

	// parameters: [view id or "" (active), records x1 y1 x2 y2, line style name]. Coordinates as textNotes.
	detailLines: `${PRE}
var v = viewOf((string)parameters[0]);
if (v is View3D) throw new Exception("3D skatā detaļu līnijas zīmēt nevar: dod plānu, griezumu, fasādi, rasējuma skatu vai lapu.");
var styleName = ((string)parameters[2]).Trim('<', '>', ' ');
GraphicsStyle gs = null;
if (styleName.Length > 0) {
  var linesCat = document.Settings.Categories.get_Item(BuiltInCategory.OST_Lines);
  var sub = linesCat.SubCategories.Cast<Category>().FirstOrDefault(x => string.Equals(x.Name.Trim('<', '>'), styleName, StringComparison.OrdinalIgnoreCase));
  if (sub == null) throw new Exception("Nav līniju stila " + styleName + " (ir: " + string.Join(", ", linesCat.SubCategories.Cast<Category>().Select(x => x.Name).OrderBy(x => x).Take(60)) + ").");
  gs = sub.GetGraphicsStyle(GraphicsStyleType.Projection);
}
var made = new List<string>(); var skipped = new List<string>();
foreach (var r in recs((string)parameters[1])) {
  var p1 = onView(v, num(r[0]), num(r[1])); var p2 = onView(v, num(r[2]), num(r[3]));
  if (p1.DistanceTo(p2) < 0.003) { skipped.Add(string.Join(" ", r) + ": par īsu"); continue; }
  var dc = document.Create.NewDetailCurve(v, Line.CreateBound(p1, p2));
  if (gs != null) dc.LineStyle = gs;
  made.Add(dc.Id.ToString());
}
return new { view = v.Name, lines = made, style = gs != null ? gs.Name : null, skipped = skipped };`,

	// parameters: [view id or "" (active)]. Every rule-based view filter of the model, and the ones applied to the view with their visibility.
	listViewFilters: `${PRE}
var all = new FilteredElementCollector(document).OfClass(typeof(ParameterFilterElement)).Cast<ParameterFilterElement>().OrderBy(f => f.Name)
  .Select(f => new { id = f.Id.ToString(), name = f.Name, categories = f.GetCategories().Select(cid => { var cat = Category.GetCategory(document, cid); return cat != null ? cat.Name : cid.ToString(); }).ToList() }).ToList();
var v = viewOf((string)parameters[0]);
var tpl = document.GetElement(v.ViewTemplateId) as View;
object applied = v.AreGraphicsOverridesAllowed() ? v.GetFilters().Select(fid => (object)new { id = fid.ToString(), name = document.GetElement(fid).Name, visible = v.GetFilterVisibility(fid), enabled = v.GetIsFilterEnabled(fid) }).ToList() : null;
return new { filters = all, view = v.Name, viewTemplate = tpl != null ? tpl.Name : null, applied = applied };`,

	// parameters: [name, categories joined by | (names after OST_), rules records parameter operator value, logic and|or, view ids csv or "active" or "", visible true|false|"",
	// colour #RRGGBB or "", halftone true|"", transparency 0..100 or ""]. Creates the filter (or updates the categories and rules of the one of that name) and applies it to the views.
	viewFilters: `${PRE}
var name = (string)parameters[0];
var catIds = new List<ElementId>();
foreach (var cn in ((string)parameters[1]).Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries)) {
  BuiltInCategory bic;
  if (!Enum.TryParse("OST_" + cn.Trim(), true, out bic)) throw new Exception("Nezināma kategorija: " + cn + " (vārds pēc OST_, piem. Walls, Doors, Rooms, PipeCurves).");
  catIds.Add(new ElementId(bic));
}
var rows = recs((string)parameters[2]);
var pfe = new FilteredElementCollector(document).OfClass(typeof(ParameterFilterElement)).Cast<ParameterFilterElement>().FirstOrDefault(f => string.Equals(f.Name, name, StringComparison.OrdinalIgnoreCase));
string made = "existing";
if (catIds.Count > 0 || rows.Length > 0) {
  if (catIds.Count == 0) throw new Exception("Dod categories.");
  var filterable = ParameterFilterUtilities.GetFilterableParametersInCommon(document, catIds).ToList();
  Func<ElementId, string> pname = pid => pid.Value < 0 ? LabelUtils.GetLabelFor((BuiltInParameter)pid.Value) : (document.GetElement(pid) != null ? document.GetElement(pid).Name : pid.ToString());
  Func<ElementId, Parameter> sample = pid => {
    foreach (var e in new FilteredElementCollector(document).WherePasses(new ElementMulticategoryFilter(catIds)).Take(300)) {
      foreach (Parameter q in e.Parameters) if (q.Id == pid) return q;
      var et = document.GetElement(e.GetTypeId());
      if (et != null) foreach (Parameter q in et.Parameters) if (q.Id == pid) return q;
    }
    return null;
  };
  var rules = new List<FilterRule>();
  foreach (var r in rows) {
    var want = r[0]; var op = r[1]; var val = r.Length > 2 ? r[2] : "";
    var pid = filterable.FirstOrDefault(x => string.Equals(pname(x), want, StringComparison.OrdinalIgnoreCase));
    if (pid == null) throw new Exception("Parametru " + want + " šo kategoriju filtrā lietot nevar (var: " + string.Join(", ", filterable.Select(pname).OrderBy(x => x).Take(80)) + ").");
    if (op == "hasValue") { rules.Add(ParameterFilterRuleFactory.CreateHasValueParameterRule(pid)); continue; }
    if (op == "hasNoValue") { rules.Add(ParameterFilterRuleFactory.CreateHasNoValueParameterRule(pid)); continue; }
    var sp = sample(pid);
    var st = sp != null ? sp.StorageType : StorageType.String;
    FilterRule rule = null;
    if (st == StorageType.Integer) {
      int iv; var low = val.Trim().ToLowerInvariant();
      if (!int.TryParse(val, out iv)) { if (low == "true" || low == "yes" || low == "jā") iv = 1; else if (low == "false" || low == "no" || low == "nē") iv = 0; else throw new Exception(want + ": vajag veselu skaitli vai jā/nē, ne " + val); }
      if (op == "equals") rule = ParameterFilterRuleFactory.CreateEqualsRule(pid, iv); else if (op == "notEquals") rule = ParameterFilterRuleFactory.CreateNotEqualsRule(pid, iv);
      else if (op == "greater") rule = ParameterFilterRuleFactory.CreateGreaterRule(pid, iv); else if (op == "greaterOrEqual") rule = ParameterFilterRuleFactory.CreateGreaterOrEqualRule(pid, iv);
      else if (op == "less") rule = ParameterFilterRuleFactory.CreateLessRule(pid, iv); else if (op == "lessOrEqual") rule = ParameterFilterRuleFactory.CreateLessOrEqualRule(pid, iv);
    } else if (st == StorageType.Double) {
      // the value as the user reads it in Revit (project units), stored in Revit's internal units
      double dv = num(val.Trim().Replace(',', '.'));
      try { dv = UnitUtils.ConvertToInternalUnits(dv, sp.GetUnitTypeId()); } catch (Exception) { }
      const double eps = 1e-4;
      if (op == "equals") rule = ParameterFilterRuleFactory.CreateEqualsRule(pid, dv, eps); else if (op == "notEquals") rule = ParameterFilterRuleFactory.CreateNotEqualsRule(pid, dv, eps);
      else if (op == "greater") rule = ParameterFilterRuleFactory.CreateGreaterRule(pid, dv, eps); else if (op == "greaterOrEqual") rule = ParameterFilterRuleFactory.CreateGreaterOrEqualRule(pid, dv, eps);
      else if (op == "less") rule = ParameterFilterRuleFactory.CreateLessRule(pid, dv, eps); else if (op == "lessOrEqual") rule = ParameterFilterRuleFactory.CreateLessOrEqualRule(pid, dv, eps);
    } else if (st == StorageType.ElementId) {
      long eid; ElementId target = long.TryParse(val, out eid) ? new ElementId(eid) : null;
      if (target == null) {
        foreach (Phase ph in document.Phases) if (string.Equals(ph.Name, val, StringComparison.OrdinalIgnoreCase)) target = ph.Id;
        foreach (var cls in new[] { typeof(Level), typeof(Material), typeof(ElementType) }) {
          if (target != null) break;
          var hit = new FilteredElementCollector(document).OfClass(cls).FirstOrDefault(x => string.Equals(x.Name, val, StringComparison.OrdinalIgnoreCase));
          if (hit != null) target = hit.Id;
        }
      }
      if (target == null) throw new Exception(want + ": nav elementa " + val + " (līmenis, fāze, materiāls vai tips pēc nosaukuma, vai id).");
      if (op == "equals") rule = ParameterFilterRuleFactory.CreateEqualsRule(pid, target); else if (op == "notEquals") rule = ParameterFilterRuleFactory.CreateNotEqualsRule(pid, target);
    } else {
      if (op == "equals") rule = ParameterFilterRuleFactory.CreateEqualsRule(pid, val); else if (op == "notEquals") rule = ParameterFilterRuleFactory.CreateNotEqualsRule(pid, val);
      else if (op == "contains") rule = ParameterFilterRuleFactory.CreateContainsRule(pid, val); else if (op == "notContains") rule = ParameterFilterRuleFactory.CreateNotContainsRule(pid, val);
      else if (op == "beginsWith") rule = ParameterFilterRuleFactory.CreateBeginsWithRule(pid, val); else if (op == "notBeginsWith") rule = ParameterFilterRuleFactory.CreateNotBeginsWithRule(pid, val);
      else if (op == "endsWith") rule = ParameterFilterRuleFactory.CreateEndsWithRule(pid, val); else if (op == "notEndsWith") rule = ParameterFilterRuleFactory.CreateNotEndsWithRule(pid, val);
      else if (op == "greater") rule = ParameterFilterRuleFactory.CreateGreaterRule(pid, val); else if (op == "less") rule = ParameterFilterRuleFactory.CreateLessRule(pid, val);
    }
    if (rule == null) throw new Exception(want + ": operatoru " + op + " šim parametram (" + st + ") lietot nevar.");
    rules.Add(rule);
  }
  ElementFilter ef = null;
  if (rules.Count > 0) {
    var parts = rules.Select(x => (ElementFilter)new ElementParameterFilter(x)).ToList();
    ef = parts.Count == 1 ? parts[0] : (string)parameters[3] == "or" ? (ElementFilter)new LogicalOrFilter(parts) : new LogicalAndFilter(parts);
    if (!ParameterFilterElement.ElementFilterIsAcceptableForParameterFilterElement(document, new HashSet<ElementId>(catIds), ef)) throw new Exception("Revit šos noteikumus šīm kategorijām filtrā nepieņem.");
  }
  if (pfe == null) {
    if (!ParameterFilterElement.IsNameUnique(document, name)) throw new Exception("Nosaukums " + name + " jau aizņemts.");
    pfe = ef != null ? ParameterFilterElement.Create(document, name, catIds, ef) : ParameterFilterElement.Create(document, name, catIds);
    made = "created";
  } else {
    pfe.SetCategories(catIds);
    if (ef != null) pfe.SetElementFilter(ef);
    made = "updated";
  }
}
if (pfe == null) throw new Exception("Nav filtra " + name + " (revit_list_view_filters); jaunam dod categories un rules.");
var views = new List<View>(); var skipped = new List<string>();
var vids = (string)parameters[4];
if (vids == "active") views.Add(document.ActiveView);
else foreach (var id in idList(vids)) { var vv = document.GetElement(id) as View; if (vv == null) skipped.Add(id + ": nav skats"); else views.Add(vv); }
var vis = (string)parameters[5]; var col = ((string)parameters[6]).TrimStart('#'); bool half = (string)parameters[7] == "true"; var transp = (string)parameters[8];
OverrideGraphicSettings ogs = null;
if (col.Length == 6 || half || transp.Length > 0) {
  ogs = new OverrideGraphicSettings();
  if (col.Length == 6) {
    var cc = new Color(Convert.ToByte(col.Substring(0, 2), 16), Convert.ToByte(col.Substring(2, 2), 16), Convert.ToByte(col.Substring(4, 2), 16));
    ogs.SetProjectionLineColor(cc); ogs.SetCutLineColor(cc);
    var solid = new FilteredElementCollector(document).OfClass(typeof(FillPatternElement)).Cast<FillPatternElement>().FirstOrDefault(f => f.GetFillPattern().IsSolidFill);
    if (solid != null) { ogs.SetSurfaceForegroundPatternId(solid.Id); ogs.SetSurfaceForegroundPatternColor(cc); ogs.SetCutForegroundPatternId(solid.Id); ogs.SetCutForegroundPatternColor(cc); }
  }
  if (half) ogs.SetHalftone(true);
  if (transp.Length > 0) ogs.SetSurfaceTransparency(int.Parse(transp));
}
var applied = new List<string>();
foreach (var vw in views) {
  try {
    if (!vw.AreGraphicsOverridesAllowed()) { skipped.Add(vw.Name + ": šim skatam filtrus likt nevar"); continue; }
    if (!vw.IsFilterApplied(pfe.Id)) vw.AddFilter(pfe.Id);
    if (vis.Length > 0) vw.SetFilterVisibility(pfe.Id, vis == "true");
    if (ogs != null) vw.SetFilterOverrides(pfe.Id, ogs);
    applied.Add(vw.Name);
  } catch (Exception ex) {
    var tv = document.GetElement(vw.ViewTemplateId) as View;
    skipped.Add(vw.Name + ": " + ex.Message + (tv != null ? " (filtrus nosaka skata veidne " + tv.Name + ": dod veidnes id vai noņem veidni ar revit_set_view_settings removeTemplate)" : ""));
  }
}
return new { filter = pfe.Name, id = pfe.Id.ToString(), made = made, rules = rows.Length, views = applied, skipped = skipped };`,
	// parameters: [viewId("" = active), roomIds(csv, "" = all in view), dimType("" = view's existing or default), includeDiagonal("true"|"false"), edgeOffsetMm, skip, limit]
	dimensionRooms: `var vid = (string)parameters[0]; var rCsv = (string)parameters[1]; var dtName = (string)parameters[2];
bool incDiag = ((string)parameters[3]) != "false";
double edgeOffFt = (((string)parameters[4]).Length > 0 ? double.Parse((string)parameters[4], System.Globalization.CultureInfo.InvariantCulture) : 450.0) / 304.8;
int skip = ((string)parameters[5]).Length > 0 ? int.Parse((string)parameters[5]) : 0;
int limit = ((string)parameters[6]).Length > 0 ? int.Parse((string)parameters[6]) : 15;
var view = (vid.Length > 0 ? document.GetElement(new ElementId(long.Parse(vid))) as View : document.ActiveView) as ViewPlan;
if (view == null || view.GenLevel == null) throw new Exception("Skats nav stāva plāns ar līmeni (revit_list_views kind=plan).");
DimensionType dimType = null;
if (dtName.Length > 0) {
  long dtId;
  if (long.TryParse(dtName, out dtId)) dimType = document.GetElement(new ElementId(dtId)) as DimensionType;
  if (dimType == null) dimType = new FilteredElementCollector(document).OfClass(typeof(DimensionType)).Cast<DimensionType>().FirstOrDefault(t => t.StyleType == DimensionStyleType.Linear && string.Equals(t.Name, dtName, System.StringComparison.OrdinalIgnoreCase));
  if (dimType == null) throw new Exception("Nav lineārā izmēru tipa: " + dtName);
} else {
  var sample = new FilteredElementCollector(document, view.Id).OfClass(typeof(Dimension)).Cast<Dimension>().FirstOrDefault(d => d.DimensionType != null && d.DimensionType.StyleType == DimensionStyleType.Linear);
  dimType = sample != null ? sample.DimensionType : new FilteredElementCollector(document).OfClass(typeof(DimensionType)).Cast<DimensionType>().FirstOrDefault(t => t.StyleType == DimensionStyleType.Linear);
}
if (dimType == null) throw new Exception("Modelī nav lineārā DimensionType.");
var crop = view.CropBox; bool hasCrop = view.CropBoxActive;
var roomIds = rCsv.Length > 0 ? rCsv.Split(',').Select(x => long.Parse(x.Trim())).ToList() : new List<long>();
var allRooms = (roomIds.Count > 0
  ? roomIds.Select(i => document.GetElement(new ElementId(i)))
  : new FilteredElementCollector(document).OfCategory(BuiltInCategory.OST_Rooms).WhereElementIsNotElementType().ToElements())
  .OfType<Autodesk.Revit.DB.Architecture.Room>()
  .Where(r => r.Area > 0 && r.LevelId == view.GenLevel.Id && r.Location is LocationPoint)
  .Where(r => { if (roomIds.Count > 0 || !hasCrop) return true; var q = crop.Transform.Inverse.OfPoint(((LocationPoint)r.Location).Point); return q.X >= crop.Min.X && q.X <= crop.Max.X && q.Y >= crop.Min.Y && q.Y <= crop.Max.Y; })
  .OrderBy(r => r.Id.Value).ToList();
var rooms = allRooms.Skip(skip).Take(limit).ToList();
// a wall pair is "done" per room (two rooms between the same long walls each get their span); dimensions already in the view are
// judged by place, direction and value (hasSimilarDim), so an outer chain over the same walls does not hide a room (2.28.0 review)
var placedPairs = new HashSet<string>();
var existingDims = new List<Tuple<XYZ, XYZ, double>>();
// every wall pair a dimension in the view already measures, with where that measurement sits: a re-run skips a pair whose
// dimension lies inside this room (idempotent), while a neighbour's or an outer chain's dimension (outside the room) does not count
var pairAt = new List<Tuple<string, XYZ>>();
Func<Reference, Reference, string> pairOf = (r1, r2) => { long a = r1.ElementId.Value, b = r2.ElementId.Value; return a == b ? null : System.Math.Min(a, b) + ":" + System.Math.Max(a, b); };
foreach (var d in new FilteredElementCollector(document, view.Id).OfClass(typeof(Dimension)).Cast<Dimension>().Where(d => d.OwnerViewId == view.Id)) {
  try {
    if (d.NumberOfSegments > 1) { for (int i = 0; i < d.NumberOfSegments && i + 1 < d.References.Size; i++) { var k = pairOf(d.References.get_Item(i), d.References.get_Item(i + 1)); if (k != null) pairAt.Add(Tuple.Create(k, d.Segments.get_Item(i).Origin)); } }
    else if (d.References.Size == 2 && d.Origin != null) { var k = pairOf(d.References.get_Item(0), d.References.get_Item(1)); if (k != null) pairAt.Add(Tuple.Create(k, d.Origin)); }
  } catch { }
  var dl = d.Curve as Line;
  if (dl != null && d.Value.HasValue && d.Origin != null) existingDims.Add(Tuple.Create(d.Origin, dl.Direction, d.Value.Value));
}
var wallEdgeCache = new Dictionary<long, List<Tuple<double, double, Reference>>>();
Func<Wall, List<Tuple<double, double, Reference>>> getVertEdges = (w) => {
  List<Tuple<double, double, Reference>> cached;
  if (wallEdgeCache.TryGetValue(w.Id.Value, out cached)) return cached;
  cached = new List<Tuple<double, double, Reference>>();
  var gOpt = new Options { View = view, ComputeReferences = true, IncludeNonVisibleObjects = false };
  var ge = w.get_Geometry(gOpt);
  if (ge != null) {
    foreach (var obj in ge) {
      var sol = obj as Solid;
      if (sol == null || sol.Edges.Size == 0) continue;
      foreach (Edge ed in sol.Edges) {
        if (ed.Reference == null) continue;
        var el = ed.AsCurve() as Line;
        if (el == null || System.Math.Abs(el.Direction.Z) < 0.999) continue;
        var ep = el.GetEndPoint(0);
        cached.Add(Tuple.Create(ep.X, ep.Y, ed.Reference));
      }
    }
  }
  wallEdgeCache[w.Id.Value] = cached;
  return cached;
};
Func<Wall, XYZ, XYZ, Reference> roomSideFace = (w, inside, axis) => {
  Reference best = null; double bd = double.MaxValue;
  foreach (var side in new[] { ShellLayerType.Interior, ShellLayerType.Exterior })
    foreach (var rf in HostObjectUtils.GetSideFaces(w, side)) {
      var f = w.GetGeometryObjectFromReference(rf) as PlanarFace;
      if (f == null || System.Math.Abs(f.FaceNormal.DotProduct(axis)) < 0.99999) continue;
      double dist = System.Math.Abs(f.FaceNormal.DotProduct(inside - f.Origin));
      if (dist < bd) { bd = dist; best = rf; }
    }
  return best;
};
Func<List<Wall>, XYZ, Reference> cornerEdge = (wallsAtCorner, cornerPt) => {
  Reference best = null; double bd = 0.35;
  foreach (var w in wallsAtCorner) {
    foreach (var e in getVertEdges(w)) {
      double dx = e.Item1 - cornerPt.X, dy = e.Item2 - cornerPt.Y;
      double d2 = System.Math.Sqrt(dx * dx + dy * dy);
      if (d2 < bd) { bd = d2; best = e.Item3; }
    }
  }
  return best;
};
Func<XYZ, XYZ, double, bool> hasSimilarDim = (pt, dir, val) => {
  foreach (var ex in existingDims) {
    if (System.Math.Abs(ex.Item3 - val) > 0.08) continue;
    if (System.Math.Abs(ex.Item2.X * dir.X + ex.Item2.Y * dir.Y) < 0.995) continue;
    double dx = ex.Item1.X - pt.X, dy = ex.Item1.Y - pt.Y;
    if (dx * dx + dy * dy < 4.0) return true;
  }
  return false;
};
var bOpt = new SpatialElementBoundaryOptions { SpatialElementBoundaryLocation = SpatialElementBoundaryLocation.Finish };
var created = new List<object>(); var unresolved = new List<object>(); var skippedRooms = new List<object>(); int skippedExisting = 0;
foreach (var room in rooms) {
  var p = ((LocationPoint)room.Location).Point;
  var segs = new List<Tuple<Line, Wall>>();
  var loops = room.GetBoundarySegments(bOpt);
  if (loops == null) { unresolved.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, reason = "no boundary" }); continue; }
  foreach (var loop in loops) foreach (var seg in loop) {
    var w = document.GetElement(seg.ElementId) as Wall;
    var ln = seg.GetCurve() as Line;
    if (w != null && ln != null && ln.Length >= 0.2) segs.Add(Tuple.Create(ln, w));
  }
  if (segs.Count < 3) { unresolved.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, reason = "<3 wall segments" }); continue; }
  // Cluster wall directions (mod 180 deg, 1.5 deg tolerance) so diagonal walls never skew principal axes
  var clusters = new List<Tuple<double, double, XYZ, double>>(); // ang, totalLen, longestDir, longestLen
  foreach (var sg in segs) {
    var d = sg.Item1.Direction; double dx = d.X, dy = d.Y;
    if (dy < -1e-9 || (System.Math.Abs(dy) <= 1e-9 && dx < 0)) { dx = -dx; dy = -dy; }
    double ang = System.Math.Atan2(dy, dx); double len = sg.Item1.Length;
    int hit = -1;
    for (int i = 0; i < clusters.Count; i++) {
      double diff = System.Math.Abs(clusters[i].Item1 - ang);
      if (diff > System.Math.PI / 2) diff = System.Math.PI - diff;
      if (diff < 0.026) { hit = i; break; }
    }
    if (hit < 0) clusters.Add(Tuple.Create(ang, len, new XYZ(dx, dy, 0).Normalize(), len));
    else {
      var c = clusters[hit];
      var bestDir = len > c.Item4 ? new XYZ(dx, dy, 0).Normalize() : c.Item3;
      clusters[hit] = Tuple.Create(c.Item1, c.Item2 + len, bestDir, System.Math.Max(c.Item4, len));
    }
  }
  // Pick principal axis u0 by largest combined orthogonal-pair wall length (len(theta) + len(theta+90))
  XYZ u0 = clusters[0].Item3; double bestPairScore = -1;
  foreach (var c in clusters) {
    double score = c.Item2;
    foreach (var o in clusters) {
      double diff = System.Math.Abs(c.Item1 - o.Item1);
      if (System.Math.Abs(diff - System.Math.PI / 2) < 0.03) score += o.Item2;
    }
    if (score > bestPairScore) { bestPairScore = score; u0 = c.Item3; }
  }
  XYZ u1 = new XYZ(-u0.Y, u0.X, 0);
  var pts = segs.SelectMany(sg => new[] { sg.Item1.GetEndPoint(0), sg.Item1.GetEndPoint(1) }).ToList();
  Func<XYZ, List<Wall>> wallsNear = (pt) => segs.Where(sg => sg.Item1.GetEndPoint(0).DistanceTo(pt) < 0.15 || sg.Item1.GetEndPoint(1).DistanceTo(pt) < 0.15).Select(sg => sg.Item2).Distinct().ToList();
  Func<Reference, Reference, XYZ, XYZ, string, string, bool> tryPlace = (r1, r2, linePt, dir, kind, pairKey) => {
    if (r1 == null || r2 == null) return false;
    if (pairKey != null && placedPairs.Contains(room.Id.Value + "|" + pairKey)) { skippedExisting++; return true; }
    if (pairKey != null && pairAt.Any(x => x.Item1 == pairKey && x.Item2 != null && room.IsPointInRoom(new XYZ(x.Item2.X, x.Item2.Y, p.Z + 0.01)))) {
      skippedExisting++; skippedRooms.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, kind = kind, reason = "this wall pair is already dimensioned in this room" }); return true;
    }
    var refs = new ReferenceArray(); refs.Append(r1); refs.Append(r2);
    var st = new SubTransaction(document); st.Start();
    try {
      var dim = document.Create.NewDimension(view, Line.CreateUnbound(new XYZ(linePt.X, linePt.Y, p.Z + 0.02), dir), refs, dimType);
      document.Regenerate();
      bool ok = dim != null && dim.OwnerViewId == view.Id && dim.Value.HasValue && dim.Value.Value > 0.05 && dim.get_BoundingBox(view) != null && !dim.IsHidden(view);
      if (ok && hasSimilarDim(linePt, dir, dim.Value.Value)) { st.RollBack(); skippedExisting++; skippedRooms.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, kind = kind, reason = "a dimension with this value already sits here" }); return true; }
      if (ok) {
        st.Commit();
        if (pairKey != null) { placedPairs.Add(room.Id.Value + "|" + pairKey); pairAt.Add(Tuple.Create(pairKey, dim.Origin)); }
        existingDims.Add(Tuple.Create(dim.Origin ?? linePt, dir, dim.Value.Value));
        created.Add(new { id = dim.Id.Value.ToString(), roomId = room.Id.Value.ToString(), number = room.Number, kind = kind, value = dim.ValueString });
        return true;
      }
      st.RollBack(); return false;
    } catch { if (st.GetStatus() == TransactionStatus.Started) st.RollBack(); return false; }
  };
  // Pass 1: principal axes u0, u1 (parallel walls first, then straight-to-diagonal-corner or corner-to-corner)
  foreach (var axisIdx in new[] { 0, 1 }) {
    var u = axisIdx == 0 ? u0 : u1;
    var normal = new XYZ(-u.Y, u.X, 0);
    double minN = pts.Min(q => q.DotProduct(normal)), maxN = pts.Max(q => q.DotProduct(normal));
    double spanN = maxN - minN;
    var probes = new List<XYZ> { p };
    foreach (double frac in new[] { 0.25, 0.75, 0.15, 0.85 }) {
      var cand = p + normal * ((minN + spanN * frac) - p.DotProduct(normal));
      if (room.IsPointInRoom(new XYZ(cand.X, cand.Y, p.Z + 0.01))) probes.Add(cand);
    }
    bool axisDone = false;
    // 1a: parallel wall faces perpendicular to u
    foreach (var probe in probes) {
      var hits = new List<Tuple<double, Wall>>();
      foreach (var sg in segs) {
        var aa = sg.Item1.GetEndPoint(0); var d = sg.Item1.Direction;
        if (System.Math.Abs(u.DotProduct(d)) > 0.035) continue;
        double den = u.X * d.Y - u.Y * d.X; if (System.Math.Abs(den) < 1e-8) continue;
        double ax = aa.X - probe.X, ay = aa.Y - probe.Y;
        double t = (ax * d.Y - ay * d.X) / den, ss = (ax * u.Y - ay * u.X) / den;
        if (ss >= -0.02 && ss <= sg.Item1.Length + 0.02) hits.Add(Tuple.Create(t, sg.Item2));
      }
      var left = hits.Where(h => h.Item1 < -0.05).OrderByDescending(h => h.Item1).FirstOrDefault();
      var right = hits.Where(h => h.Item1 > 0.05).OrderBy(h => h.Item1).FirstOrDefault();
      if (left == null || right == null || left.Item2.Id == right.Item2.Id) continue;
      string pair = System.Math.Min(left.Item2.Id.Value, right.Item2.Id.Value) + ":" + System.Math.Max(left.Item2.Id.Value, right.Item2.Id.Value);
      double shift = minN + System.Math.Min(edgeOffFt, spanN * 0.15) - probe.DotProduct(normal);
      var mid = probe + normal * shift;
      if (!room.IsPointInRoom(new XYZ(mid.X, mid.Y, p.Z + 0.01))) mid = probe;
      if (tryPlace(roomSideFace(left.Item2, mid, u), roomSideFace(right.Item2, mid, u), mid, u, "axis-" + axisIdx, pair)) { axisDone = true; break; }
    }
    // 1b: fallback when diagonal wall closes one or both sides along u -> face-to-corner or corner-to-corner
    if (!axisDone) {
      foreach (var probe in probes) {
        var hits = new List<Tuple<double, Line, Wall>>();
        foreach (var sg in segs) {
          var aa = sg.Item1.GetEndPoint(0); var d = sg.Item1.Direction;
          double den = u.X * d.Y - u.Y * d.X; if (System.Math.Abs(den) < 0.15) continue;
          double ax = aa.X - probe.X, ay = aa.Y - probe.Y;
          double t = (ax * d.Y - ay * d.X) / den, ss = (ax * u.Y - ay * u.X) / den;
          if (ss >= -0.02 && ss <= sg.Item1.Length + 0.02) hits.Add(Tuple.Create(t, sg.Item1, sg.Item2));
        }
        var left = hits.Where(h => h.Item1 < -0.05).OrderByDescending(h => h.Item1).FirstOrDefault();
        var right = hits.Where(h => h.Item1 > 0.05).OrderBy(h => h.Item1).FirstOrDefault();
        if (left == null || right == null || left.Item3.Id == right.Item3.Id) continue;
        bool lOrtho = System.Math.Abs(u.DotProduct(left.Item2.Direction)) <= 0.035;
        bool rOrtho = System.Math.Abs(u.DotProduct(right.Item2.Direction)) <= 0.035;
        var lRefs = new List<Reference>(); var rRefs = new List<Reference>();
        if (lOrtho) { var rf = roomSideFace(left.Item3, probe, u); if (rf != null) lRefs.Add(rf); }
        else {
          foreach (var cp in new[] { left.Item2.GetEndPoint(0), left.Item2.GetEndPoint(1) }.OrderBy(q => q.DotProduct(u))) {
            var rf = cornerEdge(wallsNear(cp), cp); if (rf != null) lRefs.Add(rf);
          }
        }
        if (rOrtho) { var rf = roomSideFace(right.Item3, probe, u); if (rf != null) rRefs.Add(rf); }
        else {
          foreach (var cp in new[] { right.Item2.GetEndPoint(0), right.Item2.GetEndPoint(1) }.OrderByDescending(q => q.DotProduct(u))) {
            var rf = cornerEdge(wallsNear(cp), cp); if (rf != null) rRefs.Add(rf);
          }
        }
        string pair = System.Math.Min(left.Item3.Id.Value, right.Item3.Id.Value) + ":" + System.Math.Max(left.Item3.Id.Value, right.Item3.Id.Value);
        foreach (var r1 in lRefs) {
          foreach (var r2 in rRefs) {
            if (tryPlace(r1, r2, probe, u, "diagonal-span-" + axisIdx, pair)) { axisDone = true; break; }
          }
          if (axisDone) break;
        }
        if (axisDone) break;
      }
    }
    if (!axisDone) unresolved.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, axis = axisIdx, reason = "no valid wall/corner pair" });
  }
  // Pass 2: diagonal walls -> parallel diagonal face pair + aligned clear length along each diagonal wall
  if (incDiag) {
    var diagSegs = segs.Where(sg => System.Math.Abs(sg.Item1.Direction.DotProduct(u0)) > 0.035 && System.Math.Abs(sg.Item1.Direction.DotProduct(u1)) > 0.035 && sg.Item1.Length >= 0.8).ToList();
    foreach (var ds in diagSegs) {
      var dDir = ds.Item1.Direction;
      var dNorm = new XYZ(-dDir.Y, dDir.X, 0);
      var segMid = (ds.Item1.GetEndPoint(0) + ds.Item1.GetEndPoint(1)) * 0.5;
      // Orient dNorm inward into the room
      if (!room.IsPointInRoom(new XYZ(segMid.X + dNorm.X * 0.3, segMid.Y + dNorm.Y * 0.3, p.Z + 0.01))) dNorm = dNorm.Negate();
      // 2a: opposite parallel diagonal wall face
      var opp = diagSegs.Where(o => o.Item2.Id != ds.Item2.Id && System.Math.Abs(o.Item1.Direction.DotProduct(dDir)) > 0.999)
        .Select(o => Tuple.Create(((o.Item1.GetEndPoint(0) + o.Item1.GetEndPoint(1)) * 0.5 - segMid).DotProduct(dNorm), o))
        .Where(x => x.Item1 > 0.2).OrderBy(x => x.Item1).FirstOrDefault();
      if (opp != null) {
        string pair = System.Math.Min(ds.Item2.Id.Value, opp.Item2.Item2.Id.Value) + ":" + System.Math.Max(ds.Item2.Id.Value, opp.Item2.Item2.Id.Value);
        var midDiag = segMid + dNorm * (opp.Item1 * 0.5);
        if (!room.IsPointInRoom(new XYZ(midDiag.X, midDiag.Y, p.Z + 0.01))) midDiag = p;
        if (!tryPlace(roomSideFace(ds.Item2, midDiag, dNorm), roomSideFace(opp.Item2.Item2, midDiag, dNorm), midDiag, dNorm, "diagonal-parallel", pair))
          unresolved.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, wallId = ds.Item2.Id.Value.ToString(), reason = "diagonal-parallel: no valid face pair to the opposite diagonal wall" });
      }
      // 2b: aligned clear interior length along the diagonal wall between its two vertical finish corners
      var c0 = ds.Item1.GetEndPoint(0); var c1 = ds.Item1.GetEndPoint(1);
      var e0 = cornerEdge(wallsNear(c0), c0); var e1 = cornerEdge(wallsNear(c1), c1);
      var linePt = segMid + dNorm * System.Math.Min(edgeOffFt, 1.0);
      if (!room.IsPointInRoom(new XYZ(linePt.X, linePt.Y, p.Z + 0.01))) linePt = segMid + dNorm * 0.4;
      if (!tryPlace(e0, e1, linePt, dDir, "diagonal-aligned", null))
        unresolved.Add(new { roomId = room.Id.Value.ToString(), number = room.Number, wallId = ds.Item2.Id.Value.ToString(), reason = e0 == null || e1 == null ? "diagonal-aligned: no vertical corner edge at a wall end" : "diagonal-aligned: dimension along the diagonal wall failed" });
    }
  }
}
return new { view = view.Name, viewId = view.Id.Value.ToString(), totalRooms = allRooms.Count, processed = rooms.Count, skip = skip, createdCount = created.Count, skippedExisting = skippedExisting, unresolvedCount = unresolved.Count, nextSkip = skip + rooms.Count < allRooms.Count ? skip + rooms.Count : -1, created = created, unresolved = unresolved, skipped = skippedRooms };`,
} as const;

const s = (v: number | undefined) => (v === undefined ? "" : String(v));
const ids = (a: readonly string[] | undefined) => (a ?? []).join(",");
const ID = z.string().regex(/^\d+$/);
const PT = z.object({ x: z.number(), y: z.number() });
const run = (code: string, params: string[], mode: "auto" | "none" = "auto") => runSnippet(revit(), code, params, mode);
const WORK = "Runs without a click; only on the working copy.";
/** Phase Created / Phase Demolished of what a tool makes (the add-in's create tools take the same since 2.22.0: revit-mcp server/src/utils/phaseSchema.ts). */
const PHASE = z
	.string()
	.optional()
	.describe('Phase Created: a phase name or id from list_phases (e.g. "Existing"). Leave it out only when Revit\'s default phase is right (usually the last phase, New Construction).');
const PHASE_DEMOLISHED = z.string().optional().describe('Phase Demolished: a phase name or id from list_phases; "none" clears it. Leave it out for an element that stays.');

export const revitEditTools: ToolDef[] = [
	tool({
		name: "revit_list_grids_levels",
		level: "run",
		description: "Every grid (id, name, direction vertical | horizontal | arc, position in mm, ends) and every level (id, name, elevation mm, building story, its plan views). Read it before renaming, renumbering, moving or adding grids and levels, and to find a level id.",
		input: {},
		run: async () => run(EDIT_SNIPPETS.listGridsLevels, [], "none"),
	}),
	tool({
		name: "revit_create_grids",
		level: "confirm",
		description: `Create single grid lines anywhere: \`lines\` [{ x1, y1, x2, y2, name? }] (mm) and/or \`arcs\` [{ cx, cy, radius, startDeg, endDeg, name? }]. For an even grid system create_grid is quicker. A name that is taken is reported, the grid keeps Revit's name: rename it with revit_rename_elements. ${WORK}`,
		input: {
			lines: z.array(z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number(), name: z.string().optional() })).max(100).optional(),
			arcs: z.array(z.object({ cx: z.number(), cy: z.number(), radius: z.number().positive(), startDeg: z.number(), endDeg: z.number(), name: z.string().optional() })).max(50).optional(),
		},
		run: async (_c, a) => {
			const rows = [...(a.lines ?? []).map((l) => ["line", l.x1, l.y1, l.x2, l.y2, l.name ?? ""]), ...(a.arcs ?? []).map((r) => ["arc", r.cx, r.cy, r.radius, r.startDeg, r.endDeg, r.name ?? ""])];
			if (!rows.length) throw new Error("Dod lines vai arcs.");
			return run(EDIT_SNIPPETS.createGrids, [records(rows)]);
		},
	}),
	tool({
		name: "revit_rename_elements",
		level: "confirm",
		description: `Rename elements: grids, levels, views, sheets (their name), types, rooms, materials, groups. \`items\` [{ elementId, name }]. Swaps work (A↔B in one call). All or nothing: a name that is taken stops the whole call and nothing is renamed. For levels with their plan views use revit_edit_levels; to renumber a row of grids use revit_renumber_grids. ${WORK}`,
		input: { items: z.array(z.object({ elementId: ID, name: z.string().min(1) })).min(1).max(500) },
		run: async (_c, a) => run(EDIT_SNIPPETS.renameElements, [records(a.items.map((i) => [i.elementId, i.name]))]),
	}),
	tool({
		name: "revit_renumber_grids",
		level: "confirm",
		description: `Renumber a row of straight grids in order of position: \`direction\` vertical (ordered by X, left to right) or horizontal (by Y, bottom to top); \`order\` desc reverses; \`start\` "1" (numbers) or "A" (letters, I and O skipped unless skipIO is false); \`prefix\` e.g. "A-"; \`gridIds\` limits it to some grids (default: every grid of that direction). A name already used by a grid outside the set stops the call (include that grid or rename it first). ${WORK}`,
		input: {
			direction: z.enum(["vertical", "horizontal"]),
			start: z.string().regex(/^(\d+|[A-Za-z]+)$/),
			order: z.enum(["asc", "desc"]).default("asc"),
			skipIO: z.boolean().default(true),
			gridIds: z.array(ID).optional(),
			prefix: z.string().default(""),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.renumberGrids, [a.direction, a.start, a.order, a.skipIO ? "true" : "", ids(a.gridIds), a.prefix]),
	}),
	tool({
		name: "revit_edit_levels",
		level: "confirm",
		description: `Rename levels and/or change their elevation: \`items\` [{ elementId, name?, elevationMm? }] (elevation from the project base, mm). \`renamePlans\` (default true) renames the plan views that carry the level's old name, as Revit asks in its UI. New levels: create_level. ${WORK}`,
		input: { items: z.array(z.object({ elementId: ID, name: z.string().optional(), elevationMm: z.number().optional() })).min(1).max(100), renamePlans: z.boolean().default(true) },
		run: async (_c, a) => run(EDIT_SNIPPETS.editLevels, [records(a.items.map((i) => [i.elementId, i.name ?? "", s(i.elevationMm)])), a.renamePlans ? "true" : ""]),
	}),
	tool({
		name: "revit_transform_elements",
		level: "confirm",
		description: `Move, copy, rotate, mirror or array elements (mm, degrees). \`op\`: move | copy (by dx, dy, dz) | array (count copies in all, each dx, dy, dz further) | rotate (angleDeg, counter-clockwise, about center {x, y}; default the elements' centre) | mirror (about the line from {x1,y1} to {x2,y2}; keepOriginal default true = mirrored copies) | copy_to_levels (copy to \`levels\`, ids or names; the copies get the target level with the same offsets, walls' top level follows when such a level exists; \`fromLevel\` if the elements' level cannot be read). Hosted doors and windows travel with their wall. Returns the new ids. ${WORK}`,
		input: {
			op: z.enum(["move", "copy", "array", "rotate", "mirror", "copy_to_levels"]),
			elementIds: z.array(ID).min(1).max(2000),
			dx: z.number().optional(),
			dy: z.number().optional(),
			dz: z.number().optional(),
			count: z.number().int().min(2).max(100).optional(),
			angleDeg: z.number().optional(),
			center: PT.optional(),
			mirrorLine: z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() }).optional(),
			keepOriginal: z.boolean().default(true),
			levels: z.array(z.string()).max(50).optional(),
			fromLevel: z.string().optional(),
		},
		run: async (_c, a) => {
			if (a.op === "array" && !a.count) throw new Error("array: dod count.");
			if (a.op === "rotate" && a.angleDeg === undefined) throw new Error("rotate: dod angleDeg.");
			if (a.op === "mirror" && !a.mirrorLine) throw new Error("mirror: dod mirrorLine.");
			if (a.op === "copy_to_levels" && !a.levels?.length) throw new Error("copy_to_levels: dod levels.");
			const m = a.mirrorLine;
			return run(EDIT_SNIPPETS.transform, [a.op, ids(a.elementIds), s(a.dx), s(a.dy), s(a.dz), s(a.angleDeg), s(a.center?.x), s(a.center?.y), s(m?.x1), s(m?.y1), s(m?.x2), s(m?.y2), s(a.count), a.keepOriginal ? "true" : "false", (a.levels ?? []).join("|"), a.fromLevel ?? ""]);
		},
	}),
	tool({
		name: "revit_align_elements",
		level: "confirm",
		description: `Align elements along one axis: their \`edge\` (min | max | center of the bounding box) on \`axis\` x | y | z is moved to \`toMm\` or to a reference element \`referenceId\` (a vertical grid gives x, a horizontal grid y, a level z, any other element its same edge). \`mode\` each (default: every element moved on its own) | group (moved together, keeping their spacing). ${WORK}`,
		input: {
			elementIds: z.array(ID).min(1).max(500),
			axis: z.enum(["x", "y", "z"]),
			edge: z.enum(["min", "max", "center"]).default("center"),
			toMm: z.number().optional(),
			referenceId: ID.optional(),
			mode: z.enum(["each", "group"]).default("each"),
		},
		run: async (_c, a) => {
			if (a.toMm === undefined && !a.referenceId) throw new Error("Dod toMm vai referenceId.");
			return run(EDIT_SNIPPETS.align, [ids(a.elementIds), a.axis, a.edge, s(a.toMm), a.referenceId ?? "", a.mode]);
		},
	}),
	tool({
		name: "revit_join_geometry",
		level: "confirm",
		description: `Join, unjoin or switch the join order of geometry, or cut one solid with another: \`op\` join | unjoin | switch | cut (elementId is cut by the others) | uncut. \`others\`: the element ids; without them (join, cut) every wall, floor, roof, ceiling, column, beam, foundation and generic model that touches elementId. Says what was done and what was skipped. ${WORK}`,
		input: { op: z.enum(["join", "unjoin", "switch", "cut", "uncut"]), elementId: ID, others: z.array(ID).max(500).optional() },
		run: async (_c, a) => run(EDIT_SNIPPETS.joinGeometry, [a.op, a.elementId, ids(a.others)]),
	}),
	tool({
		name: "revit_create_opening",
		level: "confirm",
		description: `Cut an opening: \`kind\` wall (rectangular in a straight wall: offsetMm from the wall's start along it, widthMm, sillMm from the wall's base, heightMm) | host (a floor, roof or ceiling hostId, outline \`polygon\` [{x,y}] mm) | shaft (through every floor, roof and ceiling between baseLevel and topLevel, outline \`polygon\`). Doors and windows are families: create_point_based_element. phase / phaseDemolished as in the create tools ("Existing" for an opening that is there already). ${WORK}`,
		input: {
			kind: z.enum(["wall", "host", "shaft"]),
			hostId: ID.optional(),
			offsetMm: z.number().optional(),
			widthMm: z.number().positive().optional(),
			sillMm: z.number().optional(),
			heightMm: z.number().positive().optional(),
			polygon: z.array(PT).min(3).max(200).optional(),
			baseLevel: z.string().optional(),
			topLevel: z.string().optional(),
			phase: PHASE,
			phaseDemolished: PHASE_DEMOLISHED,
		},
		run: async (_c, a) => {
			if (a.kind === "wall" && (!a.hostId || a.offsetMm === undefined || !a.widthMm || !a.heightMm)) throw new Error("wall: dod hostId, offsetMm, widthMm, heightMm (sillMm, ja nav 0).");
			if (a.kind === "host" && (!a.hostId || !a.polygon)) throw new Error("host: dod hostId un polygon.");
			if (a.kind === "shaft" && (!a.baseLevel || !a.topLevel || !a.polygon)) throw new Error("shaft: dod baseLevel, topLevel un polygon.");
			return run(EDIT_SNIPPETS.createOpening, [a.kind, a.hostId ?? "", s(a.offsetMm), s(a.widthMm), s(a.sillMm ?? 0), s(a.heightMm), records((a.polygon ?? []).map((p) => [p.x, p.y])), a.baseLevel ?? "", a.topLevel ?? "", a.phase ?? "", a.phaseDemolished ?? ""]);
		},
	}),
	tool({
		name: "revit_create_stairs",
		level: "confirm",
		description: `Create a stair from baseLevel to topLevel by its straight runs: \`runs\` [{ x1, y1, x2, y2 }] (mm, each run's walking line from its first to its last step, in order; landings between runs are made by Revit), widthMm, stairsType (a name; default the model's), risers (default from the height and the type). \`railings\` true puts railings on both sides (railingType by name, default the first). Returns risers, riser height and tread depth: check them against the brief. phase / phaseDemolished go on the stair, its runs, landings and railings. ${WORK}`,
		input: {
			baseLevel: z.string(),
			topLevel: z.string(),
			runs: z.array(z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() })).min(1).max(10),
			widthMm: z.number().positive().optional(),
			stairsType: z.string().optional(),
			risers: z.number().int().positive().optional(),
			railings: z.boolean().default(true),
			railingType: z.string().optional(),
			phase: PHASE,
			phaseDemolished: PHASE_DEMOLISHED,
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.createStairs, [a.baseLevel, a.topLevel, records(a.runs.map((r) => [r.x1, r.y1, r.x2, r.y2])), s(a.widthMm), a.stairsType ?? "", a.railings ? "true" : "", a.railingType ?? "", s(a.risers), a.phase ?? "", a.phaseDemolished ?? ""], "none"),
	}),
	tool({
		name: "revit_create_railing",
		level: "confirm",
		description: `A railing along a path on a level (balcony, ramp, edge): \`path\` [{x,y}] mm, \`level\` (id or name), railingType by name (default the first), closed. Railings of a stair: revit_create_stairs railings. phase / phaseDemolished as in the create tools. ${WORK}`,
		input: { path: z.array(PT).min(2).max(200), level: z.string(), railingType: z.string().optional(), closed: z.boolean().default(false), phase: PHASE, phaseDemolished: PHASE_DEMOLISHED },
		run: async (_c, a) => run(EDIT_SNIPPETS.createRailing, [records(a.path.map((p) => [p.x, p.y])), a.level, a.railingType ?? "", a.closed ? "true" : "", a.phase ?? "", a.phaseDemolished ?? ""]),
	}),
	tool({
		name: "revit_tag_elements",
		level: "confirm",
		description: `Tag elements in a view (viewId, default the active view): doors, windows, walls, columns, any category with a loaded tag (by category, or \`tagType\` by name), rooms and areas too. The tag sits at the element's location point or middle, shifted by offsetXMm / offsetYMm; leader optional. Says which could not be tagged (no tag loaded for the category: load one with find_family_files and load_family). ${WORK}`,
		input: {
			elementIds: z.array(ID).min(1).max(500),
			viewId: ID.optional(),
			tagType: z.string().optional(),
			leader: z.boolean().default(false),
			orientation: z.enum(["horizontal", "vertical"]).default("horizontal"),
			offsetXMm: z.number().optional(),
			offsetYMm: z.number().optional(),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.tagElements, [a.viewId ?? "", ids(a.elementIds), a.leader ? "true" : "", a.orientation, a.tagType ?? "", s(a.offsetXMm), s(a.offsetYMm)]),
	}),
	tool({
		name: "revit_create_view",
		level: "confirm",
		description: `Create a view: \`kind\` plan | ceiling | structural (of \`level\`) | 3d (isometric; \`sectionBoxIds\` crops it round those elements) | section (along the line {x1,y1}→{x2,y2}, looking to the left of that direction: swap the points to look the other way; depthMm how far it sees, bottomMm and topMm its height in model elevation) | duplicate (of \`viewId\`: duplicate | detailing | dependent). Optional name and view template (by name). Then revit_place_views to put it on a sheet. ${WORK}`,
		input: {
			kind: z.enum(["plan", "ceiling", "structural", "3d", "section", "duplicate"]),
			level: z.string().optional(),
			viewId: ID.optional(),
			name: z.string().optional(),
			line: z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() }).optional(),
			depthMm: z.number().positive().default(5000),
			bottomMm: z.number().default(-1000),
			topMm: z.number().default(15000),
			duplicate: z.enum(["duplicate", "detailing", "dependent"]).default("duplicate"),
			sectionBoxIds: z.array(ID).max(2000).optional(),
			template: z.string().optional(),
		},
		run: async (_c, a) => {
			if (["plan", "ceiling", "structural"].includes(a.kind) && !a.level) throw new Error(`${a.kind}: dod level.`);
			if (a.kind === "duplicate" && !a.viewId) throw new Error("duplicate: dod viewId.");
			if (a.kind === "section" && !a.line) throw new Error("section: dod line.");
			const l = a.line;
			return run(EDIT_SNIPPETS.createView, [a.kind, a.kind === "duplicate" ? (a.viewId ?? "") : (a.level ?? ""), a.name ?? "", s(l?.x1), s(l?.y1), s(l?.x2), s(l?.y2), s(a.depthMm), s(a.bottomMm), s(a.topMm), a.duplicate, ids(a.sectionBoxIds), a.template ?? ""]);
		},
	}),
	tool({
		name: "revit_place_views",
		level: "confirm",
		description: `Place views and schedules on a sheet: \`sheetId\` (revit_list_views kind=sheet, or revit_create_sheet) and \`views\` [{ viewId, xMm, yMm }] (the view's centre on the sheet, mm from the sheet's origin; an A1 sheet is about 841 × 594). A view already on another sheet is skipped (duplicate it first). ${WORK}`,
		input: { sheetId: ID, views: z.array(z.object({ viewId: ID, xMm: z.number(), yMm: z.number() })).min(1).max(50) },
		run: async (_c, a) => run(EDIT_SNIPPETS.placeViews, [a.sheetId, records(a.views.map((v) => [v.viewId, v.xMm, v.yMm]))]),
	}),
	tool({
		name: "revit_draw_boundaries",
		level: "confirm",
		description: `Draw room separation lines (\`kind\` room, in a floor plan) or area boundary lines (\`kind\` area, in an area plan) as \`lines\` [{ x1, y1, x2, y2 }] mm in the plan's level; for areas, \`areaPoints\` [{x,y}] then places areas inside the closed boundaries. Rooms: create_room after the separation lines. ${WORK}`,
		input: {
			kind: z.enum(["room", "area"]),
			viewId: ID,
			lines: z.array(z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() })).max(500).default([]),
			areaPoints: z.array(PT).max(200).optional(),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.boundaries, [a.kind, a.viewId, records(a.lines.map((l) => [l.x1, l.y1, l.x2, l.y2])), records((a.areaPoints ?? []).map((p) => [p.x, p.y]))]),
	}),
	tool({
		name: "revit_list_materials",
		level: "run",
		description: "The model's materials (id, name, class, colour, transparency); nameContains narrows. A material is given to an element or type with revit_set_parameter (parameter Material, value the material's name) or to a type's layers with set_type_layers.",
		input: { nameContains: z.string().default("") },
		run: async (_c, a) => run(EDIT_SNIPPETS.listMaterials, [a.nameContains], "none"),
	}),
	tool({
		name: "revit_edit_material",
		level: "confirm",
		description: `Make or change a material: \`op\` create (name) | duplicate (name → newName, keeps its appearance) | set (name); then optional colour "#RRGGBB" (shaded view colour), transparency 0–100, materialClass. Rename: revit_rename_elements. ${WORK}`,
		input: {
			op: z.enum(["create", "duplicate", "set"]),
			name: z.string().min(1),
			newName: z.string().optional(),
			colour: z.string().regex(/^#?[0-9A-Fa-f]{6}$/).optional(),
			transparency: z.number().int().min(0).max(100).optional(),
			materialClass: z.string().optional(),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.editMaterial, [a.op, a.name, a.newName ?? "", a.colour ?? "", s(a.transparency), a.materialClass ?? ""]),
	}),
	tool({
		name: "revit_list_worksets",
		level: "run",
		description: "The model's user worksets (id, name, open, editable, owner, active), or workshared: false when the model has none.",
		input: {},
		run: async () => run(EDIT_SNIPPETS.listWorksets, [], "none"),
	}),
	tool({
		name: "revit_set_workset",
		level: "confirm",
		description: `Create worksets (\`create\`: names; existing names are left) and/or put elements on a workset (\`workset\` by name, \`elementIds\`). Only in a workshared model. ${WORK}`,
		input: { create: z.array(z.string().min(1)).max(50).optional(), workset: z.string().optional(), elementIds: z.array(ID).max(5000).optional() },
		run: async (_c, a) => run(EDIT_SNIPPETS.setWorkset, [(a.create ?? []).join("|"), a.workset ?? "", ids(a.elementIds)]),
	}),
	tool({
		name: "revit_link_model",
		level: "confirm",
		description: `Link another Revit model into the working copy: \`path\` (full path of the .rvt; office models on B: are only read, never written), placement shared (shared coordinates, default) or origin. Reload or check links: reload_links, revit_list_models. ${WORK}`,
		input: { path: z.string().regex(/\.rvt$/i), placement: z.enum(["shared", "origin"]).default("shared") },
		run: async (_c, a) => run(EDIT_SNIPPETS.linkModel, [a.path, a.placement]),
	}),
	tool({
		name: "revit_groups",
		level: "confirm",
		description: `Model groups: \`op\` create (elementIds, optional name of the new group type) | ungroup (groupId) | place (a copy of group type \`name\` at x, y mm on \`level\`). Typical floors: make a group on one floor, place it on the others, or use revit_transform_elements copy_to_levels. ${WORK}`,
		input: { op: z.enum(["create", "ungroup", "place"]), elementIds: z.array(ID).max(5000).optional(), name: z.string().optional(), groupId: ID.optional(), x: z.number().optional(), y: z.number().optional(), level: z.string().optional() },
		run: async (_c, a) => {
			if (a.op === "create" && !a.elementIds?.length) throw new Error("create: dod elementIds.");
			if (a.op === "ungroup" && !a.groupId) throw new Error("ungroup: dod groupId.");
			if (a.op === "place" && (!a.name || a.x === undefined || a.y === undefined)) throw new Error("place: dod name, x, y.");
			return run(EDIT_SNIPPETS.groups, [a.op, ids(a.elementIds), a.name ?? "", a.groupId ?? "", s(a.x), s(a.y), a.level ?? ""]);
		},
	}),
	// 2.23.2 (the 2026-11-30 review: "no text notes, detail lines or view filters")
	tool({
		name: "revit_text_notes",
		level: "confirm",
		description: `Write text notes in a view (viewId, default the active view; not 3D): \`notes\` [{ x, y, text, rotationDeg? }] in mm — model coordinates in a plan, mm along the view from its origin in a section, elevation, drafting view or sheet. textType by name (default the model's default text type; a wrong name lists the types). ${WORK}`,
		input: {
			viewId: ID.optional(),
			notes: z.array(z.object({ x: z.number(), y: z.number(), text: z.string().min(1).max(2000), rotationDeg: z.number().optional() })).min(1).max(200),
			textType: z.string().optional(),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.textNotes, [a.viewId ?? "", records(a.notes.map((n) => [n.x, n.y, n.text.replace(/[\u001e\u001f]/g, " "), n.rotationDeg])), a.textType ?? ""]),
	}),
	tool({
		name: "revit_detail_lines",
		level: "confirm",
		description: `Draw detail lines (view-only lines: hatching edges, demolition marks, sketches on a plan, section or sheet) in a view (viewId, default the active view; not 3D): \`lines\` [{ x1, y1, x2, y2 }] mm, coordinates as revit_text_notes. lineStyle by name (e.g. "Thin Lines", "Hidden Lines", "Demolished"; a wrong name lists the model's line styles). Model lines that show in every view: create_line_based_element. ${WORK}`,
		input: {
			viewId: ID.optional(),
			lines: z.array(z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() })).min(1).max(1000),
			lineStyle: z.string().optional(),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.detailLines, [a.viewId ?? "", records(a.lines.map((l) => [l.x1, l.y1, l.x2, l.y2])), a.lineStyle ?? ""]),
	}),
	tool({
		name: "revit_list_view_filters",
		level: "run",
		description: "The model's rule-based view filters (id, name, categories), and the filters applied to a view (viewId, default the active view) with their visibility, and that view's template. Read it before revit_view_filters.",
		input: { viewId: ID.optional() },
		run: async (_c, a) => run(EDIT_SNIPPETS.listViewFilters, [a.viewId ?? ""], "none"),
	}),
	tool({
		name: "revit_view_filters",
		level: "confirm",
		description: `Make or change a rule-based view filter and apply it to views. \`name\`; to create it, or to change its categories and rules: \`categories\` (names after OST_, e.g. Walls, Doors, Rooms, PipeCurves) and \`rules\` [{ parameter (its name as Revit shows it), operator equals | notEquals | contains | notContains | beginsWith | notBeginsWith | endsWith | notEndsWith | greater | greaterOrEqual | less | lessOrEqual | hasValue | hasNoValue, value (numbers in project units, yes/no as true/false, a level, phase, material or type by name) }], \`logic\` and | or. Then \`views\` (view or view template ids) or activeView, with visible (false hides what the filter catches), colour "#RRGGBB" (lines and solid fill), halftone, transparency 0–100. A view whose template controls filters is skipped and says so: give the template's id. ${WORK}`,
		input: {
			name: z.string().min(1),
			categories: z.array(z.string()).max(50).optional(),
			rules: z
				.array(z.object({ parameter: z.string().min(1), operator: z.enum(["equals", "notEquals", "contains", "notContains", "beginsWith", "notBeginsWith", "endsWith", "notEndsWith", "greater", "greaterOrEqual", "less", "lessOrEqual", "hasValue", "hasNoValue"]), value: z.string().default("") }))
				.max(20)
				.optional(),
			logic: z.enum(["and", "or"]).default("and"),
			views: z.array(ID).max(200).optional(),
			activeView: z.boolean().default(false),
			visible: z.boolean().optional(),
			colour: z.string().regex(/^#?[0-9A-Fa-f]{6}$/).optional(),
			halftone: z.boolean().default(false),
			transparency: z.number().int().min(0).max(100).optional(),
		},
		run: async (_c, a) => {
			if (a.rules?.length && !a.categories?.length) throw new Error("rules: dod arī categories.");
			const views = a.activeView ? "active" : ids(a.views);
			return run(EDIT_SNIPPETS.viewFilters, [a.name, (a.categories ?? []).join("|"), records((a.rules ?? []).map((r) => [r.parameter, r.operator, r.value])), a.logic, views, a.visible === undefined ? "" : String(a.visible), a.colour ?? "", a.halftone ? "true" : "", s(a.transparency)]);
		},
	}),
	tool({
		name: "revit_dimension_rooms",
		level: "confirm",
		description: `Place internal clear room dimensions in a floor plan view (viewId, default active view), including rooms with diagonal or irregular walls (3+ wall segments, trapezoids, chamfered corners, angled facades). Clusters wall directions so diagonal walls never skew orthogonal axes; uses room-side finished wall faces for parallel walls, wall-face-to-vertical-corner-edge for straight-to-diagonal spans, and aligned corner-to-corner clear lengths along diagonal walls (\`includeDiagonal\`, default true). Validates every dimension in a SubTransaction (never leaves -305 mm broken dims). Re-runs are safe: a wall pair already dimensioned inside that room, or a dimension with the same value at the same place, is skipped (listed in \`skipped\`); a room or diagonal wall that got nothing is in \`unresolved\` with the reason. Batch with \`skip\` / \`limit\` (default 15, max 40; \`nextSkip\` in the result, -1 when done) or target specific \`roomIds\`. It makes clear spans per room; continuous wall–room–wall chains (the office drawing standard, skill revit-room-dimension-chains) are a different layout. ${WORK}`,
		input: {
			viewId: ID.optional(),
			roomIds: z.array(ID).max(40).optional(),
			dimensionType: z.string().optional().describe("Linear DimensionType name or id (default: type of existing dimensions in the view, else model default)."),
			includeDiagonal: z.boolean().default(true).describe("Also place aligned clear length dimensions along diagonal walls and parallel diagonal face spans."),
			edgeOffsetMm: z.number().positive().max(3000).default(450).describe("Offset of dimension lines from room edge in mm (capped at 15% of room depth)."),
			skip: z.number().int().min(0).default(0),
			limit: z.number().int().min(1).max(40).default(15),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.dimensionRooms, [a.viewId ?? "", ids(a.roomIds), a.dimensionType ?? "", a.includeDiagonal ? "true" : "false", s(a.edgeOffsetMm), String(a.skip), String(a.limit)]),
	}),
];

/** The names, for the fleet lists and the rule text. */
export const REVIT_EDIT_READ = revitEditTools.filter((t) => t.level === "run").map((t) => t.name);
export const REVIT_EDIT_WORK = revitEditTools.filter((t) => t.level === "confirm").map((t) => t.name);
