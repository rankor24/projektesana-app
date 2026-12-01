// Shared family-editing helpers (part 1): uLoop(pts, map) closed loop from "a,b;..." mm, uRp(doc, name) ref plane
// by name or by normal "X" / "Y" / "Z", uPlan(doc) plan view. SETUP, transactionMode none. Then part 2.
var D = AppDomain.CurrentDomain; var ci = System.Globalization.CultureInfo.InvariantCulture;
Func<string,Func<double,double,XYZ>,CurveArrArray> loop = (s, map) => {
  var p = s.Split(';').Select(q => { var a = q.Split(',');
    return map(double.Parse(a[0], ci), double.Parse(a[1], ci)); }).ToList();
  var ca = new CurveArray();
  for (int i = 0; i < p.Count; i++) ca.Append(Line.CreateBound(p[i], p[(i + 1) % p.Count]));
  var caa = new CurveArrArray(); caa.Append(ca); return caa; };
Func<Document,string,ReferencePlane> rp = (d, n) => new FilteredElementCollector(d).OfClass(typeof(ReferencePlane))
  .Cast<ReferencePlane>().First(x => n == "Z" ? x.Normal.Z > 0.9 : n == "Y" ? Math.Abs(x.Normal.Y) > 0.9
    : n == "X" ? Math.Abs(x.Normal.X) > 0.9 : x.Name == n);
Func<Document,ViewPlan> plan = d => new FilteredElementCollector(d).OfClass(typeof(ViewPlan)).Cast<ViewPlan>()
  .First(q => !q.IsTemplate);
D.SetData("uLoop", loop); D.SetData("uRp", rp); D.SetData("uPlan", plan);
return "uLoop uRp uPlan registered";
