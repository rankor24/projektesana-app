// Create one empty schedule for one category.
// WRITE, transactionMode auto
// INPUTS
BuiltInCategory category = BuiltInCategory.OST_Doors;
string name = "";

var s = ViewSchedule.CreateSchedule(document, new ElementId(category));
s.Name = name;
return $"schedule {s.Id.Value} '{s.Name}' for {category}";
