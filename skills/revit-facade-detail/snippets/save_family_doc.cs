// Save a family doc held in AppDomain (docKey) to the family folder, load it with overwrite, close it, and set
// its types' Materials. Also use after editing a project family via document.EditFamily (store it under a key).
// WRITE, transactionMode none.
string docKey = "famRun";
string fileName = "BD427 - Profila posms";
string dir = @"C:\Users\B30.PROJECT\Downloads\BD427_families\";
long materialId = 6633115;

var fd = AppDomain.CurrentDomain.GetData(docKey) as Document;
if (fd == null || !fd.IsValidObject) return "FAIL: no open doc under " + docKey;
var so = new SaveAsOptions(); so.OverwriteExistingFile = true; fd.SaveAs(dir + fileName + ".rfa", so);
var fam = fd.LoadFamily(document, AppDomain.CurrentDomain.GetData("loadOpt") as IFamilyLoadOptions);
fd.Close(false); AppDomain.CurrentDomain.SetData(docKey, null);
using (var t = new Transaction(document, "MCP family material")) { t.Start();
  foreach (var id in fam.GetFamilySymbolIds()) { var s = document.GetElement(id) as FamilySymbol;
    if (!s.IsActive) s.Activate(); s.LookupParameter("Materials")?.Set(new ElementId(materialId)); }
  t.Commit(); }
return "OK " + fam.Name + " types " + string.Join(",", fam.GetFamilySymbolIds().Select(i => i.Value));
