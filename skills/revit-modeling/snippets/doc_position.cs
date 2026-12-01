// Shared position, base points and levels of one open document, picked by the end of its path.
// READ, transactionMode none
// INPUTS
string pathEnd = "17.12\\UCAK-AT-EB-00-M3-AR.rvt";   // end of Document.PathName, never the Title

double mm = 304.8;
var hit = document.Application.Documents.Cast<Document>()
    .Where(x => x.PathName.EndsWith(pathEnd, StringComparison.OrdinalIgnoreCase)).ToList();
if (hit.Count != 1) return $"FAIL: {hit.Count} documents end with {pathEnd}";
var d = hit[0];
var p = d.ActiveProjectLocation.GetProjectPosition(XYZ.Zero);
var b = BasePoint.GetProjectBasePoint(d).Position;
var lv = new FilteredElementCollector(d).OfClass(typeof(Level)).Cast<Level>().OrderBy(l => l.Elevation)
    .Select(l => $"{l.Name}={l.Elevation * mm:F0}");
return $"OK {d.PathName}\nE={p.EastWest * mm:F0} N={p.NorthSouth * mm:F0} Z={p.Elevation * mm:F0} "
    + $"rot={p.Angle * 180 / Math.PI:F4}\nPBP=({b.X * mm:F0},{b.Y * mm:F0},{b.Z * mm:F0})\n" + string.Join("; ", lv);
