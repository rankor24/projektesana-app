// Add the two architrave jambs to famApm: one sketched on Left extruding +150, one on Right extruding -150, so
// each follows its plane when Length changes. Visibility = Apmale. WRITE (family doc), transactionMode none.
double jw = 150 / 304.8, pr = 40 / 304.8, top = 2150 / 304.8;

var fd = (Document)AppDomain.CurrentDomain.GetData("famApm"); var fm = fd.FamilyManager;
var rp = new FilteredElementCollector(fd).OfClass(typeof(ReferencePlane)).Cast<ReferencePlane>().ToList();
using (var t = new Transaction(fd, "MCP jambs")) { t.Start();
  foreach (var nm in new[]{ "Left", "Right" }) {
    var pl = rp.First(r => r.Name == nm); double x = pl.BubbleEnd.X;
    var q = new[]{ new XYZ(x, 0, 0), new XYZ(x, -pr, 0), new XYZ(x, -pr, top), new XYZ(x, 0, top) };
    var ca = new CurveArray(); for (int i = 0; i < 4; i++) ca.Append(Line.CreateBound(q[i], q[(i + 1) % 4]));
    var caa = new CurveArrArray(); caa.Append(ca);
    var e = fd.FamilyCreate.NewExtrusion(true, caa, SketchPlane.Create(fd, pl.Id), jw);
    if (nm == "Right") { e.get_Parameter(BuiltInParameter.EXTRUSION_END_PARAM).Set(0);
      e.get_Parameter(BuiltInParameter.EXTRUSION_START_PARAM).Set(-jw); }
    foreach (var b in new[]{ BuiltInParameter.IS_VISIBLE_PARAM, BuiltInParameter.MATERIAL_ID_PARAM })
      fm.AssociateElementParameterToFamilyParameter(e.get_Parameter(b),
        fm.get_Parameter(b == BuiltInParameter.IS_VISIBLE_PARAM ? "Apmale" : "Materials")); }
  t.Commit(); }
return "OK jambs";
