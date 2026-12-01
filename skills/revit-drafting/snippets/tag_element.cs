// Place one tag on one local element with the head at a given point. Not for rooms.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates)
long viewId = 0;
long elementId = 0;
long tagTypeId = 0; // from get_available_family_types, e.g. OST_DoorTags
double x = 0, y = 0, z = 0;
bool leader = false;

var e = document.GetElement(new ElementId(elementId));
if (e == null) return $"FAIL: element {elementId} not found";
using var sub = new SubTransaction(document);
sub.Start();
var tag = IndependentTag.Create(document, new ElementId(tagTypeId), new ElementId(viewId), new Reference(e), leader,
    TagOrientation.Horizontal, new XYZ(x, y, z) / 304.8);
document.Regenerate();
if (!tag.GetTaggedLocalElementIds().Contains(e.Id))
{
    sub.RollBack();
    return $"FAIL: tag did not attach to {elementId}, rolled back";
}
sub.Commit();
return $"tag {tag.Id.Value} on {elementId} text '{tag.TagText}'";
