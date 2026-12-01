// Create one text note in one view or sheet.
// WRITE, transactionMode auto
// INPUTS (mm; point is the note's top-left corner in model coordinates, or sheet coordinates on a sheet)
long viewId = 0;
long textTypeId = 0;    // from read_text_types
string text = "";       // "\r" starts a new line
double x = 0, y = 0, z = 0;
double paperWidth = 0;  // wrap width on paper; 0 = no wrap

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var typeId = new ElementId(textTypeId);
double minWidth = TextElement.GetMinimumAllowedWidth(document, typeId) * 304.8;
if (paperWidth > 0 && paperWidth < minWidth) return $"FAIL: paperWidth is below the minimum {minWidth:F1} mm";
using var sub = new SubTransaction(document);
sub.Start();
var at = new XYZ(x, y, z) / 304.8;
var note = paperWidth > 0 ? TextNote.Create(document, v.Id, at, paperWidth / 304.8, text, typeId)
    : TextNote.Create(document, v.Id, at, text, typeId);   // a width of 0 throws
document.Regenerate();
if (note.get_BoundingBox(v) == null)
{
    sub.RollBack();
    return "FAIL: note has no box in the view, rolled back";
}
sub.Commit();
return $"note {note.Id.Value} width {note.Width * 304.8:F1} mm on paper, {note.Text.Trim().Length} chars";
