// Place one sweep type on a list of walls at one offset. Up to ~8 walls per call. Needs reg_sweep_helper.cs.
// WRITE, transactionMode none (helper opens its own MCP transactions). Then run guard_log.cs.
long typeId = 0;            // from make_sweep_type.cs
double offsetMm = 0;        // profile origin above the wall's base level
long[] walls = { };

var f = (Func<long,long,double,string>)AppDomain.CurrentDomain.GetData("fSw");
if (f == null) return "FAIL: run reg_sweep_helper.cs first";
return string.Join("\n", walls.Select(w => f(w, typeId, offsetMm)));
