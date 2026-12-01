// Add the volute disk through the console (stands 20 mm proud on both sides). WRITE (family doc), mode none.
double hw = 90, dR = 75, dY = -400, dZ = -150;

var fd = (Document)AppDomain.CurrentDomain.GetData("famKon"); var fm = fd.FamilyManager;
var pl = Plane.CreateByNormalAndOrigin(XYZ.BasisX, new XYZ(0, dY, dZ) / 304.8); var cc = new CurveArray();
cc.Append(Arc.Create(pl, dR / 304.8, 0, Math.PI)); cc.Append(Arc.Create(pl, dR / 304.8, Math.PI, 2 * Math.PI));
var caa = new CurveArrArray(); caa.Append(cc);
using (var t = new Transaction(fd, "MCP console disk")) { t.Start();
  var d = fd.FamilyCreate.NewExtrusion(true, caa, SketchPlane.Create(fd, pl), (hw + 20) / 304.8);
  d.get_Parameter(BuiltInParameter.EXTRUSION_START_PARAM).Set(-(hw + 20) / 304.8);
  fm.AssociateElementParameterToFamilyParameter(d.get_Parameter(BuiltInParameter.MATERIAL_ID_PARAM),
    fm.get_Parameter("Materials"));
  t.Commit(); }
return "OK disk";
