// The unsent text of each conversation (2.37.0): switching to another thread and back finds the words where they were, also after a restart.
// Kept on this computer (localStorage), newest DRAFT_MAX conversations; an emptied box forgets its draft. The storage comes in as a parameter for tests.

const KEY = "projektesana.drafts";
export const DRAFT_MAX = 40;

type Store = Pick<Storage, "getItem" | "setItem">;
type Drafts = Record<string, { text: string; at: number }>;

const storage = (): Store | null => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};

function read(s: Store): Drafts {
	try {
		const v = JSON.parse(s.getItem(KEY) ?? "{}") as unknown;
		return v && typeof v === "object" && !Array.isArray(v) ? (v as Drafts) : {};
	} catch {
		return {};
	}
}

/** The draft of conversation `key`, or "" when there is none. */
export function loadDraft(key: string, s: Store | null = storage()): string {
	if (!s) return "";
	const d = read(s)[key];
	return typeof d?.text === "string" ? d.text : "";
}

/** Keeps `text` as the draft of `key` (an empty or blank text removes it); the oldest drafts go past DRAFT_MAX. */
export function saveDraft(key: string, text: string, s: Store | null = storage(), now = Date.now()): void {
	if (!s) return;
	const all = read(s);
	if (text.trim()) all[key] = { text, at: now };
	else if (key in all) delete all[key];
	else return;
	const kept = Object.entries(all)
		.sort((a, b) => b[1].at - a[1].at)
		.slice(0, DRAFT_MAX);
	try {
		s.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
	} catch {
		// storage full or off: the draft lives only while the window is open
	}
}
