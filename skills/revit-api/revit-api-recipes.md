# Revit API C# Recipes for send_code_to_revit

All snippets run inside `Execute(Document document, object[] parameters)`.
All lengths in **decimal feet** internally. Use `UnitUtils` to convert.

> ⚠️ **NO `Transaction` wrappers** — `send_code_to_revit` auto-wraps everything.
> Using `Transaction` inside causes a runtime exception. All write operations below are correct without it.

---

## 1. Query Elements

### Get all walls with their types and lengths
```csharp
var walls = new FilteredElementCollector(document)
    .OfClass(typeof(Wall))
    .Cast<Wall>()
    .ToList();

var result = walls.Select(w => new {
    Id       = w.Id.Value,
    Name     = w.Name,
    Type     = (document.GetElement(w.GetTypeId()) as WallType)?.Name ?? "?",
    LengthM  = Math.Round(UnitUtils.ConvertFromInternalUnits(w.get_Parameter(BuiltInParameter.CURVE_ELEM_LENGTH).AsDouble(), UnitTypeId.Meters), 2),
    LevelId  = w.LevelId.Value
});
return Newtonsoft.Json.JsonConvert.SerializeObject(result);
// Or without Newtonsoft:
return string.Join("\n", result.Select(r => $"Id:{r.Id} Type:{r.Type} L:{r.LengthM}m"));
```

### Get all rooms with area
```csharp
var rooms = new FilteredElementCollector(document)
    .WhereElementIsNotElementType()
    .OfCategory(BuiltInCategory.OST_Rooms)
    .Cast<Autodesk.Revit.DB.Architecture.Room>()
    .Where(r => r.Area > 0)  // placed rooms only
    .OrderBy(r => r.Number)
    .ToList();

return string.Join("\n", rooms.Select(r =>
    $"{r.Number} | {r.Name} | {Math.Round(UnitUtils.ConvertFromInternalUnits(r.Area, UnitTypeId.SquareMeters), 2)} m²"
));
```

### Get elements in current view by category
```csharp
var viewId = document.ActiveView.Id;
var elements = new FilteredElementCollector(document, viewId)
    .OfCategory(BuiltInCategory.OST_Doors)
    .WhereElementIsNotElementType()
    .ToList();
return $"Doors in view: {elements.Count}";
```

### Find element by ElementId
```csharp
var id = new ElementId(1234567L);
var element = document.GetElement(id);
return element?.Name ?? "not found";
```

### Get all loaded family types for a category
```csharp
var doorTypes = new FilteredElementCollector(document)
    .OfClass(typeof(FamilySymbol))
    .OfCategory(BuiltInCategory.OST_Doors)
    .Cast<FamilySymbol>()
    .ToList();

return string.Join("\n", doorTypes.Select(t => $"{t.Family.Name} : {t.Name} (Id:{t.Id.Value})"));
```

---

## 2. Read Parameters

### Read all parameters of an element
```csharp
var element = new FilteredElementCollector(document)
    .OfClass(typeof(Wall))
    .FirstElement();

var paramInfo = element.Parameters.Cast<Parameter>()
    .Where(p => p.HasValue)
    .Select(p => {
        string val = p.StorageType switch {
            StorageType.String  => p.AsString() ?? "",
            StorageType.Double  => p.AsDouble().ToString("F4"),
            StorageType.Integer => p.AsInteger().ToString(),
            StorageType.ElementId => p.AsElementId()?.Value.ToString() ?? "-1",
            _ => "?"
        };
        return $"{p.Definition.Name}: {val}";
    });
return string.Join("\n", paramInfo);
```

### Read/Write a specific parameter
```csharp
var wall = new FilteredElementCollector(document)
    .OfClass(typeof(Wall))
    .Cast<Wall>()
    .First();

// Read
var commentParam = wall.LookupParameter("Comments");
string existing = commentParam?.AsString() ?? "";

// Write (no Transaction needed — auto-wrapped)
commentParam?.Set("Updated by Claude");
return $"Was: '{existing}', now set to: 'Updated by Claude'";
```

---

## 3. Create Elements

