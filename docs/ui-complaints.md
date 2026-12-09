# UI design: Boris's complaints and what they require

Collected from the Phase 9 / version 2.6 sessions (2026-11-19 and 2026-11-20). His words are quoted as he wrote them. Each item
says what was built, what is still open, and where it stands. Status is as of version 2.6.2 plus the unreleased window-controls
fix (`14e0b8a`). "Open" means nothing has been done about it yet.

## 1. Principles he has stated (the rules every UI change has to meet)

| # | Principle | His words |
|---|---|---|
| P1 | The app copies BIM Crew's window system, whole | "look in bim-crew and copy whole thing how it works" · "I REPEAT AGAIN SEE HOW BIM CREW HANDLES IT!!!" |
| P2 | Every panel and tab is movable and detachable | "ALL PANELS MUST BE DETACHABLE AND COMFORTABLE TO MOVE AROUND" · "all panels and tabs are movable, so no matter how they start" |
| P3 | The app remembers how he arranged things | "make sure app remembers how panels were set up by user if it was changed" · "Thats the whole point of them staying where i placed them" |
| P4 | Nothing reloads or disappears when the page changes | "each time pages changes ifc viewer has to reload, why? why windows not persistent?" · "Why windows not staying visible when i switch page like in bim-crew?" |
| P5 | Every control is visible and clear | "UI IS NOT CLEAR TO SEE ALL BUTTONS" · "why they dissapear of the screen?" |
| P6 | The whole UI is one style at one scale | "its scale is wrong comparing to other app text and buttons sizes" · "so one style?" |
| P7 | Pages behave consistently | "Why only Overview, Schedule and Delivery keep as main view ... why others all opening as right side tabs?" |
| P8 | Not cluttered, readable | "Look how overcluttered it gets" · "all panels Tabs and so on are very hard to read and understand. UI still needs a lot more polish" |
| P9 | Start places do not matter, the setup does | "headers work differently now ... no matter how they start" |
| P10 | Real screenshots, not drawings | "what the fuck is that? place screenshots" |
| P11 | Everything must be reachable | "are you sure all systems have page and panel and easy accessible?" |
| P12 | Do not put useless things in | board comment: "not placing useless stuff" |

## 2. The complaints

### A. The Whiteboard plan against what was built

| # | Complaint | Status |
|---|---|---|
| A1 | "I dont see Comment Tools bar as is planned in 'Projektesana UI layout plan'" | Built as a column in 2.6, then made a window. The placement is still wrong, see B1. |
| A2 | "place current each page onto Whiteboard to compare with what we planned. Analysis what you missed and differed" | Done. 32-row gap table (X1–P6) with a verdict per row, then decision table at x=5450. |
| A3 | "what the fuck is that? place screenshots" | Done. My wireframes were removed, real screenshots placed. |
| A4 | "update Projektesana UI layout plan with new screenshots and analysis of features" | Done. Section "Version 2.6 as built", 10 screenshots plus a feature table. |
| A5 | Board marks: "HEADERS EXIST" on the Koordinācija / Versijas / Telpas / Pārskats header rows | Taken as settled: those rows were dropped from the work. |
| A6 | "if it differs think if now is better for my overall vision and should be kept as is?" | Answered per row in the decision table (D10: kept as built). |
| A7 | "Can we edit BIm-craft viewer too? ... UI is very weak in bim-craft now can be more compact tool belts and panels" | Done through our own add-on: 13 px type, the app's palette, dark, metric units. See E2 for what is left. |

### B. Where things are (placement and consistency)

| # | Complaint | Status |
|---|---|---|
| B1 | "Comment tools not in the approved places, why at the top?" (the plan: a slim column at the canvas edge) | Open. The slim slot beside the chat dock is planned, not built. |
| B2 | "wy commenting tool bar not attachable like all other?" | Done in 2.6.1: it is a window (`tools`) that floats, docks on any side, joins a tab group, pops out. |
| B3 | "Why only Overview, Schedule and Delivery keep as main view and force IFC viewer to be split horizontally? Why these 3 pages not together on left menu sidebar? why others all opening as right side tabs?" | Open. Waiting for his choice between A (every page opens beside the viewer) and B (every page is a main page). |
| B4 | "why split in the middle is not movable?" (page panel against the viewer, and two viewer panes) | Open. A drag handle with a remembered position is planned. |
| B5 | "Look how overcluttered it gets" (right dock with Changes / Sources / Requirements / Memory / Regulations / Files / Rooms, bottom dock with Versijas and Koordinācija windows, the model squeezed to a sliver) | Open. Planned: docked windows belong to their page and are shown only there. |
| B6 | "A lot of functionality for 2D not in place ... PDF/DWG/DOCS diff not in place and not visible in app or unaccessible" | Done in 2.6: Compare two files (Versijas, ⇄ in Faili and Avoti, Ctrl+K, the agent), PDF overlay or A \| B, DWG in CadCraft, documents word by word. |

### C. Windows: moving, resizing, staying

| # | Complaint | Status |
|---|---|---|
| C1 | "Resizing windows inside app sticks still sticks to mouse and laggy" | Fixed in 2.6.1: cover sheet over iframes, and geometry written straight to the element, so contents are not redrawn per pixel. |
| C2 | "even moving windows not working, they fly back to same place" | Fixed in 2.6.1 (the drop position was read from a stale value). |
| C3 | "Why windows not staying visible when i switch page like in bim-crew?" | Floating and docked windows share one layout since 2.6.1. Piling up is the open side of this, see B5. |
| C4 | "each time pages changes ifc viewer has to reload, why? why windows not persistent?" | Fixed in 2.6.2: the viewer and the 3D scene stay mounted and are only hidden. |
| C5 | "copy whole thing how bim-crew works, with bigger resize handles" | Mostly done in 2.6.1: shared layout, direct drag, 10 px edges and 22 px corners, Alt+drag, maximize. Not done: BIM Crew's edge-snap preview (half / quarter / full screen). |
| C6 | "if you set some default opening size for windows its all too small" | Fixed in 2.6.1: a new window opens about 55% × 72% of the screen, never under 720 × 520. |
| C7 | "app should open full Maximized size by the way" | Fixed in 2.6.1. |
| C8 | "I dont like how windows contolls look and behave, why they dissapear of the screen?" | Fixed in the source (`14e0b8a`, not in the 2.6.2 exe): tabs scroll in their own area, the buttons are pinned icons with tooltips, × shows on the front tab and on hover. |

### D. The chat

| # | Complaint | Status |
|---|---|---|
| D1 | "What the hell is that Conversation list? Chat is unusable that way." | Fixed in 2.6.2. |
| D2 | "NO APP ON A PLANET PUTS IT IN A CHAT" | Fixed in 2.6.2: the list is its own window, "Sarunas" (BIM Crew's Chat history), opened from the rail or one slim button in the chat header. The header keeps one line. |

### E. Readability and polish

| # | Complaint | Status |
|---|---|---|
| E1 | "all panels Tabs and so on are very hard to read and understand. UI still needs a lot more polish" | Partly: the tab strip (C8). Open: the rest of the pass below. |
| E2 | The BimCraft frame shows its website chrome ("Dev shell" badge, "About BimCraft", help button, PAPER / MODEL toggle) | Open. To hide in the shared stylesheet; same for CadCraft. |
| E3 | The Models table in the bottom dock is spread wide: the folder on the far left, the file name in the middle, the size on the far right | Open. |
| E4 | The comment tool bar's chips are low-contrast and dashed ("pick on the page") | Open. |
| E5 | "What is that?" (the Schedule key floating over the top bar) | Fixed (own class `gkey`, in 2.6.1). |
| E6 | CadCraft: "ca-craft ui also then needs adjustment in scale of text and buttons like bim-craft had" · "make PDF comparison viewer ... in style of new redesigned for our app size ... so one style? maybe even docs?" | Done in 2.6: BimCraft, CadCraft, the PDF and document viewers share one stylesheet and the same compact bar. |
| E7 | A red "null" box at the top of the Agents window (first screenshot, 2026-11-20) | Open. I could not trace it by reading; needs a reproduction. |

## 3. Open, in order of how often he has raised it

1. **One way for every page to open** (B3), waiting on his pick of A or B. It decides the rest of the layout.
2. **Overcrowding** (B5): docked windows belong to their page.
3. **Comment tools in the right place** (B1): the slim slot at the canvas edge.
4. **A movable split** (B4).
5. **The readability pass** (E1–E4): BimCraft chrome hidden, the Models table, low-contrast chips, and tab titles that say what the tab is.
6. **BIM Crew's edge-snap preview** (C5) if he still wants it.
7. **The "null" box** (E7).

## 4. How to work with these (from how he reacted)

- A UI change goes in only after the layout rule behind it is clear; he stopped an unannounced redesign with "changes not approved yet".
  What he has approved counts: the rows of the OpenMausBot adoption plan (new Settings, Agents page by department, the BD team) are approved UI and get built, not postponed.
- State the plan in a few lines first, then do it. Long questions annoy him; a wrong guess annoys him more.
- Do not run his real project in the app to test (his own rule). Pure logic goes into tests; how a drag feels is his to judge, and I say so.
- Read BIM Crew's code before inventing a behaviour: every time I invented one (the conversation list, the per-page layouts, the top tool bar) it was wrong.

## 5. Second round (2026-11-20, on version 2.6.3)

After "layout plan C" he looked at the real app again. His words, the rulings they contain, and what was done (version 2.6.4).
**Rulings (these replace earlier ones):** the list pages (Files, Sources, Requirements, Regulations, Memory, Rooms) open in the RIGHT
panel and stack there as tabs; the conversations are a SIDE panel like BIM Crew's session sidebar; the approved design is the
Whiteboard "Projektesana UI layout plan", not an idea of mine ("see fucking artifact where all approved design is modeled").

| # | Complaint | Done in 2.6.4 |
|---|---|---|
| 1 | "Because of 7 buttons windows cant be resized smaller. I dont like this at all. Window should just be able to snap when moved around, with highlighted areas where it can dock into." | A floating window's strip has two buttons (pop out, minimise); the dock-side and maximize buttons are gone. While a window is dragged, the four dock zones (bands at the work area's edges, 110–260 px deep) are drawn and the one under the pointer is lit; dropping there docks it. Minimum size 280 × 200. |
| 2 | "Why comment tool not availible always? it needs quick sceen area grab tool and annotations." | The tool bar always has "Ekrāna apgabals" (screen area), on every page and without a project: drag a rectangle on the window, draw on it (arrow, rectangle, circle, free line, six colours, undo), send: the picture goes into the chat as an attachment. The model viewer's frame is in the picture. |
| 3 | "Tabs visually not clear that these are different tabs and not just some buttons." | Tabs are cards: a border, rounded top corners, a darker strip; the tab in front has the panel's colour and an accent edge and is open to the panel below. |
| 4 | "Conversations why opens in floating window? was decided its a sidepanel SAME AS BIM-CREW" | The rail item and the chat's button open the conversations as the left side panel (between the rail and the chat), resizable, with a button to make it a window. |
| 5 | "Revert back so Files panel opens on right side panel and so other pages can stack in one panel when all opened." | Every list page docks on the right as a tab of one panel (520 px); opening another adds a tab; a second click on the tab in front closes it. |
| 6 | "Why coordination just auto opens all IFC models? remove that" | The 3D scene opens nothing by itself. A strip above it lists the models with a tick each; the choice is remembered per project; a click on a matrix row adds that model. |
| 7 | "Why Rooms, Requiremets and other panels opening on left side of the chat? that wasnt decided anywhere." | Same as 5: they open on the right. Nothing but the chat (and the conversation panel, when opened) is left of the viewer. |
| 8 | "There is no reference tab, what the hell is Coordination matrix even doing? I closed this panel and cant open again" | The reference is not a hidden tab beside the chat any more. The matrix, with no reference yet, has a "create the reference from the models" button of its own. The page's top strip has "Matrica" and "Atsauce" buttons that open or close those windows, so a closed one is one click away. |
| 9 | "In Chat what is Chat and What is room? where it came from? remove all redundant stupidities." | The Chat \| Room tabs, the room feed and the note box are removed from the chat. |

**Open after this round:** the readability pass beyond tabs and strips (BimCraft's website chrome, E2); the full comparison of every page against the board's
frames; BIM Crew's half / quarter / full-screen snap sizes (the zones dock to a side, they do not size a window).

## 6. Schedule page (2026-11-20, version 2.6.5)

His words: "Schedule page not complete. We Planned more of a grannt style calendar for whole project posmi seen and nodevuma
milestones. Calendar should be more usable like bim-crew, clicking adding tasks. Tasks creation small popup window same as bim-crew."

| Requirement | Done in 2.6.5 |
|---|---|
| Gantt-style calendar for the whole project | Grafiks opens on a Gantt (first tab): one date axis (months, Mondays), zoom Year / Quarter / Month / Week, a red line for today, "Šodien" scrolls back to it. |
| Stages (posmi) seen | Six stage rows. The bar is the stage's dates (set by clicking the row: the app had no stage dates before, they are kept per project); with none set, the span of the stage's own deliveries and clocks, drawn hatched; with nothing, no bar. The current stage is blue, a stage outside the contract is dim. |
| Deliveries (nodevumi) as milestones | ◆ on the stage row: hollow planned, green sent, red late; a click opens Nodevumi at that delivery. TN and approval clocks are thin bars (red when late). |
| Clicking adds tasks | Click an empty place on the task rows, or a day in the month / week calendar: BIM Crew's small popup opens where you clicked. |
| Small task popup, same as BIM Crew | Title, date, until, priority, assignee, status, notes, checklist; edit saves each field as you leave it, create saves once; Esc or a click outside closes. Left out on purpose: reminder, repeat, time of day (nothing in the app uses them). |
| Usable like BIM Crew | A task is a bar: drag it to move, drag its ends to change its first / last day; click it to edit. Month and week task chips open the same popup. |

**Not checked live:** the look and feel in the running app (I do not drive his app); the maths, data and checks are covered by tests 9.19 and 8.5.

### 6.1 Grafiks mouse navigation (2026-11-24, not yet built into a release)

His words: "Improve Grafik navigation so it pans/zooms with mouse and edits". Nothing more was said; what follows is what the
code now does, written by the session, not his rulings. BIM Crew's own timeline was not read (its folder was not reachable
from the cloud session), so the wheel rules below are a proposal for him to confirm.

