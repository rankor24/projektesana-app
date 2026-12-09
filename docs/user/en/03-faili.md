# Files

## What it is for
The project's folder tree as in Explorer, with what the app knows laid over it: each file's role and whether the agent reads it. You open, search and compare files here; you cannot change them.

## What you do here
1. Pick a root at the top: **Projekta mape (birojs, tikai lasāms)** (the office folder, read-only), **Nodevumu uzmetumi** (draft deliverables) or **Lietotnes dati šim projektam** (the app's data for this project). A root that does not exist yet is greyed out.
2. Open folders with ▸; contents load one level at a time. Archives open like folders.
3. The box filters what is loaded; **Search** (or Enter, 2+ letters) looks through all names below the root. **Back to the tree** returns.
4. A file has the buttons **Open**, **⇄** (compare with another file, A | B), **+ Focus** (hand it to the agent with your next message) and **In Explorer**.
5. If there are too many entries, the app shows the first ones and says how many are not shown; search more precisely.

### How files open
- **PDF** in the app's viewer, with zoom and text or area selection.
- **IFC** in the 3D view; the app saves no model changes, they go through Revit.
- **DWG** in the app's drawing view; drag to pan, wheel to zoom.
- **Word** (.docx, .docm, .dotx) and **Markdown** as a document; **Excel** as a table with sheet tabs; **Outlook** (.msg) as an e-mail. They offer **Text** (what the agent reads) and **Open original**.
- **.doc and .rtf** open as a PDF made by Word (up to half a minute the first time); without Word the text remains.
- Anything else opens in the PC's own program.

## What the agent does here
- `list_dir`, `find_files` and `read_file` read files (also the text of PDF, DOCX, XLSX). `show_source` and `open_panel` open a file or page in your view; `view_page` looks at a PDF page as an image.
- For the view: `viewer_select`, `viewer_isolate`, `viewer_colour`, `viewer_fly_to`, `viewer_split`, `highlight`.
- The agent writes its own files into its work folder in the app; a path in an office project folder is refused.

## Good to know
- The office folder is read-only: even your click does not let the agent write there. You copy into `1.4_Nodevumi` yourself.
- The mark **not a source** means the scan did not register the file, so the agent does not see it.
