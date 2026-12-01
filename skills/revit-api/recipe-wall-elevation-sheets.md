# Recipe: Wall Elevation Sheets (NSWE)

Extract all exterior walls → create Plan + Section view per wall → place on A3 sheets with smart packing.

## What it produces
- `W-{DIR}-{NN}-Plan` — floor plan view, tight crop, walls+grids only
- `W-{DIR}-{NN}-Sect` — section/elevation view facing wall face, full height
- Sheets `W-001..W-NNN` — A3L, direction-pure packing (never mixes N/S/E/W on same sheet)
  - Wall > 4m → 1/sheet
  - Wall 1.5–4m → 2/sheet
  - Wall ≤ 1.5m → 4/sheet

## Prerequisites — query these before running

```csharp
// Title block ID (A3 Landscape)
var tb = new FilteredElementCollector(document)
    .OfCategory(BuiltInCategory.OST_TitleBlocks)
    .WhereElementIsElementType().Cast<FamilySymbol>()
    .First(t => t.Name.Contains("A3L") || t.Name.ToLower().Contains("a3") && t.Name.ToLower().Contains("l"));
// → note tb.Id.Value

// FloorPlan VFT
var planVFT = new FilteredElementCollector(document)
    .OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
    .First(v => v.ViewFamily == ViewFamily.FloorPlan);

// Section VFT (use main section type, not detail)
var sectVFT = new FilteredElementCollector(document)
    .OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
    .First(v => v.ViewFamily == ViewFamily.Section);
```

## Step 1 — Create Plan Views (batch ~12 per call to avoid timeout)

```csharp
var planVFT = document.GetElement(new ElementId(PLAN_VFT_ID)) as ViewFamilyType;
double buf = UnitUtils.ConvertToInternalUnits(0.3, UnitTypeId.Meters);  // tight crop buffer

var allLevels = new FilteredElementCollector(document)
    .OfClass(typeof(Level)).Cast<Level>().OrderBy(l => l.Elevation).ToList();
Level NearestLevel(double e) => allLevels.OrderBy(l => Math.Abs(l.Elevation - e)).First();

// Categories to KEEP visible in plan — everything else hidden
var keepCats = new HashSet<long> {
    (long)BuiltInCategory.OST_Walls,
    (long)BuiltInCategory.OST_Grids
};

// Build sorted wall list
var walls = new FilteredElementCollector(document).OfClass(typeof(Wall)).Cast<Wall>()
    .Where(w => (document.GetElement(w.GetTypeId()) as WallType)?.Function == WallFunction.Exterior)
    .ToList();
var classified = walls.Select(w => {
    XYZ n = w.Orientation;
    string d = Math.Abs(n.Y) > Math.Abs(n.X) ? (n.Y > 0 ? "N" : "S") : (n.X > 0 ? "E" : "W");
    double l = UnitUtils.ConvertFromInternalUnits((w.Location as LocationCurve)?.Curve.Length ?? 0, UnitTypeId.Meters);
    return new { w, d, l };
}).OrderBy(x => x.d).ThenByDescending(x => x.l).ToList();
var di = new Dictionary<string, int> { {"E",0}, {"N",0}, {"S",0}, {"W",0} };
var named = classified.Select(x => { di[x.d]++; return new { x.w, x.d, x.l, nm = $"W-{x.d}-{di[x.d]:D2}" }; }).ToList();

// Process a slice (adjust Skip/Take per batch)
var batch = named.Skip(0).Take(12).ToList();

foreach (var wd in batch) {
    var w = wd.w; var bb = w.get_BoundingBox(null); if (bb == null) continue;
    int sc = wd.l > 4 ? 50 : (wd.l > 1.5 ? 25 : 20);
    var baseLvlId = w.get_Parameter(BuiltInParameter.WALL_BASE_CONSTRAINT)?.AsElementId();
    var lv = (baseLvlId != null ? document.GetElement(baseLvlId) as Level : null) ?? NearestLevel(bb.Min.Z);
    var p = ViewPlan.Create(document, planVFT.Id, lv.Id);
    p.Name = wd.nm + "-Plan"; p.Scale = sc; p.CropBoxActive = true;
    var pc = new BoundingBoxXYZ();
    pc.Min = new XYZ(bb.Min.X - buf, bb.Min.Y - buf, -1);
    pc.Max = new XYZ(bb.Max.X + buf, bb.Max.Y + buf,  1);
    p.CropBox = pc;
    foreach (Category c in document.Settings.Categories) {
        if (keepCats.Contains(c.Id.Value)) continue;
        try { if (p.CanCategoryBeHidden(c.Id)) p.SetCategoryHidden(c.Id, true); } catch {}
    }
}
```

## Step 2 — Create/Fix Section Views

