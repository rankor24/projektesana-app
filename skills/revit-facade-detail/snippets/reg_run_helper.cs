// Register "fRun"(family, x1,y1,x2,y2 mm, level, flags "1100", offsetMm) -> bbox. Line-based family: the profile
// hangs to the RIGHT of start->end, so direction d = Z x outwardNormal. Flags = yes/no params in order below.
// Needs reg_common. SETUP, transactionMode none.
string[] nm = { "Cokols", "Cokola josla", "Starpstavu dzega", "Galvena dzega" };

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var sym = G<Func<string,FamilySymbol>>("uSym"); var lvl = G<Func<string,Level>>("uLvl");
var ph = G<Func<ElementId>>("uPh"); var box = G<Func<long,string>>("uBox");
Func<string,double,double,double,double,string,string,double,string> fr = (fn, x1, y1, x2, y2, lv, fl, off) => {
  var s = sym(fn); var L = lvl(lv); var z = L.Elevation * XYZ.BasisZ;
  var ln = Line.CreateBound(new XYZ(x1, y1, 0) / 304.8 + z, new XYZ(x2, y2, 0) / 304.8 + z); long id;
  using (var t = new Transaction(document, "MCP run piece")) { t.Start(); if (!s.IsActive) s.Activate();
    var fi = document.Create.NewFamilyInstance(ln, s, L, Autodesk.Revit.DB.Structure.StructuralType.NonStructural);
    for (int i = 0; i < fl.Length && i < nm.Length; i++) fi.LookupParameter(nm[i])?.Set(fl[i] == '1' ? 1 : 0);
    fi.get_Parameter(BuiltInParameter.INSTANCE_FREE_HOST_OFFSET_PARAM)?.Set(off / 304.8);
    fi.get_Parameter(BuiltInParameter.PHASE_CREATED).Set(ph()); id = fi.Id.Value; t.Commit(); }
  return box(id); };
AppDomain.CurrentDomain.SetData("fRun", fr);
return "fRun registered";
