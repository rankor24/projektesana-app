// Set one parameter on one sheet, or on its title block if the sheet does not have it.
// WRITE, transactionMode auto
// INPUTS
long sheetId = 0;
string paramName = "";
string value = "";

var sheet = document.GetElement(new ElementId(sheetId)) as ViewSheet;
if (sheet == null) return $"FAIL: {sheetId} is not a sheet";
var tb = new FilteredElementCollector(document, sheet.Id).OfCategory(BuiltInCategory.OST_TitleBlocks)
    .WhereElementIsNotElementType().FirstElement();
var p = sheet.LookupParameter(paramName) ?? tb?.LookupParameter(paramName);
string owner = sheet.LookupParameter(paramName) != null ? "sheet" : "title block";
if (p == null) return $"FAIL: '{paramName}' is on neither the sheet nor its title block";
if (p.IsReadOnly) return $"FAIL: '{paramName}' on the {owner} is read-only, it may come from Project Information";
bool ok = p.StorageType == StorageType.String ? p.Set(value) : p.SetValueString(value);
string now = p.AsString() ?? p.AsValueString();
if (!ok) return $"FAIL: {owner} '{paramName}' refused '{value}', still '{now}'";
return $"{owner} '{paramName}' now '{now}'";
