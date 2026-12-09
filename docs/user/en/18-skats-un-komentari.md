# View and comments

## What it is for
The view opens PDF sheets, Word, Excel and Markdown files, DWG drawings, IFC models (3D) and comparisons. You write notes on them; the agent reads them in its next message.

## What you do here
1. **Open a file** from the lists Sources, Files or Versions: it becomes a tab. In the **View** row, ◫ puts two views side by side, ⬒ one above the other, ▭ goes back to one. With two views you can tick **camera** (both cameras move together) and **sheet** (both documents change page together).
2. **Side windows** open with the buttons in the same row; drag them and pin them to the edges:
   - **Properties**: the selected element's class, name, GlobalId, type, property sets; button **→ agent**.
   - **Element tree**: project, building, storey, elements; a click selects an element and flies the camera there.
   - **IFC metadata** and **File metadata**: schema, project, application, author, date, storeys; name, role, kind, folder.
   - **Comments / BCF**: the open file's notes, state *open*, *waiting for you* or *closed*; buttons **Close**, **Open again**, **Not OK**. A click on a note takes you to the element or page.
3. **Comment tools** is one window with a column of icons; names are in the tooltips. **Screen area** works on any page. The view also has **Note**, **Line**, **Circle**, **Rectangle**, **Draw**, **Sketch**; a model adds **Isolate**, **Show all**, **Colour by**. The chosen colour goes with the next comment. A tool that needs words opens a box (Enter saves).
   - On a PDF page: press **Note**, type the text, then click on the page.
   - In an IFC model: select the element first; the note is attached to it with the camera view.
   - The 💬 icon lists the page's open comments with **→ agent**, **→ task**, **close**.
4. **Placement**: the tools start in the column beside the chat. Drag them to float, pin to any side or join a tab group; dropped on another window's edge they stick like a sticker. **To the column beside the chat** brings them back. **Windows** → **Reset the layout** restores everything.
5. **BCF**: in **Comments / BCF** the button **Piezīmes → BCF** saves the notes on elements as a BCF file in the project's exports folder and opens it (Solibri, Navisworks, BimCraft).

## What the agent does here
The agent sees notes (`list_pins`), answers them (`add_comment`), puts a note on a page or element itself (`add_pin`) and marks a note done (`resolve_pin`): it then waits for you. In the view it shows a source with a quote (`show_source`), selects, isolates and colours elements (`highlight`, `viewer_isolate`, `viewer_colour`), flies the camera (`viewer_fly_to`), splits the view (`viewer_split`) and draws a sketch (`draw_sketch`).

## Good to know
- Only you close a note; the agent can only mark it done.
- **Note** and **Sketch** on a model need a selected element with a GlobalId.
- The side windows are empty until an IFC is open and an element is selected.
- Each page (Versions, Requirements and others) also has its own comment tools, for example **Justification**.
