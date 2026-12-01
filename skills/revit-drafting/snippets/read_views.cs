// Find views or sheets by type and name, with scale, template and sheet number.
// READ, transactionMode none
// INPUTS
string viewType = "";     // ViewType name: FloorPlan, Section, Elevation, Legend, Schedule, DrawingSheet; "" = all
string nameContains = "";
int skip = 0;
int maxRows = 40;

var views = new FilteredElementCollector(document)
    .OfClass(typeof(View)).Cast<View>()
    .Where(v => !v.IsTemplate && v.ViewType != ViewType.ProjectBrowser && v.ViewType != ViewType.SystemBrowser)
    .Where(v => viewType == "" || v.ViewType.ToString() == viewType)
    .Where(v => v.Name.IndexOf(nameContains, StringComparison.OrdinalIgnoreCase) >= 0)
    .OrderBy(v => v.ViewType.ToString()).ThenBy(v => v.Name).ToList();
var rows = views.Skip(skip).Take(maxRows).Select(v =>
{
    string number = (v as ViewSheet)?.SheetNumber ?? v.get_Parameter(BuiltInParameter.VIEWER_SHEET_NUMBER)?.AsString();
    int? scale = v.get_Parameter(BuiltInParameter.VIEW_SCALE)?.AsInteger();
    return $"{v.Id.Value} | {v.ViewType} | {v.Name} | 1:{scale} | template {v.ViewTemplateId.Value} | sheet {number}";
});
return $"{views.Count} views, {Math.Max(0, views.Count - skip - maxRows)} omitted\n" + string.Join("\n", rows);
