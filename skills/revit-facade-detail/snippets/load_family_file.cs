// Load (or reload with overwrite) a saved .rfa and set its type parameter "Materials" if it has one.
// Use to restore detail families into a model that lost them. WRITE, transactionMode none.
string path = @"C:\Users\B30.PROJECT\Downloads\BD427_families\BD427 - Profila posms.rfa";
long materialId = 6633115;

if (!System.IO.File.Exists(path)) return "FAIL: no file " + path;
var opt = AppDomain.CurrentDomain.GetData("loadOpt") as IFamilyLoadOptions;
if (opt == null) return "FAIL: run reg_load_options.cs first";
var fd = document.Application.OpenDocumentFile(path);
var fam = fd.LoadFamily(document, opt); fd.Close(false);
var rows = new List<string>();
using (var t = new Transaction(document, "MCP family material")) { t.Start();
  foreach (var id in fam.GetFamilySymbolIds()) { var s = document.GetElement(id) as FamilySymbol;
    if (!s.IsActive) s.Activate(); var p = s.LookupParameter("Materials");
    if (p != null && !p.IsReadOnly) p.Set(new ElementId(materialId)); rows.Add(id.Value + " " + s.Name); }
  t.Commit(); }
return "OK " + fam.Name + " | " + string.Join(", ", rows);