```csharp
// ⚠️ Key insight: use ASYMMETRIC crop — more space above wall top than below base
// Because roof/eave elements extend above the wall's own bounding box

double toFt     = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
double sideBuf   = 0.5 * toFt;   // side buffer (left/right of wall)
double topBuf    = 2.0 * toFt;   // above wall top — large to catch roof/eave
double botBuf    = 1.0 * toFt;   // below wall base
double depthNear = -2.0 * toFt;  // in front of wall face (section eye side)
double depthFar  =  1.5 * toFt;  // behind wall face (into building)

// For each wall:
var bb = w.get_BoundingBox(null);
var curve = (w.Location as LocationCurve).Curve;
XYZ wallDir  = curve.ComputeDerivatives(0.5, true).BasisX.Normalize();
XYZ wallNorm = w.Orientation.Normalize();

double cx = (bb.Min.X + bb.Max.X) / 2;
double cy = (bb.Min.Y + bb.Max.Y) / 2;
double cz = bb.Min.Z;   // ← origin at wall BASE (not center)
double wallHt  = bb.Max.Z - bb.Min.Z;
double halfLen = curve.Length / 2;

// Local Y = vertical (BasisY = XYZ.BasisZ)
// y=0 is wall base; positive = up; negative = below base
double yMin = -botBuf;
double yMax =  wallHt + topBuf;   // ← wall full height + 2m above

var t = Transform.Identity;
t.Origin = new XYZ(cx, cy, cz);
t.BasisX = wallDir;
t.BasisY = XYZ.BasisZ;
t.BasisZ = wallNorm;   // section looks in -BasisZ direction (inward from exterior)

var sBox = new BoundingBoxXYZ();
sBox.Transform = t;
sBox.Min = new XYZ(-(halfLen + sideBuf), yMin,  depthNear);
sBox.Max = new XYZ( (halfLen + sideBuf), yMax,  depthFar);

var sect = ViewSection.CreateSection(document, sectVFT.Id, sBox);
sect.Name = nm + "-Sect";
sect.Scale = sc;
```

## Step 3 — Create Sheets with Smart Packing

```csharp
// Viewport layout positions (feet from sheet lower-left corner)
// A3L ≈ 1.378 × 0.974 ft — section above, plan below per slot
double[][] sC1 = { new[]{0.55,0.66} };  double[][] pC1 = { new[]{0.55,0.20} };
double[][] sC2 = { new[]{0.28,0.66}, new[]{0.98,0.66} };
double[][] pC2 = { new[]{0.28,0.20}, new[]{0.98,0.20} };
double[][] sC4 = { new[]{0.24,0.74}, new[]{0.82,0.74}, new[]{0.24,0.30}, new[]{0.82,0.30} };
double[][] pC4 = { new[]{0.24,0.55}, new[]{0.82,0.55}, new[]{0.24,0.11}, new[]{0.82,0.11} };

// Build view lookup from existing views
var viewLookup = new FilteredElementCollector(document).OfClass(typeof(View)).Cast<View>()
    .Where(v => !v.IsTemplate && v.Name.StartsWith("W-") && (v.Name.EndsWith("-Plan") || v.Name.EndsWith("-Sect")))
    .ToDictionary(v => v.Name, v => v.Id);

// Pack walls into sheets — NEVER mix directions in one sheet
int sheetN = 1; int i = 0;
while (i < wallEntries.Length) {
    var (nm0, len0) = wallEntries[i];
    string dir0 = nm0.Substring(2, 1);
    int cap = len0 > 4 ? 1 : (len0 > 1.5 ? 2 : 4);
    var batch = new List<(string nm, double len)>();
    for (int j = 0; j < cap && i < wallEntries.Length; j++) {
        if (wallEntries[i].nm.Substring(2,1) != dir0) break;  // direction boundary
        batch.Add(wallEntries[i]); i++;
    }
    if (batch.Count == 0) { i++; continue; }

    var sheet = ViewSheet.Create(document, tbId);
    sheet.SheetNumber = $"W-{sheetN:D3}";
    sheet.Name = "Walls " + string.Join("+", batch.Select(b => b.nm));
    sheetN++;

    double[][] sc = cap==1?sC1:(cap==2?sC2:sC4);
    double[][] pc = cap==1?pC1:(cap==2?pC2:pC4);
    for (int k = 0; k < batch.Count; k++) {
        string nm = batch[k].nm;
        ElementId pid, sid;
        if (viewLookup.TryGetValue(nm+"-Plan", out pid))
            try { Viewport.Create(document, sheet.Id, pid, new XYZ(pc[k][0], pc[k][1], 0)); } catch {}
        if (viewLookup.TryGetValue(nm+"-Sect", out sid))
            try { Viewport.Create(document, sheet.Id, sid, new XYZ(sc[k][0], sc[k][1], 0)); } catch {}
    }
}
```

## Timeout Strategy

55 walls × 2 views = 110 view creations — **always split into batches of 10–15 per `send_code_to_revit` call**.
- Timed-out runs: Revit may partially commit. Check for orphaned views before retrying.
- Sheet creation (no view creation) runs fast — all 28 sheets in one call is fine.

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| `Name must be unique` | Previous partial run left views | Query existing, use their IDs |
| `Plan view range is not valid` | Cut plane out of level range | Skip `SetViewRange`, use default cut |
| `Execution timeout` | Too many view creations in one call | Batch ≤12 per call |
| Section crops off wall top | `depthFar` or `yMax` too small | Increase `topBuf` to 2–3m |
