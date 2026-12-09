// "@" in the chat box. Two things, both pure (the window and the main process use the same rules):
//   - a message that STARTS with "@ar" goes to that specialist's thread instead of the one on screen (`parseMention`);
//   - "@" anywhere offers the list, is drawn as a tag, and the agent that reads the message is told whom the user tagged, so it writes to them itself.
// The second part is ported from OpenMausBot (Apache-2.0): src/lib/mentions.ts `mentionQueryAt` / `mentionChoicesForQuery` / `mentionRanges`,
// packages/phone-protocol/src/mention-boundary.ts, shared/department-mention.ts and server/system-prompt.ts `mentionPrompt` (read at e096d48b4, 0.1.199).
// Adapted: an agent is tagged by its short id (or full name), names match without diacritics, and the lead is one of the bots.
import { normRef, type AgentSpec } from "./agent-types.js";
import { withoutCitationMarkers, splitTranscriptCitations } from "./citations.js";
import { BPV_ID, departmentOf, type Department } from "./departments.js";
import { EVERYONE_WORDS } from "./everyone.js";
import { LEAD_ID } from "./thread-types.js";

/** The lead is not in the team list, but it is a bot one can tag. */
export const LEAD_NAME = "Vadošais aģents";
const LEAD_SPEC: AgentSpec = { id: LEAD_ID, name: LEAD_NAME, description: "", prompt: "", tools: [] };

/** A name has spaces ("Ekspertīzes lasītājs"), so up to this many words are tried as the whole name before one word is tried loosely. */
const NAME_WORDS = 5;
const TRAILING = /[,:;.!?]+$/;
/** A prefix must be at least this long: "@d …" is more likely a typed "@" than a call for the first specialist whose name starts with d. */
const MIN_PREFIX = 3;
/** A longer run of text after "@" is a sentence, not a name being typed (our longest names are about 60 characters). */
const QUERY_MAX = 64;

// ---------- where a tag may start ----------

