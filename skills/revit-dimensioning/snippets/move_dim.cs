// Move one dimension line sideways by U V mm, its references stay. Only ids this session made or the user named.
// WRITE, transactionMode auto
long DIM_ID = 0;
double[] MOVE = { 0, 300 };   // shift in view U V mm, across the chain
var dim = (Dimension)document.GetElement(new ElementId(DIM_ID));
var line = (Line)dim.Curve;
var view = dim.View ?? throw new ArgumentException("DIM_ID has no owner view");
XYZ shift = (view.RightDirection * MOVE[0] + view.UpDirection * MOVE[1]) / 304.8;
XYZ across = view.ViewDirection.CrossProduct(line.Direction);
string Vals() => string.Join(" ", dim.Segments.Cast<DimensionSegment>().Select(s => s.Value ?? -1)
    .DefaultIfEmpty(dim.Value ?? -1).Select(v => Math.Round(v * 304.8, 1)));
string before = Vals();
using var sub = new SubTransaction(document);
sub.Start();
ElementTransformUtils.MoveElement(document, dim.Id, shift);
document.Regenerate();
double moved = (((Line)dim.Curve).Origin - line.Origin).DotProduct(across) * 304.8;
string after = Vals();
bool ok = after == before && Math.Abs(moved) > 0.1 && dim.get_BoundingBox(view) != null;
if (!ok) sub.RollBack();
else sub.Commit();
return ok ? $"dim {DIM_ID}: line moved {moved:F1} mm, values {after} mm"
    : $"FAILED, rolled back: moved {moved:F1} mm, values {before} became {after}";
