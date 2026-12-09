# Projects

## What it is for
The project list: here you add an office project folder, see the state of all projects in one place and open the one you will work on. Open the window by clicking the project name in the top bar, or through Ctrl+K.

## What you do here
1. **Add project…** Pick the office project folder whose name starts with the BD code. The app opens it and scans it at once; a bar shows progress (folders, checksums, text).
2. At the top, **Needs attention today** shows what is urgent across all projects; a click takes you to the right page.
3. Each project card shows the BD code, stage, path, findings, **Changed in 30 d**, **Next deliverable** and **Deadline**. The **Waiting for you** line says what the agents wait for from you: things to confirm, questions, failed jobs, gates. Cards with something waiting for you come first.
4. If an agent is working in a project, the card shows its work with a ■ button (stop); jobs waiting in the queue are marked "queued".
5. Buttons: **Open** (opens the project and switches to Overview), **Scan** (reads the folder again), **Remove** (takes it off the list; the office folder and the app's data stay).
6. For free folders (from 1.1.8) the app asks once what role they have: pick one from the list and press **Confirm**. The answer is remembered for this project.

## What the agent does here
- The skill `/project-start` checks the roles of documents and proposes the project facts (address, cadastral designation, client, area, floors) with the page and a verbatim quote; you only confirm.
- The tools `list_sources`, `read_source`, `extract_candidates`, `set_fact`, `set_source_role` and `get_profile` work on the scanned documents.
- The agent may scan a project by itself. Adding or removing a project and confirming a folder's role wait for your click.

## Good to know
- The app reads only the folder `01_Projektesana\1.1_Izejas dati` (`01_Projektēšana` also works; if the project keeps its 1.x folders directly in its root, it reads those). Nothing is written to the office folder.
- A folder's role comes from its number: 1.1.1 Iepirkums, 1.1.2 Īpašuma dokumenti, 1.1.3 Fotofiksācija, 1.1.4 PU, 1.1.5 Tehniskie noteikumi, 1.1.6 Topogrāfija, 1.1.7 Ģeoloģija.
- Files in archive folders are counted but not read. After a scan you see how many files are new, changed and gone.
- If the project folder cannot be reached, the card shows **folder not available**.
