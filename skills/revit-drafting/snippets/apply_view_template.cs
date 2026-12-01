// Apply one view template to one view, or remove it with -1.
// WRITE, transactionMode auto
// INPUTS
long viewId = 0;
long templateId = 0; // from read_view_templates; -1 removes the template

var v = document.GetElement(new ElementId(viewId)) as View;
if (v == null) return $"FAIL: {viewId} is not a view";
var id = new ElementId(templateId);
if (!v.IsValidViewTemplate(id)) return $"FAIL: {templateId} is not a template that fits {v.ViewType} '{v.Name}'";
v.ViewTemplateId = id;
return $"{viewId} template now {v.ViewTemplateId.Value} {document.GetElement(v.ViewTemplateId)?.Name}, 1:{v.Scale}";
