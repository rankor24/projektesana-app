// Copy explicit detail or annotation elements to another view. Refuses any id the source view does not own.
// WRITE, transactionMode auto
// INPUTS (offset in mm)
long sourceViewId = 0;
long targetViewId = 0;
long[] elementIds = { };
double dx = 0, dy = 0, dz = 0;

var source = document.GetElement(new ElementId(sourceViewId)) as View;
var target = document.GetElement(new ElementId(targetViewId)) as View;
if (source == null || target == null) return "FAIL: source or target is not a view";
var ids = elementIds.Select(i => new ElementId(i)).ToList();
var foreign = ids.Where(i => !source.Id.Equals(document.GetElement(i)?.OwnerViewId)).Select(i => i.Value).ToList();
if (foreign.Count > 0)
    return $"ABORT: {foreign.Count} ids not owned by view {sourceViewId}, {Math.Max(0, foreign.Count - 20)} omitted: "
        + string.Join(", ", foreign.Take(20));
var move = Transform.CreateTranslation(new XYZ(dx, dy, dz) / 304.8);
var copied = ElementTransformUtils.CopyElements(source, ids, target, move, new CopyPasteOptions());
var kinds = copied.GroupBy(i => document.GetElement(i).Category?.Name).Select(g => $"{g.Count()} {g.Key}");
return $"{copied.Count} of {ids.Count} copied to {targetViewId} ({string.Join(", ", kinds)}): "
    + string.Join(", ", copied.Select(i => i.Value));
