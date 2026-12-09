# Agent

## What it is for
This is the window where you talk to the agents. Every conversation has its own history; the list of all conversations is in the **Conversations** window (the Conversations item on the rail). The agent works with the app's tools, and reaches Revit only through the Revit MCP.

## What you do here
1. **Write and send.** Sending is **Ctrl+Enter** (Enter is a new line). Drag the top edge of the box to make it taller. Ctrl+V pastes a screenshot; the paperclip or dragging in adds a file. Unsent text is kept per conversation when you switch between them.
2. **@ mentions an agent** or a department: a message that starts with @ goes to that agent. *@all* goes to BPV alone, who decides whom to hand it to. A conversation with several agents is made with "New group" in Conversations (2–6 agents, the first is the leader).
3. **/ picks a skill.** The list shows the ready skills and the commands */learn* (a skill draft from the conversation), */setup* (the agent interviews you and sets itself up for the work), */burst* (work in parts at the same time), and in a group also */goal*.
4. **Header buttons.** *Chat / Work*: Work also shows thinking, the plan and the steps. *Auto / Manual*: Auto adds the open file, page, selected elements and camera to every message; Manual sends only your **Focus**. The lightning **Auto** button is a different thing: it allows the agent's questions without a click. The log icon opens the Log, **+** starts a new conversation with the lead agent. The model button at the bottom opens Settings.
5. **Approvals.** Cards in **Waiting for you**: **Allow** or **Reject**. Auto does not answer by itself for agent changes, the delivery copy into 1.4_Nodevumi, the "sent" mark and opening a model; office folders and the work-copy check stay in force.
6. **Steering while it works.** Keep writing: the message becomes a "Waiting for the agent" card that you can **Edit** or **Cancel**; the agent reads it after its current step. **Stop** stops this conversation, **Stop all** every job, **Pause** the queue.
7. **Under a message.** Copy, Edit (your last message, in a new branch), Retry, Second opinion, Branch conversation. Ctrl+F searches the conversation.
8. **Quote.** Select text, press **Quote** and write your answer; it goes with the next message.
9. **Microphone.** Press, speak, press again: the text lands in the box and nothing is sent. The language LV/EN/RU and the speech model are in the icon's menu; a one-time download.
10. **Context ring.** A click shows how full the model's window is; **compact** replaces the oldest conversation with a summary (it happens by itself at the red mark).

## What the agent does here
`ask_user` and `escalate` put a question to you in the Waiting for you card. `send_message`, `assign_task`, `report_answer` and `close_topic` are the mail between agents. `run_subagent` and `delegate` hand work to helpers. `second_opinion` asks another model. `search_conversations` searches earlier conversations.

## Good to know
- Only a limited number of agents work at once (Settings → Agents); the rest wait in the queue with the reason shown.
- Edit, Retry and Branch appear only while the agent is not working. When you edit, the old conversation is closed; bring it back with **Update** (the English name of the restore button) in Conversations.
- In Conversations you can search, pin, archive and rename conversations, pause an agent or a department, and see **Incidents** (failed jobs, with **Retry**).
