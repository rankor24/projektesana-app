// Small pieces of the chat's quality of life (2.37.0), pure so tests and both processes can use them:
// follow-up chips (the agent ends an answer with a hidden `<!-- next: a | b | c -->` line), and the time a message was written, as the hover shows it.

/** at most this many chips under an answer; each at most NEXT_LEN characters */
export const NEXT_MAX = 4;
const NEXT_LEN = 120;
const NEXT_RE = /<!--\s*next:([\s\S]*?)-->/gi;

/** The answer without its hidden follow-up line(s), and the suggestions they carried (the last such line counts; duplicates and empty ones dropped). */
export function splitNext(text: string): { text: string; next: string[] } {
	let found: string | null = null;
	const clean = text.replace(NEXT_RE, (_m, body: string) => {
		found = body;
		return "";
	});
	// while the answer streams, a hidden line that has begun but not closed is not shown either
	const shown = clean.replace(/<!--(?![\s\S]*-->)[\s\S]*$/, "");
	if (found === null) return { text: shown === text ? text : shown.replace(/\s+$/, ""), next: [] };
	const seen = new Set<string>();
	const next: string[] = [];
	for (const raw of (found as string).split("|")) {
		const s = raw.replace(/\s+/g, " ").trim().slice(0, NEXT_LEN);
		if (!s || seen.has(s.toLowerCase())) continue;
		seen.add(s.toLowerCase());
		next.push(s);
		if (next.length === NEXT_MAX) break;
	}
	return { text: shown.replace(/\s+$/, ""), next };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** When a message was written, for its hover: "14:05" today, "3. dec. 14:05" this year, "3.12.2025 14:05" before. Local time; empty for a bad stamp. */
export function fmtAt(iso: string | undefined, now: Date = new Date()): string {
	if (!iso) return "";
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return "";
	const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
	if (d.toDateString() === now.toDateString()) return time;
	const months = ["janv.", "febr.", "marts", "apr.", "maijs", "jūn.", "jūl.", "aug.", "sept.", "okt.", "nov.", "dec."];
	if (d.getFullYear() === now.getFullYear()) return `${d.getDate()}. ${months[d.getMonth()]} ${time}`;
	return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()} ${time}`;
}
