// Find views by part of the name, any case, legends and drafting views too (empty = active view).
// Prints id, scale, level, frame and crop in view U V mm. READ, transactionMode none
string NAME_PART = "";
int LIMIT = 15;

bool Fits(View v) => v is ViewPlan || v is ViewSection || v is ViewDrafting || v.ViewType == ViewType.Legend;
var found = NAME_PART == "" ? new List<View> { document.ActiveView }
    : new FilteredElementCollector(document).OfClass(typeof(View)).Cast<View>()
        .Where(v => !v.IsTemplate && Fits(v))
        .Where(v => v.Name.IndexOf(NAME_PART, StringComparison.OrdinalIgnoreCase) >= 0).ToList();
var sb = new System.Text.StringBuilder(
    $"{document.Title}: {found.Count} views, showing {Math.Min(found.Count, LIMIT)}\n");
foreach (var v in found.Take(LIMIT))
{
    double U(XYZ p) => Math.Round(p.DotProduct(v.RightDirection) * 304.8);
    double V(XYZ p) => Math.Round(p.DotProduct(v.UpDirection) * 304.8);
    sb.Append($"{v.Id.Value} | {v.ViewType} | {v.Name} | 1:{v.Scale} | level {v.GenLevel?.Name}");
    sb.Append($" | right {v.RightDirection} up {v.UpDirection}");
    var box = v is ViewPlan || v is ViewSection ? v.CropBox : null;   // legends and drafting views have no crop
    if (box != null)
    {
        XYZ a = box.Transform.OfPoint(box.Min), b = box.Transform.OfPoint(box.Max);
        sb.Append($" | crop on={v.CropBoxActive} U {U(a)}..{U(b)} V {V(a)}..{V(b)}");
    }
    sb.AppendLine();
}
return sb.ToString();
