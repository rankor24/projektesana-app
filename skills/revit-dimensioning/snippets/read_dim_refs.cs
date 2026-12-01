// One dimension's references as strings. READ, transactionMode none
long DIM_ID = 0;
int LIMIT = 40;

var dim = (Dimension)document.GetElement(new ElementId(DIM_ID));
var view = dim.View;
XYZ right = view?.RightDirection, up = view?.UpDirection;
string line = "not a line";
if (view != null && dim.Curve is Line l)
    line = $"line at {l.Origin.DotProduct(right) * 304.8:F1} {l.Origin.DotProduct(up) * 304.8:F1}"
        + $" DIR {l.Direction.DotProduct(right):F9} {l.Direction.DotProduct(up):F9}";
var vals = dim.Segments.Cast<DimensionSegment>().Select(s => s.Value ?? -1).DefaultIfEmpty(dim.Value ?? -1);
string shape = dim is SpotDimension ? "spot" : dim.DimensionShape.ToString();
string shown = shape == "Linear" ? string.Join(" ", vals.Select(v => Math.Round(v * 304.8, 1))) + " mm" : shape;
string Row(Reference r)
{
    var e = document.GetElement(r.ElementId);
    string family = e is FamilyInstance fi ? $"{fi.GetReferenceType(r)} '{fi.GetReferenceName(r)}'" : "";
    string link = r.LinkedElementId.Value > 0 ? $"linked {r.LinkedElementId.Value} " : "";
    return $"{r.ElementId.Value} | {e?.Category?.Name} | {link}{r.ElementReferenceType} {family}"
        + $" | {r.ConvertToStableRepresentation(document)}";
}
var refs = dim.References.Cast<Reference>().ToList();
return $"{dim.DimensionType.Name} | {line} | {shown}\n"
    + $"{refs.Count} refs, {Math.Max(0, refs.Count - LIMIT)} omitted\n"
    + string.Join("\n", refs.Take(LIMIT).Select(Row));
