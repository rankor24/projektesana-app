// send_code_to_revit — place clear room dimensions (principal axes + diagonal walls) in ONE plan view.
// Proven method: cluster wall angles (so diagonal walls never skew orthogonal axes), ray-cast from
// interior probe points, dimension room-side finished wall faces for parallel pairs, fall back to
// wall-face-to-vertical-corner-edge / corner-to-corner spans where a diagonal wall bounds the room,
// and place aligned clear lengths along diagonal walls. Every dimension is validated in a SubTransaction.
// Fill INPUTS. Run one view per call, ROOM_LIMIT rooms per call (keeps the call < 60 s).

// ---------- INPUTS ----------
long VIEW_ID = 0;                 // target plan/callout view (resolve by name+level first, then pass the ID)
long DIM_TYPE_ID = 0;             // DimensionType the user's existing dimensions use
long[] ROOM_IDS = new long[0];    // empty = every placed room whose location point is inside the view crop
int ROOM_LIMIT = 15;              // rooms per call
int SKIP = 0;                     // paging: skip first N rooms of the list
double EDGE_OFFSET_FT = 1.5;      // line distance from the room edge (capped at 15% of room depth)
bool INCLUDE_DIAGONAL = true;     // also place aligned clear length along diagonal walls and parallel-diagonal spans
// ----------------------------

var sb = new System.Text.StringBuilder();
var view = document.GetElement(new ElementId(VIEW_ID)) as View;
var dimType = document.GetElement(new ElementId(DIM_TYPE_ID)) as DimensionType;
if (view == null || dimType == null) return "ABORT: view or dimension type not found";
var crop = view.CropBox;
bool hasCrop = view.CropBoxActive;
var opt = new SpatialElementBoundaryOptions { SpatialElementBoundaryLocation = SpatialElementBoundaryLocation.Finish };

var rooms = (ROOM_IDS.Length > 0
    ? ROOM_IDS.Select(i => document.GetElement(new ElementId(i)))
    : new FilteredElementCollector(document).OfCategory(BuiltInCategory.OST_Rooms).WhereElementIsNotElementType().ToElements())
  .OfType<Autodesk.Revit.DB.Architecture.Room>()
  .Where(r => r.Area > 0 && r.LevelId == view.GenLevel?.Id && r.Location is LocationPoint)
  .Where(r => { if (ROOM_IDS.Length > 0 || !hasCrop) return true;
                var p = crop.Transform.Inverse.OfPoint((r.Location as LocationPoint).Point);
                return p.X >= crop.Min.X && p.X <= crop.Max.X && p.Y >= crop.Min.Y && p.Y <= crop.Max.Y; })
  .OrderBy(r => r.Id.Value).Skip(SKIP).Take(ROOM_LIMIT).ToList();

// Existing wall pairs and dim signatures in this view -> skip duplicates
var existing = new HashSet<string>();
var existingDims = new List<(XYZ org, XYZ dir, double val)>();
foreach (var d in new FilteredElementCollector(document, view.Id).OfClass(typeof(Dimension)).Cast<Dimension>().Where(d => d.OwnerViewId == view.Id))
{
  for (int i = 0; i < d.References.Size; i++) for (int j = i + 1; j < d.References.Size; j++)
  { long a = d.References.get_Item(i).ElementId.Value, b = d.References.get_Item(j).ElementId.Value; if (a != b) existing.Add(Math.Min(a, b) + ":" + Math.Max(a, b)); }
  if (d.Curve is Line dl && d.Value.HasValue && d.Origin != null) existingDims.Add((d.Origin, dl.Direction, d.Value.Value));
}

// Cache vertical finish corner edges per wall in this view
var wallEdgeCache = new Dictionary<long, List<(double x, double y, Reference r)>>();
List<(double x, double y, Reference r)> GetVertEdges(Wall w)
{
  if (wallEdgeCache.TryGetValue(w.Id.Value, out var cached)) return cached;
  cached = new List<(double, double, Reference)>();
  var ge = w.get_Geometry(new Options { View = view, ComputeReferences = true, IncludeNonVisibleObjects = false });
  if (ge != null)
    foreach (var obj in ge)
      if (obj is Solid sol && sol.Edges.Size > 0)
        foreach (Edge ed in sol.Edges)
          if (ed.Reference != null && ed.AsCurve() is Line el && Math.Abs(el.Direction.Z) >= 0.999)
          { var ep = el.GetEndPoint(0); cached.Add((ep.X, ep.Y, ed.Reference)); }
  wallEdgeCache[w.Id.Value] = cached;
  return cached;
}

