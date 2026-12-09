# Skills

## What it is for
A skill is an instruction the office has written for an agent for a specific job: when to use it, the steps, what to check, what to avoid. Here you see the skills library and decide which agent knows which skill.

## What you do here
1. **Import folder…** loads office skills from a folder structured as `<group>\<skill>\SKILL.md`. The app reports how many were imported, and which were refused and why.
2. Skills are listed by group; the first is *Revit prasmes (iebūvētās)*. For each you see the name, description and state: **ready** or **draft**, and how many placeholders (`{{AIZPILDĪT}}`) are still in the text.
3. **Open** shows the skill text, read only; **Close** hides it. Edit the text in your own editor, in the `skills` folder inside the app data folder, then press **Update**.
4. On an office skill, tick **Verified** once its test example has been checked. You cannot tick it while placeholders remain.
5. In **For the agent**, pick an agent, tick the skills it should have and press **Save skills**. The agent sees the new skills in its next task.
6. Call a skill in the chat: type `/` and pick from the list, for example `/status`. The agent then does your message following that skill.

## The app's own skills
These are skills for work in the app's panels; you call them with `/name`.

| Skill | What it does |
|---|---|
| `project-start` | input documents by role and project facts, with page and quote |
| `process-start` | building type, group, procedure, parts and process profile |
| `inputs-check` | missing input data against the stage, each as a question to you |
| `rooms-start` | Rooms from the inventory file, fixing scanned rows |
| `rooms-check` | rooms against Revit rooms: missing, extra, differences |
| `rooms-to-revit` | create and number Revit rooms from Rooms |
| `rooms-export` | room table and area summary in Excel |
| `pu-start` | requirements from the design brief |
| `tn-start` | requirements from technical conditions and their deadlines |
| `norms-start` | list of applicable regulations, missing acts |
| `schedule-start` | Schedule bars from contract, brief and procurement dates |
| `deliveries-plan` | planned deliveries by stage |
| `asana-in` | Asana tasks as proposed app tasks |
| `revit-setup` | check of the open Revit model, report only |
| `sheets-out` | Revit sheets as PDF in the delivery folder, with LBN 202 marks |
| `ifc-out` | IFC export for a delivery, missing data marked |
| `checks-run` | run the checks: findings and notes |
| `clashes-in` | Solibri BCF clashes into findings |
| `expert-start` | answers to the expert review opinion |
| `handover-check` | check before a delivery: hand over or not |
| `status` | weekly project overview |

## What the agent does here
`list_skills` lists skills (with `kind: app`, only the app's own), `read_skill` reads a skill's text. `draft_skill` writes a new skill as a draft; it is not active until you tick **Verified**. With `/learn` the agent writes the draft from the conversation.

## Good to know
- An agent receives only **ready** skills: no placeholders, and with your tick.
- The app's own skills are not written into an agent's standing text; they are found on request or with your `/`.
