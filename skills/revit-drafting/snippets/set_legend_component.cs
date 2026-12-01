// Point one existing legend component at another element type.
// WRITE, transactionMode auto
// INPUTS
long componentId = 0; // from read_view_category, OST_LegendComponents
long typeId = 0;      // door, window, wall or other type to show

var e = document.GetElement(new ElementId(componentId));
var p = e?.get_Parameter(BuiltInParameter.LEGEND_COMPONENT);
if (p == null) return $"FAIL: {componentId} is not a legend component";
if (p.IsReadOnly) return "FAIL: Component Type is read-only here";
bool ok = p.Set(new ElementId(typeId));
document.Regenerate();
var now = p.AsElementId();
if (!ok || now.Value != typeId)
    return $"FAIL: {componentId} refused {typeId}, still shows {document.GetElement(now)?.Name} ({now.Value})";
return $"{componentId} now shows {document.GetElement(now)?.Name} ({now.Value})";
