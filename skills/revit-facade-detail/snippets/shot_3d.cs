// Visual check step 1: (re)use temp 3D view "MCP_tmp_fac", set section box + look direction. Then shot_export.cs.
// Delete the view when all checks are done. WRITE (view only), transactionMode none.
double[] b = { -1500, -1500, 7000, 6000, 2500, 9800 };   // mm: min xyz, max xyz
double[] look = { 0.45, 1, -0.12 };                        // from camera into the model

var vt = new FilteredElementCollector(document).OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
  .First(x => x.ViewFamily == ViewFamily.ThreeDimensional);
var v = new FilteredElementCollector(document).OfClass(typeof(View3D)).Cast<View3D>()
  .FirstOrDefault(x => x.Name == "MCP_tmp_fac");
using (var t = new Transaction(document, "MCP tmp 3d")) { t.Start();
  if (v == null) { v = View3D.CreateIsometric(document, vt.Id); v.Name = "MCP_tmp_fac";
    v.DetailLevel = ViewDetailLevel.Fine; v.DisplayStyle = DisplayStyle.ShadingWithEdges; }
  var bb = new BoundingBoxXYZ { Min = new XYZ(b[0], b[1], b[2]) / 304.8, Max = new XYZ(b[3], b[4], b[5]) / 304.8 };
  v.SetSectionBox(bb); v.IsSectionBoxActive = true;
  var f = new XYZ(look[0], look[1], look[2]).Normalize();
  var up = XYZ.BasisZ.CrossProduct(f).CrossProduct(f).Negate().Normalize();
  v.SetOrientation(new ViewOrientation3D((bb.Min + bb.Max) / 2 - f * 100, up, f)); t.Commit(); }
return "view " + v.Id.Value + " set";
