// Rename one level or grid. A plan view of a renamed level keeps its old name.
// WRITE, transactionMode auto
// INPUTS
long elementId = 0;
string newName = "";

var e = document.GetElement(new ElementId(elementId));
if (!(e is Level) && !(e is Grid)) return $"FAIL: {elementId} is not a level or grid";
if (newName.Trim().Length == 0) return "FAIL: newName is empty";
string before = e.Name;
try
{
    e.Name = newName;
    return $"OK {elementId}: {before} -> {e.Name}";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
