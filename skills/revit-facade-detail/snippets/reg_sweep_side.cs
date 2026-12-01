// Register "uSide"(wall) -> true if the wall's Exterior side faces outside: the side with no room (Existing phase)
// at mid-length; if both or neither side has a room, the side away from the building centre. SETUP, mode none.
double cx = 14000, cy = 12000;   // rough building centre, mm

Func<Wall,bool> side = w => {
  var ph = new FilteredElementCollector(document).OfClass(typeof(Phase)).Cast<Phase>().First(p => p.Name == "Existing");
  var m = (w.Location as LocationCurve).Curve.Evaluate(0.5, true); var o = w.Orientation * (w.Width / 2 + 0.5);
  var z = XYZ.BasisZ * ((document.GetElement(w.LevelId) as Level).Elevation + 3 - m.Z);
  bool ra = document.GetRoomAtPoint(m + o + z, ph) == null, rb = document.GetRoomAtPoint(m - o + z, ph) == null;
  return ra == rb ? (new XYZ(cx / 304.8, cy / 304.8, m.Z) - m).DotProduct(o) < 0 : ra; };
AppDomain.CurrentDomain.SetData("uSide", side);
return "uSide registered";
