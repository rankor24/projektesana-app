> Execution scope: These API examples may create their own transactions. For the installed MCP `send_code_to_revit` default `transactionMode: "auto"`, the active document already has a wrapper transaction: do not start a nested Transaction. Adapt the snippet by removing its outer transaction, or deliberately select supported `transactionMode: "none"` when the operation requires manual transactions. Follow [the current revit-api workflow](SKILL.md) for session routing, small calls, readback, and timeout recovery. A batch example is not permission to execute a large batch.

# Revit API Core Reference (2026)

## Execution Context — `send_code_to_revit`

Code is compiled and run inside the following static wrapper:

```csharp
using System;
using System.Linq;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using System.Collections.Generic;

namespace AIGeneratedCode {
    public static class CodeExecutor {
        public static object Execute(Document document, object[] parameters) {
            // YOUR CODE HERE
        }
    }
}
```

**Available variables:**
- `document` — `Autodesk.Revit.DB.Document` — the active Revit document ✅
- `parameters` — `object[]` — always empty currently, reserved for future use
- Must `return` an `object` (string, list, etc.)

**Get UIDocument from document:**
```csharp
var uiDoc = new UIDocument(document);
```

**Default usings already included:**
- `System`, `System.Linq`, `System.Collections.Generic`
- `Autodesk.Revit.DB`, `Autodesk.Revit.UI`

**No extra `using` directives.** Your code is pasted inside the `Execute` method body, so a `using X;` line is a compile error. Use fully-qualified names instead:
```csharp
var rooms = new FilteredElementCollector(document)
    .OfCategory(BuiltInCategory.OST_Rooms).WhereElementIsNotElementType()
    .Cast<Autodesk.Revit.DB.Architecture.Room>().ToList();
```
`using (var tx = ...) { }` statements are fine; only directives fail.

---

## Key Namespaces

| Namespace | Contents |
|---|---|
| `Autodesk.Revit.DB` | Core: Document, Element, Transaction, FilteredElementCollector, GeometryElement, Level, View, Wall, Floor, etc. |
| `Autodesk.Revit.UI` | UIApplication, UIDocument, TaskDialog, RibbonPanel |
| `Autodesk.Revit.DB.Architecture` | Room, RoomTag, Stairs, Railing |
| `Autodesk.Revit.DB.Structure` | StructuralType, RebarBarType, FamilyStructuralMaterialType |
| `Autodesk.Revit.DB.Mechanical` | Duct, DuctType, MechanicalSystem |
| `Autodesk.Revit.DB.Plumbing` | Pipe, PipeType, PlumbingSystem |
| `Autodesk.Revit.DB.Electrical` | ElectricalSystem, Wire |
| `Autodesk.Revit.ApplicationServices` | Application (low-level app access) |

---

## Core Classes

### Document
Central object — represents an open Revit project or family file.

```csharp
document.Title                        // file name without extension
document.PathName                     // full file path
document.ActiveView                   // current active view (View)
document.Application.VersionNumber   // "2026"
document.IsWorkshared                 // true if worksharing enabled
document.IsFamilyDocument            // true if .rfa file
document.GetUnits()                  // project units
```

### Element
Base class for everything in Revit (walls, doors, rooms, views, etc.)

```csharp
element.Id                            // ElementId (unique within document)
element.UniqueId                      // GUID string (stable across saves)
element.Name                          // element name
element.Category                      // Category object
element.Category.Name                 // e.g. "Walls", "Doors"
element.Category.Id.IntegerValue     // BuiltInCategory int value
element.LookupParameter("Width")     // find parameter by name (nullable)
element.get_Parameter(BuiltInParameter.WALL_BASE_CONSTRAINT) // by BIP
element.GetTypeId()                  // ElementId of the type
document.GetElement(element.GetTypeId()) // get the type element
```

### ElementId
```csharp
var id = new ElementId(123456);
ElementId.InvalidElementId           // null-equivalent
id.IntegerValue                      // raw int (legacy, still works in 2026)
id.Value                             // long (preferred in 2025+)
```

### Transaction

`send_code_to_revit` wraps your code in `new Transaction(ActiveUIDocument.Document)` (plugin source `ExecuteCodeEventHandler.cs`).

