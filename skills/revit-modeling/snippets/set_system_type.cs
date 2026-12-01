// Change one pipe or duct's system type. Stops on a connected run unless allowed. WRITE, transactionMode auto
// INPUTS
long curveId = 0;
long systemTypeId = 0;
bool allowSystemWide = false;   // true only if the user accepts changing every member

var curve = document.GetElement(new ElementId(curveId)) as MEPCurve;
var pipe = curve as Autodesk.Revit.DB.Plumbing.Pipe;
var duct = curve as Autodesk.Revit.DB.Mechanical.Duct;
if (pipe == null && duct == null) return $"FAIL: {curveId} is not a pipe or duct";
int members = (curve.MEPSystem as Autodesk.Revit.DB.Plumbing.PipingSystem)?.PipingNetwork.Size
    ?? (curve.MEPSystem as Autodesk.Revit.DB.Mechanical.MechanicalSystem)?.DuctNetwork.Size ?? 0;
bool connected = curve.ConnectorManager.Connectors.Cast<Connector>().Any(k => k.IsConnected);
if ((connected || members > 1) && !allowSystemWide)
    return $"FAIL: {curveId} is connected, {members} system members. Ask first, then set allowSystemWide";
var id = new ElementId(systemTypeId);
using var sub = new SubTransaction(document);
sub.Start();
if (pipe != null) pipe.SetSystemType(id);
else duct.SetSystemType(id);
document.Regenerate();
var read = curve.get_Parameter(pipe != null ? BuiltInParameter.RBS_PIPING_SYSTEM_TYPE_PARAM
    : BuiltInParameter.RBS_DUCT_SYSTEM_TYPE_PARAM);
bool took = read.AsElementId() == id;
if (took) sub.Commit();
else sub.RollBack();
return took ? $"OK {curveId} changed, {members} members before" : "FAIL: type did not change, rolled back";
