# How the app is laid out

## What it is for
A map of the whole app: where things are, how to move windows, where the data lives. The other Help pages describe each page.

## What you do here
1. **The left bar** holds the pages in three groups: *Project* (Overview, Schedule, Rooms, Requirements), *Data* (Sources, Files, Regulations, Memory), *Handover* (Deliverables, Versions, Coordination). Below: Conversations, Skills, Agents, Log, Settings, **Collapse**.
2. **Pages and lists.** Overview, Schedule, Deliverables, Versions and Coordination fill the work area. Rooms, Requirements, Sources, Files, Regulations, Memory and the Log open as a tab in the right panel; a second click on the icon closes it. Conversations open as a side panel.
3. **The view in the middle** shows opened files (PDF, IFC, DWG, Word, Excel), each in a tab. The ◫ and ⬒ buttons put two views side by side or stacked.
4. **The agent chat** sits left of the work area and is always on: you can collapse it, not close it. **@** picks a specialist; attach files with Ctrl+V or by dragging. **Allow** or **Reject** answers the agent's questions.
5. **Windows.** Every window is a tab in a strip. Drag a tab out to float it; drag it to an edge where a zone lights up ("Pin to the left / right / top / bottom"); drop it on another strip to make it a tab there. A floating window moves with Alt-drag, resizes from its edges, minimises to a bottom button, and maximises on a double-click of its strip.
6. **Windows ▾** at the top lists this page's windows with ticks; **Reset the layout** puts everything back. The layout is remembered.
7. **Ctrl+K** opens quick search: pages, projects, sources, agent tasks, recent files, "Compare two files…".
8. **Settings → App:** *General* sets language (English / Latviešu) and look; *What's new* lists each version's changes; *Help* is these pages.

## What the agent does here
The agent works only through tools: `open_panel` opens a page, `show_source` shows a document page with the quote marked. Your decisions (accepting a fact, copying into 1.4_Nodevumi) it only proposes; they wait for your click. It cannot change the window layout.

## Good to know
- App data (settings, project data, logs, `layout.json`) lives in `%APPDATA%\Projektesana`; see *Settings → Paths and standard → App data folder*.
- The office project folders are read-only for the app and the agents.
- Changing the language affects the interface only: agent texts and documents stay in Latvian.
