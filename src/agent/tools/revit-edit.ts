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
Func<double, double> outMm = f => Math.Round(f * 304.8, 1);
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
  foreach (var bid in list) { var el = document.GetElement(bid); var bb = el == null ? null : el.get_BoundingBox(null); if (bb == null) continue; ax = Math.Min(ax, bb.Min.X); ay = Math.Min(ay, bb.Min.Y); az = Math.Min(az, bb.Min.Z); bx = Math.Max(bx, bb.Max.X); by = Math.Max(by, bb.Max.Y); bz = Math.Max(bz, bb.Max.Z); }
  if (ax > bx) throw new Exception("Elementiem nav ģeometrijas (bounding box).");
  var res = new BoundingBoxXYZ(); res.Min = new XYZ(ax, ay, az); res.Max = new XYZ(bx, by, bz); return res;
};
Func<string, string> tempTag = t => "~pj" + Guid.NewGuid().ToString("N").Substring(0, 6) + t;`;

export const EDIT_SNIPPETS = {
	// no parameters: every grid (direction, position, ends) and every level (elevation, story)
	listGridsLevels: `${PRE}
var grids = new List<object>();
foreach (Grid g in new FilteredElementCollector(document).OfClass(typeof(Grid)).Cast<Grid>()) {
  var c = g.Curve; var a = c.GetEndPoint(0); var b = c.GetEndPoint(1); var ln = c as Line;
  string dir = "arc"; double? pos = null;
  if (ln != null) {
    var d = ln.Direction; bool vert = Math.Abs(d.Y) >= Math.Abs(d.X);
    dir = vert ? "vertical" : "horizontal"; pos = outMm(vert ? (a.X + b.X) / 2 : (a.Y + b.Y) / 2);
    if (Math.Abs(d.X) > 0.001 && Math.Abs(d.Y) > 0.001) dir = dir + "-skew";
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
  if (r[0] == "arc") g = Grid.Create(document, Arc.Create(new XYZ(mm(r[1]), mm(r[2]), 0), mm(r[3]), num(r[4]) * Math.PI / 180, num(r[5]) * Math.PI / 180, XYZ.BasisX, XYZ.BasisY));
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
  var d = ln.Direction; bool vert = Math.Abs(d.Y) >= Math.Abs(d.X);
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
  ElementTransformUtils.RotateElements(document, ids, Line.CreateBound(c, c + XYZ.BasisZ), num((string)parameters[5]) * Math.PI / 180);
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
  Func<double, Level> atElev = zz => allLevels.FirstOrDefault(l => Math.Abs(l.Elevation - zz) < 0.004);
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
    if (axis == "x" && Math.Abs(a.X - b.X) > 0.01) throw new Exception("Ass " + g.Name + " nav vertikāla: x pēc tās nevar.");
    if (axis == "y" && Math.Abs(a.Y - b.Y) > 0.01) throw new Exception("Ass " + g.Name + " nav horizontāla: y pēc tās nevar.");
    target = axis == "x" ? (a.X + b.X) / 2 : (a.Y + b.Y) / 2;
  }
  else if (l != null) { if (axis != "z") throw new Exception("Līmenis dod tikai z."); target = l.Elevation; }
  else target = pick(boxOf(new[] { re.Id }));
}
else target = mm((string)parameters[3]);
Func<double, XYZ> along = dd => axis == "x" ? new XYZ(dd, 0, 0) : axis == "y" ? new XYZ(0, dd, 0) : new XYZ(0, 0, dd);
var moved = new List<object>();
if (mode == "group") { var dd = target - pick(boxOf(ids)); if (Math.Abs(dd) > 1e-6) ElementTransformUtils.MoveElements(document, ids, along(dd)); moved.Add(new { ids = ids.Count, deltaMm = outMm(dd) }); }
else foreach (var id in ids) {
  var dd = target - pick(boxOf(new[] { id }));
  if (Math.Abs(dd) > 1e-6) ElementTransformUtils.MoveElement(document, id, along(dd));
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

	// parameters: [kind wall|host|shaft, host id, offsetMm along the wall from its start, widthMm, sillMm, heightMm, polygon records x y, base level, top level]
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
return new { kind = kind, id = o.Id.ToString() };`,

	// transactionMode none (its own edit scope and transactions). parameters: [base level, top level, runs records x1 y1 x2 y2, widthMm, stairs type name, railings (true|""), railing type name, risers]
	createStairs: `${PRE}
var b = lvl((string)parameters[0]); var t = lvl((string)parameters[1]);
if (t.Elevation <= b.Elevation) throw new Exception("Augšējam līmenim jābūt virs apakšējā.");
var fpType = AppDomain.CurrentDomain.GetAssemblies().Select(asm => asm.GetType("RevitMCPCommandSet.Utils.DeleteWarningSuperUtils", false)).FirstOrDefault(x => x != null);
if (fpType == null) throw new Exception("Revit MCP spraudnī nav kļūdu apstrādātāja kāpnēm; lieto send_code_to_revit.");
var fp = (IFailuresPreprocessor)Activator.CreateInstance(fpType);
ElementId sid; var runIds = new List<string>(); var landings = 0;
using (var scope = new StairsEditScope(document, "Projektesana: kāpnes")) {
  sid = scope.Start(b.Id, t.Id);
  using (var tr = new Transaction(document, "Projektesana: kāpņu gaitas")) {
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
    tr.Commit();
  }
  scope.Commit(fp);
}
var rails = new List<string>(); string railNote = null;
if ((string)parameters[5] == "true") {
  using (var tr = new Transaction(document, "Projektesana: margas")) {
    tr.Start();
    var rtName = (string)parameters[6];
    var rt = new FilteredElementCollector(document).OfClass(typeof(Autodesk.Revit.DB.Architecture.RailingType)).FirstOrDefault(x => rtName.Length == 0 || string.Equals(x.Name, rtName, StringComparison.OrdinalIgnoreCase));
    if (rt == null) railNote = "nav margu tipa " + rtName;
    else {
      try { rails = Autodesk.Revit.DB.Architecture.Railing.Create(document, sid, rt.Id, Autodesk.Revit.DB.Architecture.RailingPlacementPosition.Treads).Select(x => x.ToString()).ToList(); }
      catch (Exception ex) { railNote = ex.Message; }
    }
    tr.Commit();
  }
}
var made = (Autodesk.Revit.DB.Architecture.Stairs)document.GetElement(sid);
return new { stairsId = sid.ToString(), runs = runIds, landings = landings, risers = made.ActualRisersNumber, riserMm = outMm(made.ActualRiserHeight), treadMm = outMm(made.ActualTreadDepth), railings = rails, railingNote = railNote };`,

	// parameters: [path records x y, level, railing type name, closed (true|"")]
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
return new { id = rail.Id.ToString(), type = rt.Name };`,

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
} as const;

