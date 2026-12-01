// Shared project helpers, run once per Revit session: uSym(family name), uLvl(level name), uPh() Existing phase,
// uBox(id) bbox text. Snippets read them via: T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k); mode none
var D = AppDomain.CurrentDomain;
Func<string,FamilySymbol> sym = n => document.GetElement(new FilteredElementCollector(document).OfClass(typeof(Family))
  .Cast<Family>().First(f => f.Name == n).GetFamilySymbolIds().First()) as FamilySymbol;
Func<string,Level> lvl = n => new FilteredElementCollector(document).OfClass(typeof(Level)).Cast<Level>()
  .First(l => l.Name == n);
Func<ElementId> ph = () => new FilteredElementCollector(document).OfClass(typeof(Phase))
  .First(p => p.Name == "Existing").Id;
Func<double,long> r = v => (long)Math.Round(v * 304.8);
Func<long,string> box = i => { var b = document.GetElement(new ElementId(i))?.get_BoundingBox(null);
  if (b == null) return i + " NOBOX";
  return i + " x" + r(b.Min.X) + ".." + r(b.Max.X) + " y" + r(b.Min.Y) + ".." + r(b.Max.Y)
    + " z" + r(b.Min.Z) + ".." + r(b.Max.Z); };
D.SetData("uSym", sym); D.SetData("uLvl", lvl); D.SetData("uPh", ph); D.SetData("uBox", box);
return "uSym uLvl uPh uBox registered";
