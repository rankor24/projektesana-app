# Asana

## What it is for
Each colleague has their own bot in Asana, "AI · Name". A task assigned to the bot is done by an agent on that colleague's PC. Your own Asana tasks are left alone and never run by themselves.

## What you do here
1. **Settings → Asana → Help** walks you through it step by step: the bot's e-mail (Gmail with a "+" address, AgentMail or another domain, but not the office @buvdizains.lv address), the bot's Asana account, the invitation as a Guest, the key.
2. **Settings → Asana → Connection → Agent bot account**: paste the *Bot personal access token* and press **Check** (with several workspaces choose the *Workspace*), then tick **Run the bot's tasks on this PC**. In *My Asana (personal tasks)* enter your e-mail and press **Find**: without it the bot does not work. Optionally connect your own Asana to see *My tasks*.
3. **When the app checks Asana**: *Regularly* (every hour by default), *Fixed times* (for example "weekdays 8:30"), buttons **Check Asana now** and **Pause** / **Resume**.
4. **Safety and autonomy**: *Asana runs* are *wait for my approval (Waiting for you)* or *Auto: approve by themselves*; *Taken without a click* (only your tasks, listed colleagues', or everyone with an office e-mail); *Runs per day* (15 at first).
5. **Project mapping**: an Asana project with a BD code in its name (for example "BD427 …") is found by itself; map the others in the table.
6. **Schedule → Asana**: the *Agent queue* shows each task with its state (*queued*, *needs approval*, *working*, *waiting for requester*, *done*, *failed*, *project not mapped*, *ignored*) and buttons **Allow**, **Ignore**, **Start again**, **in chat**. *My tasks* is view only; **Give to agent** assigns your task to the bot.

**How a colleague gives work:** in the Asana task *Assignee* = "AI · Name"; the start of the title picks the agent ([AR], [BK], [EKS] …), otherwise BPV splits the work. At the end the agent writes a comment and hands the task back.

## What the agent does here
Each Asana task gets its own conversation. The agent reads the task (`asana_get_task`, `asana_list_tasks`), writes a comment (`asana_post_comment`), attaches a finished file (`asana_attach_file`) and, if something is unclear, asks the requester in a comment (`asana_ask_human`): the reply in Asana continues the same conversation.

## Good to know
- The app looks at Asana only while it is open; tasks given while the PC was off are picked up 15 seconds after start. One Asana task runs at a time.
- The bot's key must not be your personal one: the app recognises it and refuses.
- A task from someone the rule does not accept waits for your **Allow**.
- Even with *Auto* the agent does not write to office folders, change a Revit model that is not the work copy, copy to 1.4_Nodevumi or change agents. These wait for you, and the task says so.
- A key, once entered, is never shown again.
