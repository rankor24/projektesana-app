# Projektesana-app: standing rules (from Boris)

## Release: one launching exe, one setup, always the latest

- After a change Boris will look at, rebuild so that **both** are the newest version:
  the launching exe `release\win-unpacked\Projektesana.exe`, and the one setup `release\Projektesana-Setup-<version>.exe`
  (with its `.blockmap` and `latest.yml`).
- **Only one version of each.** No older setups, no extra build folders (`release\build-*`), no second launching exe anywhere in
  the project folder. Build straight into `release\` (`npm run dist`), never into a side folder.
- **No copies of this repo anywhere else.** No snapshot, clean checkout, `git archive` or build tree in `C:\Users\BD30\.claude\work\`
  (or any other folder) to build, check or diff from. That is how `build-2.23.2` … `build-2.34.1`, `om-clean*`, `om-mine` and
  `check-sheetcmp` piled up (~5 GB, 2026-12-03). Uncommitted edits from other sessions are not a reason to copy: build what is in
  this folder, or say why it cannot be built and ask.
- Before building, check that no `Projektesana.exe` from this folder is running
  (`Get-CimInstance Win32_Process -Filter "Name='Projektesana.exe'"`). A running app locks `release\win-unpacked`.
  Never kill his app: ask him to close it, then build. If it cannot be built in place, say so; do not make a second copy.
- Each build gets a new version number (patch for fixes, minor for a feature set): `package.json` and both
  `src/*-addon/projektesana/addon.json` carry it, and the setup file name follows it.
- When the new setup is built, delete the previous setup files in `release\` (files only; the next build's output replaces them).
  Folders are never deleted by me (global rule): name any leftover folder and let Boris delete it.

## Temporary files: use once, then remove

- One-shot scripts, logs, extracts and probes go in the session scratchpad, never in `.claude\work\` or the repo.
- When a temporary file has done its job (the edit applied, the check read, the build finished), remove it in the same session.
  Files: send them to the Recycle Bin. Folders: never delete (global rule); list them in the final report with size, why they are no
  longer needed, and a one-line delete command for Boris.
- `.claude\work\` holds only what must outlive the session: backups before overwriting, briefs, plan checks Boris asked for.

## GitHub

- Big changes (a version, a feature set, a round of his complaints) are committed and **pushed to `main` without asking**; the commit
  message names the version. Small fixes are committed locally and go out with the next big change, or when he asks.
- Other sessions work in this folder too: stage explicit files (never `git add -A`), leave their uncommitted work out, and say what
  went in and what stayed out.

## Design

- The approved design is the Whiteboard "Projektesana UI layout plan" and BIM Crew's behaviour (`D:\Code\BIM\BIM Crew`). Read them
  before inventing a layout. His complaints and rulings so far: `docs/ui-complaints.md`.

## Done means the whole plan, on screen

- The current assignment is `docs/BD/openmausbot-adoption-plan.md` (local, untracked: never commit it): every row of its
  "Everything we take" table and every decision in §8 and §10. Phase letters there are an order of work, not stopping points.
- Before any "done", "built", release note or "result:": go through that table row by row and check each against the built
  app (the screen Boris opens, the data it shows). The 16 BD agents, their skills, the new Settings: if Boris cannot see it
  in `release\win-unpacked\Projektesana.exe`, it is not done.
- Report per row. Anything missing goes in the first line as "Not done: N of M" with the rows named.
- A version built and pushed while plan rows remain is a progress build, not a finish: its report starts with "Not done: N of M".

## Tests: focused only

- Never run the full suite (`npm test`, `test/**/*.test.ts`): it takes too long. Run only the tests that cover what changed
  (`node --import tsx --test --test-concurrency=1 test/<file>.test.ts ...`) plus `npm run typecheck`, and `test/15.2-i18n.test.ts`
  when UI text changed. Say which ones ran.
