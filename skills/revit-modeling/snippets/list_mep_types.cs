// List MEP curve types and system types with ids. MISSING means that kind cannot be modelled yet.
// READ, transactionMode none
// INPUTS
int limit = 15;   // rows per kind

var kinds = new[] {
    typeof(Autodesk.Revit.DB.Plumbing.PipeType), typeof(Autodesk.Revit.DB.Plumbing.PipingSystemType),
    typeof(Autodesk.Revit.DB.Mechanical.DuctType), typeof(Autodesk.Revit.DB.Mechanical.MechanicalSystemType),
    typeof(Autodesk.Revit.DB.Electrical.CableTrayType), typeof(Autodesk.Revit.DB.Electrical.ConduitType) };
var sb = new System.Text.StringBuilder();
foreach (var kind in kinds)
{
    var found = new FilteredElementCollector(document).OfClass(kind)
        .Cast<ElementType>().OrderBy(t => t.Name).ToList();
    sb.AppendLine($"{kind.Name}: {(found.Count == 0 ? "MISSING" : found.Count.ToString())}");
    foreach (var t in found.Take(limit))
        sb.AppendLine($"  {t.Id.Value} | {t.FamilyName} | {t.Name} {(t as MEPSystemType)?.SystemClassification}");
    if (found.Count > limit) sb.AppendLine($"  {found.Count - limit} omitted");
}
return sb.ToString();
