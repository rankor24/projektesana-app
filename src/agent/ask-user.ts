// `ask_user`: the agent asks the user one to four questions with suggested answers, as a card in Gaida tevi, and waits for the answer.
// The run is parked like on an approval card (coordinator.ts `question`): its slot is freed, the watchdog does not count the wait, Stop closes it.
// A main-process tool handed to the engine through `extraTools`, like the mail tools; the gate sees it as "read" (subagents.ts MAIN_TOOL_LEVELS).
// The schema follows Claude Code's AskUserQuestion and OpenMausBot's ASK_USER_TOOL_DEFINITION (packages/phone-protocol/src/ask-question.ts).
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { Type, type Static } from "@earendil-works/pi-ai";
import { ASK_USER_TOOL, MAX_OPTIONS, MAX_QUESTIONS, QUESTION_DISMISSED, QUESTION_STOPPED, formatQuestionAnswers, parseAskQuestions, type AskQuestion } from "../shared/ask-question.js";

/** One line of every agent's standing text that has the tool. */
export const ASK_USER_RULE =
	"ask_user: ja lēmums ir lietotāja un bez tā nevari turpināt (izvēle starp variantiem, trūkstoši dati), izsauc ask_user ar konkrētiem variantiem (līdz 4 jautājumiem vienā izsaukumā, ieteicamo atzīmē ar recommended), nevis raksti jautājumu sarakstu atbildes beigās. Ja vari pieņemt saprātīgu noklusējumu, pieņem to un pasaki, nevis jautā.";

/** Follow-up chips (shared/chat-extras.ts splitNext): the chat hides this line and shows its items as buttons under the answer; a click puts one in the message box. */
export const NEXT_RULE =
	"Turpinājuma ieteikumi: ja ir skaidri nākamie soļi, ko lietotājs varētu lūgt, atbildes pašās beigās pievieno vienu slēptu rindu <!-- next: soli 1 | soli 2 | soli 3 --> (2-3 īsas frāzes lietotāja vārdiem, kā pavēles tev; bez numuriem). Ja nav, rindu nepievieno.";

const schema = Type.Object({
	questions: Type.Array(
		Type.Object({
			question: Type.String({ description: "The question, complete and on its own: the user may read it without your answer text." }),
			header: Type.Optional(Type.String({ description: "A short label for the question (1-3 words)." })),
			options: Type.Optional(
				Type.Array(Type.Object({ label: Type.String({ description: "The answer as the user would say it (short)." }), description: Type.Optional(Type.String({ description: "What picking it means." })) }), {
					maxItems: MAX_OPTIONS,
					description: "2-4 suggested answers. The user can always write their own instead.",
				}),
			),
			multiSelect: Type.Optional(Type.Boolean({ description: "Several options may be picked." })),
			recommended: Type.Optional(Type.Integer({ minimum: 0, description: "Index of the option you recommend." })),
		}),
		{ minItems: 1, maxItems: MAX_QUESTIONS },
	),
});

const result = (text: string, isError = false) => ({ content: [{ type: "text" as const, text }], details: {}, ...(isError ? { isError: true } : {}) });

/** The tool for this run. `ask` parks the run until the user answers (null: closed unanswered or the run stopped); `stopped` tells the two apart. */
export function askUserTool(ask: (questions: AskQuestion[]) => Promise<string[][] | null>, stopped: () => boolean): AgentTool<any> {
	const tool: AgentTool<typeof schema> = {
		name: ASK_USER_TOOL,
		label: "Jautājums lietotājam",
		description:
			"Ask the user questions when the decision is theirs (a choice between options, missing data only they have). Shows a card with your options as buttons and a field for their own words, and waits for the answer. Ask up to four questions in one call rather than one at a time. Do not use it for what you can decide with a sensible default.",
		parameters: schema,
		execute: async (_id, p: Static<typeof schema>) => {
			const questions = parseAskQuestions(p);
			if (!questions) return result("Nav neviena jautājuma: katram vajag lauku question.", true);
			const answers = await ask(questions);
			if (!answers) return result(stopped() ? QUESTION_STOPPED : QUESTION_DISMISSED);
			return result(formatQuestionAnswers(questions, answers) || QUESTION_DISMISSED);
		},
	};
	return tool as AgentTool<any>;
}
