// Create one grid line between two plan points with an exact name. create_grid only makes orthogonal sets.
// WRITE, transactionMode auto
// INPUTS
string name = "";
double x1 = 0, y1 = 0, x2 = 0, y2 = 20000;

double mm = 1 / 304.8;
if (name.Trim().Length == 0) return "FAIL: name is empty";
bool taken = new FilteredElementCollector(document).OfClass(typeof(Grid)).Any(g => g.Name == name);
if (taken) return $"FAIL: grid {name} already exists";
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var line = Line.CreateBound(new XYZ(x1 * mm, y1 * mm, 0), new XYZ(x2 * mm, y2 * mm, 0));
    var grid = Grid.Create(document, line);
    grid.Name = name;
    document.Regenerate();
    string got = grid.Name;
    if (got == name) sub.Commit();
    else sub.RollBack();
    return got == name ? $"OK grid {grid.Id.Value} named {got}, length {grid.Curve.Length / mm:F0}"
        : $"FAIL: Revit named it {got}, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
