// Create one wall that is structural or tied to a top level. WRITE, transactionMode auto
// INPUTS
long wallTypeId = 0, levelId = 0, topLevelId = 0;   // topLevelId 0: unconnected
double x1 = 0, y1 = 0, x2 = 5000, y2 = 0;
double heightMm = 3000, baseOffsetMm = 0;
bool structural = true;

double mm = 1 / 304.8;
if (!(document.GetElement(new ElementId(levelId)) is Level level)) return "FAIL: check levelId";
if (!(document.GetElement(new ElementId(wallTypeId)) is WallType)) return "FAIL: check wallTypeId";
double z = level.ProjectElevation;
var top = document.GetElement(new ElementId(topLevelId)) as Level;
if (topLevelId > 0 && !(top?.ProjectElevation > z)) return "FAIL: topLevelId is not above the base";
using var sub = new SubTransaction(document);
sub.Start();
var line = Line.CreateBound(new XYZ(x1 * mm, y1 * mm, z), new XYZ(x2 * mm, y2 * mm, z));
var wall = Wall.Create(
    document, line, new ElementId(wallTypeId), level.Id, heightMm * mm, baseOffsetMm * mm, false, structural);
var topParam = wall.get_Parameter(BuiltInParameter.WALL_HEIGHT_TYPE);
if (topLevelId > 0) topParam.Set(new ElementId(topLevelId));
document.Regenerate();
double h = wall.get_Parameter(BuiltInParameter.WALL_USER_HEIGHT_PARAM).AsDouble() / mm;
bool good = h > 0 && (topLevelId == 0 || topParam.AsElementId().Value == topLevelId);
if (good) sub.Commit();
else sub.RollBack();
return good ? $"OK wall {wall.Id.Value}, height {h:F0}, {wall.StructuralUsage}"
    : "FAIL: no height or wrong top, rolled back";
