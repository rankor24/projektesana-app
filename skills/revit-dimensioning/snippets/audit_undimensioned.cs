// List elements of one category in one view that no dimension in that view references.
// READ, transactionMode none
long VIEW_ID = 0;
var CATEGORY = BuiltInCategory.OST_Doors;
int LIMIT = 50;

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
if (view == null) return "ABORT: view not found";
var dims = new FilteredElementCollector(document).WherePasses(new ElementOwnerViewFilter(view.Id))
    .OfClass(typeof(Dimension)).Cast<Dimension>().ToList();
var done = new HashSet<long>(dims.SelectMany(d => d.References.Cast<Reference>()).Select(r => r.ElementId.Value));
var inView = new FilteredElementCollector(document, view.Id).OfCategory(CATEGORY).WhereElementIsNotElementType()
    .Where(e => !e.IsHidden(view)).ToList();
var open = inView.Where(e => !done.Contains(e.Id.Value)).OrderBy(e => e.Id.Value).ToList();
var rows = open.Take(LIMIT).Select(e => $"{e.Id.Value} | {e.Name}");
return $"{view.Name}: {inView.Count} in view, {dims.Count} dimensions, {open.Count} undimensioned, "
    + $"{Math.Max(0, open.Count - LIMIT)} omitted\n" + string.Join("\n", rows);
