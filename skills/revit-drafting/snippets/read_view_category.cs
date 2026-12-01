// List one category's elements in one view: type, text, line style, legend component type.
// READ, transactionMode none. For a legend view, one call per category.
// INPUTS
long viewId = 0;
BuiltInCategory category = BuiltInCategory.OST_TextNotes;
int skip = 0;
int maxRows = 40;

var ids = new FilteredElementCollector(document, new ElementId(viewId))
    .OfCategory(category).WhereElementIsNotElementType().ToElementIds().ToList();
string Row(ElementId id)
{
    var e = document.GetElement(id);
    var type = document.GetElement(e.GetTypeId()) as ElementType;
    string extra = (e as TextNote)?.Text?.Replace("\r", " / ") ?? (e as CurveElement)?.LineStyle?.Name ?? "";
    if (extra.Length > 80) extra = extra.Substring(0, 80) + "...";
    var shown = e.get_Parameter(BuiltInParameter.LEGEND_COMPONENT)?.AsElementId();
    if (shown != null) extra += $" shows {document.GetElement(shown)?.Name}";
    return $"{id.Value} | {type?.FamilyName} : {type?.Name} | {extra}";
}
return $"{ids.Count} found, {Math.Max(0, ids.Count - skip - maxRows)} omitted\n"
    + string.Join("\n", ids.Skip(skip).Take(maxRows).Select(Row));
