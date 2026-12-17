# Agents

## What it is for
Here you see your team of agents, change each agent's role and permissions and set how they work together. The team is split into departments; the lead agent is your main conversation partner, the others are specialists.

## What you do here
The page has four tabs.

1. **Agents.** On the left a list with search, on the right the settings of the chosen agent. Buttons **+ New agent** and **Import the BD team…**. The settings are split into **Role** (the text the agent reads about itself; can be loaded from an .md file), **General** (name, identifier, purpose, department, marks, department lead), **Model and backup** (provider, model, *Thinking*, a backup model for when the main one hits a limit), **Tools**, **Messaging**, **Skills**, **MCP servers** (the Solibri server included in the app can be added here with one button; Solibri must be started with its REST API) and **Check before done**. Save with **Save**.
2. **Departments.** The team by department. Drag an agent to another department, drag a department up or down, add **+ department**, rename or remove an empty department. A department lead assigns work and keeps the department's memory; with no lead, BPV does. **Import the BD team…** loads the 16 role files and their skills from a folder and reports what was created, updated and skipped.
3. **Map.** The team map: a line is messages between two agents in this project, a thicker line means more messages. A click on an agent opens it.
4. **Rules.** *Shared rules*, which every specialist gets before its role; *How many helpers may work at once* (1–6); and *Agent limits*: messages on one topic, message chain depth, runs in one wave, wave cost limit ($) and task iterations.

## What the agent does here
`agent_create`, `agent_configure` and `agent_delete` let an agent (usually BPV) create and edit other agents. You confirm every such change, also in Auto mode. `list_skills` and `read_skill` show it the skills. An agent adds to its own role with `edit_own_role`; that shows in Memory.

## Good to know
- The **Level** of an agent's tools is *starts* or *user confirms*. Reading tools are always allowed, except Revit tools: those must be ticked for each agent separately.
- **May message** and **Accepts from** limit whom an agent may write to. By default the design departments' agents and BPV can write to each other; the expertise agent (EKS) does not write to BPV, it reports to you.
- **Working copies.** An agent never changes a Revit model in the original. Every role that changes a model can make its own working copy (`<name>_WORK.rvt` in the project data folder) with `revit_save_copy`; changes happen only there, and office folders are never written.
- An agent knows only the *ready* skills. A draft skill can be assigned but becomes active after you tick "Verified" on the Skills page.
- The identifier of an existing agent cannot be changed. Removing an agent leaves its conversations.
