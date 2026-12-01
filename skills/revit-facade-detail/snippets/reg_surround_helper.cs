// Register "fApm"(windowId, flags Apmale/Frontons/Frontons plats/Palodze, e.g. "1100") -> bbox: surround on the
// window's wall face at sill height. Needs reg_common + reg_surround_line. SETUP, transactionMode none.
string family = "BD427 - Loga apmale";
string[] nm = { "Apmale", "Frontons", "Frontons plats", "Palodze" };

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var sym = G<Func<string,FamilySymbol>>("uSym"); var ph = G<Func<ElementId>>("uPh");
var box = G<Func<long,string>>("uBox");
var wl = G<Func<long,Tuple<Line,Level,double>>>("uWinLine");
Func<long,string,string> fa = (wid, fl) => {
  var q = wl(wid); var s = sym(family); long id;
  using (var t = new Transaction(document, "MCP surround")) { t.Start(); if (!s.IsActive) s.Activate();
    var fi = document.Create.NewFamilyInstance(q.Item1, s, q.Item2,
      Autodesk.Revit.DB.Structure.StructuralType.NonStructural);
    for (int i = 0; i < 4; i++) fi.LookupParameter(nm[i]).Set(fl[i] == '1' ? 1 : 0);
    fi.get_Parameter(BuiltInParameter.INSTANCE_FREE_HOST_OFFSET_PARAM).Set(q.Item3);
    fi.get_Parameter(BuiltInParameter.PHASE_CREATED).Set(ph()); id = fi.Id.Value; t.Commit(); }
  return wid + ">" + box(id); };
AppDomain.CurrentDomain.SetData("fApm", fa);
return "fApm registered";
