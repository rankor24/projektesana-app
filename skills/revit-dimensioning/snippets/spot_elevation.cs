// One spot elevation from pick_spot_face.cs, kept only if it shows in the view. WRITE, transactionMode auto
long VIEW_ID = 0, SPOT_TYPE_ID = 0;   // SPOT_TYPE_ID from list_dim_types.cs with SpotElevation
string REF = "";                  // REF string pick_spot_face.cs printed
double[] AT = { 0, 0, 0 };        // AT digits pick_spot_face.cs printed: view U V W mm
double[] LEADER = { 600, 600 };   // leader end relative to the point, view U V mm
var view = (View)document.GetElement(new ElementId(VIEW_ID));
XYZ right = view.RightDirection, up = view.UpDirection;
XYZ pt = (right * AT[0] + up * AT[1] + view.ViewDirection * AT[2]) / 304.8;
XYZ end = pt + (right * LEADER[0] + up * LEADER[1]) / 304.8;
XYZ bend = pt + (right * LEADER[0] * 0.5 + up * LEADER[1]) / 304.8;
var r = Reference.ParseFromStableRepresentation(document, REF);
using var sub = new SubTransaction(document);
sub.Start();
var spot = document.Create.NewSpotElevation(view, r, pt, bend, end, pt, true);
spot.ChangeTypeId(new ElementId(SPOT_TYPE_ID));
document.Regenerate();
bool ok = spot.OwnerViewId == view.Id && !spot.IsHidden(view) && spot.get_BoundingBox(view) != null;
if (!ok) sub.RollBack();
else sub.Commit();
return ok ? $"spot {spot.Id.Value} | {document.GetElement(spot.GetTypeId()).Name}"
    : "FAILED, rolled back: spot not shown in the view";
