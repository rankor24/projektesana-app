// What the agent reads when the user's message calls a skill ("/name", shared/slash.ts): the skill's SKILL.md itself, so an agent whose own list
// does not name it, or that would not think to read it, still follows it.
import { BURST, LEARN, SETUP, parseSlash } from "../shared/slash.js";
import { listSkills, readSkillAny } from "./skills.js";

/** The commands that are not skills: what the agent is told (OpenMausBot rewrites the turn the same way; the chat keeps what the user typed). */
const COMMANDS: Record<string, string> = {
	[LEARN]: "[Lietotājs prasa /learn: no šīs sarunas sagatavo prasmes melnrakstu ar draft_skill (kad lietot, soļi, pārbaude, kļūdas, no kurām izvairīties). Ja pēc komandas ir teksts, tas saka, par ko prasme.]",
	[SETUP]: "[Lietotājs prasa /setup: iekārto sevi darbam kopā ar viņu. Ja pēc komandas ir teksts, tas ir darbs, kam iekārtoties. Vispirms pajautā, kas tev jāzina (ko tieši darīt, pēc kādiem noteikumiem un paraugiem, ko nedarīt), pa vienam īsam jautājumam. Tad parādi, ko saglabāsi, un saglabā tikai pēc viņa «jā»: lomu ar edit_own_role (galvenajam aģentam loma nemainās), faktus ar memory_write, atkārtojamu darbu ar draft_skill.]",
	[BURST]: "[Lietotājs prasa /burst: sadali šo darbu neatkarīgās daļās (ja viņš deva sarakstu, tās ir daļas) un uzreiz palaid visas reizē ar run_subagent (delegate, ja daļai jāraksta un šis rīks tev ir). Pats šo darbu nedari; kad atbildes ir klāt, apvieno tās. Ja pēc komandas nav teksta, vienā rindā pajautā, ko darīt paralēli.]",
};

export function slashNote(text: string, syncedDir: string, officeDir: string): { name: string; note: string } | null {
	const c = parseSlash(text);
	if (!c) return null;
	if (Object.hasOwn(COMMANDS, c.name)) return { name: c.name, note: COMMANDS[c.name] };
	const skill = listSkills(syncedDir, officeDir).find((s) => s.name === c.name);
	if (!skill) return null;
	const body = readSkillAny(syncedDir, officeDir, skill.name);
	return { name: skill.name, note: `[Lietotājs izsauc prasmi «${skill.name}». Izpildi viņa ziņu pēc šīs prasmes; pārējos tās failus lasi ar read_skill.]\n\n${body}\n\n[Prasmes beigas. Lietotāja ziņa:]` };
}