// Only opening punctuation and Markdown markers: "/@bot" stays a URL path and "a@b.lv" an address, while "(@bot)" and "**@bot**" are tags.
const OPENING = /[(*_~[{<'"‘“〈《「『【（]/u;
const isBoundary = (text: string, at: number): boolean => at === 0 || /\s/u.test(text[at - 1]!) || OPENING.test(text[at - 1]!);
/** A matched name must not be the beginning of a longer word. */
const continues = (rest: string): boolean => /^[\p{L}\p{N}\p{M}_]/u.test(rest);
/** Inside `code` or a code block: an odd number of backticks before it. */
const inCode = (text: string, at: number): boolean => (text.slice(0, at).split("`").length - 1) % 2 === 1;
/** Lower case without diacritics, spaces kept; one character stays one character, so positions in the text still fit. */
const fold = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// ---------- routing: a message that starts with a tag ----------

/** An exact id or name wins at any length; failing that, a prefix of an id or name of at least MIN_PREFIX characters. */
function pick(specs: readonly AgentSpec[], word: string): AgentSpec | undefined {
	const q = normRef(word);
	if (!q) return undefined;
	const exact = specs.find((s) => normRef(s.id) === q || normRef(s.name) === q);
	if (exact || q.length < MIN_PREFIX) return exact;
	return specs.find((s) => normRef(s.id).startsWith(q) || normRef(s.name).startsWith(q));
}

/**
 * "@ar pārbaudi sienas" → { agent: "ar", text: "pārbaudi sienas" }. Only a tag at the very start routes (blanks before it are fine);
 * an `@` anywhere else, or one that names nobody, gives null. The agent matches by id or name like `findSpec`: case, diacritics, and a prefix of at least 3 characters.
 * A name written in full wins over a prefix of its first word. "@lead" is the lead.
 */
export function parseMention(text: string, specs: readonly AgentSpec[]): { agent: string; text: string } | null {
	const m = /^\s*@(\S+)/.exec(text);
	if (!m) return null;
	// last, so a prefix finds a specialist first
	const all = [...specs, LEAD_SPEC];
	const body = text.slice(text.indexOf("@") + 1);
	const words = [...body.matchAll(/\S+/g)];
	const rest = (upto: number) => body.slice(words[upto - 1].index! + words[upto - 1][0].length).replace(/^[ \t]*/, "").replace(/^\r?\n/, "").trimEnd();
	for (let n = Math.min(words.length, NAME_WORDS); n >= 2; n--) {
		const ref = normRef(words.slice(0, n).map((w) => w[0]).join(" ").replace(TRAILING, ""));
		const hit = ref && all.find((s) => normRef(s.id) === ref || normRef(s.name) === ref);
		if (hit) return { agent: hit.id, text: rest(n) };
	}
	const hit = pick(all, words[0][0].replace(TRAILING, ""));
	return hit ? { agent: hit.id, text: rest(1) } : null;
}

// ---------- the list under the caret ----------

/** The "@…" being typed at the caret: where its "@" is and what follows it so far. Null when the caret is not in one. */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
	const upto = text.slice(0, caret);
	const at = upto.lastIndexOf("@");
	if (at === -1 || !isBoundary(upto, at) || inCode(text, at)) return null;
	const query = upto.slice(at + 1);
	if (query.length > QUERY_MAX || query.includes("\n")) return null;
	return { start: at, query };
}

export interface MentionChoice {
	/** what is written after "@" */
	id: string;
	name: string;
	kind: "agent" | "department" | "everyone";
	description: string;
	/** a department's agents */
	members?: string[];
}

const membersOf = (d: Department, specs: readonly AgentSpec[]): string[] => specs.filter((s) => departmentOf(s) === d.id).map((s) => s.id);

/** The departments that can be tagged: with someone in them, and not named like an agent (that name is the agent's). */
function taggable(specs: readonly AgentSpec[], departments: readonly Department[]): MentionChoice[] {
	const taken = new Set([...specs, LEAD_SPEC].flatMap((s) => [fold(s.id), fold(s.name)]));
	return departments
		.filter((d) => !taken.has(fold(d.id)) && !taken.has(fold(d.name)))
		.map((d) => ({ id: d.id, name: d.name, kind: "department" as const, description: "", members: membersOf(d, specs) }))
		.filter((d) => d.members.length > 0);
}

/** 0 the whole id or name, 1 its beginning, 2 the beginning of one of its words, 3 anywhere in it, -1 not at all. */
function rank(c: MentionChoice, q: string): number {
	const id = fold(c.id);
	const name = fold(c.name);
	if (id === q || name === q) return 0;
	if (id.startsWith(q) || name.startsWith(q)) return 1;
	if (name.split(/[\s._-]+/).some((w) => w.startsWith(q))) return 2;
	return name.includes(q) ? 3 : -1;
}

/**
 * The rows of the list for what is typed: agents, then departments, then everyone, the best match first within each (the arrow keys walk this order).
 * `self`: the agent of the chat on screen, never offered. `atStart`: "@visi" is offered only there, where it routes (shared/everyone.ts).
 */
export function mentionChoices(specs: readonly AgentSpec[], departments: readonly Department[], query: string, o: { self: string; atStart: boolean }): MentionChoice[] {
	const q = fold(query.trim());
	const agents: MentionChoice[] = [...specs, LEAD_SPEC].filter((s) => s.id !== o.self).map((s) => ({ id: s.id, name: s.name, kind: "agent", description: s.description }));
	const everyone: MentionChoice[] = o.atStart && specs.some((s) => s.id === BPV_ID) ? [{ id: "visi", name: "visi", kind: "everyone", description: "" }] : [];
	const groups = [agents, taggable(specs, departments), everyone];
	// a name finished with a space closes the list
	if (/\s$/.test(query) && groups.some((g) => g.some((c) => fold(c.id) === q || fold(c.name) === q))) return [];
	return groups.flatMap((group) => {
		if (!q) return group;
		return group
			.map((c, i) => ({ c, i, r: c.kind === "everyone" ? (EVERYONE_WORDS.some((w) => w.startsWith(q)) ? 1 : -1) : rank(c, q) }))
			.filter((e) => e.r >= 0)
			.sort((a, b) => a.r - b.r || a.i - b.i)
			.map((e) => e.c);
	});
}

// ---------- tags already written ----------

export interface MentionRange {
	start: number;
	end: number;
	kind: "agent" | "department" | "everyone";
	id: string;
}

/** Every "@id" or "@Full name" of an agent or department in the text. The longest name wins. */
export function mentionRanges(text: string, specs: readonly AgentSpec[], departments: readonly Department[]): MentionRange[] {
	if (!text.includes("@")) return [];
	const names = [
		...[...specs, LEAD_SPEC].flatMap((s) => [s.id, s.name].map((token) => ({ token, kind: "agent" as const, id: s.id }))),
		...taggable(specs, departments).flatMap((d) => [d.id, d.name].map((token) => ({ token, kind: "department" as const, id: d.id }))),
		...EVERYONE_WORDS.map((token) => ({ token, kind: "everyone" as const, id: "visi" })),
	].sort((a, b) => b.token.length - a.token.length);
	const out: MentionRange[] = [];
	for (let at = text.indexOf("@"); at !== -1; at = text.indexOf("@", at + 1)) {
		if (!isBoundary(text, at) || inCode(text, at)) continue;
		const rest = text.slice(at + 1);
		const hit = names.find((n) => fold(rest.slice(0, n.token.length)) === fold(n.token) && !continues(rest.slice(n.token.length)));
		// "@visi" means everyone only where it routes: at the start
		if (hit && (hit.kind !== "everyone" || !text.slice(0, at).trim())) out.push({ start: at, end: at + hit.token.length + 1, kind: hit.kind, id: hit.id });
	}
	return out;
}

/** The user's own words: without the citations the message carries and without quoted ("> ") lines, whose tags are someone else's. */
export const ownWords = (text: string): string =>
	withoutCitationMarkers(splitTranscriptCitations(text).display)
		.split("\n")
		.filter((line) => !line.trimStart().startsWith(">"))
		.join("\n");

/** What the agent reads before the user's words when they tag others ("" when they do not). `self` is the agent reading it. */
export function mentionNote(text: string, specs: readonly AgentSpec[], departments: readonly Department[], self: string): string {
	const tags = mentionRanges(ownWords(text), specs, departments);
	const unique = <T,>(xs: T[]) => [...new Set(xs)];
	const agents = unique(tags.filter((t) => t.kind === "agent" && t.id !== self).map((t) => t.id)).map((id) => `@${id} (${[...specs, LEAD_SPEC].find((s) => s.id === id)!.name})`);
	const groups = unique(tags.filter((t) => t.kind === "department").map((t) => t.id)).map((id) => {
		const d = departments.find((x) => x.id === id)!;
		return `nodaļu «${d.name}» (${membersOf(d, specs).filter((m) => m !== self).join(", ")})`;
	});
	const who = [...agents, ...groups];
	if (!who.length) return "";
	return `[Lietotājs šajā ziņā pieminēja: ${who.join(", ")}. Ja tas ir jautājums vai darbs viņiem, nosūti to ar send_message (to: aģenta id) un negaidi: atbilde tevi pamodinās. No nodaļas raksti tikai tiem, kuru darbu tas skar. Ja viņi tikai pieminēti, neko nesūti.]`;
}
