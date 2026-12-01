// Place one isolated footing as StructuralType.Footing. create_point_based_element places it non-structural.
// WRITE, transactionMode auto
// INPUTS
long symbolId = 0;   // from get_available_family_types, OST_StructuralFoundation
long levelId = 0;    // from list_levels.cs
double x = 0, y = 0, offsetMm = 0;

double mm = 1 / 304.8;
var level = document.GetElement(new ElementId(levelId)) as Level;
var symbol = document.GetElement(new ElementId(symbolId)) as FamilySymbol;
if (level == null) return $"FAIL: {levelId} is not a level";
if (symbol?.Category?.BuiltInCategory != BuiltInCategory.OST_StructuralFoundation)
    return $"FAIL: {symbolId} is not a foundation type";
var point = new XYZ(x * mm, y * mm, level.ProjectElevation + offsetMm * mm);
var kind = Autodesk.Revit.DB.Structure.StructuralType.Footing;
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    if (!symbol.IsActive) symbol.Activate();
    document.Regenerate();
    var footing = document.Create.NewFamilyInstance(point, symbol, level, kind);
    document.Regenerate();
    var at = (footing.Location as LocationPoint)?.Point;
    bool placed = at != null && at.DistanceTo(point) < mm;
    if (placed) sub.Commit();
    else sub.RollBack();
    return placed ? $"OK footing {footing.Id.Value}, Z {at.Z / mm:F0}, {footing.StructuralType}"
        : $"FAIL: footing landed at Z {at?.Z / mm:F0}, not the requested point, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
