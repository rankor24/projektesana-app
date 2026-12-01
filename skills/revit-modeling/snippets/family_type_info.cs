// Show one loadable type: family, category, placement type, active. Placement decides tool or snippet.
// READ, transactionMode none
// INPUTS
long typeId = 0;   // from get_available_family_types

var symbol = document.GetElement(new ElementId(typeId)) as FamilySymbol;
if (symbol == null) return $"FAIL: {typeId} is not a loadable family type";
var family = symbol.Family;
return $"{symbol.Id.Value} | {family.Name} : {symbol.Name} | {symbol.Category?.Name}"
    + $" | placement {family.FamilyPlacementType} | active {symbol.IsActive}"
    + $" | structural material {family.StructuralMaterialType}";
