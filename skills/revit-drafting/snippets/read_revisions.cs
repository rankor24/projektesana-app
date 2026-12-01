// List revisions in sequence: number, date, description, issued.
// READ, transactionMode none
// INPUTS
int maxRows = 40;

var ids = Revision.GetAllRevisionIds(document);
var rows = ids.Reverse().Take(maxRows).Select(id =>
{
    var r = document.GetElement(id) as Revision;
    return $"{id.Value} | seq {r.SequenceNumber} | no {r.RevisionNumber} | {r.RevisionDate} | {r.Description}"
        + $" | issued {r.Issued}";
});
return $"{ids.Count} revisions, newest first, {Math.Max(0, ids.Count - maxRows)} omitted\n" + string.Join("\n", rows);
