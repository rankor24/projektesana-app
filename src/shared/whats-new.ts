// "Kas jauns": what each version changes for the people who use the app, in their words (Latvian and English side by side).
// Written by hand on every version bump, newest first. This is not the commit log and not docs/ui-complaints.md (those are for the
// developer: file names, causes); a line here says what a colleague now sees or can do, in one sentence, with no internal names.
// Shown by Settings → Lietotne → Kas jauns, and the first start after an update shows a notice that opens it (WhatsNewNotice.tsx).
// Node-free: the Settings window (renderer) and the tests both load it.

export type ChangeKind = "new" | "better" | "fixed";

export interface Change {
	kind: ChangeKind;
	lv: string;
	en: string;
}

export interface VersionNotes {
	/** package.json version this entry describes; a range such as "2.30 – 2.33" is never used: one entry, one version, or one minor line "2.30" */
	version: string;
	/** ISO date the version was built */
	date: string;
	changes: Change[];
}

export const KIND_LABEL: Record<ChangeKind, { lv: string; en: string }> = {
	new: { lv: "Jauns", en: "New" },
	better: { lv: "Uzlabots", en: "Improved" },
	fixed: { lv: "Novērsts", en: "Fixed" },
};

import { WHATS_NEW_DATA } from "./whats-new-data.js";
export const WHATS_NEW: readonly VersionNotes[] = WHATS_NEW_DATA;

/** The entry of one version, or null when none was written. */
export const notesFor = (version: string): VersionNotes | null => WHATS_NEW.find((v) => v.version === version) ?? null;

/** Numeric order of "2.46.0" against "2.9.1" (a string compare would put 2.9 above 2.46). */
export function compareVersions(a: string, b: string): number {
	const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
	const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const d = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (d) return d;
	}
	return 0;
}
