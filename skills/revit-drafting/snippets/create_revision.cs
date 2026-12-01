// Create one unissued revision at the end of the sequence.
// WRITE, transactionMode auto
// INPUTS
string description = "";
string date = "";
string issuedBy = "";
string issuedTo = "";

var r = Revision.Create(document);
r.Description = description;
r.RevisionDate = date;
r.IssuedBy = issuedBy;
r.IssuedTo = issuedTo;
return $"revision {r.Id.Value} seq {r.SequenceNumber} no {r.RevisionNumber} '{r.Description}'";
