// List text note types with font and size: the model's text standard.
// READ, transactionMode none
// INPUTS
int maxRows = 40;

var types = new FilteredElementCollector(document)
    .OfClass(typeof(TextNoteType)).Cast<TextNoteType>()
    .OrderBy(t => t.Name).ToList();
var rows = types.Take(maxRows).Select(t =>
{
    string font = t.get_Parameter(BuiltInParameter.TEXT_FONT)?.AsString();
    double size = (t.get_Parameter(BuiltInParameter.TEXT_SIZE)?.AsDouble() ?? 0) * 304.8;
    return $"{t.Id.Value} | {t.Name} | {font} | {size:F2} mm";
});
return $"{types.Count} text types, {Math.Max(0, types.Count - maxRows)} omitted\n" + string.Join("\n", rows);
