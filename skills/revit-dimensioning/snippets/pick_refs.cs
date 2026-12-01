// One chain's picks to strings. READ, transactionMode none
long VIEW_ID = 0;
double[] DIR = { 1, 0 };   // U V as printed
var PICKS = new (long id, string how)[] { (0, "datum"), (0, "+") };   // in order

var view = (View)document.GetElement(new ElementId(VIEW_ID));
XYZ dir = (view.RightDirection * DIR[0] + view.UpDirection * DIR[1]).Normalize();
Reference Face(Element e, XYZ d) => e.get_Geometry(new Options { ComputeReferences = true }).OfType<Solid>()
    .SelectMany(s => s.Faces.OfType<PlanarFace>())
    .Where(f => f.Reference != null && f.FaceNormal.DotProduct(d) > 0.99999999)
    .OrderByDescending(f => f.Origin.DotProduct(d)).FirstOrDefault()?.Reference;
Reference Pick(Element e, string how)
{
    if (e is Level lv) return lv.GetPlaneReference();
    if (e is ReferencePlane rp) return rp.GetReference();
    if (how == "datum") return new Reference(e);
    if (how == "+" || how == "-") return Face(e, how == "+" ? dir : -dir);
    if (how.StartsWith("core:"))
        return Reference.ParseFromStableRepresentation(document, $"{e.UniqueId}:-9999:{how.Substring(5)}");
    var fi = e as FamilyInstance;
    if (Enum.TryParse(how, out FamilyInstanceReferenceType t)) return fi?.GetReferences(t)?.FirstOrDefault();
    return fi?.GetReferenceByName(how);
}
string Text(Reference r) => r?.ConvertToStableRepresentation(document) ?? "NO REFERENCE";
return string.Join("\n", PICKS.Select(p =>
    $"{p.id} | {p.how} | {Text(Pick(document.GetElement(new ElementId(p.id)), p.how))}"));
