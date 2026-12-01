// Register "fSw"(wallId, sweepTypeId, offsetMm): wall sweep on the outside face (uSide from reg_sweep_side.cs),
// Offset From Level set after create (trap 1). Needs reg_common + reg_sweep_side. SETUP, transactionMode none.
T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var box = G<Func<long,string>>("uBox"); var ph = G<Func<ElementId>>("uPh"); var side = G<Func<Wall,bool>>("uSide");
Func<long,long,double,string> fsw = (wid, tid, off) => { try {
  var w = document.GetElement(new ElementId(wid)) as Wall; bool ext = side(w);
  var info = new WallSweepInfo(WallSweepType.Sweep, false);
  info.WallSide = ext ? WallSide.Exterior : WallSide.Interior; long id;
  using (var t = new Transaction(document, "MCP wall sweep")) { t.Start();
    var s = WallSweep.Create(w, new ElementId(tid), info);
    s.get_Parameter(BuiltInParameter.PHASE_CREATED).Set(ph()); id = s.Id.Value; t.Commit(); }
  using (var t = new Transaction(document, "MCP sweep offset")) { t.Start();
    document.GetElement(new ElementId(id)).LookupParameter("Offset From Level").Set(off / 304.8); t.Commit(); }
  return wid + ":" + (ext ? "E " : "I ") + box(id);
} catch (Exception e) { return wid + " FAIL " + (e.InnerException ?? e).Message; } };
AppDomain.CurrentDomain.SetData("fSw", fsw);
return "fSw registered";
