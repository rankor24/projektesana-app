# Data safety

## What it is for
Where the app keeps its data, what agents may and may not touch, and what to send when something does not work.

## What you do here
1. **Find the data folder**: Settings → Project → Paths and standard → *App data folder* shows the path (usually `%APPDATA%\Projektesana`). It is shown, not editable. The data stays after reinstalling or removing the app.
2. **Undo an agent's change**: in the agent's run card, under *Changes that can be undone*, each change has an **Undo** button: it restores things as they were, and nothing is deleted.
3. **Report a problem**: Memory → *Agent memory* → *App problems*. The agents' reports can be copied with **Copy all open**.
4. **A crash or odd behaviour**: send the file `%APPDATA%\Projektesana\logs\app.log`, the approximate time it happened, and briefly what you were doing (which page, which button) and in which project. For Revit popups add `revit-dialogs.jsonl` from the data folder.

## What the agent does here
- When an agent notices a fault of the app (a missing tool, a wrong reading, a crash) it records it with `report_app_issue`. The report goes into the app's problem list and is sent to the office server by itself; if the server is unreachable it is sent when the PC is on the office network. Each colleague sees the state of their own reports in Memory.
- Agent tools write only into the app's data folder. Work that needs your consent appears as a card with **Allow** and **Reject**. The **Auto** button in the chat answers them without a click, but does not touch the prohibitions (office folders, the work copy check).

## Good to know
- **Office folders are read-only.** The app never writes into them. The one exception is your own click that copies a deliverable to `1.4_Nodevumi\<kind>\<YYMMDD>`; Auto mode does not answer that.
- **The original Revit model is not changed**: the agent works in the work copy (`_WORK.rvt`) in the project's data folder (see the Revit section).
- Each project has its own folder `projects\<BD code>`: work copies, exports, and copies of files just replaced (`checkpoints`). Records keep the previous version before each change.
- **Backups** (folder `backups`): at every start, dated copies of the small files (settings, project list, layout; the last 15) and once a day an archive of the work records (findings, tasks, notes, chat; the last 5). Models and drawings are not duplicated: their originals are in the office folders. Of each Revit model's numbered backups (`.0001.rvt`) in a work copy only the newest stays.
- API keys and Asana keys are stored encrypted and are never shown again.
- Only one copy of the app runs at a time.
