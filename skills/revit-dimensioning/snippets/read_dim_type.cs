// Print the parameters of one dimension or spot type as name = value, to compare with kcd-dim-types.md. UNPROVEN.
// READ, transactionMode none
long TYPE_ID = 0;   // from list_dim_types.cs
string FILTER = "";   // part of a parameter name, empty prints all

var t = document.GetElement(new ElementId(TYPE_ID)) as DimensionType;
if (t == null) return "ABORT: not a dimension type";
var rows = t.Parameters.Cast<Parameter>().Where(p => p.HasValue && p.Definition.Name.Contains(FILTER))
    .OrderBy(p => p.Definition.Name)
    .Select(p => p.Definition.Name + " = " + (p.AsValueString() ?? p.AsString() ?? p.AsDouble().ToString()));
return $"{t.Id.Value} | {t.Name} | {t.StyleType}\n" + string.Join("\n", rows);
