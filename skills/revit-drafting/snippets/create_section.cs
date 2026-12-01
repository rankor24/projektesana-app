// Create one section along start->end, looking to the left of that line. Direction is read back.
// WRITE, transactionMode auto
// INPUTS (mm, model coordinates)
long viewFamilyTypeId = 0; // ViewFamily Section
double x1 = 0, y1 = 0, x2 = 0, y2 = 0, baseZ = 0, height = 3000, depth = 2000;
string name = "";
int scale = 50;

XYZ span = new XYZ(x2 - x1, y2 - y1, 0) / 304.8, dir = span.Normalize(), look = XYZ.BasisZ.CrossProduct(dir);
double half = span.GetLength() / 2, deep = depth / 304.8;
foreach (double s in new[] { 1.0, -1.0 }) // sources disagree on BasisZ: keep what reads back right
{
    var t = Transform.CreateTranslation(new XYZ(x1 + x2, y1 + y2, 2 * baseZ) / 2 / 304.8);
    t.BasisX = dir * s;
    t.BasisY = XYZ.BasisZ;
    t.BasisZ = t.BasisX.CrossProduct(t.BasisY);
    var box = new BoundingBoxXYZ { Transform = t, Min = new XYZ(-half, 0, s > 0 ? -deep : 0) };
    box.Max = new XYZ(half, height / 304.8, s > 0 ? 0 : deep);
    using var sub = new SubTransaction(document);
    sub.Start();
    var v = ViewSection.CreateSection(document, new ElementId(viewFamilyTypeId), box);
    if (v.ViewDirection.IsAlmostEqualTo(look.Negate()))
    {
        v.Name = name;
        if (v.ViewTemplateId == ElementId.InvalidElementId) v.Scale = scale;
        sub.Commit();
        return $"section {v.Id.Value} '{v.Name}' 1:{v.Scale} looks ({look.X:F3}, {look.Y:F3}) try {s}";
    }
    sub.RollBack();
}
return "FAIL: neither box orientation gave the look direction, nothing created";
