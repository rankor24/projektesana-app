// send_code_to_revit — READ-ONLY. Coordinates of every open project document:
// project base point, survey point, shared position of the internal origin, levels, links,
// saved IFC export setups (name, placement, site elevation). Compare models side by side.
// No bounding-box scans here: on large models they exceed the 60 s call limit.

var sb = new System.Text.StringBuilder();
double M(double ft) => Math.Round(UnitUtils.ConvertFromInternalUnits(ft, UnitTypeId.Meters), 4);
var sch = Autodesk.Revit.DB.ExtensibleStorage.Schema.Lookup(new Guid("dcb88b13-594f-44f6-8f5d-ae9477305ac3")); // Revit IFC exporter setups

foreach (Document d in document.Application.Documents)
{
  if (d.IsFamilyDocument || d.IsLinked) continue;
  var pbp = BasePoint.GetProjectBasePoint(d);
  var sp = BasePoint.GetSurveyPoint(d);
  var pp = d.ActiveProjectLocation.GetProjectPosition(XYZ.Zero);
  sb.AppendLine($"== {d.Title} active:{d.Equals(document)} workshared:{d.IsWorkshared} path:'{d.PathName}'");
  sb.AppendLine($"  internal origin → shared E {M(pp.EastWest)} N {M(pp.NorthSouth)} Elev {M(pp.Elevation)} angle {Math.Round(pp.Angle * 180 / Math.PI, 4)}°");
  sb.AppendLine($"  project base point internal Z {M(pbp.Position.Z)} shared Z {M(pbp.SharedPosition.Z)}");
  sb.AppendLine($"  survey point internal Z {M(sp.Position.Z)} shared Z {M(sp.SharedPosition.Z)} clipped:{sp.Clipped}");
  foreach (var lv in new FilteredElementCollector(d).OfClass(typeof(Level)).Cast<Level>().OrderBy(l => l.ProjectElevation))
    sb.AppendLine($"  level {lv.Name}: internal {M(lv.ProjectElevation)}");
  foreach (var li in new FilteredElementCollector(d).OfClass(typeof(RevitLinkInstance)).Cast<RevitLinkInstance>())
    sb.AppendLine($"  link '{li.Name}' origin Z {M(li.GetTotalTransform().Origin.Z)} pinned:{li.Pinned}");
  foreach (var ii in new FilteredElementCollector(d).OfClass(typeof(ImportInstance)).Cast<ImportInstance>().Where(x => x.IsLinked))
    sb.AppendLine($"  import link '{ii.Name}' origin Z {M(ii.GetTotalTransform().Origin.Z)} pinned:{ii.Pinned}");
  if (sch != null)
    foreach (var ds in new FilteredElementCollector(d).OfClass(typeof(Autodesk.Revit.DB.ExtensibleStorage.DataStorage)).ToElements())
    {
      var e = ds.GetEntity(sch); if (e == null || !e.IsValid()) continue;
      var mp = e.Get<IDictionary<string, string>>(sch.GetField("MapField"));
      mp.TryGetValue("Name", out var n); mp.TryGetValue("SitePlacement", out var site);
      mp.TryGetValue("IncludeSiteElevation", out var elev); if (!mp.TryGetValue("IFCVersion", out var ver)) mp.TryGetValue("Version", out ver);
      sb.AppendLine($"  IFC setup '{n}' version:{ver} SitePlacement:{site} IncludeSiteElevation:{elev}");
    }
}
return sb.ToString();
