// Point one level parameter of one element at another level and report how far the element moved in Z.
// WRITE, transactionMode auto
// INPUTS
long elementId = 0;
string paramName = "WALL_BASE_CONSTRAINT";   // BuiltInParameter name, from element_params.cs
long levelId = 0;                            // from list_levels.cs

double ftToMm = 304.8;
var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: no element {elementId}";
if (!(document.GetElement(new ElementId(levelId)) is Level)) return $"FAIL: {levelId} is not a level";
var p = Enum.TryParse(paramName, out BuiltInParameter bip) ? e.get_Parameter(bip) : e.LookupParameter(paramName);
if (p == null || p.IsReadOnly || p.StorageType != StorageType.ElementId)
    return $"FAIL: {paramName} is missing, read-only or not a reference";
double before = e.get_BoundingBox(null)?.Min.Z ?? 0;
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    p.Set(new ElementId(levelId));
    document.Regenerate();
    bool took = p.AsElementId().Value == levelId;
    double after = e.get_BoundingBox(null)?.Min.Z ?? 0;
    if (took) sub.Commit();
    else sub.RollBack();
    return took ? $"OK {elementId} {paramName} = {levelId}, box bottom moved {(after - before) * ftToMm:F0} mm"
        : $"FAIL: {paramName} did not take the level, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
