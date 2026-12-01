// Show the fittings one MEP curve type will use. A group with no part prints MISSING.
// READ, transactionMode none
// INPUTS
long curveTypeId = 0;   // from list_mep_types.cs
int limit = 5;          // parts shown per group

var type = document.GetElement(new ElementId(curveTypeId)) as MEPCurveType;
if (type == null) return $"FAIL: {curveTypeId} is not an MEP curve type";
string Part(FamilySymbol s) => s == null ? "MISSING" : $"{s.FamilyName} : {s.Name} ({s.Id.Value})";
if (type is Autodesk.Revit.DB.Electrical.CableTrayType || type is Autodesk.Revit.DB.Electrical.ConduitType)
    return $"{type.Name}: elbow {Part(type.Elbow)} | tee {Part(type.Tee)}"
        + $" | cross {Part(type.Cross)} | transition {Part(type.Transition)}";
var manager = type.RoutingPreferenceManager;
var rows = new List<string> { $"{type.Name}: preferred junction {manager.PreferredJunctionType}" };
foreach (RoutingPreferenceRuleGroupType group in Enum.GetValues(typeof(RoutingPreferenceRuleGroupType)))
{
    if (group == RoutingPreferenceRuleGroupType.Undefined) continue;
    var parts = Enumerable.Range(0, manager.GetNumberOfRules(group))
        .Select(i => document.GetElement(manager.GetRule(group, i).MEPPartId)?.Name).Where(n => n != null).ToList();
    string shown = parts.Count == 0 ? "MISSING" : string.Join(", ", parts.Take(limit));
    rows.Add($"{group}: {shown} | {Math.Max(0, parts.Count - limit)} omitted");
}
return string.Join("\n", rows);
