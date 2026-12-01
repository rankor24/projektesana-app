// List filled parameters of one sheet, its title block and Project Information.
// READ, transactionMode none
// INPUTS
long sheetId = 0;
int maxRowsEach = 30;

var sheet = document.GetElement(new ElementId(sheetId)) as ViewSheet;
if (sheet == null) return $"FAIL: {sheetId} is not a sheet";
var tb = new FilteredElementCollector(document, sheet.Id).OfCategory(BuiltInCategory.OST_TitleBlocks)
    .WhereElementIsNotElementType().FirstElement();
string Text(Parameter p) => p.AsString() ?? p.AsValueString();
string List(string label, Element e)
{
    if (e == null) return $"{label}: none";
    var ps = e.Parameters.Cast<Parameter>().Where(p => !string.IsNullOrEmpty(Text(p)))
        .OrderBy(p => p.Definition.Name).ToList();
    var rows = ps.Take(maxRowsEach).Select(p => $"  {(p.IsReadOnly ? "ro" : "rw")} {p.Definition.Name} = {Text(p)}");
    return $"{label} {e.Id.Value}: {ps.Count} filled, {Math.Max(0, ps.Count - maxRowsEach)} omitted\n"
        + string.Join("\n", rows);
}
return string.Join("\n", List("SHEET", sheet), List("TITLE BLOCK", tb),
    List("PROJECT INFO", document.ProjectInformation));
