// Set both end points of one straight curve element: wall, beam, or a free pipe, duct, tray or conduit.
// WRITE, transactionMode auto
// INPUTS
long elementId = 0;
double x1 = 0, y1 = 0, z1Mm = 0;      // absolute model mm: read the current ends with list_on_level.cs
double x2 = 5000, y2 = 0, z2Mm = 0;

double mm = 1 / 304.8;
var e = document.GetElement(new ElementId(elementId));
var location = e?.Location as LocationCurve;
if (!(location?.Curve is Line old)) return $"FAIL: {elementId} is not a straight curve element";
if (e.Pinned) return $"FAIL: {elementId} is pinned";
bool joined = e is MEPCurve m && m.ConnectorManager.Connectors.Cast<Connector>().Any(k => k.IsConnected);
if (joined) return $"FAIL: {elementId} is connected, this could drag the run";
var start = new XYZ(x1 * mm, y1 * mm, z1Mm * mm);
var end = new XYZ(x2 * mm, y2 * mm, z2Mm * mm);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    location.Curve = Line.CreateBound(start, end);
    document.Regenerate();
    var now = ((LocationCurve)e.Location).Curve;
    double off = (now.GetEndPoint(0).DistanceTo(start) + now.GetEndPoint(1).DistanceTo(end)) / mm;
    if (off <= 1) sub.Commit();
    else sub.RollBack();
    return off <= 1 ? $"OK {elementId} length {old.Length / mm:F0} -> {now.Length / mm:F0}"
        : $"FAIL: ends landed {off:F0} mm off, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
