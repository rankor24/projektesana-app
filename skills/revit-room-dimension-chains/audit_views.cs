// send_code_to_revit — READ-ONLY audit of dimensions in plan views.
// Per view: owned dims, valid+visible, invalid (Value<=0 / -305 mm, null view bbox, hidden),
// and rooms inside the crop that have no dimension line passing through them.

// ---------- INPUTS ----------
long[] VIEW_IDS = new long[0];
bool LIST_INVALID_IDS = true;
// ----------------------------

var sb = new System.Text.StringBuilder();
foreach (var vid in VIEW_IDS)
{
  var v = document.GetElement(new ElementId(vid)) as View;
  if (v == null) { sb.AppendLine($"{vid}: view not found"); continue; }
  var dims = new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(v.Id)).OfClass(typeof(Dimension)).Cast<Dimension>().ToList();
  var visibleIds = new HashSet<ElementId>(new FilteredElementCollector(document, v.Id).OfClass(typeof(Dimension)).ToElementIds());
  bool Valid(Dimension d) => !d.IsHidden(v) && d.get_BoundingBox(v) != null && visibleIds.Contains(d.Id) &&
    (d.Value.HasValue ? d.Value.Value > 0 : d.Segments.Size > 0 && d.Segments.Cast<DimensionSegment>().All(s => s.Value.HasValue && s.Value.Value > 0));
  var bad = dims.Where(d => !Valid(d)).ToList();

  var crop = v.CropBox;
  var rooms = new FilteredElementCollector(document).OfCategory(BuiltInCategory.OST_Rooms).WhereElementIsNotElementType()
    .OfType<Autodesk.Revit.DB.Architecture.Room>().Where(r => r.Area > 0 && r.LevelId == v.GenLevel?.Id)
    .Where(r => { var p = crop.Transform.Inverse.OfPoint((r.Location as LocationPoint).Point);
                  return p.X >= crop.Min.X && p.X <= crop.Max.X && p.Y >= crop.Min.Y && p.Y <= crop.Max.Y; }).ToList();
  var undimensioned = rooms.Where(r =>
  {
    double z = (r.Location as LocationPoint).Point.Z + 0.01;
    return !dims.Where(Valid).Any(d =>
    {
      var o = d.NumberOfSegments > 0 ? d.Segments.get_Item(0).Origin : d.Origin;   // midpoint of the dimension line
      return r.IsPointInRoom(new XYZ(o.X, o.Y, z));
    });
  }).ToList();

  sb.AppendLine($"{v.Name} ({vid}): owned {dims.Count}, valid {dims.Count - bad.Count}, invalid {bad.Count}, rooms {rooms.Count}, rooms without a dimension {undimensioned.Count}");
  if (LIST_INVALID_IDS && bad.Count > 0) sb.AppendLine("  invalid: " + string.Join(",", bad.Select(d => d.Id.Value)));
  if (undimensioned.Count > 0) sb.AppendLine("  no dim: " + string.Join(",", undimensioned.Select(r => $"{r.Id.Value} {r.Number} {r.Name}")));
}
return sb.ToString();
