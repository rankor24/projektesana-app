// Place one console row on a facade run, outward on the RIGHT of start->end (d = Z x n); stop 450 mm short of
// inside corners. offset drops the row so the console top = soffit underside (BD427: 4700 + 4430 - 430 = 8700).
// Needs reg_run_helper.cs (uses fRun with no flags). WRITE, transactionMode none.
string family = "BD427 - Dzegas konsoles"; string level = "2. STĀVS";
double x1 = 1150, y1 = 0, x2 = 12446, y2 = 0, offsetMm = -430;

var fr = (Func<string,double,double,double,double,string,string,double,string>)AppDomain.CurrentDomain.GetData("fRun");
var r = fr(family, x1, y1, x2, y2, level, "", offsetMm);
var id = long.Parse(r.Split(' ')[0]);
return r + " consoles " + document.GetElement(new ElementId(id)).LookupParameter("Skaits").AsInteger();
