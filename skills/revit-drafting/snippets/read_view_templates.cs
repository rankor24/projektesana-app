// List view templates, optionally for one view type.
// READ, transactionMode none
// INPUTS
string viewType = ""; // ViewType name: FloorPlan, Section, Elevation, DraftingView, Schedule; "" = all
int maxRows = 40;

var templates = new FilteredElementCollector(document)
    .OfClass(typeof(View)).Cast<View>()
    .Where(v => v.IsTemplate && (viewType == "" || v.ViewType.ToString() == viewType))
    .OrderBy(v => v.Name).ToList();
var rows = templates.Take(maxRows).Select(v => $"{v.Id.Value} | {v.ViewType} | {v.Name} | "
    + $"1:{v.get_Parameter(BuiltInParameter.VIEW_SCALE)?.AsInteger()} | {v.DetailLevel}");
return $"{templates.Count} templates, {Math.Max(0, templates.Count - maxRows)} omitted\n" + string.Join("\n", rows);
