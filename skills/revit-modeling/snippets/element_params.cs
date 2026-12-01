// Show one element's level and length parameters by BuiltInParameter name, read-only ones marked.
// READ, transactionMode none
// INPUTS
long elementId = 0;
int limit = 30;

double ftToMm = 304.8;
var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: no element {elementId}";
bool IsLength(ForgeTypeId spec) =>
    UnitUtils.IsMeasurableSpec(spec) && UnitUtils.GetValidUnits(spec).Contains(UnitTypeId.Millimeters);
string Show(Parameter p)
{
    var bip = (p.Definition as InternalDefinition)?.BuiltInParameter ?? BuiltInParameter.INVALID;
    string name = bip != BuiltInParameter.INVALID ? bip.ToString() : p.Definition.Name;
    string value = p.StorageType == StorageType.ElementId
        ? document.GetElement(p.AsElementId()).Name : $"{p.AsDouble() * ftToMm:F1} mm";
    return $"{name}{(p.IsReadOnly ? " (read-only)" : "")} = {value}";
}
var rows = e.Parameters.Cast<Parameter>().Where(p => p.HasValue
        && (p.StorageType == StorageType.ElementId ? document.GetElement(p.AsElementId()) is Level
            : p.StorageType == StorageType.Double && IsLength(p.Definition.GetDataType())))
    .Select(Show).OrderBy(s => s).ToList();
return $"{rows.Count} found, {Math.Max(0, rows.Count - limit)} omitted\n" + string.Join("\n", rows.Take(limit));
