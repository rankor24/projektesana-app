// World E/N in metres of the intersection of two named grids in one open document. Run once per model, compare.
// READ, transactionMode none
// INPUTS
string pathEnd = "17.12\\UCAK-AT-EB-00-M3-AR.rvt";   // end of Document.PathName
string gridA = "A";
string gridB = "1";

var hit = document.Application.Documents.Cast<Document>()
    .Where(x => x.PathName.EndsWith(pathEnd, StringComparison.OrdinalIgnoreCase)).ToList();
if (hit.Count != 1) return $"FAIL: {hit.Count} documents end with {pathEnd}";
var d = hit[0];
Line G(string n) => new FilteredElementCollector(d).OfClass(typeof(Grid)).Cast<Grid>()
    .FirstOrDefault(g => g.Name == n)?.Curve as Line;
Line a = G(gridA), b = G(gridB);
if (a == null || b == null) return $"FAIL: grid {gridA} or {gridB} missing or not straight";
double den = a.Direction.X * b.Direction.Y - a.Direction.Y * b.Direction.X;
if (Math.Abs(den) < 1e-9) return "FAIL: grids are parallel";
double t = ((b.Origin.X - a.Origin.X) * b.Direction.Y - (b.Origin.Y - a.Origin.Y) * b.Direction.X) / den;
var q = a.Origin + a.Direction * t;
var L = d.ActiveProjectLocation;
var o = L.GetProjectPosition(XYZ.Zero);
var ex = L.GetProjectPosition(XYZ.BasisX); var ey = L.GetProjectPosition(XYZ.BasisY);
double E = o.EastWest + (ex.EastWest - o.EastWest) * q.X + (ey.EastWest - o.EastWest) * q.Y;
double N = o.NorthSouth + (ex.NorthSouth - o.NorthSouth) * q.X + (ey.NorthSouth - o.NorthSouth) * q.Y;
return $"OK {gridA}/{gridB} E={E * 0.3048:F3} N={N * 0.3048:F3}";