```csharp
// Active document: no Transaction of your own (nested Start throws)
var wall = Wall.Create(document, line, typeId, levelId, 3.0, 0, false, false);
return $"Created wall id:{wall.Id.Value}";

// Another open document: it is NOT covered by the wrapper — open your own
var d = document.Application.Documents.Cast<Document>().First(x => x.Title.StartsWith(targetTitlePrefix));
using (var tx = new Transaction(d, "MCP: change"))
{
    tx.Start();
    // ... edits in d ...
    sb.AppendLine("Commit: " + tx.Commit());
}

// Try-validate-rollback per candidate inside the wrapper
var sub = new SubTransaction(document); sub.Start();
try { /* create */ document.Regenerate(); if (!ok) sub.RollBack(); else sub.Commit(); }
catch { if (sub.GetStatus() == TransactionStatus.Started) sub.RollBack(); }
```

An uncaught exception rolls back the whole active-document call. The caller gives up after 60 s but the code keeps running and commits — re-read state after any timeout.

### FilteredElementCollector
Primary way to query elements. Always add at least one filter.

```csharp
// All walls in document
var walls = new FilteredElementCollector(document)
    .OfClass(typeof(Wall))
    .Cast<Wall>()
    .ToList();

// All walls in current view only
var viewWalls = new FilteredElementCollector(document, document.ActiveView.Id)
    .OfClass(typeof(Wall))
    .Cast<Wall>()
    .ToList();

// By category
var doors = new FilteredElementCollector(document)
    .OfCategory(BuiltInCategory.OST_Doors)
    .WhereElementIsNotElementType()
    .ToList();

// By type
var wallTypes = new FilteredElementCollector(document)
    .OfClass(typeof(WallType))
    .Cast<WallType>()
    .ToList();

// Fast filter first, slow filter second (performance rule)
var rooms = new FilteredElementCollector(document)
    .WhereElementIsNotElementType()
    .OfCategory(BuiltInCategory.OST_Rooms)
    .Cast<SpatialElement>()
    .ToList();
```

**Performance rule:** Always apply `ElementClassFilter` or `ElementCategoryFilter` before `ElementParameterFilter` — class/category filters are "quick" (native), parameter filters are "slow" (managed).

### Parameter
```csharp
var param = element.LookupParameter("Comments");
if (param != null) {
    // Read
    string val = param.AsString();
    double dbl = param.AsDouble();          // internal Revit units (feet!)
    int    intVal = param.AsInteger();
    ElementId eid = param.AsElementId();

    // Write (must be in Transaction)
    param.Set("new value");
    param.Set(3.28084);  // ~1 meter in feet
    param.Set(new ElementId(123));
}

// Convert units (Revit 2022+ API)
double meters = UnitUtils.ConvertFromInternalUnits(param.AsDouble(), UnitTypeId.Meters);
double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters); // 3.28084
```

**Important:** All internal Revit length units are **decimal feet**. Always convert using `UnitUtils`.

### View & ViewType
```csharp
var view = document.ActiveView;
view.Name              // view name
view.ViewType          // ViewType enum: FloorPlan, Section, Elevation, ThreeD, etc.
view.Scale             // 1:Scale integer
view.DetailLevel       // ViewDetailLevel: Coarse, Medium, Fine
view.Id                // ElementId

// Get all views
var allViews = new FilteredElementCollector(document)
    .OfClass(typeof(View))
    .Cast<View>()
    .Where(v => !v.IsTemplate)
    .ToList();
```

### Level
```csharp
// Get all levels sorted by elevation
var levels = new FilteredElementCollector(document)
    .OfClass(typeof(Level))
    .Cast<Level>()
    .OrderBy(l => l.Elevation)
    .ToList();

var level = levels.First();
level.Name         // "Level 1"
level.Elevation    // elevation in internal units (feet)
double elevM = UnitUtils.ConvertFromInternalUnits(level.Elevation, UnitTypeId.Meters);
```

### XYZ (Geometry Point/Vector)
All geometry is in **decimal feet** internally.

