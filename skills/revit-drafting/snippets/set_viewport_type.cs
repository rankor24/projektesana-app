// Change one viewport's type. A wrong or zero typeId returns the valid types instead.
// WRITE, transactionMode auto
// INPUTS
long viewportId = 0;
long typeId = 0; // copy from an existing viewport via read_sheet_layout
int maxRows = 40;

var vp = document.GetElement(new ElementId(viewportId)) as Viewport;
if (vp == null) return $"FAIL: {viewportId} is not a viewport";
var valid = vp.GetValidTypes();
var id = new ElementId(typeId);
if (!valid.Contains(id))
    return $"FAIL: {typeId} not valid. {valid.Count} valid types, {Math.Max(0, valid.Count - maxRows)} omitted\n"
        + string.Join("\n", valid.Take(maxRows).Select(t => $"{t.Value} | {document.GetElement(t)?.Name}"));
vp.ChangeTypeId(id);
return $"viewport {viewportId} type now {document.GetElement(vp.GetTypeId())?.Name}";
