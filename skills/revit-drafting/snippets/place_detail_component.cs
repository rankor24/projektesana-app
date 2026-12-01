// Place one detail component in one view: at a point, or along a line for a line-based family.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates; points are projected onto the view plane)
long viewId = 0;
long symbolId = 0; // from get_available_family_types, OST_DetailComponents
double[] start = { 0, 0, 0 };
double[] end = null; // set for a line-based family

var v = document.GetElement(new ElementId(viewId)) as View;
var symbol = document.GetElement(new ElementId(symbolId)) as FamilySymbol;
if (v == null || symbol == null) return "FAIL: view or family type not found";
XYZ n = v.ViewDirection, onPlane = v is ViewPlan ? new XYZ(0, 0, v.GenLevel.ProjectElevation) : v.Origin;
XYZ Flat(XYZ q) => q - n * n.DotProduct(q - onPlane);
XYZ Pt(double[] p) => Flat(new XYZ(p[0], p[1], p[2]) / 304.8);
if (!symbol.IsActive) symbol.Activate();
using var sub = new SubTransaction(document);
sub.Start();
var fi = end == null
    ? document.Create.NewFamilyInstance(Pt(start), symbol, v)
    : document.Create.NewFamilyInstance(Line.CreateBound(Pt(start), Pt(end)), symbol, v);
document.Regenerate();
if (fi.get_BoundingBox(v) == null)
{
    sub.RollBack();
    return "FAIL: component has no box in the view, rolled back";
}
sub.Commit();
return $"component {fi.Id.Value} {symbol.FamilyName} : {symbol.Name} in {viewId}";
