# Asana Worker Integration Plan — `projektesana-app`

> **Goal:** Replace BIM Crew's single-user personal PAT approach with a clean, multi-coworker Asana worker architecture for `projektesana-app` where real co-workers can assign tasks directly to their AI agent in Asana, keep their own human Asana tasks completely separate, trigger runs on a daily/hourly schedule (plus in-Asana rules and comment replies), and optionally allow guarded unattended execution — including safe Revit working-copy edits.

---

## 1. Why Replace BIM Crew's Pattern (& Reality Check on "Claude as an Asana Worker")

### What was crude in BIM Crew
In BIM Crew ([integrations.ts](file:///D:/Code/BIM/BIM%20Crew/apps/server/src/integrations.ts), [asana.ts](file:///D:/Code/BIM/BIM%20Crew/apps/server/src/inbox/asana.ts)), authentication used one personal PAT (`ASANA_PAT` / `asana-boris`) and polled `GET /tasks?assignee=me`:
- **Identity mix-up:** Every agent comment/edit appeared authored by Boris, not the agent.
- **Task overlap:** `assignee=me` mixed Boris's human tasks with agent tasks.
- **Multi-user breakdown:** Co-workers could not safely share the token, and connecting their own PAT reproduced the same overlap.

### How "Claude as an Asana worker" actually works vs. what Asana exposes publicly
- Asana's native **AI Teammates** (`resource_type: "agent"`, `resource_subtype: "asana_teammate"`) and **Command by Asana** coding agents (Claude, Cursor, Codex, Copilot) are closed first-party/partner integrations. Asana's public REST API exposes read-only discovery (`GET /workspaces/{gid}/agents`, `GET /workspace/{gid}/coding_agents`), **not** a public `POST /agents` endpoint for custom Windows apps.
- **Asana's official custom-worker equivalent** delivers virtually the exact same Asana UX (picking the agent in **Assignee**, `@mentioning` it, dedicated avatar & comment authorship): a **Dedicated Bot Account**.
- **Seat-cost advantage in Asana Organizations:** Any account using the company's verified email domain (`@buvdizains.lv`) consumes a paid seat. Any account using an **external email domain** (e.g., Gmail `+` aliases like `bd.projektesana+boris@gmail.com` or a separate external domain) is a **free Guest ($0)** and is treated by Asana as a completely separate user while routing all invites to one mailbox.

---

## 2. Approved Design Decisions

| Decision | Choice | Why it fits SIA BŪVDIZAINS |
|---|---|---|
| **Identity model** | **Per-coworker Free Guest bots** (`AI · Boris`, `AI · Anna`, …) | $0 Asana seats; zero cross-PC routing collisions; each PC uses its own AI subscription, local projects, and local Revit; Guests only see explicitly shared teams/projects. |
| **Execution topology** | **Each co-worker's own PC** runs tasks assigned to their bot | Direct access to local Revit working copies, Word COM, local `%APPDATA%\Projektesana` state, and personal AI quotas. |
| **Activation cadence** | **Hourly poll (default 60 min) + daily/scheduled windows + startup catch-up + manual button** | Zero external webhook server or firewall holes; ~1–2 API calls/hour when idle; Asana Rules still act as in-Asana triggers; human comment replies wake paused threads automatically. |
| **Unattended autonomy** | **Configurable per PC, supporting Full Auto-Approve** (including safe Revit working-copy edits) | Reuses `projektesana-app`'s proven hard guardrails ([auto-mode.ts](file:///D:/Code/BIM/projektesana-app/src/shared/auto-mode.ts), [levels.ts](file:///D:/Code/BIM/projektesana-app/src/agent/tools/levels.ts)) so unattended runs stay productive without ever risking office files or central models. |

---

## 3. Core Architecture: Strict Two-Lane Separation

Every `projektesana-app` installation separates human tasks and AI worker tasks into **two independent lanes** with separate credentials (both stored encrypted via Windows DPAPI in [settings.ts](file:///D:/Code/BIM/projektesana-app/src/main/settings.ts)):

```mermaid
flowchart LR
    subgraph ASANA["Asana Organization (SIA BŪVDIZAINS)"]
        H_TASKS["Tasks assigned to Boris\n(Human Member)"]
        B_TASKS["Tasks assigned to AI · Boris\n(Free Guest Bot · $0)"]
        RULES["Asana Rules / Sections / Tags\n(e.g. move to 'AI' → assign AI · Boris)"]
        RULES -.-> B_TASKS
    end

    subgraph APP["projektesana-app (Boris's Windows PC)"]
        L1["Lane 1: Personal Asana (Optional)\nOAuth 2.0 + PKCE / PAT\nRead-only 'Mani uzdevumi'"]
        L2["Lane 2: AsanaWorkerService\nBot PAT (separate DPAPI key)\nHourly poll + daily cron + startup"]
        GUARD["Identity Collision Check\nbotUserGid !== humanUserGid\n+ Requester Allowlist"]
        LEDGER["asana-ledger.json\nIdempotent state machine"]
        SESS["AgentSession\nBPV (default) or [EKS]/[AR]/...\nDedicated thread per Asana task"]
        SAFETY["Hard Guardrails\nOffice folders RO · WORK.rvt only\nAUTO_STILL_ASKS → Gaida tevi"]
    end

    H_TASKS -->|"Manual view only\n(never auto-run)"| L1
    B_TASKS -->|"GET /tasks?assignee=me\n+ stories reply check"| L2
    L2 --> GUARD --> LEDGER --> SESS --> SAFETY
    SESS -->|"§7.2 summary comment\n+ PDF/DOCX/HTML attachments\n+ reassign back to requester"| B_TASKS
```

### Hard Anti-Overlap Guarantees
1. **Identity Collision Guard (on save & connect):** If `botUserGid === humanUserGid`, the app refuses to enable the worker (`"Šī atslēga pieder tavam personīgajam Asana kontam, nevis bota kontam — tā sajauktu tavus un aģenta uzdevumus."`).
2. **Lane 1 (`Mani uzdevumi`) is strictly passive:** Tasks assigned to `Boris` are shown in **Grafiks → Uzdevumi** for visibility alongside local deadlines, and **never** auto-executed unless the user explicitly clicks *"Uzdod aģentam"*.
3. **Lane 2 (`Aģenta rinda`) only sees `AI · Boris`:** Boris's PC only ever polls `AI · Boris`; Anna's PC only ever polls `AI · Anna`. Neither PC can steal the other's work or touch the other's projects.

---

## 4. Onboarding Flow (One-Time Setup per Co-Worker)

1. **Once for the office (5 min):** Create one external mailbox not on `@buvdizains.lv` (e.g., `bd.projektesana@gmail.com` or a separate domain like `@buvdizains-ai.lv`).
2. **Per participating co-worker (3 min):**
   - Sign up a standalone Asana account with `bd.projektesana+<name>@gmail.com` (e.g., `AI · Boris`, robot avatar). All verification emails arrive in the single mailbox.
   - Invite `AI · <Name>` as a **Guest** to the Asana **Team** (grants access to all public-to-team BD projects at once) or to individual projects.
   - Generate a PAT in Asana Developer Console while signed in as `AI · <Name>`.
   - Paste it into **Iestatījumi → Asana → Savienojums → Aģenta bots** → click **Pārbaudīt** (confirms bot identity and visible project count).
   - *(Optional)* Connect Personal Asana in the top card (**OAuth 2.0 + PKCE** or PAT) so personal human tasks appear in Grafiks and `humanUserGid` is auto-populated for the requester allowlist and handback.

> **Asana Guest API Compatibility Rule:** Guests can read/comment/upload attachments/reassign tasks on invited projects, but cannot create org-wide custom fields and may receive `403` when editing admin-locked custom fields. Therefore, the worker **never requires** creating custom fields or tags — core operation relies strictly on **Assignee + Comments + Local Ledger**, while optional custom-field/tag updates degrade silently on `403`.

---

## 5. Triggering, Project Matching & Agent Routing

### A. Activation ("Daily Timer + Hourly Poll + Zero-Server Hooks")
Reuses `src/core/cron.ts` alongside [routines-scheduler.ts](file:///D:/Code/BIM/projektesana-app/src/main/routines-scheduler.ts):
1. **Hourly Poll (default 60 min):** Configurable (`30 min`, `60 min`, `2 h`, or `scheduled/manual only`). Uses ~1–2 API requests per hour when idle (well under Asana's 1,500 req/min limit).
2. **Daily / Scheduled Windows:** Optional wall-clock runs (e.g., `"darba dienās 08:30, 13:00, 17:30"` or `"22:00"` for overnight batches).
3. **Startup Catch-Up:** One check 15 seconds after app launch to pick up tasks assigned while the PC was off.
4. **In-Asana Rules as Hooks:** Co-workers can add native Asana Rules (e.g., moving a task to section `Uzdot AI` → auto-assign `AI · Boris`) with zero backend infrastructure.
5. **Comment-Reply Wakeup Hook:** For every task in `waiting_human`, each check queries `GET /tasks/{gid}/stories?resource_subtype=comment_added&created_after=<lastStoryAt>&opt_fields=gid,created_at,created_by.name,text,comment_gid` and deduplicates by story `gid` (per Asana's docs, `created_after` has 1-second granularity so boundary stories may reappear). When an authorized human replies in Asana comments, the exact same `projektesana-app` thread automatically resumes with that reply (and can reply in-thread via `parent_comment: comment_gid`).
6. **Manual & Local Trigger Hooks:** **"Pārbaudīt Asana tagad"** button in Grafiks/Settings, Ctrl+K palette action, plus optional local protocol trigger (`projektesana://asana/check`) for instant wakeup. All triggers emit a single normalized `AsanaIntakeEvent` so a future HTTPS webhook relay could plug in without changing worker logic.

### B. Project Matching & Subtask Parent Resolution
- Fetch assigned open tasks with explicit `opt_fields` verified against Asana's `GET /tasks` / `GET /tasks/{gid}` schema:
  `gid,name,notes,due_on,due_at,start_on,completed,modified_at,permalink_url,created_by,assignee.name,parent.name,projects.name,tags.name,memberships.section.name,custom_fields.name,custom_fields.display_value,custom_fields.enum_value.name,num_subtasks,followers.name`
  - **Important Asana schema note:** On `Task`, `created_by` only returns `{ gid, resource_type }` (not `name`/`email`). When resolving a requester's name or email for the allowlist, call `GET /users/{created_by.gid}?opt_fields=name,email` and cache `userGid → { name, email }` locally.
- **Subtask Parent Walk:** In Asana, subtasks do not automatically inherit `projects[]`. If `task.projects` is empty and `task.parent?.gid` exists, walk upward (up to depth 3) to inherit the parent task's project.
- **BD Code Mapping:**
  1. Explicit `asanaProjectGid` mapping saved per project (Settings → Asana → Projektu sasaiste), else
  2. Automatic match using existing `bdCodeOf(asanaProject.name)` ([model.ts](file:///D:/Code/BIM/projektesana-app/src/core/model.ts#L399-L402)) against `Registry` ([registry.ts](file:///D:/Code/BIM/projektesana-app/src/core/registry.ts)).
- **Unmatched Project:** Never guesses. Records `skipped_unmatched` in the ledger and posts one polite comment (`"Projekts «…» nav piesaistīts šim datoram."`) without repeating on future polls.

### C. Routing to the 16 BD Specialist Agents
- Inspect task tag, custom field (`BD Aģents`), or title prefix (`[EKS]`, `[AR]`, `[BK]`, `[ŪK]`, `[AVK]`, `[GA]`, `[EL]`, `[ESS]`, `[TAM]`, `[UD]`, `[AK]`, `[EA]`, `[AA]`, `[CD]`, `[MEL]`).
- **Default:** **`BPV`** (Chief of Staff, which delegates to departments using §7.1/§7.2 formats), keeping **`EKS`** strictly independent when explicitly addressed (`[EKS]`). Falls back to `lead` if the BD team is not imported.

---

## 6. Idempotent Lifecycle & Write-Back

State is persisted atomically in `%APPDATA%\Projektesana\asana-ledger.json` (using `writeAtomic` from [safe-file.ts](file:///D:/Code/BIM/projektesana-app/src/core/safe-file.ts)), keyed by `asanaTaskGid`:

```mermaid
stateDiagram-v2
    [*] --> queued: Assigned to AI · User\n+ Passes allowlist & project match
    queued --> running: Save claim in ledger\nPost 'Pieņemts darbā' comment\nOpen/resume thread
    running --> waiting_app_confirm: Hits AUTO_STILL_ASKS\nor Gate H1-H7\nor wrong Revit model open
    running --> waiting_human: Agent asks question\n(asana_ask_human / bloķēts)
    waiting_app_confirm --> running: Approved in Gaida tevi
    waiting_human --> running: Authorized human replies\nin Asana comments
    running --> done: Post §7.2 summary\nUpload output attachments\nReassign back to requester
    running --> failed: Unrecoverable error\nPost concise error comment
    done --> queued: Human explicitly re-assigns\nback to AI · User with new instruction
```

### Key Behavioral Rules
- **Write-before-start claim:** The ledger marks `running` *before* calling `session.sendToThread()`, preventing duplicate execution on restart or manual re-check.
- **Concurrency cap:** Default **1 Asana task running at a time** (FIFO by due date → created time) so background Asana work never starves interactive work.
- **Structured Prompt (§7.1) & Summary (§7.2):** Incoming task description, subtasks, recent human comments, and attachment metadata are framed inside `<asana_task>` delimiters (clearly marked as untrusted task input) and mapped to BD **§7.1 `UZDEVUMS`**; completion posts a concise Latvian **§7.2 `ATBILDE`** summary (`Statuss`, `Rezultāts`, `Faili`, `Jautājumi`, `Riski`).
- **Deliverable Uploads:** Generated files from staging/exports (PDF, DOCX, HTML audit reports, BCF, XLSX) can be uploaded directly to the Asana task via `POST /attachments` (`multipart/form-data`, Asana 100 MB limit; configurable 25 MB default cap). Per Asana's docs, non-ASCII filenames (e.g., Latvian diacritics `ā, č, ē, š, ū, ž`) **must** be URL-encoded in `Content-Disposition` (`filename="<encoded>"; filename*=UTF-8''<encoded>`).
- **Safe Handback (Default):** Reassigns the task back to the requester (`created_by.gid` or fallback `humanUserGid`) and leaves `completed: false` so a human reviews and closes it. *(Optional toggle for auto-completing pure check/report tasks.)*
- **Zero Self-Trigger Loops:** Stores the `storyGid` of every bot comment and unconditionally ignores stories where `created_by.gid === botUserGid`.

---

## 7. Security & Unattended Full-Auto Safety Guardrails

Because unattended **Full Auto-Approve** mode can edit Revit working copies and execute local tools while nobody is watching, five strict layers protect the workstation:

1. **Requester Allowlist (Prompt-Injection Defense):**
   - Configurable per PC:
     - `me_only` *(safest default when Full Auto is ON)*: only accepts tasks/comments where `created_by.gid === humanUserGid` (works reliably even if Asana restricts Guests from viewing user emails).
     - `allowlist`: explicit list of allowed colleague Asana `userGid`s (reliable for Guests regardless of email visibility).
     - `org_members`: accepts any user whose cached `GET /users/{gid}?opt_fields=name,email` matches `@buvdizains.lv` — **fails closed** to `allowlist` / `Gaida tevi` if Asana omits `email` for a Guest token.
   - Any task or comment from an unauthorized/external user is **never** executed in `auto` mode (either ignored or surfaced as a manual approval card in `Gaida tevi`).
2. **Hard Guardrails That Never Lift (Even in Unattended Full Auto):**
   - Office project folders (`B:` / `\\192.168.10.22`) remain **strictly read-only** (`src/core/guard.ts`).
   - `AUTO_STILL_ASKS_TOOLS` and `AUTO_STILL_ASKS_CALLS` ([auto-mode.ts](file:///D:/Code/BIM/projektesana-app/src/shared/auto-mode.ts)) **always** pause in `Gaida tevi` and post a notice to Asana: copying to `1.4_Nodevumi` (`deliveries.copy`), marking sent (`deliveries.markSent`), and modifying agent/skill/department configuration (`agent_configure`, `agents.save`, `skills.import`).
   - Process Gates **H1–H7** always remain human-only.
3. **Revit Working-Copy & Active-Model Guard:**
   - Unattended Revit mutations only run against the project's verified **`<name>_WORK.rvt` working copy** (never central/office `.rvt` files, `CodeSandbox.cs` active, `afterBatch` revision snapshot + undo checkpoints recorded).
   - **Wrong-model / busy guard:** If an Asana task targets `BD427` Revit edits while Revit is closed or has `BD430` open, the worker does **not** hijack or switch the user's open model — it pauses safely (`waiting_app_confirm`) and comments in Asana.
   - Respects existing `revitDialogsOnScreen` handling for safe blocking popups with bounded timeouts.
4. **Scoped Per-Run Approval:** Asana runs carry their own per-run `autoApprove` flag (from `settings.asana.autonomy`) so interactive chat can stay in manual confirm mode even when Asana worker is set to `auto`, or vice versa.
5. **Runaway / Quota Caps:** Configurable daily Asana run cap (default `15/day`), existing `maxTurns` & `limits.waveCost`, and automatic backup-AI failover (`Failover`).

---

## 8. New Modules, Tools & UI Touchpoints

### New Files
| Layer | File | Responsibility |
|---|---|---|
| **Asana Client** | `src/asana/client.ts` | REST client (`fetch`), `Retry-After` 429 backoff, explicit `opt_fields`, pagination, subtask parent walk, multipart `POST /attachments`, story listing. |
| **OAuth PKCE** | `src/asana/oauth.ts` | Loopback `http://127.0.0.1:<port>/callback` OAuth 2.0 + PKCE (`S256`) login + automatic refresh-token exchange for Lane 1 (Personal Asana). |
| **Pure Core** | `src/asana/ledger.ts` | Pure state machine, `AsanaIntakeEvent`, BD project matcher, `[ROLE]` router, requester allowlist check, loop filter, prompt/comment formatters (Node-only, 100% unit-testable). |
| **Worker Service** | `src/main/asana-worker.ts` | Hourly timer, daily cron windows (`src/core/cron.ts`), startup catch-up, sequential run queue, comment-reply wakeup, `AgentSession` orchestration, completion/error write-back. |
| **IPC Handlers** | `src/main/handlers/asana.ts` | `asana.status`, `asana.testBot`, `asana.saveConfig`, `asana.checkNow`, `asana.queue`, `asana.personalTasks`, `asana.assignToAgent`, `asana.oauthStart`, `asana.disconnect`. |
| **Agent Tools** | `src/agent/tools/asana.ts` | `asana_list_tasks` (`read`), `asana_get_task` (`read`), `asana_post_comment` (`run` on active Asana task / `confirm` elsewhere), `asana_attach_file` (`run` from staging/exports on active task / `confirm` elsewhere), `asana_ask_human` (`run` on active task). |
| **UI** | `src/renderer/panels/settings/AsanaSettings.tsx` | New Settings page under **Asana → Savienojums** (5 cards: Bot account, Schedule/Hourly poll, Security & Autonomy, Optional Personal Asana, Project mappings). |
| **UI** | `src/renderer/panels/AsanaQueue.tsx` | Queue tab/section inside **Grafiks** showing `Mani uzdevumi` (Lane 1) strictly separate from `Aģenta rinda` (Lane 2) with thread links, Asana links, **Pārbaudīt tagad**, and **Pauzēt**. |

### Modified Existing Files
- [settings.ts](file:///D:/Code/BIM/projektesana-app/src/main/settings.ts) & [types.ts](file:///D:/Code/BIM/projektesana-app/src/shared/types.ts): Add `asana` settings object + DPAPI secret keys (`asana-bot`, `asana-human`, `asana-human-refresh`).
- [settings-index.ts](file:///D:/Code/BIM/projektesana-app/src/shared/settings-index.ts) & `src/main/app-settings/registry.ts`: Register `asana` page & settings entries (tokens = `secret` card only; autonomy & allowlist = `owner-only`, never writable by agents!).
- [session.ts](file:///D:/Code/BIM/projektesana-app/src/agent/session.ts) & `src/agent/thread-runner.ts`: Support per-run `autoApprove` override & active `asanaTaskGid` metadata on threads.
- [defs.ts](file:///D:/Code/BIM/projektesana-app/src/agent/tools/defs.ts): Register `asanaTools` and their approval levels.
- [main.ts](file:///D:/Code/BIM/projektesana-app/src/main/main.ts) & `src/main/api.ts`: Wire `AsanaWorkerService` lifecycle, IPC handlers, and optional `projektesana://asana/check` deep-link handler.
- [Grafiks.tsx](file:///D:/Code/BIM/projektesana-app/src/renderer/panels/Grafiks.tsx) & `src/renderer/i18n/*`: Add **Asana** tab/section + LV/EN translations.

---

## 9. Phased Delivery & Focused Verification Plan

*(Following `README.md` & `CLAUDE.md`: zero real project/company data in repo or tests; focused tests + `npm run typecheck` + `test/15.2-i18n.test.ts`.)*

| Phase | Scope | Focused Tests |
|---|---|---|
| **1. Core & Auth** | `src/asana/{client,oauth,ledger}.ts`, DPAPI keys, identity-collision check, BD project matching, subtask parent walk, allowlist, loop guard | `test/asana-core.test.ts` (local mock HTTP Asana server, invented `BD999` fixtures, 429 retry, 403 custom-field degradation, external-guest rejection, bot==human refusal) |
| **2. Worker & Tools** | `src/main/asana-worker.ts`, `src/agent/tools/asana.ts`, `src/main/handlers/asana.ts`, per-run `autoApprove` hook in `ThreadRunner`, `main.ts` wiring | `test/asana-worker.test.ts` (scripted agent loop: pickup → claim → §7.2 write-back → attachment upload → reassign; `waiting_human` reply resume; `AUTO_STILL_ASKS` → `Gaida tevi`; wrong Revit model safe defer; crash/restart idempotency) |
| **3. UI & i18n** | `Iestatījumi → Asana → Savienojums`, `settings-index.ts`, `app-settings` owner-only tiers, `Grafiks` separate Human vs Agent queue, LV/EN strings | `test/15.2-i18n.test.ts`, `test/asana-settings.test.ts`, `npm run typecheck` |
| **4. Future (Optional)** | Only if needed later: Shared Office Bot lockfile on `\\192.168.10.22\...` (for a dedicated always-on PC) or thin HTTPS Webhook relay plugging into `AsanaIntakeEvent` | — |

---

## 10. Primary Asana Documentation Sources & Live Org Checks

Every API behavior in this plan was verified directly against Asana's official developer docs (`https://developers.asana.com/llms.txt` index):

- **Bot accounts & Guest scoping:** `https://developers.asana.com/docs/using-bots.md` — officially recommends dedicated bot accounts with PATs and using a **Guest** account (different email domain) invited only to target projects/tasks to restrict API scope.
- **Native Agents & Command Coding Agents:** `https://developers.asana.com/reference/agents.md`, `https://developers.asana.com/reference/command-coding-agent-sessions.md`, `https://developers.asana.com/reference/getcommandcodingagents.md` — read-only discovery (`asana_teammate`) and Asana Command coding agent sessions (Claude/Cursor/Copilot/Codex under Command license); no `POST /agents` to register custom external workers.
- **Official Asana MCP Server:** `https://developers.asana.com/docs/using-asanas-mcp-server.md` — `https://mcp.asana.com/v2/mcp` (Streamable HTTP, interactive user OAuth for chat clients, not an unattended worker trigger).
- **PAT & OAuth 2.0 PKCE:** `https://developers.asana.com/docs/personal-access-token.md`, `https://developers.asana.com/docs/oauth.md` — tokens must be treated as opaque; PKCE (`S256`) is mandatory for `localhost` / `127.0.0.1` redirects.
- **Tasks, Stories & Attachments:** `https://developers.asana.com/reference/tasks.md`, `https://developers.asana.com/reference/gettask.md`, `https://developers.asana.com/reference/gettasks.md`, `https://developers.asana.com/reference/getstoriesfortask.md`, `https://developers.asana.com/reference/createattachmentforobject.md` — confirms `created_by` on `Task` is `{ gid, resource_type }` only, `stories` supports `resource_subtype=comment_added` + `created_after` (1-second granularity → dedupe by `gid`) + `comment_gid` threading, and `POST /attachments` enforces 100 MB + URL-encoded non-ASCII `Content-Disposition` filenames.
- **Webhooks vs. Polling & Rate Limits:** `https://developers.asana.com/docs/webhooks-guide.md`, `https://developers.asana.com/docs/rate-limits.md` — webhooks require an always-on public HTTPS server (`<10s`, `X-Hook-Secret`, 24 h retry, at-most-once, no task events on workspace webhooks, 1–10 min delivery); rate limits are 1,500 req/min paid (150 free), 50 concurrent GET / 15 concurrent writes, `429` + `Retry-After`.

### Two Quick Live Checks in Your Asana Org (Before Creating Co-Worker Bots)
These two items depend on your company's Asana plan/admin settings rather than the REST API spec:
1. **Guest invites & Gmail `+` aliases:** Confirm your Asana admin policy allows inviting an external Guest email (e.g., `bd.projektesana+boris@gmail.com`) and that the Guest can generate a PAT in `app.asana.com/0/my-apps`.
2. **Guest `GET /users/{gid}` email visibility:** Check whether your Guest PAT receives `email` on `GET /users/{gid}?opt_fields=name,email`. *(Our plan defaults to `userGid` matching so it works safely either way.)*

