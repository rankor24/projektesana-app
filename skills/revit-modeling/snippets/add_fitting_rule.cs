// Add one fitting as the first rule of one routing group on a pipe or duct type. WRITE, transactionMode auto
// INPUTS
long curveTypeId = 0;       // PipeType or DuctType, from list_mep_types.cs
long fittingSymbolId = 0;   // from get_available_family_types, OST_PipeFitting or OST_DuctFitting
string groupName = "Elbows";   // Elbows, Junctions, Crosses, Transitions or Unions

var type = document.GetElement(new ElementId(curveTypeId)) as MEPCurveType;
var manager = type?.RoutingPreferenceManager;
if (manager == null) return $"FAIL: {curveTypeId} has no routing preferences";
var fitting = document.GetElement(new ElementId(fittingSymbolId)) as FamilySymbol;
if (fitting == null) return $"FAIL: {fittingSymbolId} is not a family type";
if (!Enum.TryParse(groupName, out RoutingPreferenceRuleGroupType group)) return $"FAIL: unknown group {groupName}";
int before = manager.GetNumberOfRules(group);
var parts = Enumerable.Range(0, before).Select(i => manager.GetRule(group, i).MEPPartId);
if (parts.Any(id => id == fitting.Id)) return $"FAIL: {fitting.Name} is already in {group}";
try
{
    var rule = new RoutingPreferenceRule(fitting.Id, "Added through MCP");
    if (before == 0) manager.AddRule(group, rule);
    else manager.AddRule(group, rule, 0);
    return $"OK {type.Name} {group}: {before} -> {manager.GetNumberOfRules(group)} rules, first is {fitting.Name}";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
