// send_code_to_revit — rigidly move the ACTIVE model's content down by H internally and raise the
// shared elevation of the internal origin by H, so shared heights stay identical but the model's
// internal origin now carries the absolute height (what IFC Global Z reads).
// Proven on a 876-element MEP model: every element shifted exactly -H, levels identical to reference.
//
// Run ONLY after read_coordinates.cs shows: reference model = origin Elev H, PBP internal Z 0;
// this model = origin Elev 0, PBP internal Z H, and Boris has approved. Make the backup first.

// ---------- INPUTS ----------
string EXPECTED_TITLE_PREFIX = "";   // abort if another window is active
double H_M = 0.0;                    // absolute height to move into shared coordinates, metres (e.g. 9.45)
string GUARD_LEVEL = "";             // a level present in the model
double GUARD_LEVEL_BEFORE_M = 0.0;   // its internal elevation BEFORE the move (normally = H_M + its reference elevation)
bool MOVE_LINKS = true;              // links keep their shared position only if moved with the model
// ----------------------------

var sb = new System.Text.StringBuilder();
double M(double ft) => Math.Round(UnitUtils.ConvertFromInternalUnits(ft, UnitTypeId.Meters), 4);
double dz = UnitUtils.ConvertToInternalUnits(-H_M, UnitTypeId.Meters);
var d = document;
if (!d.Title.StartsWith(EXPECTED_TITLE_PREFIX)) return "ABORT: active doc is " + d.Title;
var guard = new FilteredElementCollector(d).OfClass(typeof(Level)).Cast<Level>().First(l => l.Name == GUARD_LEVEL);
// Precondition guard: makes the script safe to re-send — a second run aborts instead of moving twice
if (Math.Abs(M(guard.ProjectElevation) - GUARD_LEVEL_BEFORE_M) > 1e-3)
  return $"ABORT: {GUARD_LEVEL} internal is {M(guard.ProjectElevation)}, expected {GUARD_LEVEL_BEFORE_M} (already moved?)";

var skip = new HashSet<long> { (long)BuiltInCategory.OST_PipeInsulations, (long)BuiltInCategory.OST_DuctInsulations, (long)BuiltInCategory.OST_PipingSystem,
  (long)BuiltInCategory.OST_DuctSystem, (long)BuiltInCategory.OST_ProjectBasePoint, (long)BuiltInCategory.OST_SharedBasePoint,
  (long)BuiltInCategory.OST_IOS_GeoSite, (long)BuiltInCategory.OST_Cameras, (long)BuiltInCategory.OST_RvtLinks };
var tracked = new FilteredElementCollector(d).WhereElementIsNotElementType().ToElements()
  .Where(e => e.Category != null && e.Category.CategoryType == CategoryType.Model && !e.ViewSpecific && e.GroupId == ElementId.InvalidElementId
           && !skip.Contains(e.Category.Id.Value) && e.Category.Name != "Internal Origin" && !(e is Level) && !(e is RevitLinkInstance) && !(e is ImportInstance))
  .Select(e => new { e, bb = e.get_BoundingBox(null) }).Where(x => x.bb != null).ToList();
var before = tracked.ToDictionary(x => x.e.Id, x => x.bb);
var pp0 = d.ActiveProjectLocation.GetProjectPosition(XYZ.Zero);

