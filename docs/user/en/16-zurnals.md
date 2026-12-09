# Log

## What it is for
The Log shows everything an agent does and receives, in full text: the task, thinking, tool calls and their results, errors and the answer. Use it when you need to understand why an agent acted as it did, or when something went wrong.

## What you do here
1. Open the log with the **Log** item on the rail or with the log icon in the Agent window's header (that opens the newest run of the current conversation). A second click on the rail item closes it.
2. On the left is the list **Runs**; switch **This project** and **All projects**. A run is one agent's work from your message to its answer. In a narrow window the list is one row at the top.
3. Switch between **Readable** (actions in plain language) and **Raw** (unprocessed tool names and arguments).
4. Search with **Search the log…** and filter with **Task**, **Thinking**, **Answer**, **Tools**, **Errors**, **Info**. When subagents worked in a run, **Subagents** and a **Grouped** / **Chronological** switch appear.
5. **↓ Follow** scrolls to the newest entry while the run goes on; scrolling up turns it off.
6. The **⋯** menu: **Open all**, **Close all**, **Copy all**, **Save .md**, **Save .jsonl**. Each entry has its own **Copy** button.
7. A message between agents can be opened to jump to the recipient's run.

## What the agent does here
Nothing: the app writes the log itself by listening to everything the agent's work reports. The agent can neither read nor change it.

## Good to know
- At the bottom, a running run shows which tool is working now, or that the model is awaited, and how long nothing has happened. After 5 minutes of silence an automatic retry happens.
- Keys and passwords in the log are masked with `[***]`.
- Logs older than 30 days are deleted. A long entry is shown shortened and **Show all** opens the whole text; if an entry is very long, only its beginning is in the log, and it says so.
- The log lives in the app data folder, one folder per run (`log.jsonl`). The **.md** export is good for sending to a colleague or pasting into a fault report.
