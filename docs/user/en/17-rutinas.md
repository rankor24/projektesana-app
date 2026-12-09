# Routines

## What it is for
A routine is an agent's work on a schedule: an agent, an instruction and a time, for example every Monday at 9:00 prepare the weekly summary. Routines are on the **Schedule** page, in the **Routines** tab; next to it is the **Asana** tab with tasks given to the agent.

## What you do here
1. At the top choose who the routine belongs to: **Project** (the current project) or **Whole app**. Press **＋ Routine**.
2. In the form enter a name, pick the agent (also *Main agent*) and write what to do; the agent receives it as a message.
3. Write the time in words ("every Monday 9:00", "on workdays 8:30", "tomorrow 9:00", "in 2 hours", "every 3 days 9:00") or as a cron expression. Before saving, the app shows how it read it and the next three runs; if that is not what you meant, rephrase. The time zone defaults to Europe/Riga.
4. For a project routine you can choose whether each run creates a task in the Schedule: *no task*, *makes a task for that day* or *task + the result in its note*.
5. On each routine: **Stop** / **Resume**, **Run now** (does not touch the schedule), **Edit**, **Delete**. Below it is its log: *waiting*, *running*, *done*, *failed*, *skipped*, with a button to open the conversation.
6. What an agent proposed is marked *agent proposal* and does not run until you press **Start**.
7. The **Agents waiting** block shows what an agent itself set to come back to its conversation; you or the agent can cancel it.

## The Asana tab
- **Agent queue**: tasks given in Asana to this PC's bot. For each you see the state (*queued*, *needs approval*, *running*, *waiting for approval*, *waiting for requester*, *done*, *failed*), the agent and a link to the conversation. **Allow** or **Ignore** appears for a task from someone the requester rule does not take automatically; **Start again** after a fix; **Check now**, **Pause**.
- **My tasks**: your own Asana tasks, for viewing only. **Give to agent** assigns a task to the bot.

## What the agent does here
`routine_list`, `routine_create` and `routine_change` (pause, or delete one it made itself) work with routines; a routine it creates waits for your **Start**. `check_back` lets an agent return to a conversation later on its own. For Asana tasks there are `asana_list_tasks`, `asana_get_task`, `asana_post_comment`, `asana_attach_file` and `asana_ask_human`; the skill `/asana-in` puts Asana tasks into the app's task list.

## Good to know
- Routines run only while the app is open; what came due while it was closed runs once at start and is marked *late*.
- An agent cannot delete a routine someone else made, only pause it.
- Asana is read at most every 5 minutes. The bot's key and your own Asana are connected in Settings → Asana → Connection.
