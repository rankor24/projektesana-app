// The last app version whose "Kas jauns" notes the user has seen on this computer (localStorage, like the language and the rail state).
// Absent on the first start after the page was added: that counts as "not seen", so everyone gets the notice once.
const KEY = "projektesana:whatsnew-seen";

export function seenVersion(): string | null {
	try {
		return typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
	} catch {
		return null;
	}
}

export function markSeen(version: string): void {
	try {
		if (typeof localStorage !== "undefined") localStorage.setItem(KEY, version);
	} catch {
		/* blocked storage: the notice may come again on the next start, nothing else is lost */
	}
}
