// Join two MEP curves with one elbow at their nearest free ends.
// WRITE, transactionMode auto
// INPUTS
long curveAId = 0, curveBId = 0;

double ftToMm = 304.8;
var a = document.GetElement(new ElementId(curveAId)) as MEPCurve;
var b = document.GetElement(new ElementId(curveBId)) as MEPCurve;
if (a == null || b == null) return "FAIL: both ids must be pipes, ducts, trays or conduits";
var ends = (from p in a.ConnectorManager.UnusedConnectors.Cast<Connector>()
            from q in b.ConnectorManager.UnusedConnectors.Cast<Connector>()
            orderby p.Origin.DistanceTo(q.Origin)
            select (p, q)).FirstOrDefault();
if (ends.p == null) return "FAIL: one of the curves has no free end";
double gap = ends.p.Origin.DistanceTo(ends.q.Origin) * ftToMm;
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var elbow = document.Create.NewElbowFitting(ends.p, ends.q);
    document.Regenerate();
    if (elbow != null) sub.Commit();
    else sub.RollBack();
    return elbow == null ? "FAIL: no elbow was made, rolled back"
        : $"OK elbow {elbow.Id.Value} ({elbow.Symbol.Name}) between {curveAId} and {curveBId}, gap was {gap:F0} mm";
}
catch (Exception ex) { return "FAIL: " + ex.Message + ". Check mep_fitting_rules.cs"; }
