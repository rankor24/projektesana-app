// Set one text, whole-number or yes/no parameter and read it back. WRITE, transactionMode auto
// INPUTS
long elementId = 0;
string paramName = "ALL_MODEL_MARK";   // BuiltInParameter name or display name
string value = "";   // the text, a whole number, or 0 / 1 for yes/no
bool allowType = false;   // true only if the user accepts changing every instance

var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: no element {elementId}";
if (e is ElementType && !allowType) return $"FAIL: {elementId} is a type. Ask first, then set allowType";
var p = Enum.TryParse(paramName, out BuiltInParameter bip) ? e.get_Parameter(bip) : e.LookupParameter(paramName);
if (p == null || p.IsReadOnly) return $"FAIL: {paramName} is missing or read-only";
bool text = p.StorageType == StorageType.String;
if (!text && p.StorageType != StorageType.Integer) return $"FAIL: {paramName} holds {p.StorageType}";
int number = 0;
if (!text && !int.TryParse(value, out number)) return $"FAIL: {paramName} needs a whole number";
string Read() => text ? p.AsString() ?? "" : p.AsInteger().ToString();
string before = Read();
using var sub = new SubTransaction(document);
sub.Start();
bool set = text ? p.Set(value) : p.Set(number);
document.Regenerate();
string got = Read();
bool took = set && got == (text ? value : number.ToString());
if (took) sub.Commit();
else sub.RollBack();
return took ? $"OK {elementId} {paramName}: {before} -> {got}" : $"FAIL: Revit gave {got}, rolled back";
