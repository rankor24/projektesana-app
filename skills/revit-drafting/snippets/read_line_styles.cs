// List line styles with graphics style id, weight, colour and pattern.
// READ, transactionMode none
// INPUTS
string nameContains = "";
int skip = 0;
int maxRows = 40;

var styles = document.Settings.Categories.get_Item(BuiltInCategory.OST_Lines).SubCategories
    .Cast<Category>()
    .Where(c => c.Name.IndexOf(nameContains, StringComparison.OrdinalIgnoreCase) >= 0)
    .OrderBy(c => c.Name).ToList();
var rows = styles.Skip(skip).Take(maxRows).Select(c =>
{
    var kind = GraphicsStyleType.Projection;
    string pattern = document.GetElement(c.GetLinePatternId(kind))?.Name ?? "Solid";
    string rgb = c.LineColor.IsValid ? $"{c.LineColor.Red},{c.LineColor.Green},{c.LineColor.Blue}" : "none";
    return $"{c.GetGraphicsStyle(kind)?.Id.Value} | {c.Name} | weight {c.GetLineWeight(kind)} | {rgb} | {pattern}";
});
return $"{styles.Count} line styles, {Math.Max(0, styles.Count - skip - maxRows)} omitted\n" + string.Join("\n", rows);
