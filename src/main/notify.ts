// Windows notice (2.37.0): when the app is not in front, the desktop says that a conversation the user started has ended, or that an agent
// waits for him (a question card, an approval card). Pure: Electron's Notification and the window's focus come in as deps, so tests run without them.
import type { RunEvent } from "../shared/types.js";
import type { RunMeta, WaitingItem } from "../shared/thread-types.js";

export interface Notice {
	title: string;
	body: string;
	/** the thread the notice is about: a click opens the app (and the window may open the thread) */
	threadId?: string;
	projectId?: string | null;
}

export interface NotifierDeps {
	/** true while a window of the app has the focus: then nothing is shown, the user sees it already */
	focused: () => boolean;
	show: (n: Notice) => void;
	/** the agent's name as the dock shows it */
	name: (agentId: string) => string;
}

const BODY_MAX = 160;

/** The first line of the answer that has words, cut for the notice. Markdown marks and hidden comments are left out. */
export function firstLine(text: string): string {
	const plain = text.replace(/<!--[\s\S]*?-->/g, "");
	const line = plain.split("\n").map((l) => l.replace(/^[#>*\-\s]+/, "").replace(/[*_`]/g, "").trim()).find((l) => l.length > 0) ?? "";
	return line.length > BODY_MAX ? `${line.slice(0, BODY_MAX - 1)}…` : line;
}

export class Notifier {
	/** waiting items already told about: a list that comes again unchanged says nothing new */
	private seen = new Set<string>();

	constructor(private d: NotifierDeps) {}

	/** One event of a run: only the end of a run the user started is told. */
	runEvent(e: RunEvent, meta: RunMeta | undefined): void {
		if (!meta?.byUser) return;
		if (e.type !== "done" && e.type !== "error") return;
		if (this.d.focused()) return;
		const who = this.d.name(meta.agent);
		if (e.type === "done") this.d.show({ title: `${who} pabeidza`, body: firstLine(e.text) || "Atbilde ir gatava.", threadId: meta.threadId, projectId: meta.projectId });
		else this.d.show({ title: `${who}: kļūda`, body: firstLine(e.message) || "Darbs apstājās ar kļūdu.", threadId: meta.threadId, projectId: meta.projectId });
	}

	/** The Gaida tevi list changed: each new question or approval card is told once. Items that left the list are forgotten. */
	waiting(items: WaitingItem[]): void {
		const now = new Set<string>();
		const fresh: Extract<WaitingItem, { kind: "ask" | "confirm" }>[] = [];
		for (const w of items) {
			if (w.kind !== "ask" && w.kind !== "confirm") continue;
			const key = `${w.kind}:${w.id}`;
			now.add(key);
			if (!this.seen.has(key)) fresh.push(w);
		}
		this.seen = now;
		if (!fresh.length || this.d.focused()) return;
		const w = fresh[0];
		const who = this.d.name(w.agent);
		const more = fresh.length > 1 ? ` (+${fresh.length - 1})` : "";
		if (w.kind === "ask") this.d.show({ title: `${who} jautā${more}`, body: firstLine(w.questions[0]?.question ?? "") || "Gaida tavu atbildi.", threadId: w.threadId, projectId: w.projectId });
		else this.d.show({ title: `${who} gaida apstiprinājumu${more}`, body: firstLine(w.batch) || "Atver Gaida tevi, lai apstiprinātu vai atteiktu.", threadId: w.threadId, projectId: w.projectId });
	}
}
