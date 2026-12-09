# Settings

## What it is for
Here you choose the AI provider and model, paths, agent limits, the Asana connection, language and appearance. Everything is in one window, in one mode.

## What you do here
The left column has five groups with pages:

| Group | Pages |
|---|---|
| Project | Paths and standard: office standard PDF, Revit MCP files, Revit popups, data folder |
| AI | Provider and model; Backup and recovery; Usage |
| Agents | Team and skills; Agent limits |
| Asana | Connection; Help (see the separate Asana section) |
| App | General; Components (see the Revit section); What's new; Help |

1. **Search a setting**: type a word in Latvian or English (for example "dark", "api key"); Enter or a click opens the page, scrolls to the setting and lights it briefly. The **/** key puts the cursor in the search box.
2. **Provider and model**: choose *Provider*, *Model*, *Effort*. In the *Providers* table press **Sign in with subscription**, or enter an **API key** and press **Save**; **Disconnect** and **Delete key** undo it. Keys are stored encrypted.
3. **Backup and recovery**: the *Backup provider* used when a provider hits its limit or its sign-in expires; **Automatic recovery**; the *Held providers* table with **Release**.
4. **Usage**: a table per project: *Runs*, *Usage* (tokens and price, where the provider gave one), *Last used*, *Total*.
5. **Agent limits**: helpers at once, step limits, wave cost limit.
6. **General**: *Name* (written next to your decisions and in BCF comments), *Language*, *Appearance* (like the system, dark, light).
7. **What's new**: a page in the App group.
8. **Help**: a page in the App group.

## What the agent does here
With the `app_settings` tool the agent finds a setting, reads it and changes it. It may change by itself: provider, model, effort, backup AI, automatic recovery, number of helpers, step limits, agent limits, appearance and language. At most 10 changes per run.

## Good to know
- **Undo.** When an agent changes something, a notice with **Undo** and **Open** appears on any page for 40 seconds. The changes also stay above the page in *Changes the agent made to settings*. If you changed the same setting meanwhile, Undo does not overwrite it and says why.
- API keys, Asana keys, sign-in, paths, your name and the Revit popup answering are never changed by the agent: it shows **Open the setting** and you enter them yourself.
- Changing the language reloads the window. Agent texts and documents stay in Latvian.
- *App data folder* is shown, not editable.
