// UNPROVEN. List sheet and title block text fields whose value differs between sheets (cadastre, stage, dates).
// READ, transactionMode none
// INPUTS
int maxRows = 30;

var skip = new long[] { (long)BuiltInParameter.SHEET_NUMBER, (long)BuiltInParameter.SHEET_NAME };
var sheets = new FilteredElementCollector(document).OfClass(typeof(ViewSheet)).Cast<ViewSheet>()
    .Where(s => !s.IsPlaceholder).ToList();
var all = new List<(string Key, string Val, string Num)>();
foreach (var s in sheets)
{
    var tb = new FilteredElementCollector(document, s.Id).OfCategory(BuiltInCategory.OST_TitleBlocks)
        .WhereElementIsNotElementType().FirstElement();
    foreach (var e in new[] { (Element)s, tb }.Where(x => x != null))
    {
        var ps = e.Parameters.Cast<Parameter>().Where(q => q.StorageType == StorageType.String);
        foreach (var p in ps.Where(q => !skip.Contains(q.Id.Value)))
            all.Add(((e is ViewSheet ? "sheet " : "tb ") + p.Definition.Name, p.AsString() ?? "", s.SheetNumber));
    }
}
var rows = all.GroupBy(a => a.Key).Where(g => g.Select(a => a.Val).Distinct().Count() > 1).Select(g => g.Key + ": "
    + string.Join(" | ", g.GroupBy(a => a.Val).OrderByDescending(v => v.Count())
        .Select(v => $"'{v.Key}' x{v.Count()} {(v.Count() < 4 ? string.Join(",", v.Select(a => a.Num)) : "")}")))
    .ToList();
return $"{sheets.Count} sheets, {rows.Count} fields differ\n" + string.Join("\n", rows.Take(maxRows));
