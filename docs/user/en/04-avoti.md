# Sources

## What it is for
A source is a project input document from the folder `1.1_Izejas dati`: PU, technical conditions, topography, property documents. This is the app's only document list, grouped by office folder; the agents take their facts and quotes from it.

## What you do here
1. **Read again** scans the folder anew. The box at the top searches by name, role, path or signer.
2. Columns: **Name**, **Role**, **Text**, **Sheets**, **Versions**. A click on a row opens the document in the view and adds it to the Focus (what the agent receives with your next message). A photo survey is one row.
3. **▸** opens details: paths, signers, versions, **Open original**, **Compare with…**.
4. **Role** comes from the folder and is a guess. If a document is something else (say, a cadastral file in the PU folder), pick another role; **↺** returns to the folder's role. **to be confirmed** means a free folder's role is not confirmed yet.
5. **Text** shows whether the document can be read: text, OCR, no text, not read, error, waiting. An IFC row has the mark **3D**.
6. **Search index** (below) lets you try the agents' own search: words and meaning together, a question in Latvian, filter Everything / Sources / Conversations / Memory / Logs. The first time a local model is downloaded (**Download the model and build the index**); then the index updates itself. **Reindex** rebuilds it.
7. The **Regulations** block is also here (see its own Help page).

## What the agent does here
- `list_sources` and `read_source` (page by page) read the documents; `search_sources` finds lines with given words; `search_project` searches by meaning, also conversations, Memory and logs.
- `view_page` looks at a scanned page as an image; `set_source_role` changes a role.
- `set_fact` proposes a fact with page and a verbatim quote; if the quote is not on that page, the app refuses it. `show_source` opens the document at the page with the quote marked.

## Good to know
- **A citation opens its proof.** A click on a reference (in Requirements, Expert review, the profile, the fact card, search results, the agent's actions) opens the document at the page with the quoted words marked. On a scanned page the quote is found by OCR; if not found, the card says so.
- Files in archive folders are not read; above the list you see how many.
- Each version shows its date, size and the start of its checksum.
