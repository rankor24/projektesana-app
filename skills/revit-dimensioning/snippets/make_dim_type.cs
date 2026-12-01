// Duplicate a dimension type under a new name and set its text size, font, width factor, italic. UNPROVEN.
// WRITE, transactionMode auto
long SOURCE_TYPE_ID = 0;   // nearest existing type of the same style, from list_dim_types.cs
string NAME = "";
double TEXT_MM = 2.0, WIDTH = 1.0;
string FONT = "Arial";
bool ITALIC = false;

var src = document.GetElement(new ElementId(SOURCE_TYPE_ID)) as DimensionType;
if (src == null || NAME == "") return "ABORT: source type or name missing";
if (new FilteredElementCollector(document).OfClass(typeof(DimensionType)).Cast<Element>().Any(e => e.Name == NAME))
    return "ABORT: a type named " + NAME + " exists";
using var sub = new SubTransaction(document);
sub.Start();
var t = (DimensionType)src.Duplicate(NAME);
var log = new List<string>();
void Put(BuiltInParameter bip, Func<Parameter, bool> set)
{
    var p = t.get_Parameter(bip);
    if (p == null || p.IsReadOnly) log.Add(bip + " missing");
    else log.Add(bip + (set(p) ? " set" : " missing"));
}
Put(BuiltInParameter.TEXT_SIZE, p => p.Set(TEXT_MM / 304.8));
Put(BuiltInParameter.TEXT_FONT, p => p.Set(FONT));
Put(BuiltInParameter.TEXT_WIDTH_SCALE, p => p.Set(WIDTH));
Put(BuiltInParameter.TEXT_STYLE_ITALIC, p => p.Set(ITALIC ? 1 : 0));
bool bad = log.Any(l => l.EndsWith("missing"));
if (bad) sub.RollBack(); else sub.Commit();
return (bad ? "ROLLED BACK: " : $"type {t.Id.Value} {NAME}: ") + string.Join(" | ", log);
