# Recipe: split one MEP model into discipline 3D views

Use when one model (e.g. heating/ventilation/cooling combined) must show as separate 3D views — ventilation vs piping, supply vs drainage — for viewing or per-view IFC export.

## Principle

- **Network categories** split cleanly: hide pipe categories in the duct view, duct categories in the pipe view.
- **Equipment shares one category** (Mechanical Equipment, Generic Models). Split it with two `ParameterFilterElement`s on **family name** (`ALL_MODEL_FAMILY_NAME`), each view hiding the other side's filter. New instances of an existing family land in the right view automatically.
- A family matching neither filter shows in both views — report those families so the user assigns them.

## Before writing

1. Check the views exist (reuse by name) and list what each currently shows.
2. Group equipment by family name with connector types (duct vs pipe). Units with both (fan coils, AHUs with coils) are a judgement call — state which side you put them on.
3. Agree the family-name rules with the user. They are project data — never reuse another project's list.

## Code (active document; fill the inputs)

```csharp
// INPUTS
long viewAId = 0, viewBId = 0;                 // e.g. "-V" (ducts) and "-K" (pipes) 3D views
string filterAName = "EQ_A", filterBName = "EQ_B";
var rulesA = new[]{ ("contains","FamilyA"), ("begins","PN") };   // equipment that belongs to view A
var rulesB = new[]{ ("contains","FamilyB"), ("equals","Chiller X") };

var sb = new System.Text.StringBuilder();
var vA = document.GetElement(new ElementId(viewAId)) as View;
var vB = document.GetElement(new ElementId(viewBId)) as View;
var famP = new ElementId(BuiltInParameter.ALL_MODEL_FAMILY_NAME);
var cats = new List<ElementId>{ new ElementId(BuiltInCategory.OST_MechanicalEquipment), new ElementId(BuiltInCategory.OST_GenericModel) };

ElementFilter Rule((string op, string v) r) => new ElementParameterFilter(
    r.op == "begins" ? ParameterFilterRuleFactory.CreateBeginsWithRule(famP, r.v)
  : r.op == "equals" ? ParameterFilterRuleFactory.CreateEqualsRule(famP, r.v)
  :                    ParameterFilterRuleFactory.CreateContainsRule(famP, r.v));
ElementFilter Or((string,string)[] rs) => rs.Length == 1 ? Rule(rs[0]) : new LogicalOrFilter(rs.Select(Rule).ToList());
ParameterFilterElement Make(string name, ElementFilter f)
{
  var ex = new FilteredElementCollector(document).OfClass(typeof(ParameterFilterElement)).Cast<ParameterFilterElement>().FirstOrDefault(x => x.Name == name);
  if (ex != null) { ex.SetCategories(cats); ex.SetElementFilter(f); return ex; }
  return ParameterFilterElement.Create(document, name, cats, f);
}
var fA = Make(filterAName, Or(rulesA));
var fB = Make(filterBName, Or(rulesB));

var pipeCats = new[]{BuiltInCategory.OST_PipeCurves,BuiltInCategory.OST_PipeFitting,BuiltInCategory.OST_PipeAccessory,BuiltInCategory.OST_FlexPipeCurves,BuiltInCategory.OST_PipeInsulations,BuiltInCategory.OST_PipingSystem};
var ductCats = new[]{BuiltInCategory.OST_DuctCurves,BuiltInCategory.OST_DuctFitting,BuiltInCategory.OST_DuctAccessory,BuiltInCategory.OST_DuctTerminal,BuiltInCategory.OST_FlexDuctCurves,BuiltInCategory.OST_DuctInsulations,BuiltInCategory.OST_DuctLinings,BuiltInCategory.OST_DuctSystem};

void Setup(View v, BuiltInCategory[] hide, BuiltInCategory[] show, ParameterFilterElement hideF, ParameterFilterElement showF)
{
  foreach (var c in hide) { var id = new ElementId(c); try { if (v.CanCategoryBeHidden(id)) v.SetCategoryHidden(id, true); } catch (Exception e) { sb.AppendLine($"{v.Name} hide {c}: {e.Message}"); } }
  foreach (var c in show) { var id = new ElementId(c); try { if (v.CanCategoryBeHidden(id)) v.SetCategoryHidden(id, false); } catch {} }
  if (!v.GetFilters().Contains(hideF.Id)) v.AddFilter(hideF.Id);
  v.SetFilterVisibility(hideF.Id, false);
  if (v.GetFilters().Contains(showF.Id)) v.RemoveFilter(showF.Id);
}
Setup(vA, pipeCats, ductCats, fB, fA);   // view A = ducts, hides B equipment
Setup(vB, ductCats, pipeCats, fA, fB);   // view B = pipes, hides A equipment
document.Regenerate();

// Count what each view really shows: the view collector ignores filters, so subtract filter matches
string Count(View v)
{
  var els = new FilteredElementCollector(document, v.Id).WhereElementIsNotElementType().ToElements().Where(e => e.Category != null).ToList();
  var hidden = new HashSet<ElementId>();
  foreach (var fid in v.GetFilters()) if (!v.GetFilterVisibility(fid))
  {
    var pfe = (ParameterFilterElement)document.GetElement(fid);
    foreach (var id in new FilteredElementCollector(document, v.Id).WherePasses(new ElementMulticategoryFilter(pfe.GetCategories())).WherePasses(pfe.GetElementFilter()).ToElementIds()) hidden.Add(id);
  }
  return string.Join(", ", els.Where(e => !hidden.Contains(e.Id)).GroupBy(e => e.Category.Name).OrderByDescending(g => g.Count()).Select(g => $"{g.Key}:{g.Count()}"));
}
sb.AppendLine($"filters A:{fA.Id.Value} B:{fB.Id.Value}");
sb.AppendLine($"{vA.Name} → {Count(vA)}");
sb.AppendLine($"{vB.Name} → {Count(vB)}");
return sb.ToString();
```

Report: per-view category counts, the two filter IDs, families that matched neither rule, and the judgement calls. Undo = Ctrl+Z in Revit.