### Create a wall
```csharp
// Get a wall type
var wallType = new FilteredElementCollector(document)
    .OfClass(typeof(WallType))
    .Cast<WallType>()
    .First();

// Get level
var level = new FilteredElementCollector(document)
    .OfClass(typeof(Level))
    .Cast<Level>()
    .OrderBy(l => l.Elevation)
    .First();

// Draw wall from (0,0) to (10m, 0)
double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
var startPt = new XYZ(0, 0, 0);
var endPt   = new XYZ(10 * toFeet, 0, 0);
var line    = Line.CreateBound(startPt, endPt);

// No Transaction needed
var wall = Wall.Create(document, line, wallType.Id, level.Id,
    height: 3 * toFeet,   // 3 meters
    offset: 0,
    flip: false,
    structural: false);
return $"Created Wall Id: {wall.Id.Value}";
```

### Place a family instance (point-based, e.g. furniture, column)
```csharp
// Find a loaded family symbol
var symbol = new FilteredElementCollector(document)
    .OfClass(typeof(FamilySymbol))
    .Cast<FamilySymbol>()
    .FirstOrDefault(s => s.Family.Name.Contains("Chair")); // adjust name

if (symbol == null) return "Family not found";

var level = new FilteredElementCollector(document)
    .OfClass(typeof(Level)).Cast<Level>()
    .OrderBy(l => l.Elevation).First();

double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);

if (!symbol.IsActive) symbol.Activate();
var location = new XYZ(2 * toFeet, 3 * toFeet, level.Elevation);
var instance = document.Create.NewFamilyInstance(
    location, symbol, level,
    Autodesk.Revit.DB.Structure.StructuralType.NonStructural);
return $"Placed instance Id: {instance.Id.Value}";
```

### Create a room
```csharp
var level = new FilteredElementCollector(document)
    .OfClass(typeof(Level)).Cast<Level>()
    .OrderBy(l => l.Elevation).First();

double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
var pt = new UV(5 * toFeet, 5 * toFeet);

var room = document.Create.NewRoom(level, pt);
room.Name   = "Office";
room.Number = "101";
return $"Room created Id: {room.Id.Value}";
```

---

## 4. Modify Elements

### Move an element
```csharp
var elementId = new ElementId(1234567L);
var element = document.GetElement(elementId);

double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
var translation = new XYZ(1 * toFeet, 0, 0); // move 1m in X

ElementTransformUtils.MoveElement(document, elementId, translation);
return "Moved";
```

### Rotate an element
```csharp
var elementId = new ElementId(1234567L);
var axis = Line.CreateUnbound(new XYZ(0, 0, 0), XYZ.BasisZ); // Z-axis rotation
double angleRad = Math.PI / 4; // 45 degrees

ElementTransformUtils.RotateElement(document, elementId, axis, angleRad);
return "Rotated 45°";
```

### Copy elements
```csharp
var ids = new List<ElementId> { new ElementId(1234567L) };
double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
var translation = new XYZ(2 * toFeet, 0, 0);

var newIds = ElementTransformUtils.CopyElements(document, ids, translation);
return $"Copied. New ids: {string.Join(", ", newIds.Select(id => id.Value))}";
```

### Delete elements
```csharp
var idsToDelete = new List<ElementId> { new ElementId(1234567L) };

document.Delete(idsToDelete);
return $"Deleted {idsToDelete.Count} element(s)";
```

---

## 5. Override Graphics (Color)

```csharp
var view = document.ActiveView;
var ogs = new OverrideGraphicSettings();

// Set solid color fill
ogs.SetSurfaceForegroundPatternColor(new Color(255, 0, 0));   // red
ogs.SetSurfaceForegroundPatternId(GetSolidFillPatternId(document));

var wallIds = new FilteredElementCollector(document)
    .OfClass(typeof(Wall))
    .ToElementIds();

foreach (var id in wallIds)
    view.SetElementOverrides(id, ogs);
return $"Colored {wallIds.Count} walls red";

// Helper function — include in same snippet
ElementId GetSolidFillPatternId(Document doc) {
    return new FilteredElementCollector(doc)
        .OfClass(typeof(FillPatternElement))
        .Cast<FillPatternElement>()
        .FirstOrDefault(fp => fp.GetFillPattern().IsSolidFill)?.Id
        ?? ElementId.InvalidElementId;
}
```

---

## 6. Geometry & BoundingBox

