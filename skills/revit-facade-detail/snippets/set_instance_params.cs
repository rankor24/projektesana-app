// Set length/integer/yes-no instance parameters on several instances (e.g. quoin "Zonas augstums" + "Karta skaits",
// console run offset). Lengths in mm. WRITE, transactionMode none. Reads back the bbox z range.
long[] ids = { };
string lengthParam = "Zonas augstums"; double lengthMm = 4000;   // "" to skip
string intParam = "Karta skaits"; int intValue = 12;              // "" to skip

using (var t = new Transaction(document, "MCP set params")) { t.Start();
  foreach (var i in ids) { var e = document.GetElement(new ElementId(i));
    if (lengthParam != "") e.LookupParameter(lengthParam)?.Set(lengthMm / 304.8);
    if (intParam != "") e.LookupParameter(intParam)?.Set(intValue); }
  t.Commit(); }
return string.Join(" | ", ids.Select(i => { var b = document.GetElement(new ElementId(i)).get_BoundingBox(null);
  return i + " z" + Math.Round(b.Min.Z * 304.8) + ".." + Math.Round(b.Max.Z * 304.8); }));
