// Structured questions an agent puts to the user (`ask_user`): one to four questions, each with suggested answers the user clicks, and a field for
// their own words. The run waits on the answer like on an approval card; the answer goes back to the agent as the tool's result.
// The shape, caps, parser and answer text are taken from OpenMausBot packages/phone-protocol/src/ask-question.ts (Apache-2.0), which follows
// Claude Code's own AskUserQuestion. The payload is model-authored: validated and capped here, never cast.

export const ASK_USER_TOOL = "ask_user";

/** Claude Code's own limits are 1-4 questions and 2-4 options; a little room is left for a model that gives more. */
export const MAX_QUESTIONS = 4;
export const MAX_OPTIONS = 6;
export const MAX_QUESTION_TEXT = 2_000;
const MAX_LABEL = 120;
const MAX_DESCRIPTION = 400;
export const MAX_CUSTOM_ANSWER = 2_000;

export interface AskQuestionOption {
	label: string;
	description?: string;
}

export interface AskQuestion {
	question: string;
	/** a short label the model gives the question ("Platības", "Atzīmes") */
	header?: string;
	multiSelect?: boolean;
	/** the first one may be the agent's recommendation: `recommended` marks it */
	options: AskQuestionOption[];
	/** the index of the option the agent recommends, when it said so */
	recommended?: number;
}

const text = (value: unknown, limit: number): string | undefined => {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim();
	return trimmed ? trimmed.slice(0, limit).trim() : undefined;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function parseOption(value: unknown): AskQuestionOption | null {
	// a bare string is not the documented shape, but a model may send one
	if (typeof value === "string") {
		const label = text(value, MAX_LABEL);
		return label ? { label } : null;
	}
	if (!isRecord(value)) return null;
	const label = text(value.label, MAX_LABEL);
	if (!label) return null;
	const description = text(value.description, MAX_DESCRIPTION);
	return description ? { label, description } : { label };
}

function parseQuestion(value: unknown): AskQuestion | null {
	if (!isRecord(value)) return null;
	const question = text(value.question, MAX_QUESTION_TEXT);
	if (!question) return null;
	const options: AskQuestionOption[] = [];
	const seen = new Set<string>();
	for (const raw of Array.isArray(value.options) ? value.options : []) {
		const option = parseOption(raw);
		// two options with one label: the answer could not say which was picked
		if (!option || seen.has(option.label)) continue;
		seen.add(option.label);
		options.push(option);
		if (options.length === MAX_OPTIONS) break;
	}
	const header = text(value.header, MAX_LABEL);
	const rec = typeof value.recommended === "number" && Number.isInteger(value.recommended) && value.recommended >= 0 && value.recommended < options.length ? value.recommended : undefined;
	// an empty option list is kept: the card always has the field for the user's own words
	return { question, ...(header ? { header } : {}), ...(value.multiSelect === true && options.length > 1 ? { multiSelect: true } : {}), options, ...(rec !== undefined ? { recommended: rec } : {}) };
}

/** The questions of an `ask_user` call, or null when there is not one usable question in it. */
export function parseAskQuestions(input: unknown): AskQuestion[] | null {
	if (!isRecord(input) || !Array.isArray(input.questions)) return null;
	const questions: AskQuestion[] = [];
	for (const raw of input.questions) {
		const q = parseQuestion(raw);
		if (!q) continue;
		questions.push(q);
		if (questions.length === MAX_QUESTIONS) break;
	}
	return questions.length ? questions : null;
}

/** What the agent reads back: each question beside what the user picked or wrote. Empty when nothing was answered. */
export function formatQuestionAnswers(questions: readonly AskQuestion[], answers: readonly (readonly string[])[]): string {
	const pairs: [string, string][] = [];
	questions.forEach((q, i) => {
		const picked = (answers[i] ?? []).map((v) => v.trim()).filter(Boolean);
		if (picked.length) pairs.push([q.question, picked.join(", ")]);
	});
	if (!pairs.length) return "";
	return `Lietotājs atbildēja uz taviem jautājumiem.\n\n${pairs.map(([q, a]) => `J: ${q}\nA: ${a}`).join("\n\n")}`;
}

/** The answer the window sends: one list per question, each entry a picked label or the user's own words. Model-free input, still capped. */
export function cleanAnswers(questions: readonly AskQuestion[], raw: unknown): string[][] {
	const lists = Array.isArray(raw) ? raw : [];
	return questions.map((_, i) => {
		const list = Array.isArray(lists[i]) ? (lists[i] as unknown[]) : [];
		return list.flatMap((v) => (typeof v === "string" && v.trim() ? [v.trim().slice(0, MAX_CUSTOM_ANSWER)] : [])).slice(0, MAX_OPTIONS + 1);
	});
}

export const QUESTION_DISMISSED = "Lietotājs aizvēra jautājumu bez atbildes. Turpini pēc sava labākā sprieduma un savā atbildē pasaki, ko pieņēmi.";
export const QUESTION_STOPPED = "Jautājums palika bez atbildes: darbs tika apturēts.";
