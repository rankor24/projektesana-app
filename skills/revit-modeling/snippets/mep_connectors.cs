// List connectors of one MEP element: id, position, direction, connected state, domain, size.
// READ, transactionMode none
// INPUTS
long elementId = 0;
int limit = 20;

double ftToMm = 304.8;
var e = document.GetElement(new ElementId(elementId));
var manager = e is MEPCurve curve ? curve.ConnectorManager : (e as FamilyInstance)?.MEPModel?.ConnectorManager;
if (manager == null) return $"FAIL: {elementId} has no connector manager";
string Size(Connector k)
{
    if (k.Domain == Domain.DomainElectrical) return "electrical";
    if (k.Shape == ConnectorProfileType.Round) return $"dia {k.Radius * 2 * ftToMm:F0}";
    if (k.Shape == ConnectorProfileType.Rectangular) return $"{k.Width * ftToMm:F0} x {k.Height * ftToMm:F0}";
    return k.Shape.ToString();
}
string Row(Connector k)
{
    try
    {
        var o = k.Origin * ftToMm;
        var d = k.CoordinateSystem.BasisZ;
        return $"{k.Id} | at ({o.X:F0}, {o.Y:F0}, {o.Z:F0}) | points ({d.X:F2}, {d.Y:F2}, {d.Z:F2})"
            + $" | connected {k.IsConnected} | {k.Domain} | {Size(k)}";
    }
    catch (Exception ex) { return $"{k.Id} | {k.ConnectorType} | not readable: {ex.Message}"; }
}
var all = manager.Connectors.Cast<Connector>().Where(k => k.ConnectorType != ConnectorType.Logical).ToList();
string rows = string.Join("\n", all.Take(limit).Select(Row));
return $"{all.Count} connectors, {Math.Max(0, all.Count - limit)} omitted\n" + rows;
