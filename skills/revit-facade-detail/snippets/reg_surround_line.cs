// Register "uWinLine"(windowId) -> (line on the host wall's outer face, width + 2 jambs, outward on the right;
// level; sill ft). Outward = -FacingOrientation (BD427 windows face into rooms; pilot one). SETUP, mode none.
double jw = 150;   // jamb width mm

Func<long,Tuple<Line,Level,double>> wl = wid => {
  var w = document.GetElement(new ElementId(wid)) as FamilyInstance; var wall = w.Host as Wall;
  var n = w.FacingOrientation.Negate(); var d = XYZ.BasisZ.CrossProduct(n);
  double half = w.Symbol.LookupParameter("Width").AsDouble() / 2 + jw / 304.8;
  var L = document.GetElement(w.LevelId) as Level;
  var f = (w.Location as LocationPoint).Point + n * (wall.Width / 2); f = new XYZ(f.X, f.Y, L.Elevation);
  double sill = w.get_Parameter(BuiltInParameter.INSTANCE_SILL_HEIGHT_PARAM).AsDouble();
  return Tuple.Create(Line.CreateBound(f - d * half, f + d * half), L, sill); };
AppDomain.CurrentDomain.SetData("uWinLine", wl);
return "uWinLine registered";