// Wall side face nearest to a point that lies inside the room = that room's finished face
Reference RoomSideFace(Wall w, XYZ inside, XYZ axis)
{
  Reference best = null; double bd = double.MaxValue;
  foreach (var side in new[] { ShellLayerType.Interior, ShellLayerType.Exterior })
    foreach (var rf in HostObjectUtils.GetSideFaces(w, side))
    {
      var f = w.GetGeometryObjectFromReference(rf) as PlanarFace;
      if (f == null || Math.Abs(f.FaceNormal.DotProduct(axis)) < 0.99999) continue;
      double dist = Math.Abs(f.FaceNormal.DotProduct(inside - f.Origin));
      if (dist < bd) { bd = dist; best = rf; }
    }
  return best;
}

// Vertical wall corner edge nearest a finish boundary corner vertex
Reference CornerEdge(List<Wall> wallsAtCorner, XYZ cornerPt)
{
  Reference best = null; double bd = 0.35;
  foreach (var w in wallsAtCorner)
    foreach (var e in GetVertEdges(w))
    {
      double d2 = Math.Sqrt((e.x - cornerPt.X) * (e.x - cornerPt.X) + (e.y - cornerPt.Y) * (e.y - cornerPt.Y));
      if (d2 < bd) { bd = d2; best = e.r; }
    }
  return best;
}

bool HasSimilarDim(XYZ pt, XYZ dir, double val)
{
  foreach (var ex in existingDims)
  {
    if (Math.Abs(ex.val - val) > 0.08) continue;
    if (Math.Abs(ex.dir.X * dir.X + ex.dir.Y * dir.Y) < 0.995) continue;
    double dx = ex.org.X - pt.X, dy = ex.org.Y - pt.Y;
    if (dx * dx + dy * dy < 4.0) return true;
  }
  return false;
}