const s = (v: number | undefined) => (v === undefined ? "" : String(v));
const ids = (a: readonly string[] | undefined) => (a ?? []).join(",");
const ID = z.string().regex(/^\d+$/);
const PT = z.object({ x: z.number(), y: z.number() });
const run = (code: string, params: string[], mode: "auto" | "none" = "auto") => runSnippet(revit(), code, params, mode);
const WORK = "Runs without a click; only on the working copy.";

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
		description: `Cut an opening: \`kind\` wall (rectangular in a straight wall: offsetMm from the wall's start along it, widthMm, sillMm from the wall's base, heightMm) | host (a floor, roof or ceiling hostId, outline \`polygon\` [{x,y}] mm) | shaft (through every floor, roof and ceiling between baseLevel and topLevel, outline \`polygon\`). Doors and windows are families: create_point_based_element. ${WORK}`,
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
		},
		run: async (_c, a) => {
			if (a.kind === "wall" && (!a.hostId || a.offsetMm === undefined || !a.widthMm || !a.heightMm)) throw new Error("wall: dod hostId, offsetMm, widthMm, heightMm (sillMm, ja nav 0).");
			if (a.kind === "host" && (!a.hostId || !a.polygon)) throw new Error("host: dod hostId un polygon.");
			if (a.kind === "shaft" && (!a.baseLevel || !a.topLevel || !a.polygon)) throw new Error("shaft: dod baseLevel, topLevel un polygon.");
			return run(EDIT_SNIPPETS.createOpening, [a.kind, a.hostId ?? "", s(a.offsetMm), s(a.widthMm), s(a.sillMm ?? 0), s(a.heightMm), records((a.polygon ?? []).map((p) => [p.x, p.y])), a.baseLevel ?? "", a.topLevel ?? ""]);
		},
	}),
	tool({
		name: "revit_create_stairs",
		level: "confirm",
		description: `Create a stair from baseLevel to topLevel by its straight runs: \`runs\` [{ x1, y1, x2, y2 }] (mm, each run's walking line from its first to its last step, in order; landings between runs are made by Revit), widthMm, stairsType (a name; default the model's), risers (default from the height and the type). \`railings\` true puts railings on both sides (railingType by name, default the first). Returns risers, riser height and tread depth: check them against the brief. ${WORK}`,
		input: {
			baseLevel: z.string(),
			topLevel: z.string(),
			runs: z.array(z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() })).min(1).max(10),
			widthMm: z.number().positive().optional(),
			stairsType: z.string().optional(),
			risers: z.number().int().positive().optional(),
			railings: z.boolean().default(true),
			railingType: z.string().optional(),
		},
		run: async (_c, a) => run(EDIT_SNIPPETS.createStairs, [a.baseLevel, a.topLevel, records(a.runs.map((r) => [r.x1, r.y1, r.x2, r.y2])), s(a.widthMm), a.stairsType ?? "", a.railings ? "true" : "", a.railingType ?? "", s(a.risers)], "none"),
	}),
	tool({
		name: "revit_create_railing",
		level: "confirm",
		description: `A railing along a path on a level (balcony, ramp, edge): \`path\` [{x,y}] mm, \`level\` (id or name), railingType by name (default the first), closed. Railings of a stair: revit_create_stairs railings. ${WORK}`,
		input: { path: z.array(PT).min(2).max(200), level: z.string(), railingType: z.string().optional(), closed: z.boolean().default(false) },
		run: async (_c, a) => run(EDIT_SNIPPETS.createRailing, [records(a.path.map((p) => [p.x, p.y])), a.level, a.railingType ?? "", a.closed ? "true" : ""]),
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
];

/** The names, for the fleet lists and the rule text. */
export const REVIT_EDIT_READ = revitEditTools.filter((t) => t.level === "run").map((t) => t.name);
export const REVIT_EDIT_WORK = revitEditTools.filter((t) => t.level === "confirm").map((t) => t.name);
