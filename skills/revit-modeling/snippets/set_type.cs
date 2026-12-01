// Change the type of one element and read the type back.
// WRITE, transactionMode auto
// INPUTS
long elementId = 0;
long newTypeId = 0;   // from get_available_family_types or list_mep_types.cs

var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: no element {elementId}";
var typeId = new ElementId(newTypeId);
if (!e.IsValidType(typeId)) return $"FAIL: type {newTypeId} is not valid for element {elementId}";
string before = document.GetElement(e.GetTypeId())?.Name;
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    e.ChangeTypeId(typeId);
    document.Regenerate();
    bool took = e.GetTypeId() == typeId;
    if (took) sub.Commit();
    else sub.RollBack();
    return took ? $"OK {elementId}: {before} -> {document.GetElement(typeId)?.Name}"
        : "FAIL: the type did not change, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
