// Create one strip foundation under one wall.
// WRITE, transactionMode auto
// INPUTS
long foundationTypeId = 0;   // a WallFoundationType, from list_wall_foundation_types.cs
long wallId = 0;

if (!(document.GetElement(new ElementId(wallId)) is Wall)) return $"FAIL: {wallId} is not a wall";
if (!(document.GetElement(new ElementId(foundationTypeId)) is WallFoundationType))
    return $"FAIL: {foundationTypeId} is not a wall foundation type";
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var strip = WallFoundation.Create(document, new ElementId(foundationTypeId), new ElementId(wallId));
    document.Regenerate();
    bool solid = strip.get_BoundingBox(null) != null;
    if (solid) sub.Commit();
    else sub.RollBack();
    return solid ? $"OK strip foundation {strip.Id.Value}" : "FAIL: foundation has no geometry, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