### Get element bounding box
```csharp
var element = document.GetElement(new ElementId(1234567L));
var bb = element.get_BoundingBox(document.ActiveView); // null = model space

if (bb == null) return "No bounding box";

double toM = 1.0 / UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
return $"Min: ({bb.Min.X*toM:F2}, {bb.Min.Y*toM:F2}, {bb.Min.Z*toM:F2}) m\n" +
       $"Max: ({bb.Max.X*toM:F2}, {bb.Max.Y*toM:F2}, {bb.Max.Z*toM:F2}) m";
```

### Get wall geometry / length
```csharp
var wall = new FilteredElementCollector(document)
    .OfClass(typeof(Wall)).Cast<Wall>().First();

var curve = (wall.Location as LocationCurve)?.Curve;
double lengthM = UnitUtils.ConvertFromInternalUnits(curve?.Length ?? 0, UnitTypeId.Meters);
return $"Wall length: {lengthM:F2} m";
```

---

## 7. Model Statistics

### Count elements by category
```csharp
var categories = new[] {
    BuiltInCategory.OST_Walls,
    BuiltInCategory.OST_Doors,
    BuiltInCategory.OST_Windows,
    BuiltInCategory.OST_Floors,
    BuiltInCategory.OST_Rooms
};

var lines = categories.Select(cat => {
    var count = new FilteredElementCollector(document)
        .OfCategory(cat)
        .WhereElementIsNotElementType()
        .GetElementCount();
    return $"{cat.ToString().Replace("OST_","")}: {count}";
});
return string.Join("\n", lines);
```

### Material takeoff
```csharp
var walls = new FilteredElementCollector(document)
    .OfClass(typeof(Wall)).Cast<Wall>().ToList();

double totalVolM3 = 0;
double totalAreaM2 = 0;

foreach (var wall in walls) {
    var volParam  = wall.get_Parameter(BuiltInParameter.HOST_VOLUME_COMPUTED);
    var areaParam = wall.get_Parameter(BuiltInParameter.HOST_AREA_COMPUTED);
    if (volParam != null)  totalVolM3  += UnitUtils.ConvertFromInternalUnits(volParam.AsDouble(), UnitTypeId.CubicMeters);
    if (areaParam != null) totalAreaM2 += UnitUtils.ConvertFromInternalUnits(areaParam.AsDouble(), UnitTypeId.SquareMeters);
}
return $"Walls: {walls.Count}\nTotal Volume: {totalVolM3:F2} m³\nTotal Area: {totalAreaM2:F2} m²";
```

---

## 8. Grids and Levels

### Create a grid line
```csharp
double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
var start = new XYZ(0, -5 * toFeet, 0);
var end   = new XYZ(0,  20 * toFeet, 0);
var line  = Line.CreateBound(start, end);

var grid = Grid.Create(document, line);
grid.Name = "A";
return $"Grid created Id: {grid.Id.Value}";
```

### Create a level
```csharp
double elevationM = 3.5;
double elevFt = UnitUtils.ConvertToInternalUnits(elevationM, UnitTypeId.Meters);

var level = Level.Create(document, elevFt);
level.Name = "Level 2";
return $"Level created at {elevationM}m, Id: {level.Id.Value}";
```

---

## 9. Working with Views

### Get all floor plan views
```csharp
var plans = new FilteredElementCollector(document)
    .OfClass(typeof(ViewPlan))
    .Cast<ViewPlan>()
    .Where(v => !v.IsTemplate && v.ViewType == ViewType.FloorPlan)
    .OrderBy(v => v.Name)
    .ToList();

return string.Join("\n", plans.Select(v => $"{v.Name} (Scale 1:{v.Scale}, Id:{v.Id.Value})"));
```

### List all sheets
```csharp
var sheets = new FilteredElementCollector(document)
    .OfClass(typeof(ViewSheet))
    .Cast<ViewSheet>()
    .OrderBy(s => s.SheetNumber)
    .ToList();

return string.Join("\n", sheets.Select(s => $"{s.SheetNumber} - {s.Name}"));
```

---

## 10. Transactions

> `send_code_to_revit` wraps the **active** document in a transaction — no Transaction of your own there. Another open document needs its own Transaction (see `revit-api-core.md`).

