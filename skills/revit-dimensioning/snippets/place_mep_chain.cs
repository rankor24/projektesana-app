// One chain across MEP runs and grids, references held directly. WRITE, transactionMode auto
long VIEW_ID = 0, DIM_TYPE_ID = 0;
double[] LINE = { 0, 0, 1, 0 };   // point U V mm, direction U V
long[] IDS = { 0, 0 };   // runs and grids, in order
var view = (View)document.GetElement(new ElementId(VIEW_ID));
var type = (DimensionType)document.GetElement(new ElementId(DIM_TYPE_ID));
XYZ right = view.RightDirection, up = view.UpDirection, normal = view.ViewDirection;
XYZ plane = view is ViewPlan ? XYZ.BasisZ * (view.GenLevel.ProjectElevation + 0.02) : view.Origin;
XYZ at = (right * LINE[0] + up * LINE[1]) / 304.8 + normal * plane.DotProduct(normal);
XYZ dir = (right * LINE[2] + up * LINE[3]).Normalize();
var refs = new ReferenceArray();
foreach (long id in IDS)
    refs.Append(new Reference(document.GetElement(new ElementId(id))));
using var sub = new SubTransaction(document);
sub.Start();
var dim = document.Create.NewDimension(view, Line.CreateUnbound(at, dir), refs, type);
document.Regenerate();
var vals = dim.Segments.Cast<DimensionSegment>().Select(s => s.Value ?? -1).DefaultIfEmpty(dim.Value ?? -1).ToList();
bool ok = vals.All(v => v > 0) && dim.OwnerViewId == view.Id && dim.GetTypeId() == type.Id
    && !dim.IsHidden(view) && dim.get_BoundingBox(view) != null;
string mm = string.Join(" ", vals.Select(v => Math.Round(v * 304.8, 1)));
if (!ok) sub.RollBack();
else sub.Commit();
return ok ? $"dim {dim.Id.Value} | {mm} mm" : $"FAILED, rolled back: {mm} mm, check view range";
