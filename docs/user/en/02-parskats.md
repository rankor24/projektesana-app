# Overview

## What it is for
The control page of the open project: what to do first, what is happening right now and which facts about the project are already confirmed. Every number comes from the project's own data; nothing is kept twice.

## What you do here
1. At the top you see the BD code, name, stage and the time of the last scan; **Scan** reads the project folder again.
2. The number tiles (**Findings**, **Next deliverable**, **Nearest deadline**, **Coordination**, **Rooms**) are buttons: a click opens the page behind them. **Facts: N waiting** starts the fact review.
3. **Project plan:** tick steps as done, add your own with **+**. The agent's task suggestions are marked "proposal": **Accept** or **Reject**.
4. **Active work** shows each working agent with its time and a quiet-time indicator, its helpers, and the buttons **Chat**, **Log**, **Stop**. Confirm a waiting batch with **Allow** / **Reject**; a failed job with **Retry**, **Ask BPV** or **Remove**.
5. **Agent interactions** shows what the agents write to each other about and how many times of the allowed number; **Recent runs** opens the chosen run in the Log.
6. **Project health & facts** (collapsible): **To do** with the **→ agent** button, **Folders**, **All versions** and the fact table. **Review N proposals** opens the source document at the quote; Enter confirms, Del rejects, arrows move to the next. **All facts with sources** also lets you type a value yourself.

## What the agent does here
- `update_plan` shows the project plan; if you edit it, your version wins. `create_task` proposes a task, `list_tasks` reads them.
- `set_fact` proposes a fact with page and quote (the app checks that the quote really is on that page); you confirm.
- `process_status`, `get_schedule`, `get_profile` read the stage, the schedule and the profile.
- The skill `/status` prepares the weekly overview: stage, deliverables, findings, tasks, deadlines, decisions.

## Good to know
- The page shows one project, the one open in the top bar.
- A fact can be confirmed only while the source page named in its quote is open on screen; until then the buttons are off.
- The tiles **Next deliverable**, **Nearest deadline** and **Coordination** are hidden when they have nothing to show; where there is no data you see "no data". The app invents nothing.
- If the project works in process mode, the page also holds a process block with stages and gates.