```csharp
// Standalone addin — NOT for send_code_to_revit:
using (var tx = new Transaction(document, "Batch Update")) {
    tx.Start();
    // ... changes ...
    tx.Commit();
}
```

---

## 11. Views and Sheets

### Create Floor Plan View
```csharp
// Get FloorPlan ViewFamilyType id first:
var vft = new FilteredElementCollector(document)
    .OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
    .First(v => v.ViewFamily == ViewFamily.FloorPlan);

var level = new FilteredElementCollector(document)
    .OfClass(typeof(Level)).Cast<Level>()
    .OrderBy(l => l.Elevation).First();

var plan = ViewPlan.Create(document, vft.Id, level.Id);
plan.Name = "My Floor Plan";
plan.Scale = 50;
plan.CropBoxActive = true;
var crop = new BoundingBoxXYZ();
crop.Min = new XYZ(-10, -10, -1);
crop.Max = new XYZ( 10,  10,  1);
plan.CropBox = crop;
return $"Created plan id:{plan.Id}";
```

### Create Section View (wall elevation)
```csharp
// Get Section ViewFamilyType
var sft = new FilteredElementCollector(document)
    .OfClass(typeof(ViewFamilyType)).Cast<ViewFamilyType>()
    .First(v => v.ViewFamily == ViewFamily.Section);

// Wall variables: wall, bb = wall.get_BoundingBox(null)
XYZ wallDir  = (wall.Location as LocationCurve).Curve.ComputeDerivatives(0.5, true).BasisX.Normalize();
XYZ wallNorm = wall.Orientation.Normalize();
double cx = (bb.Min.X + bb.Max.X)/2, cy = (bb.Min.Y + bb.Max.Y)/2, cz = (bb.Min.Z + bb.Max.Z)/2;
double lenFt = (wall.Location as LocationCurve).Curve.Length;
double htFt  = bb.Max.Z - bb.Min.Z;

var t = Transform.Identity;
t.Origin = new XYZ(cx, cy, cz);
t.BasisX = wallDir;
t.BasisY = XYZ.BasisZ;
t.BasisZ = wallNorm; // section looks in -BasisZ direction

var sBox = new BoundingBoxXYZ();
sBox.Transform = t;
sBox.Min = new XYZ(-(lenFt/2 + 2), -(htFt/2 + 1.5), -1.0);
sBox.Max = new XYZ( (lenFt/2 + 2),  (htFt/2 + 1.5),  5.0);

var sect = ViewSection.CreateSection(document, sft.Id, sBox);
sect.Name = "Wall Section";
sect.Scale = 50;
return $"Section id:{sect.Id}";
```

### Create Sheet and Place Views
```csharp
// Get title block type id
var tb = new FilteredElementCollector(document)
    .OfCategory(BuiltInCategory.OST_TitleBlocks)
    .WhereElementIsElementType().Cast<FamilySymbol>()
    .First(t => t.Name.Contains("A3")); // adjust name filter

var sheet = ViewSheet.Create(document, tb.Id);
sheet.Name  = "Wall Profiles North";
sheet.SheetNumber = "V-N-01";

// Place viewport (coords = feet from sheet center)
var planView = document.GetElement(new ElementId(planViewId)) as View;
var sectView = document.GetElement(new ElementId(sectViewId)) as View;
Viewport.Create(document, sheet.Id, planView.Id, new XYZ(-0.3, 0.15, 0));
Viewport.Create(document, sheet.Id, sectView.Id, new XYZ( 0.3, 0.15, 0));
return $"Sheet {sheet.SheetNumber} created";
```

### Wall N/S/E/W direction from Orientation
```csharp
XYZ n = wall.Orientation; // outward face normal
string dir = Math.Abs(n.Y) > Math.Abs(n.X)
    ? (n.Y > 0 ? "N" : "S")
    : (n.X > 0 ? "E" : "W");
```

### Exterior walls only (by WallType.Function)
```csharp
var extWalls = new FilteredElementCollector(document)
    .OfClass(typeof(Wall)).Cast<Wall>()
    .Where(w => {
        var wt = document.GetElement(w.GetTypeId()) as WallType;
        return wt != null && wt.Function == WallFunction.Exterior;
    }).ToList();
```
