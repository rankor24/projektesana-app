// Move one viewport so its box is centred on a sheet point.
// WRITE, transactionMode auto
// INPUTS (mm on the sheet)
long viewportId = 0;
double centreX = 0, centreY = 0;

var vp = document.GetElement(new ElementId(viewportId)) as Viewport;
if (vp == null) return $"FAIL: {viewportId} is not a viewport";
vp.SetBoxCenter(new XYZ(centreX, centreY, 0) / 304.8);
var c = vp.GetBoxCenter();
return $"viewport {viewportId} centre now ({c.X * 304.8:F0}, {c.Y * 304.8:F0})";
