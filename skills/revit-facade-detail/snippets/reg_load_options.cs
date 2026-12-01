// Register AppDomain "loadOpt": an IFamilyLoadOptions that overwrites on reload (snippets can't declare classes,
// so borrow Revit's own SteelConnections LoadFamilyOptions: OnFamilyFound -> true). Once per Revit session.
// SETUP, transactionMode none
if (AppDomain.CurrentDomain.GetData("loadOpt") != null) return "loadOpt already set";
var asm = AppDomain.CurrentDomain.GetAssemblies()
  .FirstOrDefault(x => x.GetName().Name == "Autodesk.SteelConnections.ASRvtFamilyMapping");
if (asm == null) return "FAIL: assembly Autodesk.SteelConnections.ASRvtFamilyMapping not loaded";
var tp = asm.GetType("Autodesk.SteelConnections.ASRvtFamilyMapping.LoadFamilyOptions");
var opt = (IFamilyLoadOptions)Activator.CreateInstance(tp);
bool ow; bool ok = opt.OnFamilyFound(true, out ow);
AppDomain.CurrentDomain.SetData("loadOpt", opt);
return "loadOpt set, OnFamilyFound=" + ok;
