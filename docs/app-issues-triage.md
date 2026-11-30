# App problem reports: the daily triage

Agents in every office PC report faults of the app itself with `report_app_issue`. Each report is written to the PC's local log and sent
by the app to the office folder on the file server (no accounts):

```
\\192.168.10.22\Dokumenti\03_Veidlapas\05_Revit_Template\Add-Ins\Revit-MCP-Bundle (BV24)\Projektesana-problemas\
  reports\<date>_<pc>_<id>.json   one per report, written by the PC it came from
  decisions\<id>.json             Boris's Apstiprināt / Noraidīt from Atmiņa → Aģentu atmiņa (his PC only: settings.json "appAuthor": true)
  status.json                     where each report stands; written only by scripts/app-issues.ts
```

Every PC's Atmiņa page shows the status of its own reports, so a colleague sees "izlabota versijā 2.21.0" without asking.

## The routine (runs daily on Boris's PC)

1. `cd D:\Code\BIM\projektesana-app` and `node --import tsx scripts/app-issues.ts list`. Shown: reports never triaged, ones Boris
   decided on since, and approved ones not yet done. Each carries `similar` (reports with mostly the same words) as a hint.
2. For each report, pick one lane and write it with `node --import tsx scripts/app-issues.ts set <id>[,<id>…] <state> --note "…"`.
   Notes are in Latvian, one plain sentence for the colleague who reported it.

| Lane | When | State and what the routine does |
|---|---|---|
| Already fixed | `git log` shows a commit that fixes it in a version built since the report's `version` | `fixed --version <that version>` |
| Duplicate | the same problem as another report (not only similar words) | `duplicate --dup-of <id>`; the first report carries on |
| Elsewhere | the fault is in another program: the Revit MCP add-in (`mcp-servers-for-revit`), Revit itself, a provider | `elsewhere`; listed for Boris, never pushed (revit-mcp is never pushed) |
| Auto-fix | a bug with a clear wrong result, reproducible by a focused test, a few files, no UI layout change, no new dependency, nothing in the Revit write path or its safety checks (working-copy check, write guards, dialogs) | fix it, add the focused test, run it plus `npm run typecheck`, commit locally (explicit files only), then `approved --note "Izlabots kodā, nāks ar nākamo versiju."` |
| Needs Boris | a new tool or feature, a behaviour choice, anything on screen, the Revit write path, anything unsure | `waiting`; Boris approves or rejects in the app |
| Boris approved | `decision.decision = approve` | build it as an auto-fix would be built, then `approved --note "Tiek darīts."` until it is in a built version |
| Boris rejected | `decision.decision = reject` | `rejected --note <his note, or "Autors nolēma to nemainīt.">` |
| Approved and built | an `approved` report whose fix is in the setup now in `release\` | `fixed --version <version>` |

3. End with a short report to Boris: per lane, the report titles, what was fixed (commit), and what waits for his click.

## What the routine never does

- It never runs the full test suite: focused tests plus `npm run typecheck`, and `test/15.2-i18n.test.ts` when UI text changed.
- It never builds a release or pushes. Boris's own release flow builds and pushes; the next run then moves `approved` to `fixed`.
- It never closes or kills `Projektesana.exe`, never deletes a folder, never stages with `git add -A` (other sessions work here).
- It never edits a report file or a decision file; it writes status.json through the script only.
- It never touches the Revit MCP add-in repository; such reports go to `elsewhere` for Boris.
