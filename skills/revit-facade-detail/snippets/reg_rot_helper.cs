// fRot(family, {x,y,nAx,nAy,nBx,nBy}, level, elevMm, flags, quoin): mitre X=nB, quoin X=-nB. Mode none.
string[] nm = { "Cokols", "Cokola josla", "Starpstavu dzega", "Galvena dzega" };

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var sym = G<Func<string,FamilySymbol>>("uSym"); var lvl = G<Func<string,Level>>("uLvl");
var ph = G<Func<ElementId>>("uPh"); var box = G<Func<long,string>>("uBox");
Func<string,double[],string,double,string,bool,string> fo = (fn, c, lv, el, fl, q) => {
  var A = new XYZ(c[2], c[3], 0); var B = new XYZ(c[4], c[5], 0);
  var X = q ? B.Negate() : B; if (X.CrossProduct(A.Negate()).Z < 0) X = q ? A.Negate() : A;
  var s = sym(fn); var L = lvl(lv); var p = new XYZ(c[0] / 304.8, c[1] / 304.8, L.Elevation); long id;
  using (var t = new Transaction(document, "MCP corner family")) { t.Start(); if (!s.IsActive) s.Activate();
    var fi = document.Create.NewFamilyInstance(p, s, L, Autodesk.Revit.DB.Structure.StructuralType.NonStructural);
    var ax = Line.CreateBound(p, p + XYZ.BasisZ);
    ElementTransformUtils.RotateElement(document, fi.Id, ax, Math.Atan2(X.Y, X.X));
    fi.get_Parameter(BuiltInParameter.INSTANCE_ELEVATION_PARAM)?.Set(el / 304.8);
    for (int i = 0; i < fl.Length && i < 4; i++) fi.LookupParameter(nm[i])?.Set(fl[i] == '1' ? 1 : 0);
    fi.get_Parameter(BuiltInParameter.PHASE_CREATED).Set(ph()); id = fi.Id.Value; t.Commit(); }
  return box(id); };
AppDomain.CurrentDomain.SetData("fRot", fo);
return "fRot registered";
