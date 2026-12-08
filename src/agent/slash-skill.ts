// What the agent reads when the user's message calls a skill ("/name", shared/slash.ts): the skill's SKILL.md itself, so an agent whose own list
// does not name it, or that would not think to read it, still follows it.
import { LEARN, parseSlash } from "../shared/slash.js";
import { listSkills, readSkillAny } from "./skills.js";

export function slashNote(text: string, syncedDir: string, officeDir: string): { name: string; note: string } | null {
	const c = parseSlash(text);
	if (!c) return null;
	if (c.name === LEARN) {
		return { name: LEARN, note: "[Lietotājs prasa /learn: no šīs sarunas sagatavo prasmes melnrakstu ar draft_skill (kad lietot, soļi, pārbaude, kļūdas, no kurām izvairīties). Ja pēc komandas ir teksts, tas saka, par ko prasme.]" };
	}
	const skill = listSkills(syncedDir, officeDir).find((s) => s.name === c.name);
	if (!skill) return null;
	const body = readSkillAny(syncedDir, officeDir, skill.name);
	return { name: skill.name, note: `[Lietotājs izsauc prasmi «${skill.name}». Izpildi viņa ziņu pēc šīs prasmes; pārējos tās failus lasi ar read_skill.]\n\n${body}\n\n[Prasmes beigas. Lietotāja ziņa:]` };
}
