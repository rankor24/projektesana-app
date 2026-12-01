// Export all elevation views whose name starts with prefix to PNG (3000 px) for the visual check.
// No model change. transactionMode none.
string prefix = "FAS";
string filePath = @"C:\Users\B30.PROJECT\Downloads\BD427_families\Fasades";

var vs = new FilteredElementCollector(document).OfClass(typeof(View)).Cast<View>()
  .Where(v => !v.IsTemplate && v.ViewType == ViewType.Elevation && v.Name.StartsWith(prefix)).ToList();
if (vs.Count == 0) return "FAIL: no elevation views starting with " + prefix;
var o = new ImageExportOptions { FilePath = filePath, ExportRange = ExportRange.SetOfViews, PixelSize = 3000,
  HLRandWFViewsFileType = ImageFileType.PNG, ShadowViewsFileType = ImageFileType.PNG,
  ImageResolution = ImageResolution.DPI_150, ZoomType = ZoomFitType.FitToPage };
o.SetViewsAndSheets(vs.Select(v => v.Id).ToList());
document.ExportImage(o);
return "exported " + string.Join(", ", vs.Select(v => v.Name)) + " to " + filePath + " - Elevation - <name>.png";
