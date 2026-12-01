// MEP picks to strings: origin for fittings. curve is for the string test in mep.md only, use place_mep_chain.cs.
// curve needs the element drawn in VIEW_ID: outside the view range it prints NO REFERENCE. READ, transactionMode none
long VIEW_ID = 0;
var PICKS = new (long id, string how)[] { (0, "curve"), (0, "curve") };   // in order along the chain

var view = document.GetElement(new ElementId(VIEW_ID)) as View;
if (view == null) return "ABORT: view not found";
Reference Pick(Element e, string how)
{
    if (how == "origin")
        return Reference.ParseFromStableRepresentation(document,
            $"{e.UniqueId}:0:INSTANCE:{((FamilyInstance)e).Symbol.UniqueId}:1:SURFACE");
    var options = new Options { ComputeReferences = true, IncludeNonVisibleObjects = true, View = view };
    var curve = e.get_Geometry(options).OfType<Curve>().OrderByDescending(c => c.Length).FirstOrDefault();
    return how == "curve" ? curve?.Reference : null;
}
string Row((long id, string how) p)
{
    var r = Pick(document.GetElement(new ElementId(p.id)), p.how);
    return $"{p.id} | {p.how} | {r?.ConvertToStableRepresentation(document) ?? "NO REFERENCE"}";
}
return string.Join("\n", PICKS.Select(p => Row(p)));
