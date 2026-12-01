// send_code_to_revit — rebuild existing dimensions so each wall reference is the room-side face.
// Proven: 299/301 replaced valid. Keeps the original line and type; swaps each wall reference for
// the wall side face nearest the dimension line (which sits inside the room). Original is deleted
// only after the replacement validates. Run ~25 IDs per call.

// ---------- INPUTS ----------
long[] DIM_IDS = new long[0];
// ----------------------------

var done = new List<string>(); var failed = new List<string>();
foreach (var id in DIM_IDS)
{
  var old = document.GetElement(new ElementId(id)) as Dimension;
  if (old == null) { failed.Add(id + ":missing"); continue; }
  var view = document.GetElement(old.OwnerViewId) as View;
  var line = old.Curve as Line;
  if (line == null) { failed.Add(id + ":not-line"); continue; }
  var p = line.Origin;
  var refs = new ReferenceArray(); bool good = true;
  foreach (Reference rf in old.References)
  {
    var w = document.GetElement(rf.ElementId) as Wall;
    if (w == null) { refs.Append(rf); continue; }                     // non-wall refs stay as they are
    Reference best = null; double bd = double.MaxValue;
    foreach (var side in new[] { ShellLayerType.Interior, ShellLayerType.Exterior })
      foreach (var cand in HostObjectUtils.GetSideFaces(w, side))
      {
        var f = w.GetGeometryObjectFromReference(cand) as PlanarFace; if (f == null) continue;
        double dist = Math.Abs(f.FaceNormal.DotProduct(p - f.Origin));
        if (dist < bd) { bd = dist; best = cand; }
      }
    if (best == null) { good = false; break; }
    refs.Append(best);
  }
  if (!good) { failed.Add(id + ":face"); continue; }
  var typeEl = document.GetElement(old.GetTypeId()) as DimensionType;
  var sub = new SubTransaction(document); sub.Start();
  try
  {
    var nd = document.Create.NewDimension(view, line, refs, typeEl);
    document.Regenerate();
    bool ok = nd != null && nd.get_BoundingBox(view) != null && !nd.IsHidden(view) &&
      (nd.Value.HasValue ? nd.Value.Value > 0 : nd.Segments.Cast<DimensionSegment>().All(s => s.Value.HasValue && s.Value.Value > 0));
    if (!ok) { sub.RollBack(); failed.Add(id + ":invalid"); continue; }
    long newId = nd.Id.Value;              // capture before Delete — touching a deleted element throws
    document.Delete(old.Id);
    sub.Commit();
    done.Add(id + ">" + newId);
  }
  catch (Exception ex) { if (sub.GetStatus() == TransactionStatus.Started) sub.RollBack(); failed.Add(id + ":" + ex.GetType().Name); }
}
return "done=" + string.Join(",", done) + "\nfailed=" + string.Join(",", failed);
