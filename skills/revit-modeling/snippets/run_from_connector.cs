// Draw one pipe or duct from a free connector to a point. Size and system come from it.
// WRITE, transactionMode auto
// INPUTS
long ownerId = 0, levelId = 0, curveTypeId = 0;   // curveTypeId: PipeType or DuctType
int connectorId = 0;   // from mep_connectors.cs
double x = 0, y = 0, zMm = 3000;   // end point along the connector, Z above the level

double mm = 1 / 304.8;
var owner = document.GetElement(new ElementId(ownerId));
var manager = owner is MEPCurve c ? c.ConnectorManager : (owner as FamilyInstance)?.MEPModel?.ConnectorManager;
var level = document.GetElement(new ElementId(levelId)) as Level;
if (manager == null || level == null) return "FAIL: check ownerId and levelId";
var from = manager.Lookup(connectorId);
if (from == null || from.IsConnected) return "FAIL: connector is unknown or connected";
var typeId = new ElementId(curveTypeId);
bool isPipe = document.GetElement(typeId) is Autodesk.Revit.DB.Plumbing.PipeType;
var end = new XYZ(x * mm, y * mm, level.ProjectElevation + zMm * mm);
using var sub = new SubTransaction(document);
sub.Start();
MEPCurve run = isPipe ? (MEPCurve)Autodesk.Revit.DB.Plumbing.Pipe.Create(document, typeId, level.Id, from, end)
    : Autodesk.Revit.DB.Mechanical.Duct.Create(document, typeId, level.Id, from, end);
document.Regenerate();
bool joined = from.IsConnected;
if (joined) sub.Commit();
else sub.RollBack();
return joined ? $"OK run {run.Id.Value}, system {run.MEPSystem?.Name}" : "FAIL: run did not connect, rolled back";
