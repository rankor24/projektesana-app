// Create one piping or duct system type. The classification is the user's choice, never a guess.
// WRITE, transactionMode auto
// INPUTS
string kind = "pipe";         // "pipe" or "duct"
string name = "";
string classification = "";   // MEPSystemClassification name: DomesticColdWater, Sanitary, SupplyAir, ReturnAir...

if (kind != "pipe" && kind != "duct") return $"FAIL: kind must be pipe or duct, not {kind}";
if (name.Trim().Length == 0) return "FAIL: name is empty";
if (!Enum.TryParse(classification, out MEPSystemClassification group))
    return $"FAIL: unknown classification {classification}";
var cls = kind == "pipe" ? typeof(Autodesk.Revit.DB.Plumbing.PipingSystemType)
    : typeof(Autodesk.Revit.DB.Mechanical.MechanicalSystemType);
if (new FilteredElementCollector(document).OfClass(cls).Any(t => t.Name == name)) return $"FAIL: {name} exists";
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    MEPSystemType made = kind == "pipe"
        ? (MEPSystemType)Autodesk.Revit.DB.Plumbing.PipingSystemType.Create(document, group, name)
        : Autodesk.Revit.DB.Mechanical.MechanicalSystemType.Create(document, group, name);
    document.Regenerate();
    bool good = made.Name == name && made.SystemClassification == group;
    if (good) sub.Commit();
    else sub.RollBack();
    return good ? $"OK {kind} system type {made.Id.Value}" : "FAIL: name or classification did not take, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
