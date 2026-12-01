// Move the text of one dimension segment by U V mm, the value and line stay. WRITE, transactionMode auto
long DIM_ID = 0;
int SEGMENT = 0;              // 0-based, in the order verify_dims.cs prints, ignored on a single segment
double[] MOVE = { 0, 200 };   // shift in view U V mm
var dim = (Dimension)document.GetElement(new ElementId(DIM_ID));
var view = dim.View ?? throw new ArgumentException("DIM_ID has no owner view");
XYZ shift = (view.RightDirection * MOVE[0] + view.UpDirection * MOVE[1]) / 304.8;
var seg = dim.Segments.Size > 0 ? dim.Segments.get_Item(SEGMENT) : null;
bool can = seg?.IsTextPositionAdjustable() ?? dim.IsTextPositionAdjustable();
if (!can) return $"FAILED: text of {DIM_ID} cannot be moved";
if (seg != null) seg.TextPosition += shift;
else dim.TextPosition += shift;
document.Regenerate();
XYZ now = seg?.TextPosition ?? dim.TextPosition;
double u = now.DotProduct(view.RightDirection) * 304.8, v = now.DotProduct(view.UpDirection) * 304.8;
return $"dim {DIM_ID}: text at U {u:F1} V {v:F1} mm";
