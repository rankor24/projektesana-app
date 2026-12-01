// Connect two coincident connectors. Reports any fitting Revit adds.
// WRITE, transactionMode auto
// INPUTS
long elementAId = 0, elementBId = 0;
int connectorA = 0, connectorB = 0;   // from mep_connectors.cs
double maxGapMm = 1;

ConnectorManager Manager(Element e) =>
    e is MEPCurve c ? c.ConnectorManager : (e as FamilyInstance)?.MEPModel?.ConnectorManager;
try
{
    var a = Manager(document.GetElement(new ElementId(elementAId)))?.Lookup(connectorA);
    var b = Manager(document.GetElement(new ElementId(elementBId)))?.Lookup(connectorB);
    if (a == null || b == null) return "FAIL: connector not found, check mep_connectors.cs";
    if (a.IsConnected || b.IsConnected) return "FAIL: a connector is already connected";
    double gap = a.Origin.DistanceTo(b.Origin) * 304.8;
    if (gap > maxGapMm) return $"FAIL: connectors are {gap:F1} mm apart, use run_from_connector.cs";
    using var sub = new SubTransaction(document);
    sub.Start();
    a.ConnectTo(b);
    document.Regenerate();
    var added = a.AllRefs.Cast<Connector>().Where(k => k.Owner is FamilyInstance).Select(k => k.Owner.Id.Value)
        .Where(id => id != elementAId && id != elementBId).ToList();
    bool joined = a.IsConnectedTo(b) || added.Count > 0;
    if (joined) sub.Commit();
    else sub.RollBack();
    return joined ? $"OK connected, fittings added: {added.Count} {string.Join(", ", added)}"
        : "FAIL: not connected, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
