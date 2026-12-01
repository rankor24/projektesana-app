// List the typed and named references of one family instance and its axes in view U V, to choose picks.
// READ, transactionMode none
long VIEW_ID = 0, INSTANCE_ID = 0;
int LIMIT = 30;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
var fi = document.GetElement(new ElementId(INSTANCE_ID)) as FamilyInstance;
if (view == null || fi == null) return "ABORT: view or family instance not found";
string InView(XYZ d) => $"{d.DotProduct(view.RightDirection):F9} {d.DotProduct(view.UpDirection):F9}";
var rows = new List<string>();
foreach (FamilyInstanceReferenceType t in Enum.GetValues(typeof(FamilyInstanceReferenceType)))
{
    if (t == FamilyInstanceReferenceType.NotAReference) continue;
    foreach (var r in fi.GetReferences(t) ?? new List<Reference>())
        rows.Add($"{t} | plane '{fi.GetReferenceName(r)}' | {r.ConvertToStableRepresentation(document)}");
}
var head = $"{fi.Symbol.FamilyName} {fi.Name} | hand axis {InView(fi.HandOrientation)}"
    + $" | facing axis {InView(fi.FacingOrientation)} | mirrored {fi.Mirrored}";
return $"{head}\n{rows.Count} references, {Math.Max(0, rows.Count - LIMIT)} omitted\n"
    + string.Join("\n", rows.Take(LIMIT));
