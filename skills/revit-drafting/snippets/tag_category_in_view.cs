// Tag a category's untagged elements in a view. Not for rooms.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
long tagTypeId = 0;
BuiltInCategory category = BuiltInCategory.OST_Doors;
int skip = 0;
int maxTags = 3; // up to 50
bool leader = false;

var id = new ElementId(viewId);
var v = document.GetElement(id) as View;
var done = new FilteredElementCollector(document, id).OfClass(typeof(IndependentTag)).Cast<IndependentTag>()
    .Where(t => !t.IsMaterialTag && t.Category.BuiltInCategory != BuiltInCategory.OST_KeynoteTags)
    .SelectMany(t => t.GetTaggedLocalElementIds()).ToHashSet();
var todo = new FilteredElementCollector(document, id).OfCategory(category).Where(e => !done.Contains(e.Id)).ToList();
var made = new List<IndependentTag>();
var bad = new List<string>();
foreach (var e in todo.Skip(skip).Take(maxTags))
    try
    {
        var b = e.get_BoundingBox(v) ?? throw new Exception("no box");
        made.Add(IndependentTag.Create(document, new ElementId(tagTypeId), id, new Reference(e), leader,
            TagOrientation.Horizontal, (b.Min + b.Max) / 2));
    }
    catch (Exception ex) { bad.Add($"{e.Id.Value}: {ex.Message}"); }
document.Regenerate();
skip += bad.Count;
var ids = made.Select(t => t.Id.Value + (t.GetTaggedLocalElementIds().Any() ? "" : " did not attach"));
return $"{made.Count} tags: {string.Join(", ", ids)}\n{todo.Skip(skip + made.Count).Count()} left, next skip {skip}\n"
    + $"{bad.Count} failed:\n" + string.Join("\n", bad.Take(10));
