# Memory

## What it is for
This is what the app remembers: the project's decisions, answers, lessons and open questions, the office's shared rules, the agents' own memory and reports about faults in the app. Memory exists so that an agent does not ask you the same thing again in the next conversation.

## What you do here
There are three tabs at the top: **Project**, **Office**, **Agent memory**.

1. **Project** shows only the open project's entries. Filter by type: *all*, *decision*, *answer*, *lesson*, *question*, *gate*. Write a new entry in the form at the top (type, title, text in Markdown) and press **Save**.
2. On an entry, **→ office** copies it to the office memory (the project entry stays); **→ agent** attaches it to the agent conversation as a reference.
3. An agent's decision you have not seen carries the mark *unreviewed*: press **Reviewed** or **Cancel…** (you must give a reason; the decision is not deleted, a new decision "Cancelled: …" is written). A question addressed to you has a **Close** button.
4. **Office** holds lessons that suit every project; the agent reads them in every project. What an agent proposes appears as *agent proposal*: press **Accept** or **Reject** (the file is moved aside, not deleted). Write there without client names and addresses.
5. **Agent memory** has three parts. *Markdown memory*: the office, department and agent files, which you can open and edit. *Agents' changes to themselves*: what agents changed in their own memory, role and skill drafts, with the text before and after and an **Undo** button. *App problems*: what agents reported about the app itself, with **Copy** and **Mark as fixed**.

## What the agent does here
- `read_notes` reads the project and office entries; `write_note` writes a decision, answer, lesson or question for you. An office entry is only a proposal until you accept it.
- `memory_read` and `memory_write` work on its own and its department's Markdown memory; it writes to the office memory only with your confirmation.
- `edit_own_role` and `draft_skill` change its role and skill drafts; every change lands in the list "Agents' changes to themselves".
- `report_app_issue` records a fault in the app problem list.

## Good to know
- At the start of a run the agent receives the office memory, its department's and its own. If a file is long, the line "loads X of Y characters" shows how much it gets; it reads the rest on demand.
- Each Markdown file is written by one agent only (the keeper), but you can edit any of them. If the agent wrote something meanwhile, your save is refused instead of overwriting its work. The files are plain Markdown in the `memory` folder inside the app data folder.
- App problems go to the app's author by themselves through the office server. If the server cannot be reached, the report waits and goes out when the PC is on the office network. Under each report you see what the author did about it (for example, fixed in a given version).
- Backup: on the first start of each day the app writes a compressed archive into the `backups` folder (in the app data folder) with the project, library, conversation and chat records; the last five days are kept. On every start it also keeps a copy of the key settings files (the last 15). Models and drawings are not backed up: the originals are in the office folders.
