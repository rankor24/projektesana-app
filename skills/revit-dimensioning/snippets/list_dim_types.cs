// List dimension types of one style, most used in the view first, so new dimensions match the existing ones.
// READ, transactionMode none
long VIEW_ID = 0;
var STYLE = DimensionStyleType.Linear;   // or DimensionStyleType.SpotElevation
int LIMIT = 30;

if (!(document.GetElement(new ElementId(VIEW_ID)) is View)) return "ABORT: view not found";
var used = new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(new ElementId(VIEW_ID)))
    .OfClass(typeof(Dimension)).Cast<Element>().GroupBy(d => d.GetTypeId().Value)
    .ToDictionary(g => g.Key, g => g.Count());
int Uses(DimensionType t) => used.TryGetValue(t.Id.Value, out int n) ? n : 0;
var types = new FilteredElementCollector(document).OfClass(typeof(DimensionType)).Cast<DimensionType>()
    .Where(t => t.StyleType == STYLE && t.Name != "").OrderByDescending(Uses).ThenBy(t => t.Name).ToList();
var rows = types.Take(LIMIT).Select(t => $"{t.Id.Value} | {t.Name} | used here {Uses(t)}");
return $"{types.Count} {STYLE} types, {Math.Max(0, types.Count - LIMIT)} omitted\n" + string.Join("\n", rows);
