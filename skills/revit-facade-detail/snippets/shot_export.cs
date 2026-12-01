// Visual check step 2: export the temp 3D view "MCP_tmp_fac" to PNG, then Read the PNG and judge it like an
// architect (fins, gaps, seams, square ends, parts inside rooms or roofs). No model change, transactionMode none.
string name = "chk1"; string dir = @"C:\Users\B30~1.PRO\AppData\Local\Temp\claude\fac\";

System.IO.Directory.CreateDirectory(dir);
var v = new FilteredElementCollector(document).OfClass(typeof(View3D)).Cast<View3D>()
  .First(x => x.Name == "MCP_tmp_fac");
var o = new ImageExportOptions { FilePath = dir + name, ExportRange = ExportRange.SetOfViews, PixelSize = 1600,
  HLRandWFViewsFileType = ImageFileType.PNG, ShadowViewsFileType = ImageFileType.PNG,
  ZoomType = ZoomFitType.FitToPage };   // shaded views use ShadowViewsFileType (else JPG)
o.SetViewsAndSheets(new List<ElementId>{ v.Id });
document.ExportImage(o);
return "exported " + dir + name + " - 3D View - MCP_tmp_fac.png";
