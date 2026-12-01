// Create one sheet with one title block type; reports the title block box in sheet mm.
// WRITE, transactionMode auto
// INPUTS
long titleBlockTypeId = 0; // from get_available_family_types, OST_TitleBlocks
string number = "";
string name = "";

var taken = new FilteredElementCollector(document).OfClass(typeof(ViewSheet)).Cast<ViewSheet>()
    .Any(s => s.SheetNumber == number);
if (taken) return $"FAIL: sheet number {number} already exists";
var sheet = ViewSheet.Create(document, new ElementId(titleBlockTypeId));
sheet.SheetNumber = number;
sheet.Name = name;
document.Regenerate();
var tb = new FilteredElementCollector(document, sheet.Id).OfCategory(BuiltInCategory.OST_TitleBlocks)
    .WhereElementIsNotElementType().FirstElement();
var b = tb?.get_BoundingBox(sheet);
if (b == null) return $"sheet {sheet.Id.Value} {sheet.SheetNumber} '{sheet.Name}', WARNING no title block box";
return $"sheet {sheet.Id.Value} {sheet.SheetNumber} '{sheet.Name}' title block {tb.Id.Value} "
    + $"min ({b.Min.X * 304.8:F0}, {b.Min.Y * 304.8:F0}) max ({b.Max.X * 304.8:F0}, {b.Max.Y * 304.8:F0})";