```csharp
var pt = new XYZ(x, y, z);        // in feet
var pt2 = new XYZ(0, 0, 0);       // origin
var vec = pt - pt2;                // direction vector
double dist = pt.DistanceTo(pt2); // in feet

// Convert from meters
double toFeet = UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters);
var ptMeters = new XYZ(1.0 * toFeet, 2.0 * toFeet, 0);
```

### Line & Curve
```csharp
var line = Line.CreateBound(new XYZ(0,0,0), new XYZ(10,0,0)); // bounded line
var arc  = Arc.Create(center, radius, startAngle, endAngle, xVec, yVec);
```

---

## Common BuiltInCategory Values

```csharp
BuiltInCategory.OST_Walls
BuiltInCategory.OST_Doors
BuiltInCategory.OST_Windows
BuiltInCategory.OST_Floors
BuiltInCategory.OST_Ceilings
BuiltInCategory.OST_Roofs
BuiltInCategory.OST_Columns
BuiltInCategory.OST_StructuralColumns
BuiltInCategory.OST_StructuralFraming
BuiltInCategory.OST_Stairs
BuiltInCategory.OST_Railings
BuiltInCategory.OST_Rooms
BuiltInCategory.OST_Areas
BuiltInCategory.OST_Furniture
BuiltInCategory.OST_Grids
BuiltInCategory.OST_Levels
BuiltInCategory.OST_Views
BuiltInCategory.OST_Sheets
BuiltInCategory.OST_TextNotes
BuiltInCategory.OST_Dimensions
BuiltInCategory.OST_Tags
BuiltInCategory.OST_GenericModel
BuiltInCategory.OST_MechanicalEquipment
BuiltInCategory.OST_PipeCurves
BuiltInCategory.OST_DuctCurves
```

---

## Revit 2026 API — What's New & Breaking Changes

### New Features
- **Add-in Dependency Isolation** — addins can now run in separate `AssemblyLoadContext` from Revit. Opt-in via `UseRevitContext=false` in `.addin` manifest. Reduces DLL version conflicts between addins.
- **CompoundStructure without Core Layer** — walls/floors/roofs can now be created without a mandatory core layer. `CompoundStructure` API updated to support this.
- **Rebar Cranking** — new classes and enums for parametric rebar cranking. Previous "hook end" APIs partially renamed/deprecated.

### Breaking Changes / Renames
- **CefSharp removed** — Revit no longer bundles CefSharp. Addins that relied on Revit loading CefSharp must now bundle it themselves.
- **BuiltInParameter renames** — parameters related to classification/assembly codes were renamed to match UI changes. Parameters related to rebar hook end states renamed for cranking support.
- **ElementId.IntegerValue** — deprecated in 2025, still works in 2026 but use `.Value` (long) going forward.

### Stable Since 2020 (safe to use)
- `FilteredElementCollector` API unchanged
- `Transaction` / `TransactionGroup` / `SubTransaction` unchanged
- `Element`, `FamilyInstance`, `Wall`, `Floor`, `Level`, `View` core APIs unchanged
- `UnitUtils` with `UnitTypeId` (introduced 2021, replacing `DisplayUnitType`)
- `Parameter` read/write API unchanged

---

## Unit Conversion Quick Reference

```csharp
// Length
UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Meters)      // → feet
UnitUtils.ConvertToInternalUnits(1.0, UnitTypeId.Millimeters)  // → feet
UnitUtils.ConvertFromInternalUnits(val, UnitTypeId.Meters)     // feet → m
UnitUtils.ConvertFromInternalUnits(val, UnitTypeId.Millimeters)// feet → mm

// Area
UnitUtils.ConvertFromInternalUnits(val, UnitTypeId.SquareMeters)

// Volume
UnitUtils.ConvertFromInternalUnits(val, UnitTypeId.CubicMeters)

// Angle (internal = radians)
UnitUtils.ConvertFromInternalUnits(val, UnitTypeId.Degrees)
```

---

## Error Handling Pattern

```csharp
var sb = new System.Text.StringBuilder();
foreach (var id in ids)
{
    try { /* per-element work */ sb.AppendLine($"ok {id}"); }
    catch (Exception ex) { sb.AppendLine($"FAIL {id}: {ex.Message}"); }
}
return sb.ToString();
```
Per-element `try/catch` keeps one bad element from rolling back the whole call.