| Need | Now (`src/renderer/panels/Gantt.tsx`, `src/shared/gantt.ts`) |
|---|---|
| Zoom with the wheel, at the pointer | Ctrl + wheel anywhere, or the plain wheel over the date ruler. Fast wheel ticks no longer jitter: each tick counts from the zoom already asked for, not from the last drawing (test 19.1). A pinch step is scaled up. |
| Pan | Drag an empty place (as before); the middle button pans from anywhere, over bars too; Shift + wheel and a trackpad swipe sideways (browser's own). The plain wheel over the rows scrolls them, and pans sideways when there is nothing to scroll up or down (it did nothing before). |
| Edit tasks | Drag a bar to move it, drag its ends to change the first / last day (as before). New: the dates show beside the pointer while dragging, the window scrolls when the pointer reaches its left or right side, and a save that fails puts the bar back (before it stayed where it was dropped). |
| Edit stages | New: a stage bar with dates of its own moves and resizes the same way (saves through `stages.setDates`). A hatched bar (drawn from deliveries, no dates set) is not draggable: click it to enter dates. |

**Not checked live:** the feel in the running app. `npm run typecheck` and the i18n test could not run in the cloud session (the npm registry is blocked there); `test/19.1-gantt-view.test.ts` ran.

## 7. Versions, Revit files, Settings (2026-11-20, version 2.6.6)

His words: "Why Versions for sheets not proposing same as Models proposing list of IFC from folders? DWG and PDF should be checked
separately PDF vs PDF versions, DWG vs DWG versions, but and also they have to be same PDF=DWG. Why revit files not listed from folder
as well? if specific Revit file is opened app will understand? Why in settings Bim craft libraries shown? delete or show all others too.
Settings need to be split up thematically in tabs same as bim-crew."

| Complaint | Done in 2.6.6 |
|---|---|
| Sheet versions not listed from the folders like the IFC models | Lapu izmaiņas lists every PDF and DWG under 01_Projektesana (the same walk as Models, `listProjectFiles`), one row per drawing (name without `_01`/`_v2`). Arhīvs files are in the chain, marked dim. Filters: all · with several versions · PDF ≠ DWG. |
| PDF vs PDF, DWG vs DWG | Each drawing has a PDF chain and a DWG chain (ordered by revision suffix, then date). Tick two of one kind (a tick of the other kind starts over) or "PDF ⇄" / "DWG ⇄" for the last two: PDF opens the sheet compare and fills the sheet-by-sheet list above, DWG opens CadCraft's compare. |
| PDF = DWG | Per drawing: sakrīt (newest PDF and DWG same suffix), versijas nesakrīt (`_02` vs `_01`), DWG jaunāks (DWG saved > 1 h after the PDF), tikai PDF / tikai DWG. A name-and-date check, said so on the page: the drawings' content is not compared. |
| Revit files not listed | The Revit tab lists the .rvt files of the project folder (Revit's `.0001.rvt` backups counted, not listed), each with "Atvērt" (opens in Revit). |
| Does the app know which Revit file is open? | Yes: it asks Revit for the open document's path (`Document.PathName`). Same path = "šis projekta fails" and the row is marked "atvērts Revit"; only the name matching (a local copy of a central model) is said as such; a file from elsewhere = "nav no šī projekta mapes". |
| BimCraft libraries shown in Settings | Replaced by one Components table on the Integrācijas tab: Revit MCP, BimCraft, CadCraft, each with its state and one line of what it does. The "16 libraries" count is gone; where a build copied BimCraft from is the row's tooltip. |
| Settings in thematic tabs like BIM Crew | Four tabs, BIM Crew's pill row: Vispārīgi (user, language, look), Aģents (provider, model, sign-in, usage), Integrācijas (components, Revit add-in), Ceļi (Revit server overrides, office standard PDF). The tab is remembered while the app runs. |

**Not checked live:** the look in the running app (his rule). Grouping, the PDF = DWG states, backups and the open-file match: test 5.6.

## 8. Comment tools: one icon column, always (2026-11-20, version 2.6.7)

His words (third time): "where are commenting tools gone?" · "found it through windows selector only. Why still not list with just
icons for tools? Should be compact vertical, i repeat again 3rd time."

**Why it kept coming back:** the tool bar laid itself out by its width (a CSS container query): under 200 px a column with a label
under each icon, wider a wrapped row of labelled buttons. The edge column was 96 px (icon + label), and a floating window could not be
narrower than 280 px, so a floated tool bar was always the wide labelled row. His saved layout had it floating (280 × 415).

**Ruling:** the comment tools are a compact vertical column of icons, wherever they are.

| Done in 2.6.7 |
|---|
| One layout at every width: a single column of 36 × 34 px icon buttons; the tool's name and hint are the tooltip. No labels, no width switch. |
| "Pick on the page" is an icon (⌖) too: lit when something is picked, its tooltip says what; a click clears it. Open comments: 💬 with a count badge. Colours: two swatches per row. |
| Edge column 96 → 52 px. Alone in a floating window the tools may be 60 px wide (other windows keep 280); the strip has no title and its buttons stack. With another window in the same tab group they float as a normal window. |
| Once, on start: tools floating (or minimised from floating) go back to the column beside the chat. Tools docked on a side stay there. |

**Not checked live** (his rule). Layout rules: test 9.17.

## 2026-11-24: Agents page

He asked: "Add Department view as tab in Agent page. and Edit Agent page so its Bim-crew and MousBot like".

| Done in 2.8.2 |
|---|
| The Agents page has three tabs, the app's usual tab row: Aģenti, Nodaļas, Noteikumi. The tab and the agent on screen are remembered while the app runs. |
| Aģenti is BIM Crew's agents page (AgentsArtifact.tsx): the list on the left (grouped by department, search, «+»), the chosen agent's settings beside it in the page, Saglabāt / Atcelt / Izņemt on top. Nothing chosen: «Izvēlies aģentu» with «+ Jauns aģents» (and the BD import while the team is missing). |
| The editor has OpenMausBot's bot panel on top (bot-panel/PanelShell.tsx): a hero with the agent's letters on its department's colour, its name, what it does, department · provider · model, then pill tabs for the sections (Loma, Vispārīgi, Modelis un rezerve, Rīki, Sazināšanās, Prasmes, MCP, Pārbaude). Tools and skills are chips that light when chosen. |
| Nodaļas is the team by department (drag, lead, order, rename, the import); «Labot» and «+ aģents» open the agent in the Aģenti tab. |
| Noteikumi: parallel helpers, the rules every agent gets, the Skills link, the limits. |
| Below 720 px (the page docked as a side panel) one column: the list, or the editor with «‹ Aģenti». Settings → Aģenti keeps the dialog (no room for two columns there). |
| Changing agent or tab with unsaved changes asks first. |

**Not checked live** (his rule).

## 2026-11-24: Telpas plan — pan, zoom, sort, filter

His words: "To this Room view should also add pan/zoom and add sorting filtering options" (with a screenshot of the floor plan: small rooms
are unreadable). He did not say which sort or filter options; the ones below were picked by the session from the room data, for him to confirm.

| Need | Now (`src/renderer/panels/Telpas.tsx` `TelpasPlan`, `src/shared/pan-zoom.ts`, `src/shared/rooms-plan.ts`) |
|---|---|
| Zoom | The wheel zooms at the pointer (no Ctrl needed: the plan has nothing to scroll). Same wheel steps as Grafiks. «−» «+» zoom at the centre, «Viss plāns» goes back to the whole floor. 100 % to 6000 %. Text stays the same size, so a small room shows its number, name and area once it has grown big enough. |
| Pan | Drag anywhere on the plan, or the middle button; a click that did not move still picks the room. The plan never leaves its box (no empty space). |
| Search | A box for room number or name. |
| Filter | All rooms · with differences · without differences · one kind of difference (only the kinds the floor has). The plan is laid out again for the rooms left, so a small room grows. «Notīrīt filtru» and a "shown / total rooms · m²" count. |
| Sort | Area large → small (as before), small → large, by number, by name, differences first. The order decides where each room sits in the layout. |
| Floor / filter / sort change | The view goes back to the whole plan. |

Also fixed: the plan's size was only watched when the tables were already loaded on the first drawing, otherwise it stayed 600 × 360.

**Not checked live** (his rule). The maths (pan, zoom, filter, sort) is covered by test 9.10 (`test/9.10-rooms-plan-view.test.ts`).
`npm run typecheck` and the i18n test could not run in the cloud session (no installed packages, the npm registry is blocked); the new
strings were checked against the English dictionary by script. Not tried in the app: the page's other floor-plan windows (differences, inventory).

## 2026-11-24: Telpas — delete wrong rooms, agent edits and deletes rooms

He asked: "add ability to select multiple rooms and delete them, have to allow agent to edit/delete existing rooms in app, it says it cant." (The agent's answer on screen: the app has no way to delete rows from the Rooms table; it offered only to change the role of the two source documents the wrong rooms came from.)

| Done (not built into a numbered version yet) |
|---|
| Telpas → Inventarizācija: a checkbox on each room row and one in the header (select all). A shift-click ticks the run between two rows. With rooms ticked a line shows «Atlasītas N telpas» with «Dzēst atlasītās» (asks first) and «Noņemt atlasi». Clicking a row elsewhere still opens the source page. |
| A deleted room is gone from the table, the comparison with the model, the checks and the Excel export. The table becomes a correction (the «labots» tag): the document is not read again over it, so **deleted rooms do not come back when the document is re-extracted**. «Atjaunot no dokumenta» (asks first) drops all corrections and deletions of that document. If every room is deleted, the empty table stays listed so it can be restored. |
| The agent's full rewrite (`set_inventory_rooms`) leaves out rooms that were deleted earlier and says how many it skipped, so it cannot quietly put the same wrong rooms back; `clear: true` forgets the deletions. |
| Agent: `list_rooms` now gives each room an `id`. New tools `delete_inventory_rooms` (ids or all, waits for the user's click) and `edit_inventory_room` (floor, no, name, area, height, page of one room; the agent's own change). The calls `rooms.delete` (click), `rooms.update` and `rooms.restore` are also open to the agent through `app_confirm` / `app_change`. |
| The rooms check no longer reports every model room as missing when all inventory rooms were deleted: it is skipped, as with no table. |

**Not done:** editing a room by hand on the screen (only the agent edits rooms); deleting from the Telpas page's plan view (another change is working on that view). **Not checked live** (his rule).

## 2026-11-24: Avoti → Normatīvi — "Piemērojamie normatīvi" collapsible

He asked: "Make Applicable Regulations also collapsible like Regulations."

| Done (not built into a numbered version yet) |
|---|
| The «Piemērojamie normatīvi» (Applicable regulations) header is now a click target with the same ▾ / ▸ toggle as the «Normatīvi» (library) header. Closed, the header stays and its rows, the load error and the «Rādīt neattiecīgos» / not-read footer are hidden. It starts open. |
| Same behaviour as the library section: plain per-open state in the panel (`Normativi.tsx`), **not remembered** between openings — the library section does not remember its state either, so nothing was added for one. |

No new strings (the arrows are not translated text). **Not checked live** (his rule). `npm run typecheck` and the i18n test could not run in the cloud session (npm registry blocked, no installed packages); the change is three conditions and one `useState` in an existing file.

## 2026-11-24: Chat — answered approvals fold to one line

He asked: "When commands asking approved/declined also add small button to collapse them down smaller." (Screenshot: several «Apstiprini partiju: run_command / write_file» cards stayed full size after «atbildēts», each with the whole batch text.)

| Done (not built into a numbered version yet) |
|---|
| An approval card (`ConfirmLine` in `src/renderer/shell/AgentDock.tsx`) now has a small ▾ / ▸ button at its right end. |
| **Waiting for an answer:** open, as before (batch text and «Atļaut» / «Noraidīt»). **Answered** (allowed, rejected, or answered elsewhere): it folds by itself to one line: «Apstiprini partiju: <tool>» and the answer badge. Chosen by the session, not by him: old approvals are history, and the batch is one click away. |
| The button opens or folds any card, answered or not. A card he opened or folded by hand stays as he left it; it does not re-fold when the answer arrives. The fold state is not saved when the chat is reloaded: answered cards come back folded. |

**Not checked live** (his rule). `npm run typecheck` and the i18n test could not run in the cloud session (packages are not installed); the one new string («Izvērst» → "Expand") was added to the English dictionary, «Sakļaut» already existed.

## 2026-11-24: Chat panel — decluttered (items 1–8 of his list)

He wrote (screenshots with red boxes): "1. Move model selector in chat 2. Agent name is visible below, remove 3. conversations is in sidebar, remove button 4. Lead Agent Thinking - absolutely usesless waste of space that is duplicated at the bottom too? 5. Stop button already exists 6. Why duplicated and stacked? we have full width, can be assigned to different sides. 7. Confirm cards duplicate when asking? fix that 8. Want to see Reasoning/Thinking (collapsible as option) 9. Need to have some debug or log view where can see ALL that agent does and receives like full verbose transcript in Claude." Item 9 is another change's work, not this one.

How the session read each item (the readings are the session's; he can correct them):

| # | Done (not built into a numbered version yet) |
|---|---|
| 1 | The model button («ChatGPT / Codex · gpt-… · pieslēgts») moved from the header to the message box's bar, in the empty space after «Skats: Auto / Manuāli» (the blue arrow). It reads «provider · model»; «· nav pieslēgts» is added, in red, only when not signed in (the tooltip has the full state). It still opens Iestatījumi. Long names are cut with «…» before the buttons are pushed. `AgentDock.tsx`. |
| 2 | The line under the header with the agent name and thread title is gone for the lead's chat (the name is on every run card). In another agent's thread the line stays, because nothing else says whose thread it is: **the session's choice, not his**. `ThreadPanel` in `ThreadList.tsx`. |
| 3 | The «Sarunas» button is gone from the chat (the sidebar has «Sarunas»). |
| 4 | The row «Vadošais aģents domā…» is gone: the thread on screen no longer gets a row in the jobs list (`LaneRows`). Other agents' running or queued threads keep their rows with their own «Apturēt». The bottom status bar stays as it was. |
| 5 | The row's second «Apturēt» went with item 4. The bottom status bar's «Apturēt» now shows only for a run of **another project**; for the open project, stopping is the message box's «Apturēt» (and «Apturēt visu» in the jobs controls). **The session's reading of item 5**: his red box was on the bottom bar. |
| 6 | The jobs controls (**Darbi: N**, the wave, «Pauzēt rindu», «Apturēt visu») are no longer a row of their own: they sit at the right end of the «Uzdevumi» row, so the two share one line (`LaneHead` in `Lane.tsx` passed to `PlanBlock` as `aside`). In a narrow dock they wrap under «Uzdevumi» instead of being cut. |
| 7 | An approval waiting for an answer shows **once**, in «Gaida tevi» above the chat. The chat line for it is hidden while «Gaida tevi» shows it and appears when it is answered (allowed / rejected, or answered elsewhere). `useThreads` has `pending(id)`. If another change that folds answered cards is merged too, the two fit (this one only decides when the line is drawn). |
| 8 | The model's reasoning already was a «Domā» step in the run card; it only could not be switched. New button in the message box's bar, **«Domāšana: sakļauta / atvērta / paslēpta»** (click to go round): *sakļauta* = as before (each a line, the one being written open); *atvērta* = every reasoning step open; *paslēpta* = no reasoning steps in the run card. Kept per computer (`src/renderer/reasoning-pref.ts`, localStorage), not in Iestatījumi. |

**Not done:** item 9. Reasoning is shown only if the model sends it (the ChatGPT / Codex provider may send little or none). **Not checked live** (his rule). `npm run typecheck` and the i18n test could not run in the cloud session (no installed packages); every `tr()` string was checked against the English dictionary by script, and the files were compiled for syntax only.

## 2026-11-24: Agent log (Žurnāls) — see everything the agent does and receives

He wrote (item 9 of a list about the chat panel; items 1–8 are another change): "Need to have some debug or log view where can see ALL that agent does and receives like full verbose transcript in Claude."

What the app already had: the dock's run card and the status strip (`src/main/activity.ts`, `src/shared/activity.ts`) show a short readable story, with tool inputs cut to 600 characters and answers to 2000, and no system text, no prompt, no timings. The chat transcript (`src/core/threads.ts`) keeps only the user's and the agent's messages. Neither shows what the model was actually sent.

| Done (not built into a numbered version yet) |
|---|
| **Recorder** `src/core/agent-log.ts`: every `RunEvent` of every run (the coordinator's one sink in `main.ts`) and what each attempt starts with (the model, the engine, the tools offered, the whole system text and the whole prompt: the thread runner's `attempt`) become entries in order. A helper or specialist's own run is recorded too, tagged with its lane (`subagents.ts`). Reasoning and answers that stream are one growing entry. A tool call has its whole arguments, a tool answer its whole text and how long it took; the engines now carry the whole copies next to the cut ones (`input`, `full` in `shared/types.ts`, only when they were cut), and `main.ts` takes them off before the dock and the activity lines see the event. Errors keep the provider's own text and hint. Each model turn's tokens and price are entries; the run's totals are in the list. |
| **Kept** in the run's folder: `runs/<run>/log.jsonl` (one entry per line) and `log.json` (the list row). Logs last 30 days (the two files are removed at the next start, never the folder); one run's log stops growing at 25 MB (it says so); one body is cut at 200 000 characters (marked, with the answer's real length shown). A failing disk never stops a run. |
| **Secrets**: keys, bearer tokens, JWTs, `…_TOKEN=` and `"api_key": "…"` style values and passwords are masked as `[***]` before an entry is kept, written or sent (`redact` in `src/shared/agent-log.ts`). |
| **Panel** `src/renderer/panels/AgentLog.tsx` («Žurnāls»): a tab in the right panel like the list pages (the rail's «Žurnāls» item, Ctrl+K, and a small button in the chat's header that opens the log of the thread you are looking at). It does not change the page. The run list and the transcript are split by a draggable handle (the share is remembered; side by side when the panel is wide, one above the other when narrow); the panel itself is a window like the others, so it can be resized, floated, docked or popped out. Each entry shows its time, the time since the run began, its kind, the helper it belongs to, and for a tool answer ✓ / ✗, how long it took and its size. Click opens or closes the body; «Atvērt visu» / «Aizvērt visu». Filters by kind (task, reasoning, answer, tools, errors, info), a search over titles, names and bodies, «Sekot jaunākajam» (follows a live run), copy one entry, «Kopēt visu» (the visible entries as Markdown), «Saglabāt .md» and «Saglabāt .jsonl». |
| **For the agent**: `agentlog.runs`, `agentlog.read` and `agentlog.export` are `never` in `shared/app-calls.ts`: the log is the user's debug view, large, and not for the agent's own context. |
| **Tests**: `test/21.0-agent-log.test.ts` (10 tests: order and content of entries, whole arguments and answers, masking of secrets in the file, the window's copy and memory, errors and stop, helpers' lanes, a growing block, cuts, reading in a later session, pruning, export, filters). |

**Not done:** the compaction summary text and the app's own `[lietotne]` notices are not recorded as their own entries (only the compaction's sizes and the notices as answer text); a run that was queued but never started has no log; the raw provider request (the JSON the SDK sent) is not logged, only what the app handed to the engine. **Not checked live** (his rule): the panel has not been opened in the built app; the recorder, its masking and the engines' event mapper were checked by test 21.0.
`npm run typecheck`, the whole i18n test and the contract test 0.4 could not run in the cloud session (no installed packages, the npm registry is blocked); the new files were checked with a global `tsc` (no new error against the branch before the change), test 21.0 and the layout test 9.0 ran from a scratch build, and the new strings were checked against the English dictionary by script.

## 2026-11-24: The agent asked for a click to write its own notes

He wrote: "Why agent asking to write notes? it should be allowed freely in project folder". (Screenshot: «Confirm the batch: write_file» with the text of a long `.md` analysis, and a second card «run_command» that rewrote the same note with a PowerShell regex.)

**Cause.** Since 2.6.9 `write_file` (and `copy_file`, `move_file`, `run_command`) have the level `confirm` (`src/agent/tools/general.ts`), and the gate (`levels.ts`, `Gate`) decided only by the tool's name: every `confirm` tool waits for a click, whatever the path. Nothing looked at where the file goes, so a note in the project folder asked the same as a write anywhere on the PC. Because there was no tool to change part of a file, the agent also fell back on `run_command` to edit its own notes, and that asked again.

| Done (not built into a numbered version yet) |
|---|
| The gate now asks a second question before it asks him: `freeWrite` (`src/agent/tools/project-write.ts`). A `write_file`, `edit_file` or `copy_file` (the target) runs **without a click** when the target is a plain-text file (`.md .markdown .txt .csv .tsv .json .yml .yaml .html .htm .log`) **inside the open project's folder**, and is either **new** or **a file the agent created itself** (the app remembers those per project in `<app data>\agent-files\<project>.json`, so it survives a restart). The batch card no longer lists such a call; a message with only such calls asks nothing. |
| **New tool `edit_file`** (replace a text in a file; an absent or repeated text is an error, `all: true` for every place), so the agent does not need `run_command` to fix a note. The old text is kept in `<app data>\backups\agent` first, as with `write_file`. |
| **Still asks:** any path outside the project folder (also through `..`, a folder or file link that leads out, another drive, a stream name `file.md:x`); a hidden folder (`.git`, anything starting with a dot) and Windows device names (`con.md`); a file type that is not plain text (`.docx`, `.pdf`, `.xlsx`, scripts); **overwriting or editing a file the agent did not create** (the office's own documents, even a `.md`); a project "folder" that is a drive root; `move_file`; `run_command` (also in the project folder); deletes (never). Overwriting after his click does not turn the file into the agent's. |
| The sub-agents' lanes are unchanged: a lane cannot reach `confirm` tools at all (`subagents.ts`), so it cannot write notes this way; a specialist whose spec says `maxLevel: confirm` gets the same free notes as the lead. |
| **Test** `test/21.1-free-writes.test.ts` (8 tests: what is free, what is not, own files, `edit_file`, links that lead out, the gate's batch, default without the lift). |

**Not done / his call:** `run_command` still asks even when it only touches the project folder (a command can do anything). If he also wants the agent's own notes to be freely overwritable when the file is one of the office's `.md`/`.txt` files, that is a one-line change (`freeWrite` ignoring the "agent made it" check; the old text is still kept in the backups). **Not checked live.** `npm run typecheck` and the full test run could not run in the cloud session (no installed packages, the npm registry is blocked): the new test ran from a scratch build with `zod` and the text readers stubbed, on Linux; the Windows-only parts (drive letters, upper/lower case of paths, junctions) were reasoned, not run.

## 2026-11-24: Comment tools window adapts to its shape (version 2.10.2)

His words: "Comment Tool window - can you make more dynamic so if changes to wide format, all header buttons arrange horizontally? and if wide
enough tools buttons can arrange to fit better." (screenshots: the floating tools window, a tall slim one, and a short wide one that only
showed the header and two tools with a scrollbar.)

This builds on §8 (a compact vertical column of icons); it does not undo it: narrow stays exactly the column he asked for, three times.

| Window width (its own, not the screen's) | Now (`TabGroup.tsx` sets `data-tier` from a ResizeObserver; rules in `styles.css`, `.tg-slim[data-tier]`) |
|---|---|
| under 100 px (the edge column, a slim float) | As before: window buttons stacked, one column of icons, colours two per row. |
| 100 – 139 px | Header still stacked; the icons wrap two or more per row; colours three per row. |
| 140 px and wider | Header: the grip on the left, the window buttons (to column, float, pop out, minimise) in one row on the right. Tools wrap into a grid as many per row as fit (centred, groups separated by a line); the six colours sit in one row. The page's open comments (💬) follow the tools in the grid (it no longer sticks to the bottom). |

The window stays resizable from every edge and corner; the shape follows the width as it is dragged. The width is measured with a
ResizeObserver, not a CSS container query, because a container would become the containing block of the comment box and the comment list
(they are fixed to the screen) and move them. **Not checked live** (his rule): typecheck and the focused tests run on his PC, see the release note.

## 2026-11-24: Parallel chats stayed "Queued"; a streamed answer lost its start; the run card repeated his message (version 2.10.3)

His words: "Why paralel chat not working and staying in queue?" (screenshot: a second Lead agent conversation, «Saruna» 16:01, showed only "Queued" while «Saruna» 15:47 was answering; Jobs: 2.)
And: "When i was switching chat sessions, it was responding, so i see only part of the response that was generated only when i opened chat page." (screenshot: the answer began in the middle of a sentence, while the Žurnāls log had it whole.)

And: "Why my message duplicated in response task?" (screenshot: under his message bubble the run card was titled with the same words.)

**Cause of the repeated message.** The run card's title was the first line of what was asked (`taskTitle`, 90 characters), which for a message typed in the chat is the message bubble right above it.

**Cause of the queue.** `pickNext` (`src/core/queue.ts`) skipped any queued item whose **agent** was already running in the same project, not only one whose
own conversation was running. All Lead agent conversations are the same agent, so the second one waited until the first ended. That rule came with the first queue
(phase 11, "one run per agent") and was never needed for safety: the run's state is per conversation (history, model, context are keyed by thread id), the write
locks are keyed by run, and the one Revit has its own seat.

| Done in 2.10.3 | |
|---|---|
| Two conversations of one agent now run side by side. A conversation that is itself still answering still refuses a second message from the user (it never piles up unseen). | `pickNext` |
| The slot limit stays (Iestatījumi → Aģenti, "parallel agents", default 3; a run waiting for an approval holds no slot). | `maxParallelAgents` |
| **Why something waits is shown**, in the chat ("Queued" line) and in the other-conversations row: the queue is paused, the agent is paused, the wave hit its limit, the conversation is still answering, or "Waiting for a free slot: 3 of 3 agents are working (Settings → Agents)". | `waitReason`, `QueueView.why`, `whyText` in `Lane.tsx` |
| **Revit is still one connection.** A run that is offered Revit tools takes the seat; a second run at the same time starts **without** Revit tools and its prompt says who has Revit. The holder is now named with its conversation (agent, title, time) instead of just "Lead agent", in that prompt and in the write-lock messages. | `thread-runner.ts` |
| **Streamed text is kept per run, whatever is on screen** (`shell/chat-lines.ts`): one window-wide listener builds each run's chat lines from its first event; coming back to a conversation whose run went on, the dock puts the whole text back with the run card instead of starting from the first event after the return. The buffer of a run is dropped when it ends (the saved history has the answer from then). | `chat-lines.ts`, `AgentDock.tsx` |
| The row «Lead agent thinking… Stop» in the screenshot was **not** the conversation on screen (that one has no row since 2.10.0): it was the other, running conversation. Such rows stay (they are how another chat is reached and stopped) but now name the conversation and its time, so two chats of one agent can be told apart. | `Lane.tsx` |

| The run card is titled with a task template's label when the run came from one, else «Uzdevums». His words are no longer the title; they stay one click away under «Uzdevums aģentam» in the card. The bottom status strip still shows the first line (it is not next to the message). | `template` on the start line (`shared/activity.ts`, `main/activity.ts`), `RunCard.tsx` |

**Not changed / his call.** The Revit seat is taken for a whole run, even when the run never calls a Revit tool; a second Lead chat that needs Revit while the first holds the
seat is told to ask him. Taking the seat only at the first Revit call would fix that, but the Revit server is chosen when the run starts; say if he wants it.
**Test** `test/21.2-parallel-chats.test.ts`. **Not checked live** (his rule).

## 2026-11-24: The agent clicked through Revit with a PowerShell script (version 2.11.0)

His words: "What is that command, why its asking permisions for literally all actions?" (the card «Lead agent · confirm the batch: run_command» with a script that finds "2. STĀVA 001" in Revit's project browser with Windows UI Automation and clicks it); then "doesn't use the Revit MCP view tools and falls back to shell commands. **never allowed**"; then, after the agent answered "the tools available in this session can't activate [the view] … I reported the missing command": "I dont understand why it says there is no such tool. add it then. mcp should be bundled with projektesana-app and installed at same time. improve revit mcp so it can open views and all it needs."

**Cause.** The Revit MCP server has no tool that opens a view, changes a schedule, or writes a parameter value (`operate_element` selects, colours, hides; nothing sets a parameter), and `send_code_to_revit`, the one tool that could, is never the agent's. So the agent had no way to do its task, and fell back on `run_command` (every `run_command` asks for a click, because a command can do anything).

| Done in 2.11.0 |
|---|
| **`run_command` can never drive Revit.** `revitShellBlock` (`src/agent/tools/levels.ts`) refuses before any click: UI Automation, `SendKeys`, window messages and similar (any window, not only Revit's: a script that does not name Revit can still click in it), taking hold of a Revit process (`Get-Process`/`Stop-Process`/`taskkill`/`Start-Process` with Revit), and the side door round the MCP (`RevitMCP\instances`, `Revit.exe`, journal files). The refusal names the tools to use. A refused command is also left out of the card of the other calls in the same message, and `run_command` itself refuses it where it would run. Ordinary commands, and commands on `.rvt` files (copy, list), still run. |
| **New agent tools** (`src/agent/tools/revit-model.ts`, short snippets through the app's own Revit client, a nonce on every reply): `revit_list_views`, `revit_open_view` (by id or exact name), `revit_get_view_settings` / `revit_set_view_settings` (category visibility such as Rooms, view template, crop, plan view range, phase: the "why are rooms not on the plan" tools), `revit_get_schedule` / `revit_set_schedule_filter` (add, set, remove, clear), `revit_list_models`, `revit_read_parameters` (by category or ids, **also from another open or linked model**, rooms with `placed` and area), `revit_set_parameter` (one parameter on many elements, custom ones like "Lietotāju skaits"; numbers with units are written as Revit reads them typed, never raw). Reads and opening a view run at once (level `run`, so a lane or a specialist only has them if its spec lists them); every change is `confirm`, per batch, and only on the project's working copy (the same rule as every `revit_*` batch). |
| **Standing text:** the system prompt (rule 6) and the Revit rules (rule 8) say: never a shell for Revit; these are the tools; if one is missing, say what is missing. |
| **The Revit MCP is bundled and kept in step.** The server and the add-in already shipped inside the app (`resources/revit-mcp`, from the Revit MCP bundle at build time). Two gaps closed: (1) the server inside the app now wins over an older `Revit-MCP-Node` install in `%LOCALAPPDATA%` (it was the other way round, so an old install could hide the shipped one); (2) at every start the app compares the add-in it ships with the one in `%APPDATA%\Autodesk\Revit\Addins\<year>` for each Revit year on the PC (`syncAddins`, a fingerprint file next to the plugin) and puts its own in place when it is missing or another version: no click, the old plugin is backed up first, the user's `commandRegistry.json` kept. If Revit holds the files it is tried again at the next start (the line is in the app log); Settings → Integrācijas still has the manual button. |

**Not done / his call:** the Revit MCP's own source is a separate project (`D:\Code\BIM\revit-mcp`, packaged by `packaging\Build-Bundle.ps1`), not in this repository and not reachable from the cloud; the new commands are therefore app-side, running through `send_code_to_revit` of the bundled server (so they work with the server and add-in as they are). Moving them into the MCP server itself (as tools of its own, so other clients such as Claude Code get them too) is a change in that project. **Not run against a live Revit:** the C# snippets are checked as text (balanced, the right API calls) and by review only; the first real call may need a fix. The setup itself does not write into Revit's add-in folder: the first start of the new version does. `npm run typecheck` and the focused tests run on his PC, see the release note.

## 2026-11-24: the missing view tools are now in the Revit MCP itself (version 2.11.1)

Follows the entry above. His words: "add it then. mcp should be bundled with projektesana-app and installed at same time. improve revit mcp so it can open views and all it needs." The 2.11.0 tools were app-side snippets; any other client of the Revit MCP (Claude Code, Codex) still had no tool to open a view.

| Done in 2.11.1 |
|---|
| **Nine native commands in the Revit MCP** (`D:\Code\BIM\revit-mcp`, commit `8b51cd3` on `bv/p1-safety`, local only: its only remote is the public upstream): `open_view`, `list_views`, `list_models`, `get_schedule`, `set_schedule_filter`, `read_parameters`, `set_parameter`, `get_view_settings`, `set_view_settings`. C#: `commandset/Services/ModelAccess/ModelOps.cs` (the Revit logic), `commandset/Commands/ModelAccess/ModelCommands.cs`; node: `server/src/tools/model_access.ts`; all in `command.json`. The server now lists 37 tools. |
| **`open_view` works across models.** The view he wanted ("2. STĀVA 001") lives in another open model than the active one (AR-11-004), which is why reading and exporting worked but opening did not. With `model`, that open model is made active first (`OpenAndActivateDocument`), then the view opens; `model` alone only switches. Reads (`list_views`, `get_schedule`, `read_parameters`, `get_view_settings`) take `model` and also work on linked models. **Every change goes only to the active model**: a change aimed at another model is refused with the sentence that says to `open_view model=…` first. |
| **The app's `revit_list_views` / `revit_open_view` take `model`** and then use the native commands; without `model` they work as in 2.11.0. |
| **An update now switches on new commands.** The installed add-in keeps its own `commandRegistry.json` (his on/off choices), and its list had 23 commands, so a new command would never have been loaded. `installAddins` (app) and `Install-RevitMCP.ps1` (bundle, `scripts/merge-registry.mjs`) now keep his list and add the commands it lacks, enabled; the log names them. |
| **Bundle.** `Revit-MCP-Bundle-2026-11-24-8b51cd3` (Downloads) built with `packaging\Build-Bundle.ps1` for Revit 2024, 2025, 2026; this version of the app ships its payload. |

**Not checked live:** Revit was closed on this PC, and a model is not opened to test on (his rule). The C# compiles for 2024, 2025 and 2026, the server starts and lists the tools, the bundle self-check passes, the registry merge has a test (`test/21.2-revit-no-shell.test.ts`). Not seen yet: `OpenAndActivateDocument` on an already-open model (the one API call whose behaviour in a real session decides if `open_view model=…` works as intended; the error then says "click its tab in Revit"), and the write commands on a real model. The add-in is placed into `%APPDATA%\Autodesk\Revit\Addins\<year>` at the app's first start, with Revit closed; restart Revit after.
**Not done / his call:** the old bundle folder `Revit-MCP-Bundle-2026-10-19-0067a70` (and its `.zip`, `.zip.sha256`) in Downloads is now superseded; delete it when he wants (a folder: not deleted by me).

## 2026-11-25: the two Revit MCP lines merged (40 tools)

Follows the 2.11.1 entry. His words (via the project chat): merge the two Revit MCPs so the app's MCP has all 40 tools.

| Done |
|---|
| **One Revit MCP, 40 tools.** `D:\Code\BIM\revit-mcp` (branch `bv/p1-safety`, local only: its only remote is the public upstream, never pushed) had 37 tools (`8b51cd3`); the zip `Revit-MCP-Bundle-2026-10-20-49242cc.zip` (31 tools) carried its full git history in `source\revit-mcp.gitbundle`. Both lines share `0067a70`. The zip's one commit (`49242cc`: `open_document`, `save_document`, `reload_links`) was fetched from that bundle and merged (commit `d97d28a`): its C# and node files came in unchanged, `command.json` is the union (35 add-in commands), the model-access packaging files and `merge-registry.mjs` were kept. Bundle `Revit-MCP-Bundle-2026-11-25-d97d28a` (Downloads) compiles for Revit 2024, 2025, 2026; its handshake lists 40 tools. |
| **The setup ships the MCP.** `electron-builder.yml` `extraResources` copies `resources/revit-mcp` (node runtime, server, add-ins 2024-2026, licenses) into the install folder; the 2.11.1 build holds all of it. The setup itself does not touch Revit's folders: the app puts the add-in into `%APPDATA%\Autodesk\Revit\Addins\<year>` at every start (`syncAddins`), for each Revit year found on the PC. Gap closed: `sync-revit-mcp.mjs` only warned when no bundle was found, so a build could ship without the MCP. `npm run dist` now runs it with `--strict` and stops. |
| **Agent levels unchanged.** `open_document`, `save_document`, `reload_links` are not in `revit-levels.ts`, so the app's agent does not get them (unknown tool = never; they open and save model files). Other MCP clients get them. Giving the agent any of them is his call. |

## 2026-11-25: steering: write to the agent while it works (version 2.12.0)

His request (via the project chat): while a chat's agent is running, Send turned into Apturēt and a second message was refused ("Aģents jau strādā"). He approved: Send stays active during a run, the extra message is held, shown in the chat where it can be edited or cancelled, and delivered to the agent after its current step (after the run if the engine cannot take it mid-run).

| Done in 2.12.0 |
|---|
| **Send stays active while the agent works.** Apturēt now sits beside Send (it shows while the dock follows a run). A message written meanwhile goes through `threads.hold` (main: `AgentSession.holdTo` → `Coordinator.hold`); a thread that is not busy any more answers `null` and the window sends the message the normal way. The old refusal stays for everything that is not the user's own chat box (routines, mail). |
| **The held message is a card at the end of the chat** (`HeldMessage.tsx`): dashed border, "Gaida aģentu — viņš to izlasīs pēc tekošā soļa", with **Labot** (edit the text in place; files stay) and **Atcelt** (take it back). Two messages in a row are one card (texts one under the other, all files, the newer Fokuss). A held card per thread, listed in `QueueView.steering`. |
| **Delivery.** pi engine: the message is handed to the agent (`Agent.steer`) and read after its current assistant turn and tool calls; the card goes and the message appears as a chat line when the agent has read it (saved in the thread, `steered` event). Edit and cancel take it back out of the agent's queue while it is still unread; "too late" once the agent is reading it. A new attempt after a wire retry or a failover is handed it again. |
| **Fallbacks.** The Claude subscription engine has no way in mid-run, and a message the agent did not read before the run ended starts a new run of the thread at once (activity log titled with the message; the chat shows the message above that run's card). A run that was **stopped** or **failed** does not send it: the card says why and offers **Sūtīt tagad**, Labot, Atcelt. |
| **Tests:** `test/21.3-steering.test.ts` (12: hold, merge, hand-over and read, withdraw, edit, stop and failure, release, runner wiring, chat-line order). Typecheck; i18n 15.2; IPC 0.4; log 21.0; chief 18.0 ran. |

**Not checked live:** the pi engine reading a steered message mid-run was tested through the runner with a scripted engine, not against a real model (his rule: he playtests). **Not done / his call:** a held message on a thread whose run waits in the queue is held until the run starts (it is not shown anywhere but the dock of that thread); attachments cannot be added or removed while editing a held message (cancel and send again).


## 2026-11-25: Comment tools window packs tight and shrinks to its contents (version 2.13.2)

Follows 2.10.2. His words (via the project chat): still not compact enough when resized. Screenshot of a ~190 px wide window: three header buttons, big empty gaps, one icon alone on a row, three tool icons spread out with padding, the colour dots on their own row, a lot of empty height under it.

**Causes** (read from the code, not guessed): (1) every group divider was a full-width line (`.ctool-sep`), so it forced a new row: the screen-grab icon sat alone before the first line, the colours alone after the last; (2) the colours were their own grid block that also took a whole row; (3) tools were centred, so the leftover width became padding around them; (4) the window could not get lower than 200 px (`MIN_H`), whatever its contents.

| Change | Where |
|---|---|
| From 100 px wide up, tools, the model's tools and the six colours flow as one run from the left; the group dividers are short vertical lines inside the run; icons 30 x 28 px; gaps 2 px. Under 100 px nothing changes: still the one column he asked for three times (§8). | `styles.css` (`.tg-slim[data-tier="s"/"m"]`) |
| The comment tools window alone may be as low as 72 px (`TOOLS_H`, one row of icons under the header); every other window keeps 200 px. | `shared/layout.ts` (`minHOf`), `FloatingWindow.tsx` |
| The window is as tall as its icons need: when he lets go of the left or right edge, the height is fitted to the re-flowed icons (shrinks when there is empty room, grows when icons are cut off). A double-click on the grip fits it at any time (also after the page's tools change). Dragging the top or bottom edge is still free. | `TabGroup.tsx` (`fitToolsHeight`), `FloatingWindow.tsx` |

**Test:** `test/9.0-layout.test.ts` (the tools window's minimum height; other windows unchanged). **Not checked live** (his rule): the fitting reads the real layout of the icons, which only the running app has.

## 2026-11-25: Moving the small comment tools window made it bigger (version 2.13.3)

His words: "weird behavior when i try to move resized smaller it gets bigger on it own" (two screenshots: the compact window, then a window about 290 x 200 with one colour dot wrapped).

**Cause (found by reading, not reproduced live: his rule).** In the layout model a resize followed by a move keeps the size exactly (checked with a script over `resize`, `focus`, `move`, `normalize`, `toggle`). The problem is on screen: every floating window has resize grips over its top corners (22 x 22 px) and top edge, and in the widened header of 2.10.2 the grip glyph «⋮⋮» sits at the far left, exactly under the top-left corner grip. Pressing the glyph to move the window started a resize from the top-left corner, so dragging made the window bigger. The top-right corner grip covered the right edge of the window buttons the same way.

| Change | Where |
|---|---|
| On the comment tools window the top corner grips are 8 x 8 px and the top edge grip 3 px (the other windows keep 22 / 6 px); the grip glyph moved 8 px right. Side and bottom grips are as before. | `styles.css` (`.fw:has(> .tg-slim) .fw-rz-*`, `.tg-grip`) |

**Not checked live** (his rule). If it still grows when he moves it, the next suspect is the tab strip's own double-click, which fits the height (2.13.2); say where he pressed.


## 2026-11-25: Context ring showed 1.18M / 262K (451%) and nothing compacted (version 2.13.5)

His words (via the project chat): the meter showed "Context 1.18M / 262K (451%)", almost all of it "base (rules, tools)", conversation about zero, "compaction starts at 200K", yet nothing was compacted. Thread on the Antigravity provider (Gemini).

**Cause (read from the code and the server's own source, and checked against the app's `usage.jsonl`).** The base is not that big. The meter showed the wrong number: for an Antigravity thread the app took the token counts of the prompt answer (`input + cacheRead + cacheWrite + output`) as "the size of the context". Google's server fills that `usage` as the **sum over every model call of the turn** (each call resends the whole history), and Gemini's input count already includes the cached part. One tool-heavy turn is 10 to 15 model calls: the real rows in `usage.jsonl` for his runs were 703,599 in + 475,258 cached + 3,790 out = 1,182,647 (his 1.18M exactly), and 1.3M, 1.7M for other turns. The "base" label came from the meter: with no messages in memory it scales the base estimate to whatever total it is given. And nothing compacted because (1) the number was not the context, and (2) Antigravity threads were never compacted at all (the engine keeps the conversation in Google's server session, so the app's compaction, which cuts in-memory messages, had nothing to cut; the button even said "Google keeps it").

The server does send the real figure: a `usage_update` notification (`used` = the prompt of its newest model call, `size` = the model's window). The app ignored it.

| Change | Where |
|---|---|
| The meter reads `usage_update`: the thread's size is the server's `used`, and the window is the server's `size` when it states one (not the catalogue's stand-in 262K). Without a `usage_update` the size grows by what the turn added (message + answer), never by the turn's sum. The run's billed counts still go to the usage log unchanged. | `antigravity/events.ts` (`antigravityContext`, `antigravityUsage`), `antigravity/run.ts`, `shared/types.ts` (`usage.context`), `thread-runner.ts` |
| For a session engine the bar splits the size into base (rules, skills, tool descriptions: the estimate) and the rest (conversation and tool results), so a long conversation is no longer all called "base". | `thread-runner.ts` (`context`) |
| An Antigravity thread past the compaction line (80% of the window, at most 200K) is compacted before the next message: the old session stays where it is (its id is recorded), a summary of the thread's chat lines is written (the summarizer is a one-off Antigravity session without the app's tools), and the message opens a **new** session that starts from the summary and the last ten lines word for word. The "saspiest" button does the same now. A failed summary changes nothing: the run goes on in the old session. | `thread-runner.ts` (`compactSession`, `sessionComplete`, `historyFor`, `compactNow`), `agent/session-compact.ts` |
| **The original is kept.** Before any compaction replaces a conversation, the whole original goes into the thread's database (`threads.db`, table `archives`: the engine, the engine's session id, sizes, the summary and the full body: for the pi engine every message with its tool calls and results, for an engine session the thread's chat lines since the last compaction). A compaction that could not store its original does not happen. The compaction line in the chat has "Atvērt oriģinālo sarunu", which reads it back (`threads.archive`, not offered to agents: it can be megabytes). | `core/threads-db.ts`, `core/threads.ts`, `session.ts` (`threadArchive`), `main/handlers/threads.ts`, `shared/api.ts`, `AgentDock.tsx` (`ArchiveView`) |
| A conversation rebuilt from the transcript (restart, new session) now also brings back the lines a session compaction kept word for word (`ChatEntry.keep`); older compaction lines behave as before. | `session-compact.ts` (`seedFromTranscript`) |

**Test:** `test/22.1-session-compaction.test.ts` (9 tests: the meter on a turn that billed 1.7M, the compaction into a new session with the old session id and the original stored, a session under the line left alone, a failing summary changing nothing, seed and plan, the archive table), `test/22.0-antigravity.test.ts` (the server's `usage_update` through a whole run on the stand-in server). Also ran: 16.2, 15.2, 0.4, 0.6, 21.0, 21.2, 21.3.

**Same rule for every provider (version 2.13.6, his words: "should be saved like that for all provider sessions").** The pi engine (every API-key provider) already summarized in memory; it now also stores the original (all messages with tool calls and results) before it does. Antigravity and the Claude subscription use the new-session compaction above. For the Claude subscription the Agent SDK's own auto-compaction is switched off (`DISABLE_AUTO_COMPACT=1` in the run's environment, `claude/run.ts`), otherwise it would compact inside the session first and lose the original; the app's line (80% of the window, at most 200K) does it instead, and the "saspiest" button works for it too. The summarizer is a one-off session of the same engine without the app's tools. Test: `22.1` (Claude case) and `claude-login` (environment).

**Not done / limits.** (1) A summary of a session thread is made from what was said (his messages and the agent's answers), not from the tool results the old session holds, as the rebuild after a restart always was; the old session itself is untouched at the engine (Google's server, or Claude's own session file). (2) The summarizer starts one extra short session at the engine per compaction. (3) With the SDK's auto-compaction off, a single turn that adds more than the room between the line and the real window would hit the model's limit; the chat then says "Konteksts ir pilns" and the button compacts. **Not checked live** (his rule): no real Antigravity or Claude run was made; Antigravity's behaviour is read from its own source (`acp_server/server.py`: `_maybe_send_usage_update`, `_extract_turn_usage`), and both engines are tested through stand-ins. Whether `DISABLE_AUTO_COMPACT` is honoured by the bundled Claude program is from its documented setting, not tried.

## 2026-11-25: the imported agents had no tools, and BPV could not edit the fleet (version 2.14.0)

His words (via the project chat): the in-app BPV said the imported discipline agents only get read tools, that modelling tools "must be granted in Settings → Agents", and that the Revit tool set lacks `delete_element` and `send_code_to_revit`. He checked Settings → Agents → BPV → Tools: every box was unticked. "Why we not have all agents setup correctly?" Then: "setup for all agents all tools and skills and allow BPV to actually edit whole fleet settings", and, when the first plan read as "all tools to all agents": "NO, LOGICALLY".

**Cause (read from the code).**
| What BPV said | True? | Why |
|---|---|---|
| Imported agents have `tools: []` | **True** | The team import (`mergeRole`, `team-import.ts`) wrote `tools: []` for every role; only the role text, name, department and skills came from the folder. |
| They only get read tools | **True, and worse for Revit** | A specialist is given every read tool of the app by itself, and the tools in its list. The Revit MCP's own reading tools (`get_current_view_elements`, …) are *not* given by themselves (`specialistTools`), so an agent with an empty list had no Revit at all. The Tools tab said "reading is always allowed" and did not list the Revit read tools, so nobody could tick them. |
| `revit.status`, `revit.views`, `revit.rooms`, `revit.files` | They are not tools | They are calls of the app (read through `app_read`), which every agent has. |
| Modelling tools "must be granted in Settings or run via lead" | **True** | `create_*`, `operate_element`, `revit_create_sheet`, `revit_save_copy`… are `confirm`/`run` tools: an agent has them only if its list names them, and a `confirm` one only with the level cap "user confirms" (the Tools tab hides confirm rows until that level is chosen). The lead (main agent) has every tool offered at its gate. |
| The app lacks `delete_element` and `send_code_to_revit` | **True, by design** | Both are `never` for every agent (`ALWAYS_NEVER`, `revit-levels.ts`; v2-design 4.2). The bundled Revit MCP has both; the app does not offer them. Kept: his correction ("logically") ruled out giving every agent everything. |
| BPV cannot edit other agents | **True** | The calls exist (`agents.save`, `agents.role.set` through `app_confirm`), but BPV had no `app_confirm` and a `run` level cap, so the confirm tools were filtered out. |
| `open_document`, `save_document`, `reload_links` | Not offered | Not in `revit-levels.ts` (unknown tool = never). |

| Done in 2.14.0 |
|---|
| **Every BD role has tools that fit it** (`src/shared/fleet-defaults.ts`). **AR**: the whole building model (levels, grids, walls, rooms, tags, sheets, plans, elevations, view settings, parameters, save, export, room inventory). **BK**: levels, grids, structural framing, its own model, sheets. **UK, AVK, GA, EL, ESS**: their own model (lines, points, surfaces, dimensions, parameters, sheets), no levels, grids or rooms. **BPV**: reads every model, opens and refreshes linked ones (`open_document`, `reload_links`), makes sheets and exports, runs the project (stages, clock, deliveries, inventory), `app_change` / `app_confirm` / `app_settings`; no modelling and no `save_document`. **UD**: colours and marks fire compartments, writes fire parameters, filters schedules. **TAM**: quantities and schedules (schedule filter), documents. **EKS**: reads the model, its own expert tools, never changes a model, a fact or a task. **AA, CD, EA, AK**: read the model, write their part as documents. **MEL**: documents and project data, no Revit. Everyone: notes, facts, requirements, tasks, pins, comments, viewer tools, documents for a delivery, checks. |
| **Skills.** The synced Revit skills that fit each role are added to its list (room dimension chains: AR; IFC export classes and property sets: AR, BK, the engineers, BPV; shared coordinates: AR, BPV). `revit-api` is left out on purpose: it teaches `send_code_to_revit`, which no agent has. The 16 roles' own skills were already assigned by the import; **an office skill is told to an agent only after he marks it tested on the Prasmes page** (the import leaves them as drafts), so those still need his mark. |
| **Revit document tools.** `open_document`, `save_document`, `reload_links` are `confirm` (each batch waits for his click). A batch that only opens a document skips the "active document must be the working copy" check, because opening the working copy is how an agent gets onto it when another project's model is active; the next batch that changes anything is held to the working copy again. |
| **The Tools tab lists the Revit MCP's reading tools** (they have to be ticked, unlike every other read tool) and says so. |
| **BPV edits the fleet.** New tool `agent_configure` (level `confirm`, BPV only, `src/agent/tools/fleet.ts`): one agent per call, as a patch (add or remove tools and skills; model, provider, effort, level cap, department, who it may write to; name, description; role text appended or rewritten, never shortened by half). It goes through the settings page's own `agents.save` / `agents.role.set`, so every check applies (a tool above the cap, an unknown tool, a context over the limit is refused with the reason). Before each save the old `agents.json` is copied to `agents\versions` and a line goes to `agents\fleet-changes.jsonl`. Nothing is deleted. |
| **Existing fleet set up once.** At the first start of this version `setupFleet` fills every agent whose tool list is **empty** with its role's tools and level cap (BPV, AR, BK and the other `confirm` roles get "user confirms"), and adds the synced skills. A list he made is kept. A marker file (`agents\.fleet-setup-1`) makes it run once, so anything he unticks afterwards stays unticked; the result is in `agents\fleet-setup.log` and the app log. The team import does the same for a new or empty agent. |
| **Context limit.** `SPECIALIST_FIXED_MAX` 16 000 → 28 000 tokens: every agent's read-tool declarations alone measure ~9 400, a modelling role's own tools add ~7 000 (AR ~21 700, BPV ~22 400), so 16 000 refused every one of them. It is a guard, not a budget. |

**Test:** `test/23.0-fleet-setup.test.ts` (10 tests: every role has a non-empty list; every tool exists, none is `never`, process or main-only; who models and who only reads; the three document tools `confirm`, delete and `send_code_to_revit` still `never`; each default spec passes `validateSpec` and fits the limit with a role text of the longest allowed size; `withFleetDefaults`; what a run gets (AR has Revit reading and modelling, an agent with no list has no Revit, `agent_configure` only for BPV at the `confirm` cap); `agent_configure` patch and through a bridge double; `setupFleet` once and idempotent). **Not checked live** (his rule): the first start on his PC, a confirmed `agent_configure` batch, `open_document` on a real model.

**Not done / his call.** (1) `delete_element` and `send_code_to_revit` stay `never`; if he wants deleting, the narrow option is `delete_element` at `confirm`, per batch, on the working copy. (2) Every agent that has a Revit tool takes the single Revit seat for its whole run, even when it never calls Revit (the 21.2 note above): with 13 agents holding Revit tools, a second agent that starts while another holds the seat runs without Revit and is told to ask. Taking the seat at the first Revit call would fix it; the Revit server is chosen when the run starts, so that is a larger change. (3) The imported skills are drafts until he marks them tested on the Prasmes page. (4) `test/17.1-team-import.test.ts` (2 tests) already failed before this change: with the shipped three agents the lead's context (19 552 tokens) is over its 18 000 guard, so a fresh-folder import is refused; his own app is unaffected because a save that makes the lead no heavier always goes through. (5) See the next entry for the tools real projects needed (built the same day).

## 2026-11-25: the agents get what a coding agent has: images, zoom, archives, conversions, drawings, spreadsheets (version 2.14.0)

His words (via the project chat), answering the list of what real project work was missing: spreadsheet writer with formulas, "add"; calculator, "no tool needed for simple arithmetics"; view any image, "yes and check other formats that may be needed, so agent can open archives or maybe even convert files"; zoom, "add all needed, doesn't it already have some python for it all?"; DWG and survey data, "Cad-craft not getting that?"; and "in short it should have all tools you have as an agent" (he was asking mostly about the Revit MCP tools; Revit stays MCP only).

**What was found.**
- **CadCraft can read drawings, the app never used that.** CadCraft's `agents.js` is DOM-free and written for assistants: it describes a drawing, lists and searches its objects, checks it, and plots a sheet to PDF or SVG; `dxf2000.js` and `dwg-save.js` write DXF and DWG. The app used CadCraft only to show and compare drawings (`src/sources/dwg.ts`). Tried in plain node on CadCraft's own sample drawings: reads, describes, searches, plots, writes DXF/DWG, and the written files read back. Point clouds: CadCraft's reader needs the browser (a map library through the page's import map), so only the LAS / LAZ **header** is read here; the viewer opens the clouds.
- **Python.** Python 3.14 is installed on this PC, and `run_command` (PowerShell, a click each time) can call it, but the app does not depend on it: everything below runs in the app (Node, Chromium, CadCraft, Windows' own System.Drawing), so it works on any office PC. 7-Zip and LibreOffice are on this PC; the tools use them when they are there (7z, rar, xz, Office-to-Office conversions) and say so when they are not.
- **The file tools he means already existed**, but no role had them: `read_file`, `list_dir`, `find_files` (read, every agent), and `write_file`, `edit_file`, `copy_file`, `move_file`, `run_command` (confirm). They are now in every role's list except the independent expert's.

| Done in 2.14.0 |
|---|
| **`write_spreadsheet`** (run): a new .xlsx with formulas. A text cell starting with `=` is a formula; a small evaluator (`src/sources/export/xlsx-formula.ts`: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, PRODUCT, ROUND, ROUNDUP, ROUNDDOWN, INT, ABS, SQRT, POWER, MOD, IF, AND, OR, NOT, SUMPRODUCT, IFERROR, ranges, other-sheet references, `;` or `,`) computes every formula before the file is saved: the values are returned to the agent (so a total can be checked), written as the cache (any viewer shows them; the workbook says fullCalcOnLoad, so Excel recalculates), and a formula that divides by zero, loops or points at nothing is refused with nothing saved. Goes into the open delivery's staging (like `write_document`), else the agent-work folder; never overwrites. No calculator tool, as he said: the evaluator is the check. |
| **`view_image`** (read): PNG, JPG, WebP; GIF, BMP, TIFF, ICO, EMF, WMF (turned into PNG by Windows' System.Drawing, paths passed as environment variables, never in the command text); a PDF page; a DWG / DXF (the model or one sheet, as PDF through CadCraft). **`region`** (fractions of the picture from the top left) zooms into one part: a PDF part is drawn at its own scale into a canvas of the part's size (`render.ts` `renderRegion`), so a corner of an A0 sheet costs what the corner costs; a photo part is cropped. `view_page` (registered sources) got the same `region`. Results are limited to 2000 px (3000 for a part) and ~4.5 MB; a big PNG goes out as JPEG. |
| **`archive_list`** (read) and **`archive_extract`** (run): zip, gz, tar, tgz built in; 7z, rar, xz, bz2, cab, iso … through 7-Zip. Extracts into a new folder of `<app data>gent-work\<project>\`, never into the project and never over anything; a path leaving the folder (`..`, a drive letter, an absolute path) is skipped and listed; more than 100 000 files or 4 GB is refused before anything is written; no passwords. |
| **`convert_file`** (run): images → png / jpg; pdf → png (pages, scale); dwg / dxf → pdf, svg, png, dxf, dwg (sheet, window, paper); docx → pdf (Word, else LibreOffice); doc, rtf, odt, xls, ods, ppt, pptx, odp, docx, xlsx → pdf, docx, xlsx, pptx, odt, csv (LibreOffice, own profile); xlsx → csv (semicolon, rows keep their numbers) and csv → xlsx. New files in `agent-work`; it says what is not supported instead of guessing, and points to `run_command`. |
| **`cad_describe`, `cad_objects`, `pointcloud_info`** (read): what is IN a drawing (units, extents, objects by type, layers, blocks and their uses, sheets with viewports and scales), the objects themselves with coordinates, length and area, found by type, layer, block, a word in a text or attribute, a window, a sheet; counts; one object in full; the LAS / LAZ header (points, bounds, scale, offset). One drawing is kept open per process, so a few questions read it once. |
| **Every role** has the new tools and the file tools (`fleet-defaults.ts`): so every role except the expert is now at level cap "user confirms". The expert (EKS) gets the new run tools (convert, unpack) and none that write files or run commands. Context limit measured again with all of it: the largest role (BPV) fits `SPECIALIST_FIXED_MAX` (28 000) with a role text of the longest allowed size. |

**Test:** `test/23.1-media-tools.test.ts` (10 tests: the formula evaluator including references across sheets, errors and unsupported functions; the xlsx written with cached values and read back; `write_spreadsheet` refusing an error and never overwriting; zip / tar / tgz / gz listed and unpacked with unsafe paths skipped; the archive tools; region checks; `viewImage` with a stand-in for `nativeImage` and for the page renderer; `cad_describe` / `cad_objects` on CadCraft's sample drawings; `convert_file` DWG → PDF / SVG / DXF with the DXF read back and DXF → DWG with the DWG read back, CSV ↔ XLSX; the LAS header). **Not checked live** (his rule, and Electron is not available in the tests): `nativeImage` crop and resize, the region render of a real PDF page, the System.Drawing conversion, 7-Zip and LibreOffice calls, Word's PDF.

**Not done / his call.** (1) Point clouds are read only as a LAS / LAZ header; reading and slicing the points would need CadCraft's cloud reader loaded without its browser import map. (2) No `grep` over the CONTENT of PDFs and Word files beyond what the project's search already indexes (`search_project`, `search_sources`); `find_files` searches names and plain text. (3) Audio and video are not converted (ffmpeg is on this PC; `run_command` can call it). (4) `.dwg` written by CadCraft is AutoCAD 2000 format: open it in the office's AutoCAD or Revit once before relying on it.

## 2026-11-25: after a compaction the agent did nothing and the chat said "working" (version 2.14.1)

His words: "After compaction wasn't resumed any actions" (screenshot: "Saruna saspiesta: 413K → ≈21K tokeni", then "The agent is working", Stop, Tasks 6/6, 12 waiting, no actions).

**What the logs say (read, not guessed).** The compaction itself worked (413,485 → 21,430 tokens, 50 s for the summary) and the new session started: the server's own transcript of it (`antigravity\profile\antigravity-acp\brain\<session>\.system_generated\logs\transcript_full.jsonl`) shows eleven steps in 20 s (the model reading the tool descriptions the server keeps as files), and then no step for nine minutes, until he pressed Stop. The app saw no event in that time (the server's own file reads are not reported as events, by design), so nothing showed, and a prompt to Google's server has no time limit. So two things were missing: the new session was never told to carry on (the summary read as background), and a server that stops answering (a stalled model call, or a quota backoff the server retries silently) held the run "working" for ever.

| Change | Where |
|---|---|
| A prompt with no sign of life (no update from the server, no app tool call going) for 5 minutes is cancelled; if the server honours the cancel, the **same session** gets one resume prompt ("continue from where you stopped") and the chat says so. A second stall, or a server that ignores the cancel, ends the run as an error in words ("Antigravity ilgi neko nedarīja …") so the held message and the next send are not stuck behind a run that never ends. An app tool that is running (a Revit batch, a question waiting for his click) keeps the run alive however long it is quiet. | `antigravity/run.ts` (`STALL_MS`, `STALL_RESUME`, the `prompt` watchdog) |
| The standing text of a session that starts from a compaction summary now says: this is the same work, not a new start; continue from «Procesā» and «Nākamie soļi» and from his last message, act with the tools at once, read again what the summary lacks. | `session-compact.ts` (`withSummary`), `thread-runner.ts` (`seedFor`) |

**Test:** `test/22.0-antigravity.test.ts` (a silent prompt is cancelled and resumed once in the same session; silent twice, or deaf to the cancel, ends as an error; a running tool call is not a stall), `test/22.1-session-compaction.test.ts` (the new session's text tells it to carry on, and its task is the message that started the run).

**Same watchdog for the other providers (version 2.14.3, his question: "what about other providers?").** `agent/stall.ts` holds the shared rule: 5 minutes with no event from the engine and no tool running. The pi engine (every API-key provider) stops the stuck model turn, drops its stopped tail from the transcript and asks again once; the Claude subscription stops the stuck query and resumes the same SDK session with a "continue" prompt once. In both the chat shows a line saying so, the stopped turn's end is not shown as the run's end, and a second silence ends the run with an error in words. A running tool call (a Revit batch, a confirmation waiting for his click) is never silence. `pi/run.ts`, `claude/run.ts`; the engine's model call (`streamFn`) and the SDK's `query` can be injected for tests.

**Test:** `test/22.2-stall-watch.test.ts` (the watchdog itself; pi and Claude engines over scripted model calls: silent once resumes, silent twice is an error, a user's stop is still just a stop).

**Not done / limits.** The watchdog limit is fixed at 5 minutes (not a setting). What the model does after the resume is the provider's: if it stays silent again the run ends as an error and he sends again. A pi provider whose connection hangs before it sends anything is caught the same way, but a provider that streams slowly forever (a token a minute) is not a stall. The new session still starts from a summary of what was said, not from the old session's tool results. **Not checked live** (his rule): the engines were tested over scripted model calls, not against a real provider.


## 2026-11-25: agent notes appeared in an office project folder (office folders are read-only to agents) (version 2.14.2)

His words (via the project chat): `.md` work files dated 24 and 25 November (an RFI letter, an execution plan, a master plan / gap analysis, analyses, a matrix) were found in an office project folder on the B: drive. That folder must be read-only to the app.

**Who wrote them (read from the logs and the Antigravity transcripts, not guessed).** The app's own `write_file` tool, called by an agent on the Antigravity engine, not Antigravity's built-in file tools. The server's own transcript of the thread (`antigravity\profile\antigravity-acp\brain\<session>\.system_generated\logs\transcript_full.jsonl`) shows three `call_mcp_tool` → `write_file` calls in one step, and the results name the three files in the project folder (written 25 Nov 12:47 local). The Antigravity thread said so itself ("saved … into 3 new .md files in the project folder"). The earlier `.md` files of 24 Nov are of the same kind (analyses of the same project); whether each came from `write_file` could be proven only for 25 Nov, the 24 Nov threads' transcripts were not matched file by file.

**Why nothing stopped it.** Since 2.10.1 `write_file`, `edit_file` and `copy_file` have been **free of any click for a text note inside the open project's folder**, and the "open project's folder" is the office folder (`project.json` `root`); a relative path also meant that folder. The path guard of the design (`core/guard.ts` `checkWrite`: never write inside the source root) was never applied to these general tools; it covers the project store only. So the rule "the office folder is read-only" held for every tool except the one that gives an agent a text file.

**What the Antigravity engine itself did.** Its own tools were *not* the writer: the log shows its shell (`execute`) refused twice on 25 Nov ("refused a tool of the server's own"), which is the permission handler of `antigravity/run.ts` working. But the session was only protected by that refusal; the server's own writing, shell, browser and helper tools were still switched on. The stray `Projektesana.exe` started once by `localharness_external.exe` is not explained by this: no log line shows what started it, so it is **not proven** that the same hole was the cause; the only own-tool launch path visible in the logs is the shell, which is now off.

| Change | Where |
|---|---|
| **No agent tool writes into an office folder, whatever the click.** `write_file`, `edit_file`, `copy_file` (target), `move_file` (both ends) and `run_command` check the target against the roots of **all** projects (symlink and junction resolved, `..` and relative paths resolved, a `\server\share` path never allowed, a root on a missing drive skipped). Refused with the reason in the tool result; **the gate refuses before it asks**, so no click is even offered, and the batch card does not list it. | `agent/tools/project-write.ts` (`officeBlock`), `levels.ts` (`Gate` `deny`), `thread-runner.ts`, `tools/general.ts` |
| **Agent files go to the app's own per-project folder**, `<app data>\agent-work\<project>` (the folder `convert_file`, `archive_extract` and `write_spreadsheet` already used). A relative path of a write tool means that folder; a text note there needs no click (the old text is kept in `<app data>\backups\agent`); reading a relative path finds the project's file first, else the agent's note. `run_command` starts in that folder. | `project-write.ts` (`workFolder`, `resolveWrite`, `resolveRead`), `tools/general.ts` |
| **`run_command` that writes into an office folder is refused** when it names the folder (or runs in it) with a write verb or a redirect; a read (`Get-Content`, `dir`, `2>$null`) and a file or folder called "Copy of …" or `notes.md` are not touched. A text check cannot see a path a command builds itself, so for a command the user's click stays the last line (he sees the command). | `project-write.ts` (`shellBlock`) |
| **Antigravity's own writing, running and browsing tools are turned off for every session** (`write_to_file`, `replace_file_content`, `multi_replace_file_content`, `run_command`, `send_command_input`, `browser_subagent`, `invoke_subagent`, `search_web`, `read_url_content`, `generate_image`, `run_workflow` …, `session/new` `_meta.antigravity.disabledTools`). Reading stays (`view_file` is how the server shows the model a long tool result it saved to a file), and the permission refusal stays as the second wall. A runtime that refuses the long list gets the old minimal setup, logged. | `antigravity/acp.ts` (`ANTIGRAVITY_OWN_TOOLS_OFF`, `antigravitySessionSetup`), `antigravity/host.ts` |
| The Claude subscription engine runs with `tools: []` (no built-in tools) and the pi engine only has the app's tools, so this hole was the app's own tool, not an engine. | `claude/run.ts`, `pi/run.ts` (unchanged) |

**What I did not touch: the eight files already in the folder.** They are his, and he decides (moving or deleting is his): five from 24 Nov and three from 25 Nov, all in the root of the one project's office folder (their names are in the project chat, not in this repository: real project data). Proposal: he moves them himself to `<app data>agent-work<project>` (or his own notes folder) so that nothing stays in the office folder; the app will not write them back.

**Test:** `test/21.1-free-writes.test.ts` (rewritten, 13 tests: relative path = work folder, free text notes there, what still asks, every write tool refused in an office folder by relative / full / `..` / other project's path, a junction leading in, a network path, `run_command` named / in-folder / read / look-alike names, the read fallback, backups, `edit_file`, the gate refusing before asking, the Antigravity session setup), `test/22.0-antigravity.test.ts` (setup). Also ran: 0.5, 21.2 revit-no-shell, 17.2.

**Not done / limits.** (1) A shell command can reach a path in ways the text check cannot see; it still asks him first. (2) Reading the office folder by an agent is unchanged (read-only by design, and the server's `view_file` stays on). (3) `<app data>\agent-files\<project>.json` (the old "files the agent made" list) is no longer used; it can stay. (4) **Not checked live** (his rule); the disabled-tools list is names found in the runtime and the transcripts, and a name the runtime does not know is ignored by it, but this was not run against Google's server (that needs his signed-in account).

## 2026-11-25: agents may delete model elements, one click per batch (version 2.14.4)

His words (via the project chat): "Since you told the agent it can delete what it doesn't need from the template, should I allow it? obviously how else it can fix mistakes". Until now `delete_element` was `never` for every agent and `operate_element` with the action Delete was refused even inside a confirmed batch (v2-design 4.2; the agent had been told in a skill that it may delete what it does not need).

| Done in 2.14.4 |
|---|
| `delete_element` is a `confirm` tool (`revit-levels.ts`), and `operate_element` with Delete is no longer refused by its arguments (`levels.ts`): both wait for his click per batch like every change of the model, the card shows the element ids, and the batch runs only while the active document is the project's working copy (the same rule as every Revit batch). `send_code_to_revit` stays `never` (`ALWAYS_NEVER`). |
| Given to the roles that model, in their own models: AR, BK, UK, AVK, GA, EL, ESS (`fleet-defaults.ts`). Not to BPV (it coordinates), UD, TAM, EKS or the readers. A fleet set up by 2.14.0 gets it once at the first start of this version (`FLEET_ADDITIONS`, marker `agents\.fleet-setup-2`): only a modeller (it has `operate_element`) with the level cap "user confirms"; a list he made without the model tools is left alone. |
| The Revit rules every modelling agent works by now say: delete only your own mistakes, never what the user made or corrected (rule 4 stands), never another discipline's elements. |

**Test:** `test/0.5-agent.test.ts`, `test/6.3-6.5-agent-modelling.test.ts` (delete `confirm`, send_code `never`, Delete in `operate_element` asks and is blocked when declined) and `test/23.0-fleet-setup.test.ts` (delete only in the lists of the modelling roles; the one-time addition, once). **Not checked live** (his rule).

**Not done / his call.** Deleting is by element id in the active model; it cannot be undone from the app (Revit's own undo, or the revision the app records after each batch, is the way back).

## 2026-11-25: copies of the app stayed running in the background and blocked the build (version 2.14.5)

His words (via the project chat): "app has no tray icon, its a bug that leaves some processes still running", and, when asked to end the leftovers himself: "why i have to do it? its not fixed yet?"

**Cause (looked at on his PC).** The stray copies were not leftovers of a closed window: each was a separate `Projektesana.exe` from `release\win-unpacked` with no window and no child processes, started by another program (the first one by `localharness_external.exe`, Antigravity's agent harness; at one point nine copies were running, one of them his real app). The app's own quit code (`window-all-closed`, `before-quit`, `app.exit`) ends everything when the real window closes. What was missing: nothing stopped a second copy from starting, and nothing stopped an agent from starting the program (a shell, or Antigravity's own tools, which 2.14.2 turned off).

| Done in 2.14.5 |
|---|
| **One copy only** (`main.ts`): a second start asks for the single-instance lock before it reads or writes anything and ends at once; the first copy brings its window forward, or opens one if it has none, so a copy that lost its window shows itself instead of hiding. |
| **`run_command` may not start or stop the app** (`levels.ts` `appShellBlock`, in the gate before any click, and again where the command would run): the program (`Projektesana.exe`, `win-unpacked`, the setup file) and stopping it by name (`Stop-Process`, `taskkill`, `Get-Process Projektesana | …`) are refused with a sentence that says the user opens and closes the app. Commands that only touch the project folder still run. |

**Test:** `test/21.2-revit-no-shell.test.ts` (the block: ten ways to start or stop the app refused, five ordinary commands allowed). **Not checked live** (his rule): the lock needs the packaged app.

**Not done / his call.** The processes already running when this was written were not ended by me: the permission system refused the kill, so they stay until he ends them or allows it. Antigravity's own tools (shell, browser) were turned off in 2.14.2; whether another harness can still launch the exe from outside the app is not something the app can see.


## 2026-11-25: Revit writes "rejected by the user" that nobody rejected, and the reply missing from the chat until a switch (version 2.14.6)

His words (via the project chat): the agent's reply showed in the Log panel but not in the chat until he switched conversation and back (Antigravity, after a compaction); and why `create_level` and `revit_set_parameter` came back "Lietotājs šo partiju noraidīja" after about 2 s: "Did you click Reject … or is the app blocking direct writes to the .rvt until we create a working copy?"

**Cause (read from the run's log on his PC).** One bug, two symptoms. The open Revit document was the office model, not the project's working copy, so the gate refused both batches itself, before any card was shown (that is the 1–2 s). It then (1) told the agent "the user rejected this" (so the agent asked him instead of making the working copy with `revit_save_copy`), and (2) sent the refusal to the window as an `error` event. In the window `error` means "this run ended": the run card closes, the chat stops following the run and the activity line is marked failed. The run went on, so the reply that followed was written to the log and saved, but the chat was no longer listening until he switched conversation (which reads the saved history). The compaction was a coincidence; the Antigravity engine was not involved. The rule itself (Revit changes only on the working copy) is the design and stays; his instruction "work directly in BD436_AR.rvt" was the opposite of it.

| Done in 2.14.6 |
|---|
| **The agent is told the truth.** A refusal the app makes (not the working copy, the Revit lock is held by another agent) goes back as its own reason: "NOT done, the user did NOT reject it: … make the working copy with revit_save_copy or ask the user: Versijas → Revit → Darba kopija". Only a real click on Noraidīt says "Lietotājs šo partiju noraidīja" (`Gate`: `ask` may answer a string; `workCopyRefusal` in `thread-runner.ts`). |
| **The refusal no longer ends the run in the window.** It is a `[lietotne] …` line in the chat (the same kind as the failover notices), not an `error` event; the run card, the live chat and the activity keep going to the real end. |
| **A saved attachment can be opened again.** The prompt, the stored chat line and the seed of a new session now carry the path of the copy the app saved in the run's folder (`ChatAttachmentRef.path`). He had attached a screenshot; in the new session after the compaction the picture itself was gone and the agent searched his project folder for the file name ("Faila nav"). It can open `view_image` on the saved path now. |

**Test:** `test/24.0-gate-refusal.test.ts` (a string from `ask` blocks with its own reason, a user's "no" still says so; a whole run whose Revit write is refused for the working copy: no click asked, no `error` event, the agent's reason says it was not the user, the chat lines go on with the reply; the attachment path in prompt, stored line and seed). **Not checked live** (his rule).

**Not done / his call.** An agent that is told to "work directly in the office model" still cannot; it has to make the working copy first (`revit_save_copy`, which only some roles have, or his click). Whether the lead agent should have `revit_save_copy` is his call.

## 2026-11-25: the original model is never touched; every role that changes a model can make its own working copy (version 2.14.7)

His words (via the project chat), to "should agents be allowed to change the original model": "no, they get copy to own project folder, nothing is touched original on B: disk".

**What already held.** Every Revit batch that changes the model runs only while the active document is the project's working copy (`<name>_WORK.rvt` in the project's data folder, in the app's own folder): the gate checks it before the click (`thread-runner.ts`), and `save_document` is such a batch too. `revit_save_copy` (level `run`) makes the copy: it saves the open model as the working copy and continues in it, the original is not written.

**Gaps closed.**
| Gap | Done in 2.14.7 |
|---|---|
| UD and TAM change the model (colours, parameters, schedule filters) but had no way to make the copy | `revit_save_copy` is in their lists. Every role that has a tool that changes a model has it (AR, BK, UK, AVK, GA, EL, ESS, UD, TAM), and BPV too (for sheets and exports). A fleet set up earlier gets it once at the first start (`FLEET_ADDITIONS`, marker `agents\.fleet-setup-3`): only an agent that already reads Revit; the readers and the expert do not change a model and get none. |
| `open_document` changes the active model, and the working-copy check is made before the batch runs: an `open_document` of an office file followed by a change **in the same message** would have changed the original | An open stands alone: a message that mixes `open_document` with any other Revit change is refused before any click, and the agent is told it was the app, not the user, and to open first and change in the next message (`OPEN_ALONE`). A change in the next message is checked against the working copy again. |
| The agent was not told what to do | The Revit rules every Revit agent works by now say: never change the original (also on B:); if the active document is not the working copy, make it with `revit_save_copy`; if the copy exists, open it with `open_document`, alone. |

**Test:** `test/25.0-working-copy.test.ts` (4 tests: every role that changes a model can make the copy; the rules; the one-time addition; a whole run: `open_document` alone runs after the click with no working-copy check, mixed with a change it is refused without a click and without an `error` event, a change while another model is active is still refused). **Not checked live** (his rule): `revit_save_copy` and `open_document` on a real model.

**Not done / his call.** Opening an original (to read or link it) is allowed, with his click: opening does not write the file. If he wants opens limited to the project's data folder, that is a one-line check.

## 2026-11-26: agents work on their own where they touch only their own copy (version 2.15.0)

His words: "Whats the point? asses all current tools so agents can work on their own" (after a "Confirm the batch: create_grid" card appeared while an agent was modelling on the working copy).

**Ruling applied.** A click is asked only where an action can reach something the app does not own. Everything that only touches the project's working copy or the app's own folders runs on its own. The hard rules stay and no click ever lifts them: nothing is written into an office folder or an original model, `send_code_to_revit` is never offered, Revit is never driven by the shell, and a Revit change on a document that is not the working copy is refused by the app (the agent is told how to make the copy).

**What lost its click in 2.15.0.**
| Tool | Before | Now |
|---|---|---|
| Every Revit change (MCP: create, modify, `operate_element`, `color_elements`, `store_*`, `save_document`, `reload_links`; app: `revit_create_plans`, `revit_set_view_scale`, `revit_create_elevations`, `revit_create_sheet`, `revit_set_schedule_filter`, `revit_set_view_settings`, `revit_set_parameter`) | click per batch | no click; the working-copy check before each batch stays |
| Revit delete (`delete_element`, `operate_element` Delete) | click per batch (2.14.4) | no click, working copy only. **Changed from what he agreed on 2026-11-25; he now asked for agents that work on their own.** The revision after the batch is still taken, so a mistake can be looked at and undone in Revit |
| `open_document` of the project's working copy | click | no click (the file name is checked against the working copy); any other file still asks |
| `write_file`, `edit_file`, `copy_file`, `move_file` | text note in the work folder was free | also a copy of any file type into the work folder, and a move from the work folder to the work folder; other paths still ask |
| `delete_inventory_rooms`, `start_delivery`, `unstage_file` (and the screen calls `rooms.delete`, `deliveries.start`, `deliveries.unstage` the agent reaches through the app tools) | click | no click: the app's own table (it can be read again from the document) and the draft delivery's staging copy |

**Still asks, and why.**
| Tool | Why |
|---|---|
| `run_command` | a PowerShell line can do anything on the PC; the app can only catch the plain cases of writing into an office folder, so the click is the last line |
| `open_document` of any file but the working copy | it may be an office model on B: |
| `write_file`, `edit_file`, `copy_file`, `move_file` to a path outside the work folder, or `write_file` of a file that is not plain text | reaches the user's other files |
| `memory_write_office` | the office's shared notes, read by every agent in every project |
| `agent_configure` | changes what an agent may do |
| the tools of an agent's own MCP server | the app cannot know what they do outside |
| `app_confirm` calls | the user's own decisions (accept a fact, approve a gate, mark a delivery sent), copying into 1.4_Nodevumi, adding or forgetting a project, writing the inventory area into Revit |
| A batch that holds one of the above next to a Revit change | one card for the whole batch |

**Never, unchanged:** a write into an office folder or an original model; `send_code_to_revit`; Revit through the shell or UI automation; starting or stopping the app itself.

**Test:** `test/24.0-gate-refusal.test.ts`, `test/25.0-working-copy.test.ts`, `test/21.1-free-writes.test.ts`, `test/19.1-room-delete.test.ts`. **Not checked live** (his rule): a Revit batch on a real working copy.

## 2026-11-26: two Revit sessions open, every Revit change refused (version 2.15.1)

His words (the agent's report, then his order): the app refused every change to the model ("aktīvais Revit dokuments (Code execution failed: 2 Revit sessions are running. Call select_revit_instance first …) nav šī projekta darba kopija"); "fix so it can work".

**Cause.** The working-copy check reads the active document through the app's own Revit connection. The agent chooses its Revit session (`select_revit_instance`) in its own, separate Revit server process, so the app's connection never knew the choice, and with two Revit sessions open the Revit server answered "which session?" and the check refused. The second Revit (another project's session) blocked the agent even though the agent was connected to the project's working copy. This was there before 2.15.0; the click used to come after the check, so the check failed first.

**Fix (2.15.1).**
| Where | Now |
|---|---|
| The check (`thread-runner.ts`, `main.ts revitWork`) | The run remembers the arguments of the agent's `select_revit_instance` and the app makes the same choice on its own connection before it reads the document. The change is checked on the session the agent writes to; another session with another project never matters. |
| The revision after a batch (`afterBatch`) | Takes the model from the same session. |
| Two sessions and the agent has not chosen yet | The app does not guess. The agent is told (not "the user refused") which session holds this project's working copy (pid) and to select it, or that none does and to make the copy. The chat shows one line. |
| The agent's rules | Rule 9: with several Revit sessions, select the one with this project's working copy first. The task texts no longer say "stop so the user approves" (the old first-batch stop of "Modelēt esošo ēku", "ar apstiprināmu partiju" in the pins task). |

**Test:** `test/25.0-working-copy.test.ts` (a run with `select_revit_instance` then a change: the check and the revision get the chosen session's arguments, no click). **Not checked live** (his rule): two real Revit sessions; the app replays the agent's own arguments, so it does not depend on the argument name.

**Found in review before the 2.15.1 build, fixed in the same version** (the build session's finding, not his words). With no click left, the working-copy check is the only guard, and two cases got past it.
| Case | Before | Now |
|---|---|---|
| One message: change, `select_revit_instance` (another session), change | the check runs once per message, so the second change went to the unchecked session | the switch after a change is refused (`SELECT_AFTER_CHANGE`); the later change stays on the checked session |
| A choice the Revit server cannot make (no match, several matches) | it answers with plain text, not an error, so the app kept its older session and checked that one | only "Selected: …" counts (`selectSession`); otherwise the change is refused and the agent is told to select by pid |
| `move_file` with a relative `from` that is only in the work folder | refused as an office-folder move, so the 2.15.0 "no click inside the work folder" did not work (the one failing test) | checked where the move reads it: the project folder first (still refused), the work folder only when the file is there alone |

A choice that is refused is no longer remembered. **Test:** `test/25.0-working-copy.test.ts`, `test/21.1-free-writes.test.ts`.

## 2026-11-26: the VZD "Būves eksplikācija" is read by its own reader (version 2.16.0)

His words (project chat): the build was blocked by the unfinished `eksplikacija.ts`; "FINISH IT TOO".

**What it is.** The VZD room table of an inventarizācijas / kadastrālās uzmērīšanas lieta ("Stāvs", "Telpu grupas numurs", a room type on every row). Scans of it moved numbers, names and sizes around (a real scan: the old column reader kept 22 of the rooms, area and height swapped). `src/sources/extract/eksplikacija.ts` reads it line by line from the OCR text.

| Part | Done in 2.16.0 |
|---|---|
| The reader was a loose file nobody called | `roomTableOf` (`src/sources/room-table.ts`) uses it for any document that has room groups and room types (`isEksplikacija`), from the OCR text or from a text-layer PDF's rebuilt lines; any other table still goes through the old `kl.ts` reader. A document whose text says "Telpu grupas numurs" now also gets into the inventory (Telpas, comparison with the model, checks). |
| "Stāvs: 1" was not read as a floor (`\w` does not match "ā") | the floor line allows any letter and the OCR forms (Srnvs, Stays) |
| The document's group totals were collected but never used | every row keeps its room group (`RoomRow.group`); the group totals ("001 telpu grupas kopējā platība") and the building total are checked against the rows. Telpas shows a badge per group next to the floor badges (✓ or "sum ≠ stated"), the room number shows its group in grey, the Excel export has the groups on the "Summas" sheet. |

**Test:** `test/1.10-eksplikacija.test.ts` on the invented scan `test/fixtures/docs/eksplikacija-ocr.txt` (2 room groups, 3 floors, 13 rooms, table borders and misread letters, a page read column by column, area and height swapped, the number behind the name, a trailing "pazīme" digit; totals check; a line without sizes goes to "unread"; the inventory takes the reader; a plain table does not). No real project data. **Not checked live** (his rule): a real VZD scan.

**Not done / his call.** Room numbers restart per group and floor, so the model comparison (which pairs by number only) reports "Nr. 1 ir N reizes" for such a document. Pairing by group and number would need the room numbers in the Revit model to follow the same scheme; how the office numbers rooms there is his call. The room names the reader fixes (diacritics from OCR) come from a fixed list of names these documents use; a name not in the list is kept as read.

## 2026-11-26: two Revit sessions: the revit_* tools still refused (version 2.16.1)

His words (the agent's report, then his order): the model could be read and elements placed, but "the tool that changes parameters" (`revit_set_parameter`, also `revit_read_parameters`) was refused with "2 Revit sessions are running" although the project's working copy was selected; "no fix all so it can work on its own".

**Cause.** There are three Revit connections, and 2.15.1 fixed only one of them. (1) The agent's own Revit MCP server (its `select_revit_instance` goes here: read and place worked). (2) The app's own connection, used for the working-copy check and the revision (fixed in 2.15.1: the app replays the agent's choice). (3) The tools server, a separate process that runs every `revit_*` tool of the app (`revit_set_parameter`, `revit_read_parameters`, `revit_set_view_settings`, `revit_set/get_schedule`, `revit_list_views`, `revit_open_view`, `revit_create_*`, `revit_save_copy`, the exports, the delivery sheets) with a Revit client of its own that never knew the choice.

**Fix (2.16.1).** When the agent's `select_revit_instance` is going to run, the app writes its arguments to the run's folder (`revit-choice.json`). The Revit client of the tools server reads that file before each call and makes the same choice on its connection: once, again when the agent chooses another session, again after a reconnect. Every `revit_*` tool goes through this one client (`revit()`), so no tool is left out. If the server does not accept the choice, the call stops with a clear error: nothing is done in another session. With one Revit session open or no choice made, nothing changes.

**Test:** `test/25.1-two-revit-sessions.test.ts` (a fake Revit server with two sessions: without the choice every call is refused; the choice is made once before the first call, followed when it changes, a refused choice stops the call; no choice file with one session) and `test/25.0-working-copy.test.ts` (the run writes the choice file). **Not checked live** (his rule): two real Revit sessions.

**The screens' own Revit calls (rooms, selecting a room in Revit, status, the comparison, writing the inventory area)** use the app's own connection. With several Revit sessions open that connection now picks, before a call, the one session that holds a working copy of one of the app's projects (checked at most every 2 seconds); with none or several such sessions it stays on the session the server already has, as before. A choice the server does not accept does not stop a screen's call. The agent's own check of the working copy and the revision never use this automatic choice (`explicitly()`): they select the agent's session themselves, so a screen cannot move the session under them. **Test:** the same file, two more tests. **Not checked live:** the argument the real server takes for a session (`pid`, as `list_revit_instances` names it); if it takes another, the screens fall back to the old behaviour and the agent's tools are unaffected (they replay the agent's own arguments).

**Found in review before the 2.16.1 build, fixed in the same version** (the build session's finding, not his words). The screens' connection remembered its last automatic choice and did not select again after the agent's check or the revision had moved that connection to the agent's session. A screen's next call, including «INV Area» writing into Revit, then ran in the agent's session. Now any explicit `select_revit_instance` clears the remembered choice, so the next screen call selects again. **Test:** the same file, one more test. The bundled Revit MCP server's `select_revit_instance` was read: it does take `pid`.

## 2.16.2: «Apturēt visu» was not instant

The user (2026-11-26): "stop all not working", then "not working instantly". The jobs bar kept showing «Darbi: 1» after the click. **Cause.** Stop fired the run's abort signal at once, but the run stayed in the running list and held its slot until its engine had finished winding down (a provider that answers a cancel late, the Revit/tool servers closing; Antigravity waits up to 15 s for a cancel). **Fix.** `Coordinator.abortRun`: the signal fires, the run is hidden from the list and frees its slot in the same call, the chat gets the `aborted` end event immediately, and after 1.5 s the run's bookkeeping is ended even if the engine has not (its late events are dropped, only cost is kept). The app's shutdown still waits for the engines. **Test:** `test/21.2-parallel-chats.test.ts` (an engine that never answers the abort).

## 2026-11-26: two Revit sessions: still refused in 2.16.1 (version 2.16.3)

The user, with a screenshot of the `revit_read_parameters` card in 2.16.1: "2 Revit sessions are running. Call select_revit_instance first". The order: no guessing, no fake server, read the real code, fix it for good, prove it with both Revits open.

**Evidence (the run logs on the PC).** The agent chose its session (`select_revit_instance`, `{ "pid": … }`) in one message and the tools worked. The next message was a new run: its first `revit_read_parameters` was refused, before any selection in that run; after the agent selected again it worked. The same day an agent's own Revit tool (`create_line_based_element`) was refused the same way at the start of another message.

**Cause (the server's code, `ConnectionManager.ts`).** The Revit MCP server keeps one selection per server process (`let selectedPid`) and no tool takes a target: with two sessions and no selection every call is refused. Every message starts new server processes, and 2.16.1 kept the choice in a file in the run's own folder, so the next message did not have it. The agent's own server had no such help at all. A pid also changes each time Revit restarts.

**Fix (2.16.3).** Every connection selects its session itself, right before each call, from the sessions listed at that moment (`src/revit/target.ts`): (1) the agent's own choice, kept per conversation, while that session runs; (2) else the only session; (3) else the one session whose active document is the project's working copy; (4) else the call is refused, naming the sessions, and nothing is sent.
| Connection | Calls |
|---|---|
| The agent's own Revit server (all engines) | selected before each tool (`agent/pi/mcp.ts`); its own `list_` and `select_revit_instance` are left to it |
| The tools server (`revit_*`, delivery tools) | the same rules (`revit-commands.ts`) |
| The app's check before a change, and the revision | the same rules, the check and its read as one unbroken step |
| The screens (rooms, INV Area, sheets, exports, working copy, revisions, coordination) | the project's working copy; a call that names no project takes the one session with any project's working copy |

Calls of one connection run one at a time, so nothing moves the session between the selection and the call. A change is still allowed only when the session it will go to has the project's working copy active. The 2.15.1 to 2.16.1 replay (per-run file, `applied` memory, `explicitly()`) is gone.

**Tests:** `test/25.1-two-revit-sessions.test.ts`, rewritten against the real bundled server with an invented session registry (skipped where `resources/revit-mcp` is missing); `test/25.0-working-copy.test.ts` (the choice holds in the next message). **Checked live** with two real Revit 2026 sessions, through the compiled app code: reads, the view list and one parameter written back with its own value went to the working copy with no selection and with a pid that no longer existed; the agent's own server the same; with no working copy counted the call was refused.

**Seen, not fixed here.** While an agent was working in the same Revit, one reply to the app's tools belonged to another caller; the app's reply check rejected it. Two programs calling one Revit session at the same moment can get each other's replies.

## 2.17.0: agents stopped after 80 steps and asked for "go"

The user (2026-11-26, a screenshot of the agent's end of message "Next: 1. … 2. … 3. … Type "go" and I'll continue, one element per call", and his reply): "i dont have to say go every time work until AR is done", then "check how many turns agent is allowed to do, expose it in settings and set default to high number like Claude Code has".

**Cause (two).** (1) The number of model responses per run was fixed in code: 80 for the main agent (`DEFAULT_MAX_TURNS`, `agent/pi/run.ts`; the thread runner never passed another value), 40 for a helper's or specialist's lane (`agent/subagents.ts`), and not a setting. Antigravity ignored the number: its own server loop ended a prompt at its own limit (`max_turn_requests`, shown as "Sasniegts soļu limits") and the run ended there. (2) The rules said "one action — one short call" and nothing said to go on to the next call, so after a long list of Revit calls the model wrote its remaining steps as a list and waited for the user to say "go".

| Part | Done in 2.17.0 |
|---|---|
| Limit is a setting | Iestatījumi → Aģenti → Aģentu ierobežojumi → «Soļu limits»: main agent (default **1000**) and helpers and specialists (default **500**), whole numbers 1 – 10000. `Settings.maxTurns` / `maxTurnsSub`, kept in range by `AppSettings` (an old settings file, or one edited by hand, gets the defaults). The agent's settings tool reads and changes them too (`agents.maxTurns`, `agents.maxTurnsSub`, tier safe, with Undo). |
| Every run is given it | `thread-runner.ts` passes `maxTurns` to the engine of every provider and `maxTurnsSub` to every lane (helpers, `delegate`, the check turns). pi: counts model responses (`finishTurn`). Claude subscription: the SDK's `maxTurns`. **Antigravity:** the app counts the tool calls the server makes and cancels the prompt past the limit (error "Sasniegts soļu limits (N)."); a prompt the server ended at its own `max_turn_requests` is carried on in the same session ("Turpini darbu…") until the app's limit. |
| Agents work to the end | one rule, `agent/work-rule.ts`: do all plan steps in order, do not stop to ask for "go", "turpināt" or approval, do not end with a list of next steps, "one call, one action" is the size of a call and not a pause; stop only for a real blocker (data the tools cannot get, a tool that refuses, a decision that is the user's) and then say what is done and what is needed. It is rule 11 of the lead's text and the end of the specialists' shared rules (`RULES`); the Revit rules (`REVIT_RULES` rule 1, lead rule 6) say the same about calls. |

**Test:** `test/26.0-max-turns.test.ts` (defaults and range, old settings files, the settings tool and Undo, the main run and a lane get the limits, the rule is in every agent's text) and two tests in `test/22.0-antigravity.test.ts` (the server's own limit does not end the task; the app's limit stops a run in words). **Not checked live** (his rule): a real long modelling run on each provider; Antigravity's real server limit and whether its server answers a cancel as `cancelled` (the fake server does).

## 2.17.1: the rail's «Sakļaut» collapses to icon-size buttons, as BIM Crew's

The user (2026-11-26, a screenshot of the expanded rail with its Collapse button): "Sidebar should collapse to just Icon size buttons like BIM-crew".

**Found.** The rail already collapsed to icons (since 2.7.0, `Rail.tsx`, 48 px wide, names as tooltips), so the collapsed look was only checked against the style sheet, not live. It differed from BIM Crew's `NavRail.tsx` in the width, the missing hairline between the groups (the group titles just vanished, so the pages ran together), no width animation, and labels that could wrap while the width changed.

**Fix (2.17.1, `styles.css`, `Rail.tsx`).** Collapsed width 56 px as BIM Crew; a hairline between the groups in place of their titles; the width eases over 0.2 s; labels never wrap or spill; the rail never scrolls sideways; the Collapse / Expand button carries `aria-label` and `aria-expanded`. Unchanged: one icon button per page, the name and hint as a tooltip, the choice remembered (`projektesana:rail`), the bottom group (Sarunas, Prasmes, Aģenti, Žurnāls, Iestatījumi) kept as icons.

**Checked.** The collapsed and expanded rail rendered in Chromium from the real style sheet (icons centred, active mark visible, groups separated). **Not checked live** in the built app: his playtest. If the Collapse button still does nothing for him, that is a different bug and needs the exact behaviour.

**Corrected before the 2.17.1 build (`styles.css`).** Reading the style sheet again showed that the collapsed rail centres its children while `.rail-group` had no width, so each page group shrank to its icon: page buttons about 18 px wide (the bottom group's were full width), the hairline about 2 px and the active mark away from the edge. The collapsed groups now take the rail's full width, as BIM Crew's. **Checked** by reading the style sheet only; not rendered and not checked live.

## 2026-11-26: the agents' problem list read through, view_image never worked (version 2.17.2)

The user asked for everything the agents wrote into the app's problem list (Atmiņa, `<app data>\app-issues.jsonl`, one list for the whole office) to be checked against the code and fixed. Eight entries, four problems:

| Problem (entries) | State in 2.17.1 | What 2.17.2 does |
|---|---|---|
| Two Revit sessions: `revit_*` tools and the working-copy check ignored the chosen session (3) | Fixed in 2.16.1 and 2.16.3 (the reports were written before that build). | Nothing to change. |
| A source's stored path no longer matches where the file is (the folder was moved or unpacked one level less after the scan): `view_page`, `list_rooms` stopped with a bare ENOENT (3) | The list had been corrected by a later scan, but until a scan the source stayed unreadable. | `sources/bytes.ts`: a file missing from its stored path is looked for under the project's 1.1 folder by name and read only if its hash (size when there is none) is the source's; the error otherwise says the file moved and names `app_change projects.scan`. |
| `view_image` answered «nezināms ceļš» for every path; `view_page` with `region` returned the whole page (1) | **A real bug since 2.14.0**: the commit added the imports of the bridge's `/image` route but not the route; `/page` never passed `region` on. | `main/agent-bridge.ts`: `/image` (absolute path, whole or `region`) and `/page` both go through `viewImage`, so a region is drawn at its own scale. `test/23.2-bridge-image.test.ts`. |
| `view_page` image "Resource offloaded to file" and the agent cannot see it (1, 25 Nov) | Not changed. The Antigravity server writes every image a tool returns to a file and shows the model that file through its own `view_file`; the app returns an ordinary MCP image block. **Not checked live** (needs the signed-in Google account). | Stays open until a live run on Antigravity shows whether `view_file` shows the picture; the Claude engine hands the image block to the model as it is (`claude/tools.ts`). |

**Checked again on the user's PC before the 2.17.2 build.** The list still holds the same eight entries; the three Revit ones are dated before the 2.16.3 commit. **Entry about Antigravity:** that runtime's own session logs of 25 Nov show `view_file` answering a saved page image with the PNG's raw bytes as text, so on Antigravity the agent does not see tool images (the server's behaviour; the app declares no file access of its own to it). Still open.

**A regression of the change above, corrected (`main/image-view.ts`).** Sending `/page` through `viewImage` broke WebP sources: Electron's `nativeImage` decodes PNG and JPEG only (checked on 43.8.7 with a sample file), so `view_page` and `view_image` answered that a good WebP is damaged. A WebP is now sent whole as it is; a `region` of it is refused with the reason. `test/23.2-bridge-image.test.ts`.

**Not covered:** the Word tools and the delivery copy still read a source by its stored path, so for a moved file they say it is missing until the list is scanned again (no entry reported it).

## 2026-11-26: Revit popup windows that stop the agent (plan only, no version)

The user (2026-11-26): "I think you need to properly plan some Computer Use, for times when Revit has popup window that needs clicking ok/cancel to continue/re-try." A narrow exception to the rule of 2026-11-24 (Revit only through the Revit MCP): it covers Revit's own dialog windows only; `run_command` keeps refusing UI automation.

**Found (read, not run).** The bundled add-in handles no dialogs and no failures (no `DialogBoxShowing`, no `FailuresProcessing`); `DeleteWarningSuperUtils` exists but is used nowhere and would resolve errors by deleting elements; a blocked call ends as a bare timeout (60 s / 120 s / 600 s in different layers) with no reason.

**Plan:** `docs/revit-dialogs-plan.md`: option (a) in the add-in (events, a dialog-state command on the socket thread, answer table with "lose nothing" as the default, learn mode first), (b) UI Automation limited to Revit's dialogs as a later second layer, (c) screenshots and clicks not recommended. Nothing is built; waiting for the user's choice. **Not checked live.**

## 2026-11-26: Revit popup handling checked on the PC (no version)

The code written without a build (`docs/revit-dialogs-plan.md`) compiled, tested and tried against a stand-in program. **No live Revit was used.**

| Part | Result |
|---|---|
| App (TypeScript) | Typecheck had one error (`thread-runner.ts`), one Settings index label had no English text. Both fixed; the focused tests pass. |
| Add-in (Revit 2024, 2025, 2026) and MCP server | `DialogGuard.cs` lacked `using System.IO`. Two fixes from the Revit API documentation: a rolled-back transaction now also clears its failures (else Revit still shows the error window), and dismissed warnings no longer ask for a re-commit. All years build; the server lists `get_dialog_state` (41 tools). |
| `resources/revit-screen.ps1` | Read **no text and no buttons** from a Win32 message box (fixed: the .NET client-side providers are registered); "no popup" was read by the app as one popup (fixed); a click or Escape could go into another program's window (fixed: refused unless the popup is on top at the point, or is the active window). |
| On a stand-in program | List, picture, press by name, click and Escape close the popup; wrong window, other program, other key refused; the allowed answers match the rules for an information, a delete and a save popup. One call takes about 0.84 s. |

**Open, not changed.** `get_dialog_state` waits behind a blocked call of the same MCP server process (one queue in `ConnectionManager.ts`), so it answers only after that call has ended. On the Claude and Antigravity engines the app cannot put its «[lietotne]» note into the running turn (only pi takes one). The picture is of a screen area, so a window lying over the popup is in it. **Not checked live:** the add-in's handlers, and reading Revit's own dialogs.

## 2026-11-26: Revit popup handling released as 2.18.0

Released to `main` as 2.18.0. The app's notices reach agents on every engine: pi gets them as a message at once, the others read them with the `dialog_notices` tool. **Still to be proven live inside a real Revit with the new add-in installed.**

Two faults found by the release check and fixed, each with a test in `test/27.0-revit-dialogs.test.ts`: a specialist was offered `dialog_notices` but the gate refused it; with the screen helper switched off in Iestatījumi nothing watched at all, so the promised "a popup is waiting" message never came.

## 2026-11-27: Auto mode button (version 2.19.0)

The user (2026-11-27): "we need some Auto mode button, that Allows all commands that agent asking persimions otherwise".

**Read first:** no such switch existed. Since 2.15.0 the working copy, the work folder and the app's own tables run with no click; what still asked was `run_command`, `open_document` of another file, a path outside the work folder, an agent's own MCP server, `agent_configure`, `memory_write_office` and the `app_confirm` decisions (59 calls).

**Built.** An **Auto** pill in the agent chat's header (next to the log button; yellow while on). On: the coordinator answers each approval card yes at once, and cards already waiting are answered when it is switched on. Off by default; it stays as set across restarts (the button shows it all the time). Only the user can set it (`settings.set` is `never` for agents).

**Not lifted by Auto mode (the user's hard rules).** `send_code_to_revit` and Revit by shell or UI automation (`never`), the app's own program, a write into an office folder (B: and any project root), the working-copy check for Revit changes, `open_document` alone in its batch. These are refused before any card exists.

**Kept with the user in Auto mode (the build session's choice, not his words; one list in `tools/levels.ts`).** `agent_configure` and the app calls that save an agent, department, role or skill: an agent should not widen its own rights. The delivery copy into `1.4_Nodevumi` (`deliveries.copy`) and `deliveries.markSent`: the one sanctioned office write, and his own word about what he sent. He ruled they stay guarded (below).

**Also in Auto mode** (his "all commands"): `open_document` of a file that is not the working copy (a later change in it is still refused), the user's `app_confirm` decisions such as accepting a fact or passing a gate.

**His answer (2026-11-27), his words:** "no keep it guarded with clear command". So the guarded group stays guarded, and its card now says in plain words what it would do (`shared/confirm-text.ts`: a bold line above the raw batch, in the chat and in Gaida tevi).

Test: `test/27.1-auto-mode.test.ts`.

**Release check (2026-11-27).** Typecheck found two faults left by the merges, both fixed: `Waiting.tsx` used `confirmNotes` without importing it (a waiting confirmation in Gaida tevi would have failed to draw), and the `zap` icon was listed twice. Released to `main` as 2.19.0.


## 2026-11-27: the message box can be made taller (his words: "let me resize Text input field up to make bigger")

| # | Done |
|---|---|
| 1 | The agent chat's message box (`composer-field` in `AgentDock.tsx`) has a drag edge along its top: drag **up** to make the box taller, down to make it smaller. The chat above shrinks to make room. The height is written to the box while dragging and saved once on release (`localStorage`, per computer, key `projektesana.chatInputHeight`); **double-click** the edge puts the box back to its two lines. Smallest: the two lines; tallest: 70 % of the window height. Same drag helper (`followMouse`) and the same "write while dragging, save on release" pattern as the sidebar's edge. This follows his rule that all panels are resizable. |

**Not checked live** (his rule). The edge is 9 px high and shows the accent colour on hover; the cursor is the up/down resize arrow.

## 2026-11-27: Two sets of comment tools on the PDF view (version 2.18.1)

The user (screenshot of the PDF bar): "Why there is duplicate of worse working comment tools on PDF viewer?"

**Why both existed.** A leftover. When the comment tool window was built (D6), the 3D view's inline pin, marks and sketch moved into it; the source PDF (`SourcePdf`) was missed. It kept its own row (note field, Piezīme, Līnija / Aplis / Taisnstūris / Zīmēt, Skice → aģentam), and the window offered nothing on a PDF (its viewer tools exist only while a model is open).

**Done.** The focused source PDF puts its actions into the comment tool window (`viewer-actions.ts`, new `kind: "page"`), as the 3D view does: Piezīme (write the note in the window's box, then click the page), Līnija / Aplis / Taisnstūris / Zīmēt, Notīrīt, Skice (write the text, then drag a rectangle). No selection is needed on a page, and Izolēt / Rādīt visu / Krāsot pēc are not shown. The window's colour now goes with a PDF pin and sketch too. The PDF bar keeps page controls, Teksts, Apgabals and Ģeometrija / CSV (not comment tools); the note field, Piezīme, the four shape buttons and Skice → aģentam are gone from it (`PdfView.tsx`, `SourcePdf.tsx`, `CommentTools.tsx`).

**Not changed.** The sheet compare (`SheetCompare.tsx`) still has its own inline shape buttons (its marks reach the window's Apgabals tool through `page-marks.ts`); a compare of two IFC models still has its inline Skice → aģentam. **Not checked live:** typecheck and `15.2-i18n`, `9.12-ui-review` pass; no test covers these views, so the pin / shape / sketch flow on a PDF needs a look in the app.

## 2026-11-27: Comment tools window stays as compact as possible, also after moving (version 2.18.2)

His words (via the project chat, with a screenshot of a ~296 x 219 px window): "Comment tools moving still resized, not keeps set site." and "SHOULD BE AS COMPACT AS POSSIBLE AT ALL TIMES". The screenshot shows the tools in one row, one colour dot alone on a second row, and empty height under it.

**Cause (read from the code, not reproduced live: his rule).** The height was fitted to the icons only on two events (2.13.2): letting go of a left/right edge, and a double-click on the grip. Any other time (after a move, after a change of the page's tools, after the window was brought back from the column or from minimised, after a restart that kept a taller stored size) nothing re-fitted it, so the window kept whatever height it had and showed empty space. A move itself only changes x and y in the layout (checked in `shared/layout.ts` `move`), so the fix is to keep the fit always on, not to change the move.

| Change | Where |
|---|---|
| The floating comment tools window fits its height to its icons all the time: whenever the icons re-flow (window width, the page's tools, colours, the window shown again) and after every move or resize ends. The width is fitted too (he said "as compact as possible at all times"): as narrow as the rows need, and never one icon (or two) alone on the last row: the window gets up to a row fewer by widening, as long as it stays under 520 px. The one-column tier (under 100 px) keeps its width and fits its height only. The fit never runs while a drag is in progress. A fit that cannot change anything (screen or minimum height reached) does nothing, so it cannot loop. The colour dot in an open note box is not counted as an icon (found while merging: it would have been an extra row and could widen the window while typing). The stored size is the fitted size, so it also holds across restarts. | `TabGroup.tsx` (`fitToolsHeight`, observer effect), `FloatingWindow.tsx` (`refit`), `drag.ts` (`dragActive`) |

**Not checked live** (his rule): the fit probes the real layout of the icons (sets the window's width on the element, counts the rows, puts it back), which only the running app has. A width he drags is replaced by the fitted one when he lets go: that is the price of "always compact".

## 2026-11-27: Comment tools window grows after a resize, fifth time (version 2.19.2)

His words: "i ask for 5th time, Comment tool bar after resizing, not keeping its size and gets bigger, i dont like that. all previous fixes didnt do anything." Screenshots: the slim column, then a window of about 280 x 200 with the tools in one row, one colour dot alone on a second row, and empty space under them.

**Cause (measured this time, not read).** The app's real `styles.css` and the window's DOM were loaded into a test page in a hidden Electron window, with the fit code from 2.18.2 copied unchanged. Dragging to 150 x 300 gave this sequence: the fit chose 140 px wide and 115 px high, measured under the one-row header. At 140 px the inner group is 138 px (the frame's border), so the header switched to its stacked form (97 px instead of 29). The next fit then grew the window to 183 px. So the window measured itself under one header layout, the header changed after the store write, and the window grew after he let go. All four earlier fixes (2.13.2, 2.13.3, 2.18.1, 2.18.2) added more of this measuring, so the fight remained.

**Ruling taken:** the width is the one he drags to, kept exactly. The height is never set by code: the browser makes the window as tall as its icons at that width (CSS `height: auto`), live while he drags, so nothing changes after he lets go. There is no empty space and no auto-widening.

| Change | Where |
|---|---|
| Removed: `fitToolsHeight`, its row counter, the observer that re-fitted on every re-flow, the re-fit after a move or resize, the auto-width and the "no lone icon" widening, and the double-click on the grip that fitted. | `TabGroup.tsx`, `FloatingWindow.tsx` |
| The floating tools window gets no `height` style, only `max-height` (down to 8 px above the screen's bottom; past that its icons scroll). A drag on any grip changes the width only; the top and bottom grips are hidden, and the corners resize sideways. | `FloatingWindow.tsx`, `styles.css` |
| The store only records the height the browser drew (`windows.recordHeight`, never during a drag), so a move keeps the window on the screen. Its floor `TOOLS_H` is 72 → 40 px (one row of icons is 67 px). | `windows.ts`, `shared/layout.ts` |
| Grip tooltip: "Vilkt, lai pārvietotu" (no double-click fit any more). | `TabGroup.tsx`, `i18n/en/settings.ts` |

**Checked:** on the test page with the real stylesheet, the CSS height gives 339 px at 60–80 px wide (column), 183 px at 120–141 px (stacked header, three rows), 89/85 px at 155–280 px (two rows), and 67 px from 294 px (one row). No scrollbar and no empty space at any width; capped at 150 px, the icons scroll. `npm run typecheck`, `test/9.0-layout.test.ts`, `test/15.2-i18n.test.ts` pass. **Not checked in his running app** (his rule).

## 2026-11-27: the Revit popup helper refused a warning, then Revit crashed (version 2.19.3)

The user (2026-11-27), with a screenshot of the chat line «the Revit popup … is flagged as asking for something to be typed (name or password)» over Revit's warnings window (0 Errors, 3 Warnings, duplicate «Number»): "Why it not trying computer-use?" Then, while it was being fixed: "you crashed it" (Revit: "Revit encountered a serious error").

**What the log and the journal showed (read, `revit-dialogs.jsonl` and `journal.0161.txt`).**

| Time | What happened |
|---|---|
| 16:07 | The screen helper (2.18.0 code, run `rmwz1st045`) refused the warnings window as "typing": `revit-screen.ps1` counted its read-only message box as a field to fill in, and read no text from it. |
| 16:14:20, 16:14:46 | The warnings came from the agent's own `MCP: create_room` transactions, yet the add-in logged "no MCP call is running": its call counter drops when the socket call times out, while the queued ExternalEvent still runs later in Revit. So the add-in left the warnings to Revit's window instead of deleting them. |
| 16:14:44 | The helper pressed OK on that window (journal: PushButton). |
| 16:15:29 | The window was pressed twice, 52 ms apart; Revit then showed "serious error" (journal: "Acquired transaction group has a proxy"). The helper's press had a fallback that clicked the same button again when the press reported an error. |
| 16:15:41 | The serious-error window was answered Yes (save a recovery file). |

**Fixed.**

| Change | Where |
|---|---|
| The add-in knows an agent's transaction by its name (`MCP: …`), not only by the call count, so the agent's own warnings are deleted before any window shows. «serious error» is a person-only popup. Log lines carry the transaction name. Commit `abcb1b3` in `D:\Code\BIM\revit-mcp` (local branch `bv/p1-safety`), built for 2024, 2025, 2026. | `commandset/Services/Dialogs/DialogGuard.cs` |
| Revit's warnings window is never pressed from outside (not OK, not Cancel, not Escape): it is the user's, and the chat says why (not "typing"). | `src/revit/dialog-policy.ts` |
| A press that reports an error is never followed by a second press or a click; the helper is told not to press again. | `src/agent/dialog-agent.ts` |
| A read-only or disabled text box is read as the popup's text, not counted as a field to fill in. | `resources/revit-screen.ps1` |
| Revit's hidden «<guid>Monitor» window is not listed as a popup. | `src/revit/screen.ts` |
| The helper acts only while an agent's Revit call is waiting; in the 90 s after a call a popup is told to the user, never pressed. | `src/agent/dialog-watch.ts`, `thread-runner.ts` |

**Checked:** `test/27.0-revit-dialogs.test.ts` (30 pass, with the exact popup of the screenshot, the double press, the Monitor window and the after-call rule), `npm run typecheck`. **Not checked live:** the new add-in inside Revit (it is installed only when Revit is closed), and the screen script on a real warnings window. **Still open:** a call that timed out still runs later in Revit (the queued ExternalEvent), so an agent's retry can create the same room twice; the plan's step "a queued ExternalEvent carries its request id and expires with the call" is not built.
## 2026-11-30: Auto mode = full power (version 2.20.0)

His words: "AGENT MUST BE AS POWERFUL AS YOU ARE, ALL COMMANDS AND TOOLS - It shouldnt say it cant do something, if auto mode is set its 100%= same as you have Auto mode".

**Read first (why agents said "I can't" with Auto on).** Auto mode (2.19.0) only answered approval cards. What an agent was *offered* stayed narrow: a specialist's own thread had its spec's short list plus read tools, capped at `run` (so no `run_command`, `write_file`, Revit changes); a helper (`run_subagent`) had read tools only; a delegated specialist its short list; a specialist had no helpers at all; a message from the Chief lowered the ceiling further; and the Claude subscription ran with `tools: []`, none of Claude Code's own tools.

**Built (Auto on; off = exactly as before).**

| What | Where |
|---|---|
| Every agent's own thread is offered every tool the app has (the lead's set, Revit included), plus its own process tools; no level ceiling, the Chief's ceiling not applied. | `subagents.ts fullOwnTools`, `thread-runner.ts` |
| A specialist's own thread also gets `run_subagent` and `delegate`. | `thread-runner.ts` |
| Helpers and delegated specialists get every tool but Revit (one Revit, one connection: the parent holds it); their cards go to Auto mode like the parent's. | `subagents.ts` (`full`, `ask`, `deny`, `free`) |
| Claude subscription: Claude Code's own tools (Bash, Read, Write, Edit, Glob, Grep, WebSearch, WebFetch, Task, TodoWrite…). Bash goes through the gate as `run_command`, Write/Edit as `write_file`/`edit_file`; reading tools run freely. The app's tools stay loaded up front (`ENABLE_TOOL_SEARCH=false`). `AskUserQuestion` and plan mode are off: the app has no window for them. | `claude/run.ts`, `auto-full.ts` |
| The standing text says Auto mode is on, names the tools, and tells the agent never to answer "I can't": no tool → `run_command` / Bash, a script, or a helper; refuse only when the app refuses, quoting the reason. | `auto-full.ts autoFullText` |
| `run_command` takes `timeoutSec` (default 120, at most 290: the tool server's call limit is 5 minutes). Claude Code's own Bash keeps its 10 minutes. | `tools/general.ts` |

**Still refused in Auto mode (his earlier hard rules, not lifted by this message: asked).** A write into an office project folder; `send_code_to_revit`; Revit or the app itself driven from a shell or UI automation; folders are never deleted. Still asking: the guarded cards (agent changes, the delivery copy into 1.4_Nodevumi, "sent") — his ruling of 2026-11-27. The S5 freeze in process mode and a paused agent also still stop work.

**Test:** `test/27.2-auto-full.test.ts` (4), with `27.1`, `22.2`, `24.0`, `14.3`, `0.5`, `18.0-chief`, `21.3`, `23.0`, `25.0`, `26.0`, `9.16`: 126 pass; `npm run typecheck`. **Not checked live** (his rule): no real Claude run with Claude Code's tools was made; the SDK options are from its `sdk.d.ts`.

## 2026-11-30: agent stopped at "click MCP ON in Revit" (version 2.20.1)

What the user saw: the agent opened the working copy in Revit, then wrote that it could not connect until the user clicked **MCP ON** on Revit's ribbon. His order: agents must do this themselves, with no manual step; the add-in must listen by itself, also with several Revits open; the ribbon switch stays as an optional off switch.

**What the logs showed (run log, Revit journal, add-in log, registry).** The add-in already started listening by itself (autostart since October): this time at 11:30:11, port 8080. But Revit was started at 11:24:30 and needed almost six minutes to load. The agent asked `list_revit_instances` three times within 15 seconds of opening the file, got "Revit may be closed, its MCP switch off" and gave up. The app then also tried to record a revision, because the file-open card counted as a confirmed batch.

**Fixed.**

| Change | Where |
|---|---|
| The add-in announces itself the moment Revit loads it: `instances/<pid>.json` says `starting`, then `listening` with its port, or `off` with the reason (switched off on the ribbon, autostart disabled, no free port). Each Revit has its own file and port (8080–8089). Revit's shutdown removes it. | revit-mcp `plugin/Core/Application.cs`, `InstanceRegistry.cs`, `SocketService.cs` |
| Any Revit call with no Revit listening waits up to 90 s by itself while a Revit is loading (also a Revit.exe that has not loaded the add-in yet), then answers "still loading, nobody has to click anything, wait and retry". Only an `off` Revit sends the user to the switch. | revit-mcp `server/src/utils/ConnectionManager.ts`, `InstanceRegistry.ts` |
| `list_revit_instances` takes `waitSeconds` (up to 240) and `model`: it returns as soon as Revit is ready (with that model open), and lists Revits still loading or switched off. | revit-mcp `server/src/tools/list_revit_instances.ts` |
| Agent rule 11: never ask the user to switch MCP on; if Revit is not running, open the working copy (`files.open`), then wait with `list_revit_instances` `waitSeconds: 240`, again if it is still loading. | `src/agent/tools/revit.ts` |
| A revision is recorded only after a batch that changes the Revit model, not after opening a file. | `src/agent/thread-runner.ts` |
| Revit status: "Revit is still loading, the add-in connects by itself, nothing to click" / "MCP switched off in this Revit" / "no Revit running", instead of "turn on MCP ON". | `src/revit/commands.ts noSessionMessage`, `src/main/handlers/revit.ts` |
| The add-in log said "Failed to create command instance" for every command it loaded successfully (upstream text); now "Registered command". | revit-mcp `plugin/Core/CommandManager.cs` |

**Test:** `test/25.3-revit-loading.test.ts` (5, against the real bundled server: a loading Revit is waited for, `waitSeconds` returns when it listens, only `off` mentions the switch, no Revit at all), with `25.1`, `25.0`, `27.1`, `27.2`, `3.1`, `21.2`, `26.0`, `6.3-6.5`: 52 pass; `npm run typecheck`. Live (read only): the new server lists the running Revit 2026 (old add-in, port 8080) and finds its process. **Not checked live:** the new add-in in a starting Revit (Revit was open with the old add-in; it is installed at the next app start with Revit closed).

## 2026-11-30: walls in the wrong phase, no tool to change a phase, make a type or get a family (version 2.22.0)

What the user sent (a report from the in-app agent): the Revit MCP's create tool always put new elements in phase "New Construction", and no tool could change an element's Phase Created or Phase Demolished, so the interior walls the agent modelled on floors 2–5 were hidden on the "Existing" plans. Asked for: a phase argument on the create tools, a batch tool that sets the phase of existing elements, and a way to list the phases; it must work with several Revits open.

**Cause.** Revit gives an element made through the API its default phase (the last one). The create commands never set it (`create_room` had a `phaseId` field that nothing read), and `set_parameter` writes text and numbers only, not the element-id value a phase is.

**Fixed.**

| Change | Where |
|---|---|
| `create_line_based_element`, `create_point_based_element`, `create_surface_based_element`: optional `phase` (Phase Created) and `phaseDemolished` per element, by name or id. An unknown phase skips that element and lists the model's phases, so nothing is made in the wrong phase. The result says the phase each element got. | revit-mcp `commandset/Utils/PhaseUtil.cs`, the three `Create*EventHandler.cs`, `server/src/utils/phaseSchema.ts` |
| `create_room`: optional `phase`. A room's phase is fixed once placed, so the room is made in that phase and placed in that phase's enclosed area (the plan circuits of the level and phase, nearest first, each try undone when the point is not inside). Timeout 60 s. | revit-mcp `CreateRoomEventHandler.cs PlaceRoomInPhase` |
| `list_phases` (read): phases in order, phase filters, the active view's phase; with `category` it counts the elements per level, Phase Created and Phase Demolished (to find what sits in the wrong phase and to check a fix). Any open or linked model. | revit-mcp `commandset/Services/ModelAccess/PhaseOps.cs`, `server/src/tools/phases.ts` |
| `set_element_phase` (change): Phase Created and/or Demolished for many elements in one undo step, by `elementIds` or by `category` narrowed with `levels`, `currentPhase`, `typeNameContains`; `phaseDemolished: "none"` clears; `dryRun` counts and shows a sample; max 5000; rooms are skipped with the reason. Active model only. | same |
| Several Revits: the new tools are Revit MCP tools like the others, so the app picks the session whose active document is the working copy before each call, and changes run only on the working copy. | `src/agent/tools/revit-levels.ts` (`list_phases` read, `set_element_phase` confirm) |
| Who has them: every role that reads Revit gets `list_phases`, the roles that model (AR, BK, UK, AVK, GA, EL, ESS) also `set_element_phase`; a fleet saved before gets them once (markers `.fleet-setup-4`, `.fleet-setup-5`). | `src/shared/fleet-defaults.ts` |
| Agent rule 12: list phases first in a reconstruction, give `phase` on create, move built elements with `set_element_phase` (dry run first), make a room again for another phase. The shell refusal names the phase tools. | `src/agent/tools/revit.ts`, `src/agent/tools/levels.ts` |
| **Types.** Same day, second report: the agent asked the user to duplicate a wall type into 300, 400, 500 and 750 mm and to load a rectangular concrete column with types 400×700, 900×900, 600×600, 400×400; his question: "Why it cant create new element types?" No tool could. | |
| `duplicate_type` (change): per item a source type (id, or name + category / family), `newName`, `thicknessMm` for a wall / floor / roof / ceiling type (the thickest structural layer takes the difference), `parameters` { name: value } for any type (column `b`, `h`; door `Width`, `Height`; a material by name; lengths as typed in Revit). A type of that name already in the model is shown and never changed. Max 100, one undo step. | revit-mcp `commandset/Services/ModelAccess/TypeOps.cs`, `server/src/tools/types.ts` |
| `get_type_info` (read): a type's thickness, layers and parameters. `set_type_layers` (change): width, material, function per layer, checked by Revit before it is saved. | same |
| `find_family_files` (read): .rfa files in Revit's library folders by words of the name. `load_family` (change): loads one .rfa into the working copy (once), activates its types and lists them with their lengths, so `duplicate_type` can make the sizes needed. | same |
| `change_element_type` (change): switches elements to another type; one that does not fit is skipped with the reason. | same |
| Who has them: every Revit reader gets `get_type_info` and `find_family_files`, the modelling roles also `duplicate_type`, `set_type_layers`, `load_family`, `change_element_type` (with the phase tools, same one-time markers). Agent rule 13: make types yourself, never ask the user; never change an existing type of that name. | `src/shared/fleet-defaults.ts`, `src/agent/tools/revit.ts` |
| **Third report** (same day): walls stayed at the type's 260 mm whatever thickness was given; plans 3.–6. stuck on phase Existing with no tool to change a view's phase; "the model has no column family and I can't load one". His words: "add ability to create base revit families like walls/floors/etc and load family files too, from base Autodesk libraries", then "ANY FAMILY", then "Loading family is priority, creating from scratch ONLY if no other option", and the office library folder. | |
| Walls: `create_line_based_element` honours `thickness` (the chosen type when it is that thick, else a type of that kind and thickness, else a copy "<type> <mm>"; an existing type is never changed) and takes `wallLocationLine` (default Wall Centerline; the wall is moved onto the given line). | revit-mcp `TypeOps.cs WallTypeFor, PlaceOnLocationLine` |
| Views: `revit_set_view_settings` takes `phase` and `phaseFilter`; `revit_set_parameter` (and the MCP's `set_parameter`) take element-id values by name: Phase, Phase Filter, View Template, Material, Level, a type; "none" clears. | `src/agent/tools/revit-model.ts`, revit-mcp `ModelOps.cs` |
| Families, load first: `find_family_files` looks in the active model, then the office family library (the Family Container folder on B:, read only; `REVIT_MCP_FAMILY_LIBRARIES` replaces it), an optional folder, then Revit's own library; the file walk runs in the server (25 s budget, 10 min cache), not on Revit's thread. On this PC: 291 office families (31 doors), 446 in Revit 2026's library, no column anywhere: Revit 2026 keeps its standard families online, and no API reaches "Load Autodesk Family", so the tool tells the agent to ask the user to load it from there. | revit-mcp `server/src/tools/families.ts`, `TypeOps.cs ListModelFamilies` |
| Build only as a last resort: `create_family` from any Revit template (`list_family_templates`): parameters with formulas, reference planes labelled with length parameters, extrusions / voids of a box locked to four planes and a bottom / top, or of an outline, sweeps, material and visibility parameters, types. `create_column_family` is the short form for a rectangular column. Rule 13 gives the order: model, office library, Revit library, the user via Autodesk's online content, then build. | revit-mcp `FamilyOps.cs`, `src/agent/tools/revit.ts` |
| The specialist context guard went from 28 000 to 30 000 tokens: BPV with a role text of the longest allowed size measured 28 022 after 2.20.1's rule 11, AR ~29 300 with these 8 tools and rules 12–13. | `src/shared/agent-types.ts` |

**Test:** `test/28.0-revit-phases.test.ts` (6, the last one against the real bundled server: the phase, type and family tools and their arguments), with `23.0`, `25.0`, `21.2`, `0.5`, `24.0`, `25.3`, `15.2`: 58 pass; `npm run typecheck`. The commandset compiles for Revit 2024 and 2026; the server's handshake lists 52 tools; `find_family_files` was run against the office and Revit libraries (no Revit). **Not checked live** (agents may be using Revit): no element was created, no type duplicated, no family loaded or built in a real model.

## 2026-11-30: two view and parameter tools broken for every input, grids, and everything else that blocked free modelling (version 2.23.0)

What the user sent (a report from the in-app agent, 2.22.0): `revit_set_view_settings` and `revit_set_parameter` failed with a code-compilation error whatever they were given ("Line 32 / Line 38: Syntax error, ',' expected"). Then: let agents renumber grids and add new ones, and add whatever else blocks free Revit modelling.

**Cause.** Both tools send C# to Revit inside a JavaScript template literal. In 2.22.0's new phase lines a `\"` was written where `\\"` was needed: JavaScript turned it into a bare `"`, so the C# had two string literals side by side and never compiled. Nothing compiled the snippets before an agent called them.

**Fixed.**

| Change | Where |
|---|---|
| The two snippets escape their quotes again. Proven live on the open working copy through the compiled app code: `revit_set_view_settings` and `revit_set_parameter` each wrote back the value that was already there. | `src/agent/tools/revit-model.ts` |
| A checker compiles every C# snippet the app sends (42) the way the Revit MCP add-in does (Roslyn, the add-in's own wrapper) against the installed Revit 2026 API: `npm run check:revit-snippets`. The test runs it where the .NET 8 SDK and Revit 2026 are installed, and always runs a text check for two string literals side by side. | `scripts/check-revit-snippets.ts`, `scripts/revit-snippet-check/`, `test/29.0-revit-edit.test.ts` |
| Grids and levels: `revit_list_grids_levels` (read: grids with direction and position, levels with elevation and plan views), `revit_create_grids` (single lines and arcs anywhere, with names), `revit_renumber_grids` (a row of grids in order of position, numbers or letters, I and O skipped, prefix, desc), `revit_rename_elements` (grids, levels, views, sheets, types, rooms, materials, groups; swaps in one call; all or nothing), `revit_edit_levels` (rename and move levels, their plan views renamed with them). | `src/agent/tools/revit-edit.ts` |
| Editing: `revit_transform_elements` (move, copy, array, rotate, mirror, copy to levels with the target level and the same offsets), `revit_align_elements` (an edge or centre to a value, a grid, a level or another element), `revit_join_geometry` (join, unjoin, switch, cut, uncut; without a list every structural element that touches), `revit_create_opening` (wall opening, floor/roof/ceiling opening, shaft between levels). | same |
| Building parts and documentation: `revit_create_stairs` (straight runs, landings, risers, railings), `revit_create_railing` (along a path), `revit_tag_elements` (any category, rooms, areas, by tag type or category), `revit_create_view` (plan, ceiling, structural, 3D with section box, section, duplicate), `revit_place_views` (views and schedules on a sheet), `revit_draw_boundaries` (room separation and area boundaries, then areas). | same |
| Model data: `revit_list_materials` / `revit_edit_material` (create, duplicate, colour, transparency, class), `revit_list_worksets` / `revit_set_workset` (create and assign), `revit_link_model` (link an .rvt by shared coordinates or origin; office files are only read), `revit_groups` (create, ungroup, place). | same |
| Levels: the reads are `run`, every change `confirm`: no click, and the app runs it only on the project's working copy (the gate's working-copy check). Several Revits: these go through the app's own Revit client, which picks the session holding the working copy before each call. | `src/agent/tools/defs.ts` |
| Who has them: every Revit reader the three lists; every modelling role (AR, BK, UK, AVK, GA, EL, ESS) the editing tools; AR and BK also grids, levels and stairs, AR the boundaries and railings; BPV views, sheets and links. A fleet saved before gets them once (markers `.fleet-setup-6`, `-7`, `-8`). Agent rules 14 (grids and levels) and 15 (model without the user's hands). | `src/shared/fleet-defaults.ts`, `src/agent/tools/revit.ts` |
| **send_code_to_revit unblocked** (the user's answer in the thread: "Unblock allow full use of mcp", then "OK"): it is a change like every Revit change (no click, the project's working copy only), in the modelling roles' lists and the lead's. It may not switch, save as, close or create a document, so nothing reaches a model the app did not check or a file on B: (refused by its arguments). Rule 1: the tools first, code only when no tool covers it. The Revit MCP's own model-access tools (list_views, read_parameters, set_parameter, set_view_settings, …) are offered too: nothing the server serves is hidden. | `src/agent/tools/levels.ts` (`revitCodeBlock`), `src/agent/tools/revit-levels.ts`, `src/agent/tools/revit.ts` |
| The specialist context guard went from 30 000 to 36 000 tokens: AR with a role text of the longest allowed size measured 30 543 with these tools and rules. | `src/shared/agent-types.ts` |

**Test:** `test/29.0-revit-edit.test.ts` (5, with the compile check of all 42 snippets), with `23.0`, `28.0`, `6.3-6.5`, `21.2`, `18.0`, `9.16`, `0.5`: all pass; `npm run typecheck`. Live on the open working copy, read only: the grid/level, material and workset lists. **Not checked live:** no element was moved, copied, joined, cut, tagged; no grid, stair, opening, view, material, workset, link or group was made in a real model (each snippet compiles against Revit 2026's API).

## 2026-11-30: every agent run stopped with "Two tool servers offer the same tool: get_schedule" (version 2.23.1)

What the user sent: a screenshot of a run that failed at once in 2.23.0, then "check all similar bugs".

**Cause.** 2.23.0 offered agents every tool the Revit MCP serves, including its `get_schedule`. The app's own tools server already has a `get_schedule` (the project's Grafiks). Two tools of one name reached the run, and the run refused to start.

**Fixed.**

| Change | Where |
|---|---|
| `get_schedule` of the Revit MCP is not offered (`revit_get_schedule` reads a Revit schedule). | `src/agent/tools/revit-levels.ts` |
| A repeated name never stops a run again: the first server's tool is kept (the app's own server comes first), the later one is left out, named in the run's missing list and in the log. The same for the engines' extra tools (pi, Claude, Antigravity). | `src/agent/pi/mcp.ts` (`uniqueTools`, `DUPLICATE_NOTE`), `src/agent/pi/run.ts`, `src/agent/claude/run.ts`, `src/agent/antigravity/run.ts` |
| Checked for the same kind of bug: no name is shared between the app's tools, the offered Revit tools and the main process's own tools; every tool a role list or a one-time addition names exists; every app tool's input converts to a JSON schema; every name the bundled Revit MCP serves that the app also has stays out of the Revit table. No other clash was found. | `test/29.1-tool-names.test.ts` |

**Test:** `test/29.1-tool-names.test.ts` (4, one against the real bundled server), with `29.0`, `28.0`, `17.2`, `23.0`, `6.3-6.5`, `0.5`, `27.2`: all pass; `npm run typecheck`.
## 2026-11-30: independent review of 2.20.1 – 2.23.1 (not yet released)

**What the review found** (a separate thread, read-only on the working copy): `send_code_to_revit` could write and delete files on B:, save another open model, sync to central, save to the cloud and start programs (the app's check caught only Save As); Auto-mode helpers changed the Revit model without the working-copy check; grid / level / element renaming used a temporary name with `~`, which Revit refuses; `wallLocationLine` never moved a wall (Revit keeps a wall's location curve on its centreline); a wall thickness could pick any type of that thickness whatever its build-up, and a failed copy stayed behind; after an update made while Revit was open, new tools answered "Method not found"; no text notes, detail lines or view filters; stairs, railings and openings took no phase; a real wall type code was in this file and a test comment.

**Fixed** (uncommitted, waiting for review):

| Change | Where |
|---|---|
| An agent's code is checked by the add-in on its compiled symbols before it runs (no files, processes, network, reflection, `dynamic`, Revit UI, events, saves, syncs, opens, exports, prints), and while it runs every save, sync, open, close, export and print is refused and a change of any document but the active one is rolled back. The app's own snippets go by `run_app_snippet`, which no model is offered. The app's text check refuses the same before the call. | revit-mcp `CodeSandbox.cs`, `CodeCallGuard.cs`, `ExecuteCodeEventHandler.cs`, `server/src/tools/run_app_snippet.ts`; `src/agent/tools/levels.ts`, `src/revit/exports.ts` |
| Helpers and delegated specialists in Auto mode: a Revit change runs only after the same working-copy check as the run's own. | `src/agent/subagents.ts`, `src/agent/thread-runner.ts` |
| Temporary names without `~`. | `src/agent/tools/revit-edit.ts` |
| Location Line: the wall is moved across by the type's layers onto the drawn line. | revit-mcp `WallMath.cs`, `TypeOps.cs` |
| Thickness: only a type with the same build-up (layers, functions, materials, core) is reused; a copy whose thickness cannot be set is deleted. | revit-mcp `TypeOps.cs` |
| "Method not found" → the agent is told to ask the user to restart Revit. | revit-mcp `SocketClient.ts`; `src/revit/client.ts` |
| `revit_text_notes`, `revit_detail_lines`, `revit_list_view_filters`, `revit_view_filters`; `phase` / `phaseDemolished` on `revit_create_opening`, `revit_create_stairs`, `revit_create_railing`. Modellers and BPV get the new tools (one-time additions `.fleet-setup-9`, `-10`). | `src/agent/tools/revit-edit.ts`, `src/shared/fleet-defaults.ts` |
| The wall type code removed from this file and the test comment. | here, `test/28.0-revit-phases.test.ts` |

**Test:** `test/29.2-revit-review-fixes.test.ts` (10, one runs revit-mcp `tests/pure`: 55 cases), with `29.0`, `29.1`, `28.0`, `27.2`, `6.3-6.5`, `6.1`, `0.5`, `21.2`; `npm run typecheck`; `npm run check:revit-snippets` (all compile). Not run live in Revit. Ships only with a rebuilt Revit MCP bundle (add-in and server).

**Re-review, same day** (the checking thread, read-only): fixed as well, uncommitted.

| Change | Where |
|---|---|
| Agent code may not write a part atom (`ExtractPartAtom`), register anything globally (updaters, failure processors, external services), set library paths, use macros, reach another open document (`Application.Documents`, a link's document, `EditFamily`), declare a type of its own, close the wrapper's braces or use preprocessor directives. Both checks: the add-in's on the compiled code, the app's on the text (strings and comments left out). | revit-mcp `CodeSandbox.cs`; `src/agent/tools/levels.ts` |
| A change in another document seen during the call fails the call (and rolls back the active document's change in transactionMode auto), also when Revit raises no warning for it. | revit-mcp `CodeCallGuard.cs` |
| The room-area write (`rooms.writeInvArea`, which Auto mode may approve alone) runs only on the working copy. | `src/revit/revision.ts` `onWorkCopy`, `src/main/handlers/revit.ts` |
| The stair tool's transactions are named "MCP: …", so the add-in answers their warnings and errors; under "Projektesana: …" a stair error window stayed open in Revit. | `src/agent/tools/revit-edit.ts` |
| Location Line moves a wall across only, never along its length. | revit-mcp `WallMath.cs` `Across`, `TypeOps.cs` |

Held for the user: whether the user's own Claude Code and Codex may skip the sandbox (it applies to every `send_code_to_revit` call through this server).

**Test:** `test/29.2-revit-review-fixes.test.ts` (12) and revit-mcp `tests/pure` (70), with `29.0`, `29.1`, `28.0`, `27.2`, `6.1`–`6.5`, `3.3`, `0.5`, `21.2`, `23.0`, `12.2`, `15.2`: 82 of 82 pass; `npm run typecheck`; all 46 snippets compile. Not run live in Revit.

**Third review, same day:** fixed as well, uncommitted.

| Change | Where |
|---|---|
| `PublishCoordinates` (shared coordinates into a linked model, saved into its file later) and `RequestSystemsAnalysis` (writes to a folder) refused in both checks. | revit-mcp `CodeSandbox.cs`; `src/agent/tools/levels.ts` |
| An agent's code goes to a new add-in command, `send_code_sandboxed`, always sandboxed. A Revit still holding the add-in from before the sandbox answers "Method not found" for it, so the agent is told to ask for a Revit restart and no code runs. A Revit MCP server from before the sandbox (no `run_app_snippet`) gets no `send_code_to_revit` at all. The app's own snippets keep `send_code_to_revit` (trusted). | revit-mcp `ExecuteSandboxedCodeCommand.cs`, `command.json`, `server/src/tools/send_code_to_revit.ts`; `src/agent/tools/revit-levels.ts` `revitLevelsFor`, `src/main/main.ts` |
| The app's text check reads the code without its strings and comments (`Save/* */()` is caught, a string "SaveAs(" is not code) and no longer takes a counter such as `wallsClosed += 1` for an event. | `src/agent/tools/levels.ts` `codeOnly` |
| The stair tool checks that Revit did not roll back its runs (the stair is then not made, and the tool says why), that the stair and all its runs exist after the commit, and that its railings and phase were not rolled back. | `src/agent/tools/revit-edit.ts` |

**Test:** `test/29.2-revit-review-fixes.test.ts` (15) and revit-mcp `tests/pure` (74), with the focused set: 91 of 91 pass; `npm run typecheck`; all 46 snippets compile. Not run live in Revit.

## 2026-12-01: the comment tool bar changes size when moved, and docks to the bottom as an empty box (version 2.23.2)

His words, first report of the day: "I asked like 5 times to fix re-location of resized Comment Tool bar and any other window - MUST KEEP SET FORM AND SIZE!!!!!!" Screenshots: the tools as a slim column (about 60 px), then, after a move, 280 px wide with one colour dot alone on a second row.

Second report, same day: "1. Fix all stupid behavior of windows and moving and resize. 1.1 now small even horizontal resized Comment tool bar attaches to bottom to maximum size for no reason. 1.2 All must be as compact as posible and keep set from resize dimensions. 2. Or propose other unique behavior for Comment Tool bar: similar to sticker on a paper page, maybe it can be attached to any in-app-window side like a leaf/ear." Screenshot: the tools docked across the bottom, one row of icons in a 320 px high empty box. His ruling: ship the fix in 2.23.2; the sticker / ear idea is a written proposal for later, not built.

**Cause, first report.** His `layout.json` had the comment tools as a tab of one group with `vers.models` and `vers.sheets`. On a page where those are hidden the group is drawn as the tools alone, so the window let him drag it to 60 px, but the store floored the width by every tab of the group, hidden ones too: 280 px. The screen kept the 60 px until the next move wrote 280.

**Cause, 1.1.** A dragged window docks when the pointer is let go in a dock zone, a band 110 to 260 px deep at each side of the work area. Let go anywhere in the bottom band, the tool bar docked into the bottom group, which held `vers.models` and `vers.sheets` at 320 px; it became a third tab there and, on a page where those two are hidden, was drawn alone at their 320 px. Proven on the real drag code (`shell/drag.ts`, stand-in DOM): the 2.23.1 tracker returns "dock bottom" for the tools let go at y = 870 of 900, the 2.23.2 one returns nothing.

| Change | Where |
|---|---|
| The tool bar is never a tab of another window: a dock onto a side that holds others, a drop on a tab strip and the edge column are refused for it (the layout is left exactly as it was), no window can be dropped onto its strip, and a panel that docks on the side where the bar is docked floats the bar off at its own size. | `shared/layout.ts` (`mixesTools`, `dock`, `toEdge`, `mergeInto`), `shell/drag.ts` (`stripRects`) |
| A drag of the tool bar only moves it: no dock zones are drawn or hit, no drag label, nothing to drop on. Other windows keep the highlighted dock zones he asked for. | `shell/drag.ts` (`track`, `free`), `shell/WindowLayer.tsx` |
| A saved layout that has the tools as a tab of a group (his has them with `vers.models` + `vers.sheets` at the bottom) is repaired on load: the tools leave it and float alone, at their remembered size, else as the 60 px column. | `shared/layout.ts` (`normalize`) |
| Docked alone (an older layout, or back from its own OS window) the tool bar is as big as its icons: as wide as the edge column on the left / right, as high as its rows of icons on the top / bottom, no resize edge, never a panel's 320 px. Back from its OS window onto a taken side it floats at its own size, not at 720 × 520. | `shell/DockArea.tsx` (`toolsAlone`), `styles.css` (`.dock-fit`), `shared/layout.ts` (`popIn`) |
| Any window: a move changes the place only; maximize and back gives the tools their slim width; the window always shows what the store holds (written from the store after every change, the end of a drag written at once). | `shared/layout.ts` (`move`, `toggleMaximize`), `FloatingWindow.tsx` |
| Any window remembers its last floating size: docked, put in the edge column, made a tab or closed, it floats again at that size, kept across restarts (`sizes` in the layout file). | `shared/layout.ts` (`sizes`, `remember`, `floatPlace`, `open`) |

**Proposal for later (not built):** the tool bar as a sticker / ear attached to a side of any in-app window, three variants with sketches: `C:\Users\BD30\.claude\work\comment-toolbar-ear-proposal.md`.

**Test:** `test/9.17-window-size-kept.test.ts` (8: the tools never become a tab, 60 px kept through resize, move and restart; a move never changes any window's size; dock, edge column, tab, close and back; maximize and back; his saved layout split on load; no dock / tab / edge join; 1.1 on the real drag tracker; 1.2 docked alone and back from its OS window), with `9.0-layout`, `9.12-ui-review`, `9.16-final2`: 15 of 15 pass; `npm run typecheck`. **Not checked in his running app** (his rule).

## 2026-12-01: an agent stood before "Error - cannot be ignored: Can't make stairs" and could not press Cancel (2.25.0)

What happened (the run's log and `revit-dialogs.jsonl` on the PC): an agent built stairs with `send_code_to_revit`; Revit showed its error window (OK greyed out, Cancel); the agent said it had no computer-use tool and that the shell rule forbids clicking in Revit's windows, and waited for the user. The user's ruling of 2026-11-26 stands: the add-in handles popups first, real computer use is the fallback, for popups only. The user then asked to check the add-in against every Revit popup there is (the audit "Revit popups vs DialogGuard", its own thread: gaps G1 to G7).

**Why both layers missed it.**

| Layer | Cause |
|---|---|
| Add-in (DialogGuard) | It acts on the agent's work only, and knew it by a running call or an `MCP…` transaction name. The call count was never above 0 (the socket service ran commands round `CommandExecutor`, where the count is kept: 0 of 105 popups and 0 of 55 failure batches in the log had a call). The agent's code named its transaction `runs`. So the error was logged as "the user's own work" and left. Also: no task dialog was ever answered (no `dialogPolicy.json`, 0 rules). |
| App's screen helper | It read the window's title as "Autodesk Revit 2026" and its text as "Can't make stairs": the heading "Error - cannot be ignored" was only in the picture. With Show and Expand buttons and no "error" in the text, the policy took it for Revit's warnings window, which is never pressed (the crash of 2026-11-27), and the helper left it to the user. |

**Fixed (merged into `main` for 2.25.0; `revit-mcp` `bv/p1-safety@2065432`).**

| Change | Where |
|---|---|
| Every MCP call is counted, whichever way it reaches a command. | revit-mcp `plugin/Core/CommandExecutor.cs` (`Counted`), `SocketService.cs` |
| G1: every event handler of the command set (27) marks the agent's work on Revit's thread (`DialogGuard.AgentWork()`); failures under it are the agent's whatever the transaction is called: warnings deleted, errors rolled back with nothing deleted. A call that only waits does not count (the user may be working in Revit then). | revit-mcp `commandset/Services/Dialogs/DialogGuard.cs`, the handlers |
| G2: built-in answers without any policy file, only during the agent's work: Revit's failures windows (`Dialog_Revit_DocWarnDialog`, `Dialog_Revit_ExtendedErrorDialog`) = Cancel (the change is rolled back); 19 task dialogs from the audit's table (missing links: Ignore and continue opening only while the agent opens a `*_WORK.rvt`, else Cancel; save, sync, detach, overwrite, shared position: Cancel or No; save reminder, export failure, add-in failure: Close); Revit's settings windows (`Dialog_*`), the unsigned add-in and the crash dialog are never answered. A file rule still wins. | `DialogGuard.cs` |
| G3: command links (`link1` to `link4` = 1001 to 1004). G4: a code Revit refuses is logged as refused and the popup is left to the screen helper or the user. G6: a rolled-back failure names its elements and Revit's failure id, so the agent knows what to change. | `DialogGuard.cs` |
| The app knows Revit's error window by a greyed-out OK, its counts line, its heading or a Delete Element(s) button, and allows Cancel on it, once. A greyed-out button is never pressed (the screen script now reads it). The warnings window stays the user's. | `src/revit/dialog-policy.ts`, `resources/revit-screen.ps1`, `src/revit/screen.ts` |
| The run's agent has full computer use on Revit's popups (the user: "not screenshots, full computer use"): `popup_look` (text, buttons with positions, a picture of the popup only), `popup_click` (click or double click anywhere in the popup or its open drop-down list), `popup_key` (Escape, Enter, Space, Tab, arrows, Alt+letter, Alt+Down/F4, editing keys), `popup_type` (Unicode text into the focused field), `popup_press` (a button by name), `popup_wait`. The helper has the same tools (`screen_*`). Not `revit_*`, so the working-copy check never calls a blocked Revit. | `src/agent/dialog-agent.ts`, `src/agent/dialog-watch.ts`, `src/agent/thread-runner.ts`, `src/agent/subagents.ts`, `resources/revit-screen.ps1`, `src/revit/screen.ts` |
| Rule 10 of the Revit rules, the `run_command` text, the shell refusal and the Settings text say when and how to use them; the shell itself still never drives a window. When the helper could not clear a popup, the agent is told to look itself. | `src/agent/tools/revit.ts`, `general.ts`, `levels.ts`, `src/renderer/panels/settings/pages.tsx` |

**Review fixes and ownership check (`PopupOwners`):**
- Drop-down lists, UI Automation `Probe` under click points, single-answer-per-popup lock across helper and agent, data-loss/originals rules on keys & typing, `PopupOwners` asking the add-in's `get_dialog_state` (`agentWorking`) once per popup so user windows (Type Properties, Save As) and unreachable popups are never clicked, and missing-links "Ignore and continue opening the project" when opening `*_WORK.rvt`.

## 2026-12-01: comment tools home button (`dockEdge`), pop-out button removal (`winPop`), and sticker / ear attachment (2.25.0)

| Change | Cause / Behaviour | Where |
|---|---|---|
| Red button (`dockEdge`: "Uz kolonnu blakus čatam") fixed | Live `layout.json` had `["vers.models","vers.sheets"]` in `"edge"`, so `toEdge(TOOLS)` hit `mixesTools` and returned unchanged. Now `normalize()` evicts non-tools occupants from `"edge"` to `"bottom"` dock on load, and `toEdge()` evicts them on click (preserving `9.17`: other windows still cannot join `TOOLS` in `"edge"`). | `src/shared/layout.ts` (`toEdge`, `normalize`), `src/renderer/windows.ts` |
| Orange button (`winPop`: "Iznest atsevišķā logā") removed | Removed from all window title strips so windows stay in-app. | `src/renderer/shell/TabGroup.tsx` |
| Comment tools sticker / ear (`EarPlace`) | Dragging the comment tools within 24 px of any floating window, docked panel, or workspace edge shows a purple snap line and sticks them flush to that side (`left`/`right` vertical column, `top`/`bottom` compact horizontal row). Follows host moves, resizes, and collapses; slides along the edge; tears off cleanly past 24 px back to the user's remembered floating size (no dock zones hit in the 30 px / 1.1 bottom band); closing the host re-anchors to a remaining tab or floats `TOOLS`. | `src/shared/layout.ts`, `src/renderer/windows.ts`, `src/renderer/App.tsx`, `src/renderer/shell/{FloatingWindow,DockArea,drag,TabGroup,WindowLayer}.tsx`, `src/renderer/styles.css`, `src/renderer/i18n/en/part7.ts`, `test/9.17-window-size-kept.test.ts` |

## 2026-12-09: the conversation list garbles titles when squeezed, wastes space, and opened chats stay unread (2.44.0)

His words: "Improve Chat session list display, all named and displayed weirdly, can be more compact"; with the panel squeezed: "its all garbles title with agent name and date time, i feel like quite a lot of wasted space"; and "some of these numbers stuck, i opened chat/read it but it stays like unread, maybe add 'mark as read'". He chose A + C from the mockup (artifact "Conversations list — compact redesign").

**Cause.** In a thread row only the title could shrink (`.tl-title`); the sender "← Ugunsdrošības speciālists", the "gaida:" badge (up to 45 % of the row) and the date "09/12, 09:08" kept their full width, so at about 400 px the title got 2–5 letters, or none. Four rows of controls stood above the first conversation, the tree was indented three times, 24 of 26 titles began with the project code, and agent-written titles repeated "UD→AR:". Unread: the chat marks the thread on screen read only while it believes the window is in front; that flag went false when focus went into an embedded viewer and came back only with a window focus event. The thread he had opened had no seen mark at all and the log had no failed call.

| Change | Where |
|---|---|
| A row is one line, title first: dot, title, sender as a short mark ("← UD", none when the lead sent it), time in five characters ("09:05" today, "08.12" before), unread count. The ⋯ menu takes the time's place on hover; the unread count stays in sight. Only a thread that waits on other agents gets a second line ("gaida: AR, Pārb."). The tooltip keeps the whole title, who opened it, whom it waits on and its state. | `shell/ThreadList.tsx` (`ThreadRow`), `styles.css` |
| The title is shown without the open project's code and without a "UD→AR:" prefix whose receiver is the thread's agent ("UD:" stays when someone else opened it; "AR↔BK:" stays). Display only: stored titles and search are unchanged. | `shell/sidebar-tree.ts` (`shortTitle`, `shortWhen`, `agentCode`) |
| Controls in two lines (were four): search + group + full stop; Visas/Tiešās/Aģentu + view switch. "+ Grupa" and "Pilna apturēšana" are icon buttons; the stopped banner is unchanged. | `ThreadList.tsx`, `ThreadsWindow`, `NewRoom` |
| Departments are small capitals, two indent levels instead of three, "+" on an agent only on hover, an agent's unread sum only while it is closed. | `ThreadList.tsx`, `styles.css` |
| New view "Pēc aktivitātes": every thread in one list, newest first, under Strādā / Gaida / Šodien / Vakar / Agrāk (/ Arhivētās), the owner's code in front in its department's colour. Remembered like the folds. | `sidebar-tree.ts` (`activityGroups`), `sidebar-state.ts` (`useThreadView`), `ThreadList.tsx` |
| Unread: a click, key or scroll in the window counts as being in front again, and a click on a thread in the list marks it read at once (the list is read again after it). "Atzīmēt kā izlasītu" in a thread's menu, "Atzīmēt visas kā izlasītas" in an agent's (the lead's too) and a department's menu. | `shell/useThreads.ts`, `ThreadList.tsx` |

**Not done / his call.** The titles themselves still come from the agents (`coordinator.ts`, `mail.ts`, `task-tools.ts`), with no rule on length or form, and the lead's own chats are still called "Saruna": both were proposed, not built. **Not checked live** (his rule: he playtests): the panel was not looked at in the running app; the title clean-up was tried on the 26 real BD434 titles.

**Independent check (Opus, 2026-12-09): done.** Fixed from it: the hover menu covered the unread count, the full-stop outline lost to `button.ghost`, a "UD→AR:" after "19B:" was not cleaned, the counts now reread the list after marking, scrolling counts as presence, "Atzīmēt visas" clears only what the filter counts, the group form opens under the bar. Left for him: the activity view has no button for a new conversation with one agent (switch to the tree for "+").

## 2026-12-09: agents in "@" and in the chat look like the activity view's coloured codes (2.45.0)

His words: "I like how you shown agents with capitals and colored, can you make so @ shows them like that and in Chat also they should be emphasized "@AR Pabeidzis...." so not lost what is agent vs just mentioning sadaļa or something else." (Screenshots: the "@" list as "@ar Arhitekts"; an answer "AR ir pabeidzis skices PDF komplektus", where AR could be the architect or the sadaļa.)

| Change | Where |
|---|---|
| One rule for an agent's mark: code in capitals (AR, BPV, «Pārb.», «Vad.» for the lead) in its department's stage colour, full name as tooltip. The conversation list, the "@" list and messages use it. | `shell/agent-mark.ts` (new), `ThreadList.tsx` |
| The "@" list shows an agent as "@AR" in its colour, then the name; a department's "@id" in its colour. What is written into the box is still "@ar". | `ThreadList.tsx` (`MentionPop`), `AgentDock.tsx` |
| In the chat, every "@agent" in an answer (tables, lists and headings too) and in the user's sent message is drawn as the coloured "@AR" tag. The mirror behind the message box keeps the typed letters. | `shell/Markdown.tsx` (`tags`), `shell/MentionText.tsx` (`AgentTag`, `team`), `A2A.tsx` |
| Agents are told to write another agent as "@id" when they talk about it, so plain "AR" stays the marka; in a group room "@id" hands the turn, so there only for that. Outside rooms an agent's "@" routes nothing (only the user's does). | `src/agent/mail.ts` (`MAIL_RULES`) |

**Not checked live** (his rule: he playtests). Old answers keep their plain "AR": only "@" tags are drawn, a bare code is never guessed to be an agent.

**Independent check (Opus, 2026-12-09): done.** An agent's "@" routes nothing outside rooms (checked: `parseMention`, `mentionNote`, `splitHandoffs`, compaction, mail). Fixed from it: in a group room a cited or quoted answer that named a member gave that member a turn (`speakersFor` now reads only the user's own words, `shared/room.ts`; older than this change, but agents writing "@id" would make it common); agent-to-agent mail cards draw "@agent" tags too (`A2A.tsx`); an agent with an empty name gets its id's letters. Left: a tag right after a link or bold word ("**Jānis**@ar") is drawn although the plain text would not be; two long-id agents whose names start alike share a code; light theme contrast of the yellow department colour not looked at.
