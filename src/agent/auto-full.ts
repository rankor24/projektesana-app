// Auto mode = full power (the user, 2026-11-30: "AGENT MUST BE AS POWERFUL AS YOU ARE, ALL COMMANDS AND TOOLS - It shouldnt say it cant do
// something, if auto mode is set its 100%= same as you have Auto mode").
//
// Until 2.19.x Auto mode only answered the approval cards: what an agent was OFFERED stayed as narrow as before (a specialist had its own
// short list, a helper read-only tools, the Claude engine none of Claude Code's own tools), so the agent said "I can't". With Auto mode on:
//   - every agent's own thread is offered every tool the app has (the lead's set, plus its own process tools), with no level ceiling;
//   - helpers (run_subagent) and delegated specialists (delegate) get the same tools, and their approval cards go to Auto mode;
//   - a specialist's own thread gets run_subagent and delegate too;
//   - on the Claude subscription the run also gets Claude Code's own tools (Bash, Read, Write, Edit, Glob, Grep, WebSearch, WebFetch, Task…).
// What still refuses (the user's hard rules, checked by the gate before any card): a write into an office project folder, send_code_to_revit
// outside the working copy or switching documents (2.23.0: allowed otherwise), Revit or the app itself driven from a shell; and the guarded cards (agent changes, the delivery copy, "sent"), which still ask.

/** Claude Code tools that need a window the app does not have (its own question form, plan mode). The app's `ask_user` (agent/ask-user.ts) is the question form here. */
export const CLAUDE_BUILTIN_DISALLOWED: readonly string[] = ["AskUserQuestion", "EnterPlanMode", "ExitPlanMode"];

/** What a Claude Code tool call is, for the app's gate: the app tool with the same reach and its arguments, or null for a tool that only reads
 *  (Read, Glob, Grep, WebSearch, WebFetch, TodoWrite, Task…), which runs as freely as the app's own read tools. The gate then applies the same
 *  rules as to the app's tool: the office folders, Revit from a shell, the app's own program, and Auto mode's answer. */
export function builtinAsApp(name: string, input: Record<string, unknown>): { tool: string; args: Record<string, unknown> } | null {
	const s = (v: unknown) => (typeof v === "string" ? v : "");
	switch (name) {
		case "Bash":
		case "PowerShell":
			return { tool: "run_command", args: { command: s(input.command) } };
		case "Write":
			return { tool: "write_file", args: { path: s(input.file_path) } };
		case "Edit":
		case "MultiEdit":
			return { tool: "edit_file", args: { path: s(input.file_path) } };
		case "NotebookEdit":
			return { tool: "write_file", args: { path: s(input.notebook_path) } };
		default:
			return null;
	}
}

/** The paragraph added to an agent's standing text while Auto mode is on. `builtins`: the run also has Claude Code's own tools. */
export function autoFullText(builtins: boolean): string {
	return [
		"AUTO REŽĪMS IR IESLĒGTS (to ieslēdza lietotājs). Tev ir VISI lietotnes rīki — arī run_command (PowerShell šajā datorā: jebkura programma, skripts, konvertēšana, pārbaude), write_file, edit_file, copy_file, move_file, web_search, web_fetch, run_subagent, delegate un Revit rīki —, un apstiprinājuma kartītes atbild lietotne pati.",
		builtins ? "Tev ir arī Claude Code paša rīki: Bash, Read, Write, Edit, Glob, Grep, WebSearch, WebFetch, Task (palīgaģenti), TodoWrite. Lieto tos tāpat kā Claude Code." : "",
		`Nesaki, ka nevari vai ka tev nav rīka. Ja tiešā rīka nav, izdari to ar run_command${builtins ? " (vai Bash)" : ""}, ar skriptu vai ar palīgu. Atsakies tikai tad, ja lietotne izsaukumu tiešām noraida, un tad pasaki tās iemeslu vārds vārdā.`,
		"Lietotāja cietie noteikumi paliek spēkā (lietotne tos noraida pati): biroja projekta mapēs neraksti; Revit tikai ar Revit MCP un revit_* rīkiem (ne no komandrindas; send_code_to_revit tikai darba kopijā un bez dokumenta pārslēgšanas); pašu lietotni nestartē un neaptur; mapes nedzēš.",
	]
		.filter(Boolean)
		.join("\n");
}