int made = 0, failed = 0;
foreach (var room in rooms)
{
  var p = (room.Location as LocationPoint).Point;
  var segs = new List<(Line ln, Wall w)>();
  var loops = room.GetBoundarySegments(opt);
  if (loops == null) { sb.AppendLine($"room {room.Id.Value}: no boundary"); continue; }
  foreach (var loop in loops) foreach (var s in loop)
    if (document.GetElement(s.ElementId) is Wall w && s.GetCurve() is Line ln && ln.Length >= 0.2) segs.Add((ln, w));
  if (segs.Count < 3) { sb.AppendLine($"room {room.Id.Value}: <3 wall segments"); continue; }

  // Cluster wall directions (mod 180°, 1.5° tol) so diagonal walls never poison orthogonal axes
  var clusters = new List<(double ang, double totalLen, XYZ dir, double maxLen)>();
  foreach (var s in segs)
  {
    var d = s.ln.Direction; double dx = d.X, dy = d.Y;
    if (dy < -1e-9 || (Math.Abs(dy) <= 1e-9 && dx < 0)) { dx = -dx; dy = -dy; }
    double ang = Math.Atan2(dy, dx), len = s.ln.Length;
    int hit = -1;
    for (int i = 0; i < clusters.Count; i++)
    {
      double diff = Math.Abs(clusters[i].ang - ang);
      if (diff > Math.PI / 2) diff = Math.PI - diff;
      if (diff < 0.026) { hit = i; break; }
    }
    if (hit < 0) clusters.Add((ang, len, new XYZ(dx, dy, 0).Normalize(), len));
    else { var c = clusters[hit]; clusters[hit] = (c.ang, c.totalLen + len, len > c.maxLen ? new XYZ(dx, dy, 0).Normalize() : c.dir, Math.Max(c.maxLen, len)); }
  }
  XYZ u0 = clusters[0].dir; double bestScore = -1;
  foreach (var c in clusters)
  {
    double score = c.totalLen;
    foreach (var o in clusters) if (Math.Abs(Math.Abs(c.ang - o.ang) - Math.PI / 2) < 0.03) score += o.totalLen;
    if (score > bestScore) { bestScore = score; u0 = c.dir; }
  }
  XYZ u1 = new XYZ(-u0.Y, u0.X, 0);
  var pts = segs.SelectMany(s => new[] { s.ln.GetEndPoint(0), s.ln.GetEndPoint(1) }).ToList();
  List<Wall> WallsNear(XYZ pt) => segs.Where(s => s.ln.GetEndPoint(0).DistanceTo(pt) < 0.15 || s.ln.GetEndPoint(1).DistanceTo(pt) < 0.15).Select(s => s.w).Distinct().ToList();

  bool TryPlace(Reference r1, Reference r2, XYZ linePt, XYZ dir, string tag, string pairKey)
  {
    if (r1 == null || r2 == null) return false;
    if (pairKey != null && existing.Contains(pairKey)) { sb.AppendLine($"{tag}: skip, pair exists"); return true; }
    var refs = new ReferenceArray(); refs.Append(r1); refs.Append(r2);
    var st = new SubTransaction(document); st.Start();
    try
    {
      var dim = document.Create.NewDimension(view, Line.CreateUnbound(new XYZ(linePt.X, linePt.Y, p.Z + 0.02), dir), refs, dimType);
      document.Regenerate();
      bool ok = dim != null && dim.OwnerViewId == view.Id && dim.Value.HasValue && dim.Value.Value > 0.05
                && dim.get_BoundingBox(view) != null && !dim.IsHidden(view);
      if (ok && HasSimilarDim(linePt, dir, dim.Value.Value)) { st.RollBack(); sb.AppendLine($"{tag}: skip, similar dim exists"); return true; }
      if (ok) { st.Commit(); if (pairKey != null) existing.Add(pairKey); existingDims.Add((linePt, dir, dim.Value.Value)); made++; sb.AppendLine($"{tag}: CREATED {dim.Id.Value} {dim.ValueString}"); return true; }
      st.RollBack(); return false;
    }
    catch { if (st.GetStatus() == TransactionStatus.Started) st.RollBack(); return false; }
  }

  // Pass 1: principal axes u0, u1 (parallel wall faces first, then face-to-diagonal-corner / corner-to-corner)
  for (int axis = 0; axis < 2; axis++)
  {
    var u = axis == 0 ? u0 : u1;
    var normal = new XYZ(-u.Y, u.X, 0);
    double minN = pts.Min(q => q.DotProduct(normal)), maxN = pts.Max(q => q.DotProduct(normal));
    double spanN = maxN - minN;
    var probes = new List<XYZ> { p };
    foreach (double frac in new[] { 0.25, 0.75, 0.15, 0.85 })
    {
      var cand = p + normal * ((minN + spanN * frac) - p.DotProduct(normal));
      if (room.IsPointInRoom(new XYZ(cand.X, cand.Y, p.Z + 0.01))) probes.Add(cand);
    }
    string tag = $"room {room.Id.Value} ({room.Number}) axis {axis}";
    bool axisDone = false;

    foreach (var probe in probes)
    {
      var hits = new List<(double t, Wall w)>();
      foreach (var s in segs)
      {
        var aa = s.ln.GetEndPoint(0); var d = s.ln.Direction;
        if (Math.Abs(u.DotProduct(d)) > 0.035) continue;
        double den = u.X * d.Y - u.Y * d.X; if (Math.Abs(den) < 1e-8) continue;
        double ax = aa.X - probe.X, ay = aa.Y - probe.Y;
        double t = (ax * d.Y - ay * d.X) / den, ss = (ax * u.Y - ay * u.X) / den;
        if (ss >= -0.02 && ss <= s.ln.Length + 0.02) hits.Add((t, s.w));
      }
      var left = hits.Where(h => h.t < -0.05).OrderByDescending(h => h.t).FirstOrDefault();
      var right = hits.Where(h => h.t > 0.05).OrderBy(h => h.t).FirstOrDefault();
      if (left.w == null || right.w == null || left.w.Id == right.w.Id) continue;
      string pair = Math.Min(left.w.Id.Value, right.w.Id.Value) + ":" + Math.Max(left.w.Id.Value, right.w.Id.Value);
      double shift = minN + Math.Min(EDGE_OFFSET_FT, spanN * 0.15) - probe.DotProduct(normal);
      var mid = probe + normal * shift;
      if (!room.IsPointInRoom(new XYZ(mid.X, mid.Y, p.Z + 0.01))) mid = probe;
      if (TryPlace(RoomSideFace(left.w, mid, u), RoomSideFace(right.w, mid, u), mid, u, tag, pair)) { axisDone = true; break; }
    }

    if (!axisDone)
    {
      foreach (var probe in probes)
      {
        var hits = new List<(double t, Line ln, Wall w)>();
        foreach (var s in segs)
        {
          var aa = s.ln.GetEndPoint(0); var d = s.ln.Direction;
          double den = u.X * d.Y - u.Y * d.X; if (Math.Abs(den) < 0.15) continue;
          double ax = aa.X - probe.X, ay = aa.Y - probe.Y;
          double t = (ax * d.Y - ay * d.X) / den, ss = (ax * u.Y - ay * u.X) / den;
          if (ss >= -0.02 && ss <= s.ln.Length + 0.02) hits.Add((t, s.ln, s.w));
        }
        var left = hits.Where(h => h.t < -0.05).OrderByDescending(h => h.t).FirstOrDefault();
        var right = hits.Where(h => h.t > 0.05).OrderBy(h => h.t).FirstOrDefault();
        if (left.w == null || right.w == null || left.w.Id == right.w.Id) continue;
        bool lOrtho = Math.Abs(u.DotProduct(left.ln.Direction)) <= 0.035;
        bool rOrtho = Math.Abs(u.DotProduct(right.ln.Direction)) <= 0.035;
        var lRefs = lOrtho ? new[] { RoomSideFace(left.w, probe, u) }.Where(r => r != null).ToList()
                           : new[] { left.ln.GetEndPoint(0), left.ln.GetEndPoint(1) }.OrderBy(q => q.DotProduct(u)).Select(cp => CornerEdge(WallsNear(cp), cp)).Where(r => r != null).ToList();
        var rRefs = rOrtho ? new[] { RoomSideFace(right.w, probe, u) }.Where(r => r != null).ToList()
                           : new[] { right.ln.GetEndPoint(0), right.ln.GetEndPoint(1) }.OrderByDescending(q => q.DotProduct(u)).Select(cp => CornerEdge(WallsNear(cp), cp)).Where(r => r != null).ToList();
        string pair = Math.Min(left.w.Id.Value, right.w.Id.Value) + ":" + Math.Max(left.w.Id.Value, right.w.Id.Value);
        foreach (var r1 in lRefs) { foreach (var r2 in rRefs) if (TryPlace(r1, r2, probe, u, tag + " (diag)", pair)) { axisDone = true; break; } if (axisDone) break; }
        if (axisDone) break;
      }
    }
    if (!axisDone) { failed++; sb.AppendLine($"{tag}: UNRESOLVED no valid wall/corner pair"); }
  }

  // Pass 2: diagonal walls -> parallel diagonal face pair + aligned interior length
  if (INCLUDE_DIAGONAL)
  {
    var diagSegs = segs.Where(s => Math.Abs(s.ln.Direction.DotProduct(u0)) > 0.035 && Math.Abs(s.ln.Direction.DotProduct(u1)) > 0.035 && s.ln.Length >= 0.8).ToList();
    foreach (var ds in diagSegs)
    {
      var dDir = ds.ln.Direction;
      var dNorm = new XYZ(-dDir.Y, dDir.X, 0);
      var segMid = (ds.ln.GetEndPoint(0) + ds.ln.GetEndPoint(1)) * 0.5;
      if (!room.IsPointInRoom(new XYZ(segMid.X + dNorm.X * 0.3, segMid.Y + dNorm.Y * 0.3, p.Z + 0.01))) dNorm = dNorm.Negate();
      var opp = diagSegs.Where(o => o.w.Id != ds.w.Id && Math.Abs(o.ln.Direction.DotProduct(dDir)) > 0.999)
        .Select(o => (dist: ((o.ln.GetEndPoint(0) + o.ln.GetEndPoint(1)) * 0.5 - segMid).DotProduct(dNorm), o))
        .Where(x => x.dist > 0.2).OrderBy(x => x.dist).FirstOrDefault();
      if (opp.o.w != null)
      {
        string pair = Math.Min(ds.w.Id.Value, opp.o.w.Id.Value) + ":" + Math.Max(ds.w.Id.Value, opp.o.w.Id.Value);
        var midDiag = segMid + dNorm * (opp.dist * 0.5);
        if (!room.IsPointInRoom(new XYZ(midDiag.X, midDiag.Y, p.Z + 0.01))) midDiag = p;
        TryPlace(RoomSideFace(ds.w, midDiag, dNorm), RoomSideFace(opp.o.w, midDiag, dNorm), midDiag, dNorm, $"room {room.Id.Value} ({room.Number}) diag-parallel", pair);
      }
      var c0 = ds.ln.GetEndPoint(0); var c1 = ds.ln.GetEndPoint(1);
      var linePt = segMid + dNorm * Math.Min(EDGE_OFFSET_FT, 1.0);
      if (!room.IsPointInRoom(new XYZ(linePt.X, linePt.Y, p.Z + 0.01))) linePt = segMid + dNorm * 0.4;
      TryPlace(CornerEdge(WallsNear(c0), c0), CornerEdge(WallsNear(c1), c1), linePt, dDir, $"room {room.Id.Value} ({room.Number}) diag-aligned", null);
    }
  }
}
return $"view {view.Name} ({VIEW_ID}) rooms {rooms.Count} (skip {SKIP}) created {made} unresolved {failed}\n" + sb;
