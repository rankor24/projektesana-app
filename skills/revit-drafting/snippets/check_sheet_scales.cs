// UNPROVEN. Per sheet: viewport scales vs the typed scale text.
// READ, transactionMode none
// INPUTS
string sheetNo = "";   // part of the sheet number, first 40 sheets
string field = "ROG";  // upper case part of the scale parameter name

var rows = new List<string>();
foreach (var s in new FilteredElementCollector(document).OfClass(typeof(ViewSheet)).Cast<ViewSheet>()
    .Where(x => x.SheetNumber.Contains(sheetNo)).OrderBy(x => x.SheetNumber).Take(40))
{
    var sc = s.GetAllViewports().Select(id => document.GetElement(((Viewport)document.GetElement(id)).ViewId))
        .OfType<View>().Where(v => v.ViewType != ViewType.Legend).Select(v => v.Scale).Distinct().ToList();
    var tb = new FilteredElementCollector(document, s.Id).OfCategory(BuiltInCategory.OST_TitleBlocks)
        .WhereElementIsNotElementType().FirstElement();
    var ps = s.Parameters.Cast<Parameter>().Concat(tb == null ? new Parameter[0] : tb.Parameters.Cast<Parameter>());
    string t = string.Join("; ", ps.Where(p => p.Definition.Name.ToUpper().Contains(field))
        .Select(p => p.Definition.Name + "=" + p.AsString()));
    var n = System.Text.RegularExpressions.Regex.Matches(t, "[0-9]+").Cast<System.Text.RegularExpressions.Match>();
    string f = t == "" ? "NO FIELD" : sc.Count != 1 ? "MIXED/NONE"
        : n.Any(m => m.Value == sc[0].ToString()) ? "ok" : "MISMATCH";
    rows.Add($"{s.SheetNumber} | {s.Name} | {string.Join(",", sc)} | {t} | {f}");
}
return string.Join("\n", rows);
