// Create or redraw a profile family from a closed polyline (mm; x = out of the wall, y = up), save it to the
// family folder, load with overwrite. Needs reg_load_options + reg_common_family. WRITE, transactionMode none.
string name = "BD427 P - Cokols";
string pts = "0,-500;60,-500;60,40;30,70;30,100;0,100";
string dir = @"C:\Users\B30.PROJECT\Downloads\BD427_families\";

T G<T>(string k) => (T)AppDomain.CurrentDomain.GetData(k);
var fam = new FilteredElementCollector(document).OfClass(typeof(Family)).Cast<Family>()
  .FirstOrDefault(f => f.Name == name);
var fd = fam != null ? document.EditFamily(fam) : G<Func<string,Document>>("uNew")("Metric Profile");
var v = G<Func<Document,ViewPlan>>("uPlan")(fd);
var caa = G<Func<string,Func<double,double,XYZ>,CurveArrArray>>("uLoop")(pts, (a, b) => new XYZ(a, b, 0) / 304.8);
using (var t = new Transaction(fd, "MCP profile")) { t.Start();
  fd.Delete(new FilteredElementCollector(fd).OfClass(typeof(CurveElement)).ToElementIds());
  foreach (Curve c in caa.get_Item(0)) fd.FamilyCreate.NewDetailCurve(v, c);
  t.Commit(); }
var so = new SaveAsOptions(); so.OverwriteExistingFile = true; fd.SaveAs(dir + name + ".rfa", so);
var f = fd.LoadFamily(document, G<IFamilyLoadOptions>("loadOpt")); fd.Close(false);
return "OK " + name + " family " + f.Id.Value;
