// send_code_to_revit — find and fix walls/grids that are off-axis by a tiny angle (e.g. 0.0023°).
// Symptom: NewDimension between "parallel" room faces returns Value -1 (shows -305 mm) / null bbox,
// although Revit's angle display reads 90.00°. Proven fix: rotate the skewed set about a grid
// crossing chosen by the user, verify, roll back on any failed check.
// MODE "REPORT" is read-only. MODE "APPLY" changes building geometry — only after the user confirms
// which direction stays fixed and which grid crossing is the pivot.

// ---------- INPUTS ----------
string MODE = "REPORT";            // "REPORT" | "APPLY"
double BASE_DEG = 0.0;             // the correct grid direction (deg, mod 90), e.g. 60.25
double SKEW_DEG = 0.0;             // APPLY: residual to remove, from REPORT, e.g. 0.00229309
string PIVOT_GRID_1 = "", PIVOT_GRID_2 = "";   // APPLY: grids whose crossing is the pivot
long[] CHECK_VIEW_IDS = new long[0];           // views whose dimensions must stay valid
// ----------------------------

double Rem(XYZ dir) { double a = Math.Atan2(dir.Y, dir.X) * 180 / Math.PI; return ((a - BASE_DEG) % 90 + 90) % 90; }
double Off(double rem) => Math.Min(rem, 90 - rem);
var walls = new FilteredElementCollector(document).OfClass(typeof(Wall)).Cast<Wall>()
  .Select(w => (e: (Element)w, l: (w.Location as LocationCurve)?.Curve as Line)).Where(x => x.l != null).ToList();
var grids = new FilteredElementCollector(document).OfClass(typeof(Grid)).Cast<Grid>()
  .Select(g => (e: (Element)g, l: g.Curve as Line)).Where(x => x.l != null).ToList();

if (MODE == "REPORT")
{
  var sb = new System.Text.StringBuilder();
  foreach (var set in new[] { ("walls", walls), ("grids", grids) })
    foreach (var g in set.Item2.GroupBy(x => Math.Round(Rem(x.l.Direction), 8)).OrderByDescending(g => g.Count()).Take(12))
      sb.AppendLine($"{set.Item1}: residual {g.Key:F8}° (off {Off(g.Key):F8}°) count {g.Count()}" +
                    (Off(g.Key) > 1e-7 && Off(g.Key) < 0.05 ? "  <-- near-parallel skew" : ""));
  return sb.ToString();
}

// APPLY
var targets = walls.Concat(grids).Where(x => Math.Abs(Rem(x.l.Direction) - SKEW_DEG) < 1e-6).ToList();
var g1 = new FilteredElementCollector(document).OfClass(typeof(Grid)).Cast<Grid>().First(g => g.Name == PIVOT_GRID_1);
var g2 = new FilteredElementCollector(document).OfClass(typeof(Grid)).Cast<Grid>().First(g => g.Name == PIVOT_GRID_2);
var ix = g1.Curve.Intersect(g2.Curve, CurveIntersectResultOption.Detailed);
if (ix == null || ix.Result != SetComparisonResult.Overlap || ix.GetOverlaps().Count == 0) return "ABORT: pivot grids do not intersect";
var pivot = ix.GetOverlaps()[0].Point;
var wallEls = targets.Select(x => x.e).OfType<Wall>().ToList();
int insertsBefore = wallEls.Sum(w => w.FindInserts(false, false, false, false).Count);
var countBefore = CHECK_VIEW_IDS.ToDictionary(v => v, v => new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(new ElementId(v))).OfClass(typeof(Dimension)).GetElementCount());

double deltaDeg = SKEW_DEG > 45 ? 90 - SKEW_DEG : -SKEW_DEG;   // rotate toward the nearest exact multiple of 90°
var st = new SubTransaction(document); st.Start();
try
{
  ElementTransformUtils.RotateElements(document, targets.Select(x => x.e.Id).ToList(), Line.CreateUnbound(pivot, XYZ.BasisZ), deltaDeg * Math.PI / 180);
  document.Regenerate();
  int angleBad = targets.Count(x => { var l = x.e is Grid gg ? gg.Curve as Line : (x.e.Location as LocationCurve)?.Curve as Line; return l == null || Off(Rem(l.Direction)) > 1e-7; });
  int insertsAfter = wallEls.Sum(w => w.FindInserts(false, false, false, false).Count);
  int invalid = 0, countBad = 0;
  foreach (var vid in CHECK_VIEW_IDS)
  {
    var v = document.GetElement(new ElementId(vid)) as View;
    var ds = new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(v.Id)).OfClass(typeof(Dimension)).Cast<Dimension>().ToList();
    if (ds.Count != countBefore[vid]) countBad++;
    invalid += ds.Count(d => d.IsHidden(v) || d.get_BoundingBox(v) == null || (d.Value.HasValue ? d.Value.Value <= 0
      : d.Segments.Size == 0 || d.Segments.Cast<DimensionSegment>().Any(s => !s.Value.HasValue || s.Value.Value <= 0)));
  }
  if (angleBad != 0 || insertsAfter != insertsBefore || countBad != 0 || invalid != 0)
  { st.RollBack(); return $"ROLLED BACK targets={targets.Count} angleBad={angleBad} inserts {insertsBefore}->{insertsAfter} viewCountBad={countBad} invalidDims={invalid}"; }
  st.Commit();
  return $"ROTATED walls={wallEls.Count} grids={targets.Count - wallEls.Count} by {deltaDeg:F8}° about {pivot} inserts {insertsBefore}->{insertsAfter}";
}
catch (Exception e) { if (st.GetStatus() == TransactionStatus.Started) st.RollBack(); return "ROLLED BACK " + e.GetType().Name + ": " + e.Message; }
