// "/" at the start of a chat message calls a skill by name (OpenMausBot's slash commands, here over the app's own skills). Pure rules, shared by the
// message box (the list under the caret) and the main process (what the agent is given). "/learn" asks for a skill draft from the conversation.

export const LEARN = "learn";

/** The command may open the message, or follow one leading "@agent " (the tag routes the message, the command is what that agent gets). */
const LEAD_IN = /^\s*(?:@[^\s/]+\s+)?/;

/** The "/word" being typed at the caret, or null: only where a command may stand, so a path or "m/s" never opens the list. */
export function slashQueryAt(text: string, caret: number): { start: number; query: string } | null {
	const start = LEAD_IN.exec(text)![0].length;
	if (text[start] !== "/" || caret <= start) return null;
	const query = text.slice(start + 1, caret);
	return /^[\p{L}\p{N}_-]*$/u.test(query) ? { start, query } : null;
}

/** "/name rest" or "/skill name rest" → the command and what follows it; null when the message is not a command. */
export function parseSlash(text: string): { name: string; rest: string } | null {
	const body = text.slice(LEAD_IN.exec(text)![0].length);
	const m = /^\/(?:skill\s+)?([\p{L}\p{N}_-]+)(?=\s|$)/u.exec(body);
	return m ? { name: m[1], rest: body.slice(m[0].length).trim() } : null;
}
