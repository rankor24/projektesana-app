// One column or pad: nearest straight grid across each axis, offset, skew. READ, transactionMode none
long VIEW_ID = 0, INSTANCE_ID = 0;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
var fi = document.GetElement(new ElementId(INSTANCE_ID)) as FamilyInstance;
if (view == null || fi == null) return "ABORT: view or family instance not found";
if (!(fi.Location is LocationPoint lp)) return "ABORT: no location point, read a hand-made dimension";
var grids = new FilteredElementCollector(document, view.Id).OfClass(typeof(Grid)).Cast<Grid>()
    .Where(g => g.Curve is Line).ToList();
string Row(XYZ axis, string centre)
{
    double Lean(Grid g) => Math.Abs(((Line)g.Curve).Direction.DotProduct(axis));
    double Offset(Grid g) => (lp.Point - g.Curve.GetEndPoint(0)).DotProduct(axis) * 304.8;
    var near = grids.Where(g => Lean(g) < 0.001).OrderBy(g => Math.Abs(Offset(g))).FirstOrDefault();
    string hit = near == null ? "no grid crosses this axis"
        : $"grid {near.Id.Value} '{near.Name}' | centre offset {Offset(near):F1} mm"
        + $" | skew {Math.Asin(Lean(near)) * 180 / Math.PI:F5} deg";
    return $"DIR {axis.DotProduct(view.RightDirection):F9} {axis.DotProduct(view.UpDirection):F9} | {centre} | {hit}";
}
return $"{fi.Symbol.FamilyName} {fi.Name} ({fi.Id.Value}), {grids.Count} straight grids in view\n"
    + Row(fi.HandOrientation, "CenterLeftRight") + "\n" + Row(fi.FacingOrientation, "CenterFrontBack");
