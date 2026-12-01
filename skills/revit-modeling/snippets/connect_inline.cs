// Join two in-line MEP curves: union if sizes match, else transition.
// WRITE, transactionMode auto
// INPUTS
long curveAId = 0, curveBId = 0;

var a = document.GetElement(new ElementId(curveAId)) as MEPCurve;
var b = document.GetElement(new ElementId(curveBId)) as MEPCurve;
if (a == null || b == null) return "FAIL: ids must be MEP curves";
var (endA, endB) = (from p in a.ConnectorManager.UnusedConnectors.Cast<Connector>()
    from q in b.ConnectorManager.UnusedConnectors.Cast<Connector>()
    orderby p.Origin.DistanceTo(q.Origin)
    select (p, q)).FirstOrDefault();
if (endA == null) return "FAIL: a curve has no free end";
string Size(Connector k) => k.Shape == ConnectorProfileType.Round ? $"{k.Radius:F4}"
    : k.Shape == ConnectorProfileType.Rectangular ? $"{k.Width:F4} {k.Height:F4}"
    : k.Owner.get_Parameter(BuiltInParameter.RBS_CALCULATED_SIZE)?.AsString();
bool same = Size(endA) == Size(endB);
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var fitting = same ? document.Create.NewUnionFitting(endA, endB) : document.Create.NewTransitionFitting(endA, endB);
    document.Regenerate();
    bool joined = endA.IsConnected && endB.IsConnected;   // a union can return null
    if (joined) sub.Commit();
    else sub.RollBack();
    return joined ? $"OK {(same ? "union" : "transition")} {fitting?.Id.Value}"
        : "FAIL: ends not connected, rolled back";
}
catch (Exception ex) { return "FAIL: " + ex.Message + ". Check mep_fitting_rules.cs"; }
