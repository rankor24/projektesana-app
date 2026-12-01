// Duplicate one view. This is the only way to get a new legend or a schedule built on an office one.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
string option = "Duplicate"; // Duplicate, WithDetailing, AsDependent
string name = "";

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var opt = (ViewDuplicateOption)Enum.Parse(typeof(ViewDuplicateOption), option);
if (!v.CanViewBeDuplicated(opt)) return $"FAIL: {v.ViewType} '{v.Name}' cannot be duplicated with {option}";
var copy = document.GetElement(v.Duplicate(opt)) as View;
copy.Name = name;
return $"view {copy.Id.Value} '{copy.Name}' from {viewId}, {option}";
