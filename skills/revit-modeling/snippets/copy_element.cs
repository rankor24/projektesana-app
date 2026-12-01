// Copy one element by a vector. The copy keeps the source level. ABORT if a same-type element is at the target.
// WRITE, transactionMode auto
// INPUTS
long elementId = 0;
double dxMm = 0, dyMm = 0, dzMm = 0;

double mm = 1 / 304.8;
var e = document.GetElement(new ElementId(elementId));
var box = e?.get_BoundingBox(null);
if (box == null || e.Category == null) return $"FAIL: {elementId} is missing, or has no box or category";
if (dxMm == 0 && dyMm == 0 && dzMm == 0) return "FAIL: a zero vector would stack the copy on the source";
var vector = new XYZ(dxMm * mm, dyMm * mm, dzMm * mm);
var target = new Outline(box.Min + vector, box.Max + vector);
var near = new FilteredElementCollector(document).OfCategoryId(e.Category.Id).WhereElementIsNotElementType()
    .WherePasses(new BoundingBoxIntersectsFilter(target)).ToList();
var twin = near.FirstOrDefault(x => x.Id != e.Id && x.GetTypeId() == e.GetTypeId()
    && x.get_BoundingBox(null)?.Min.DistanceTo(target.MinimumPoint) < 10 * mm);
if (twin != null) return $"ABORT: {twin.Id.Value} of the same type already sits at the target";
try
{
    var copies = ElementTransformUtils.CopyElement(document, e.Id, vector);
    return $"OK copied {elementId} to: {string.Join(", ", copies.Select(id => id.Value))}";
}
catch (Exception ex) { return "FAIL: " + ex.Message; }
