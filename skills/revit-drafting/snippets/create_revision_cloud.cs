// Draw one closed revision cloud in one view or on a sheet, turned clockwise as the API expects.
// WRITE, transactionMode auto
// INPUTS (mm; model coordinates in a model view, sheet coordinates on a sheet; last joins first)
long viewId = 0;
long revisionId = 0; // an unissued revision from read_revisions
double[][] points = { new double[] { 0, 0, 0 }, new double[] { 1000, 0, 0 }, new double[] { 1000, 1000, 0 } };

var v = document.GetElement(new ElementId(viewId)) as View;
var rev = document.GetElement(new ElementId(revisionId)) as Revision;
if (v == null || rev == null) return "FAIL: view or revision not found";
if (rev.Issued) return $"FAIL: revision {revisionId} is issued, clouds need an unissued one";
var pts = points.Select(p => new XYZ(p[0], p[1], p[2]) / 304.8).ToList();
double U(XYZ p) => p.DotProduct(v.RightDirection);
double W(XYZ p) => p.DotProduct(v.UpDirection);
int count = pts.Count;
double area = Enumerable.Range(0, count)
    .Sum(i => U(pts[i]) * W(pts[(i + 1) % count]) - U(pts[(i + 1) % count]) * W(pts[i]));
if (area > 0) pts.Reverse();
var curves = new List<Curve>();
for (int i = 0; i < count; i++) curves.Add(Line.CreateBound(pts[i], pts[(i + 1) % count]));
var cloud = RevisionCloud.Create(document, v, rev.Id, curves);
return $"cloud {cloud.Id.Value} revision seq {rev.SequenceNumber} in {viewId}, on {cloud.GetSheetIds().Count} sheets";
