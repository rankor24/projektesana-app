// Create (or find) a wall sweep type that uses a loaded profile family; set material and Cut by Inserts.
// WRITE, transactionMode none. Duplicates the first existing Wall Sweep type.
string typeName = "BD427 - Cokols"; string profileFamily = "BD427 P - Cokols";
long materialId = 6633115;   // the model's own facade material
bool cutByInserts = true;    // doors and windows cut the band

var types = new FilteredElementCollector(document).OfCategory(BuiltInCategory.OST_Cornices).WhereElementIsElementType();
var ex = types.FirstOrDefault(e => e.Name == typeName);
if (ex != null) return "OK exists " + ex.Id.Value;
var fam = new FilteredElementCollector(document).OfClass(typeof(Family)).Cast<Family>()
  .First(f => f.Name == profileFamily);
long id;
using (var t = new Transaction(document, "MCP sweep type")) { t.Start();
  var nt = (types.First() as ElementType).Duplicate(typeName);
  nt.get_Parameter(BuiltInParameter.WALL_SWEEP_PROFILE_PARAM).Set(fam.GetFamilySymbolIds().First());
  nt.get_Parameter(BuiltInParameter.MATERIAL_ID_PARAM).Set(new ElementId(materialId));
  nt.get_Parameter(BuiltInParameter.WALL_SWEEP_CUT_BY_INSERTS_PARAM).Set(cutByInserts ? 1 : 0);
  id = nt.Id.Value; t.Commit(); }
return "OK " + typeName + " " + id;
