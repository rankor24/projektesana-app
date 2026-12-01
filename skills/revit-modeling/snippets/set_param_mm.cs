// Set one length, offset or size parameter on one element and read it back. WRITE, transactionMode auto
// INPUTS
long elementId = 0;
string paramName = "WALL_BASE_OFFSET";   // BuiltInParameter or display name, from element_params.cs
double valueMm = 0;
bool allowType = false;   // true only if the user accepts changing every instance

double mm = 1 / 304.8;
var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: no element {elementId}";
if (e is ElementType && !allowType) return $"FAIL: {elementId} is a type. Ask first, then set allowType";
var p = Enum.TryParse(paramName, out BuiltInParameter bip) ? e.get_Parameter(bip) : e.LookupParameter(paramName);
if (p == null || p.IsReadOnly || p.StorageType != StorageType.Double)
    return $"FAIL: {paramName} is missing, read-only or not a number";
var spec = p.Definition.GetDataType();
if (!UnitUtils.IsMeasurableSpec(spec) || !UnitUtils.GetValidUnits(spec).Contains(UnitTypeId.Millimeters))
    return $"FAIL: {paramName} is not a length";
double before = p.AsDouble() / mm;
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    p.Set(valueMm * mm);
    document.Regenerate();
    double got = p.AsDouble() / mm;
    bool took = Math.Abs(got - valueMm) <= 0.5;
    if (took) sub.Commit();
    else sub.RollBack();
    return took ? $"OK {elementId} {paramName}: {before:F1} -> {got:F1} mm" : $"FAIL: got {got:F1}, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
