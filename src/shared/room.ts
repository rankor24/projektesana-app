// Group rooms: one conversation with several agents. The rules of who speaks, pure, shared by the window and the main process.
//
// Ported in idea from OpenMausBot (Apache-2.0) group chats: the members a message "@" tags answer, in that order; "@visi" asks everyone; with no
// tag the room's lead (its first member) answers. A member gives another the next turn by tagging them in its answer, so the lead can "pick who
// answers" with the same sign. "/goal …" lets them hand over for longer. Hard limits stop agents from talking for ever.
import type { AgentSpec } from "./agent-types.js";
import type { ChatEntry } from "./api.js";
import { parseEveryone } from "./everyone.js";
import { LEAD_NAME, mentionRanges, ownWords } from "./mention.js";
import { parseSlash } from "./slash.js";
import { LEAD_ID } from "./thread-types.js";

export const ROOM_MIN = 2;
export const ROOM_MAX = 6;
/** agent turns one message of the user may start, itself included */
export const ROOM_TURNS = 6;
export const GOAL_TURNS = 16;
export const GOAL = "goal";
/** what a member writes when the room's goal is met: no further turn */
export const GOAL_DONE = "MĒRĶIS SASNIEGTS";

const SEEN_LINES = 30;
const LINE_MAX = 3000;

export const memberName = (id: string, specs: readonly AgentSpec[]): string => (id === LEAD_ID ? LEAD_NAME : (specs.find((s) => s.id === id)?.name ?? id));

const tagged = (text: string, members: readonly string[], specs: readonly AgentSpec[]): string[] => [...new Set(mentionRanges(text, specs, []).filter((t) => t.kind === "agent" && members.includes(t.id)).map((t) => t.id))];

/** Who answers a message of the user, in order. Only the user's own words count: a cited or quoted answer that names a member ("> …@bk…") picks nobody
 *  (2.45.0: agents now write each other as "@id", so a citation of their text carries tags). */
export function speakersFor(text: string, members: readonly string[], specs: readonly AgentSpec[]): string[] {
	if (parseEveryone(text)) return [...members];
	const named = tagged(ownWords(text), members, specs);
	return named.length ? named : members.slice(0, 1);
}

/** Whom an answer hands the next turn to. Quoted lines do not count; a met goal hands over to nobody. */
export function handOvers(answer: string, speaker: string, members: readonly string[], specs: readonly AgentSpec[]): string[] {
	if (answer.includes(GOAL_DONE)) return [];
	const own = answer
		.split("\n")
		.filter((l) => !l.trimStart().startsWith(">"))
		.join("\n");
	return tagged(own, members, specs).filter((id) => id !== speaker);
}

export const isGoal = (text: string): boolean => parseSlash(text)?.name === GOAL;

/** What the speaking member is given: where it is, how to hand over, what was said, and (after the first turn) that it is its turn. */
export function roomPrompt(o: { speaker: string; members: readonly string[]; specs: readonly AgentSpec[]; earlier: readonly ChatEntry[]; words: string; goal: boolean }): string {
	const others = o.members.filter((m) => m !== o.speaker).map((m) => `@${m} (${memberName(m, o.specs)})`);
	const said = o.earlier
		.filter((e) => !e.kind)
		.slice(-SEEN_LINES)
		.map((e) => `[${e.role === "user" ? "Lietotājs" : memberName(e.by ?? o.members[0], o.specs)}]: ${e.text.length > LINE_MAX ? `${e.text.slice(0, LINE_MAX)}…` : e.text}`);
	return [
		`[Grupas saruna. Tu runā kā ${memberName(o.speaker, o.specs)} (@${o.speaker})${o.speaker === o.members[0] ? ", šīs grupas vadītājs" : ""}. Pārējie: ${others.join(", ")}. Atbildi īsi, savā jomā, un neatkārto citu teikto. Lai dotu nākamo gājienu citam dalībniekam, piemini viņu ar @id; nepiemini nevienu, ja atbilde vairs nav vajadzīga.${o.goal ? ` Grupai ir mērķis: strādājiet, nododot gājienu viens otram, līdz tas sasniegts; tad uzraksti «${GOAL_DONE}».` : ""}]`,
		said.length ? `Sarunā līdz šim:\n${said.join("\n\n")}` : "",
		o.words ? o.words : "Tagad ir tavs gājiens.",
	]
		.filter(Boolean)
		.join("\n\n");
}