// 1. levels carry level-hosted elements
ElementTransformUtils.MoveElements(d, new FilteredElementCollector(d).OfClass(typeof(Level)).ToElementIds(), new XYZ(0, 0, dz));
d.Regenerate();
// 2. elements that did not follow (not level-hosted)
var stragglers = tracked.Where(x => Math.Abs(x.e.get_BoundingBox(null).Min.Z - before[x.e.Id].Min.Z) < 1e-4).Select(x => x.e.Id).ToList();
foreach (var g in stragglers.Select(i => d.GetElement(i)).GroupBy(e => e.Category.Name)) sb.AppendLine($"  moved separately: {g.Count()} {g.Key}");
if (stragglers.Count > 0) ElementTransformUtils.MoveElements(d, stragglers, new XYZ(0, 0, dz));
d.Regenerate();
// 3. correction passes for elements that moved partly (re-snapped MEP connections)
for (int pass = 0; pass < 3; pass++)
{
  var partial = tracked.Select(x => new { x.e, dd = x.e.get_BoundingBox(null).Min.Z - before[x.e.Id].Min.Z }).Where(x => Math.Abs(x.dd - dz) > 1e-4).ToList();
  if (partial.Count == 0) break;
  foreach (var grp in partial.GroupBy(x => Math.Round(x.dd - dz, 5)))
  { var ids = grp.Select(x => x.e.Id).ToList(); ElementTransformUtils.MoveElements(d, ids, new XYZ(0, 0, dz - grp.First().dd));
    sb.AppendLine($"  correction pass {pass}: {ids.Count} by {M(dz - grp.First().dd)} ({string.Join(",", grp.Select(x => x.e.Id.Value))})"); }
  d.Regenerate();
}
// 4. links (unpin → move → re-pin)
if (MOVE_LINKS)
  foreach (var li in new FilteredElementCollector(d).OfClass(typeof(RevitLinkInstance)).Cast<Element>()
                 .Concat(new FilteredElementCollector(d).OfClass(typeof(ImportInstance)).Cast<ImportInstance>().Where(x => x.IsLinked)))
  { bool pin = li.Pinned; li.Pinned = false; ElementTransformUtils.MoveElement(d, li.Id, new XYZ(0, 0, dz)); li.Pinned = pin; sb.AppendLine($"  link '{li.Name}' moved"); }
// 5. coordinates: base point to internal 0, origin elevation += H (E/N/angle unchanged)
var pbp = BasePoint.GetProjectBasePoint(d);
ElementTransformUtils.MoveElement(d, pbp.Id, new XYZ(0, 0, -pbp.Position.Z));
d.ActiveProjectLocation.SetProjectPosition(XYZ.Zero, new ProjectPosition(pp0.EastWest, pp0.NorthSouth, pp0.Elevation - dz, pp0.Angle));
d.Regenerate();

// Verification: rigid move — min and max Z shift exactly dz, X/Y unchanged
var bad = new List<string>();
foreach (var x in tracked)
{
  var bb = x.e.get_BoundingBox(null); var b0 = before[x.e.Id];
  if (Math.Abs((bb.Min.Z - b0.Min.Z) - dz) > 1e-4 || Math.Abs((bb.Max.Z - b0.Max.Z) - dz) > 1e-4 || Math.Abs(bb.Min.X - b0.Min.X) > 1e-4 || Math.Abs(bb.Max.Y - b0.Max.Y) > 1e-4)
    bad.Add($"{x.e.Id.Value} {x.e.Category.Name} dMin {M(bb.Min.Z - b0.Min.Z)} dMax {M(bb.Max.Z - b0.Max.Z)} dX {M(bb.Min.X - b0.Min.X)}");
}
var pp = d.ActiveProjectLocation.GetProjectPosition(XYZ.Zero);
sb.AppendLine($"checked {tracked.Count} elements; NOT rigid {-H_M} m: {bad.Count}");
foreach (var b in bad.Take(20)) sb.AppendLine("  BAD " + b);
sb.AppendLine($"PBP internal Z {M(pbp.Position.Z)} shared Z {M(pbp.SharedPosition.Z)} | origin elev {M(pp.Elevation)} E {M(pp.EastWest)} N {M(pp.NorthSouth)} angle {Math.Round(pp.Angle * 180 / Math.PI, 4)}");
foreach (var lv in new FilteredElementCollector(d).OfClass(typeof(Level)).Cast<Level>().OrderBy(l => l.ProjectElevation)) sb.AppendLine($"  {lv.Name}: internal {M(lv.ProjectElevation)}");
return sb.ToString();
