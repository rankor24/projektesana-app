// Join a branch to two in-line main segments with one tee. Run break_curve.cs first.
// WRITE, transactionMode auto
// INPUTS
long mainAId = 0, mainBId = 0;   // the two segments of the main
long branchId = 0;

var a = document.GetElement(new ElementId(mainAId)) as MEPCurve;
var b = document.GetElement(new ElementId(mainBId)) as MEPCurve;
var c = document.GetElement(new ElementId(branchId)) as MEPCurve;
if (a == null || b == null || c == null) return "FAIL: all three ids must be MEP curves";
var main = (from p in a.ConnectorManager.UnusedConnectors.Cast<Connector>()
            from q in b.ConnectorManager.UnusedConnectors.Cast<Connector>()
            orderby p.Origin.DistanceTo(q.Origin)
            select (p, q)).FirstOrDefault();
if (main.p == null) return "FAIL: a main segment has no free end";
var branch = c.ConnectorManager.UnusedConnectors.Cast<Connector>()
    .OrderBy(k => k.Origin.DistanceTo(main.p.Origin)).FirstOrDefault();
if (branch == null) return "FAIL: the branch has no free end";
try
{
    using var sub = new SubTransaction(document);
    sub.Start();
    var tee = document.Create.NewTeeFitting(main.p, main.q, branch);
    document.Regenerate();
    if (tee != null) sub.Commit();
    else sub.RollBack();
    return tee == null ? "FAIL: no tee was made, rolled back" : $"OK tee {tee.Id.Value} ({tee.Symbol.Name})";
}
catch (Exception ex) { return "FAIL: " + ex.Message + ". Check mep_fitting_rules.cs"; }
