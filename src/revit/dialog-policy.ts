// What may be done with a popup window of Revit, and what is written down about it. Pure: no window, no file is touched here except the log append.
//
// The rules (the user's, 2026-11-26): an answer that loses data is Cancel; nothing that touches an original model (B:, any model file that is not the project's working
// copy or in the app's own folders) is answered by the app; what the app does not know it leaves to the user. They hold for both ways of answering: the add-in's
// own handler (Revit API events, in the add-in's dialogPolicy.json) and the screen helper (dialog-agent.ts), which asks `decide` before every click or key.
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readSync, statSync } from "node:fs";
import { dirname } from "node:path";

export interface Rect {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

export interface DialogButton {
	name: string;
	rect: Rect | null;
	id?: string | null;
	/** false = greyed out (Revit's error window greys out OK); absent = not read (an older screen script), taken as enabled */
	enabled?: boolean;
}

/** One popup of a Revit process as the screen helper reads it (resources/revit-screen.ps1 `windows`). */
export interface DialogWindow {
	hwnd: number;
	pid: number;
	title: string;
	className: string;
	rect: Rect;
	text: string;
	buttons: DialogButton[];
	checkboxes: string[];
	/** how many text boxes and drop-down lists the popup has (a field to fill in = the user's) */
	edits: number;
}

export type ButtonKind = "cancel" | "close" | "ok" | "no" | "yes" | "retry" | "ignore" | "continue" | "destructive" | "save" | "unknown";

const clean = (s: string) =>
	s
		.toLowerCase()
		.replace(/&/g, "")
		.replace(/[….]+$/g, "")
		.replace(/\s+/g, " ")
		.trim();

// Words in the two languages Revit runs in here (English, Latvian). A button text is matched whole for the short ones and by containing for the long ones.
const DESTRUCTIVE = /delete|remove|overwrite|replace|discard|don'?t save|do not save|without sav|detach|synchroni[sz]e|relinquish|reload latest|dzēst|noņemt|pārrakst|aizstāt|atmest|nesaglab|bez saglab|atvienot|sinhroniz/;
const SAVE = /^save|saglab/;

/** What a button does, from its text. Destructive wins over everything ("Don't save" contains "save"). */
export function buttonKind(name: string): ButtonKind {
	const n = clean(name);
	if (!n) return "unknown";
	if (DESTRUCTIVE.test(n)) return "destructive";
	if (SAVE.test(n)) return "save";
	if (n === "cancel" || n === "atcelt") return "cancel";
	if (n === "close" || n === "aizvērt" || n === "×" || n === "x") return "close";
	if (n === "ok" || n === "labi" || n === "okay") return "ok";
	if (n === "no" || n === "nē") return "no";
	if (n === "yes" || n === "jā") return "yes";
	if (/^(retry|try again|atkārtot|mēģināt vēlreiz)/.test(n)) return "retry";
	if (/^(ignore|ignorēt)/.test(n)) return "ignore";
	if (/^(continue|proceed|turpināt)/.test(n)) return "continue";
	return "unknown";
}

// A window that must be dealt with by a person: signing in, the licence, a crash, a password.
const PERSON = /licen[cs]|sign.?in|autodesk id|activat|subscription|account|password|parole|pieteik|aktiviz|crash|not responding|nereaģē|recovery|atkopšan|unexpected error|serious.?error|encountered a problem|journal|žurnāl/i;
// A question whose "yes" loses something.
const DATA_LOSS = /delet|remov|overwrit|replac|discard|\blose\b|\blost\b|permanent|cannot be undone|will be removed|dzēs|noņem|pārrakst|aizstāj|zaudē|neatgriezeniski|nevar atsaukt/i;
// "Save changes?": the only safe answer is Cancel.
const SAVE_QUESTION = /save (the )?changes|unsaved|saglabāt izmaiņas|nesaglabāt|izmaiņas netika saglabātas|before (closing|you close)|pirms aizvēršanas|sync(hroni[sz]e)? with central|sinhroniz/i;
const MODEL_PATH = /(?:[A-Za-z]:\\|\\\\)[^\r\n"<>|*?]*?\.(?:rvt|rfa|rte|rft|ifc|nwc|nwd|dwg|dxf|rvl)\b/gi;
const NETWORK_PATH = /(?:^|[^A-Za-z])B:\\|\\\\[A-Za-z0-9_.-]+\\/i;

// Revit's own warnings window ("Warning -- 0 Errors, 3 Warnings", OK / Cancel / Show / More Info / Expand >>). It is never pressed from outside: on 2026-11-27 the helper
// pressed it while the agent's API transaction (create_room) was still open, it was pressed twice within 52 ms, and Revit stopped with "Revit encountered a serious
// error" (journal: "Acquired transaction group has a proxy"). The agent's own warnings are deleted by the add-in before this window can show (FailuresProcessing,
// known by the transaction name "MCP: ..."); one that shows anyway is the user's own work or something the add-in missed, and is the user's.
const WARNINGS_COUNT = /\b(\d+)\s+errors?\s*,\s*(\d+)\s+warnings?\b/i;

/** Revit's failures window (warnings or errors of a change): its own buttons Show and Expand >>, or its counts line. */
export function revitFailuresWindow(d: Pick<DialogWindow, "text" | "buttons">): boolean {
	if (WARNINGS_COUNT.test(d.text)) return true;
	const names = d.buttons.map((b) => clean(b.name));
	return names.includes("show") && names.some((n) => n.startsWith("expand"));
}

// The heading of Revit's error window ("Error - cannot be ignored") and the buttons that only it has (resolving an error by deleting or unjoining).
const ERROR_HEADING = /cannot be ignored|nevar ignorēt|\berrors?\b|kļūd/i;
const ERROR_BUTTON = /^(delete element|unjoin element|remove (constraint|link)|dzēst element)/;

/** Revit's error window ("Error - cannot be ignored"): a failures window that has an error. Read from its counts line, its heading, a greyed-out OK (Revit greys OK out when an
 *  error cannot be ignored) or a button only the error window has. On 2026-12-01 its heading was in the picture but not in the text the screen read (the title read
 *  "Autodesk Revit 2026", the text "Can't make stairs"), and the window was taken for a warnings window and left blocking Revit: the greyed-out OK is the sure sign. */
export function revitErrorWindow(d: Pick<DialogWindow, "title" | "text" | "buttons">): boolean {
	if (!revitFailuresWindow(d)) return false;
	const m = WARNINGS_COUNT.exec(d.text);
	if (m) return Number(m[1]) > 0;
	if (ERROR_HEADING.test(`${d.title}\n${d.text}`)) return true;
	return d.buttons.some((b) => (clean(b.name) === "ok" && b.enabled === false) || ERROR_BUTTON.test(clean(b.name)));
}

/** Revit's warnings window with warnings only (no errors), from its counts line or, when that was not read, from its own buttons (Show, Expand >>, OK) with no sign of an error. */
export function revitWarningsOnly(d: Pick<DialogWindow, "title" | "text" | "buttons">): boolean {
	const m = WARNINGS_COUNT.exec(d.text);
	if (m) return Number(m[1]) === 0 && Number(m[2]) > 0;
	return revitFailuresWindow(d) && d.buttons.some((b) => clean(b.name) === "ok") && !revitErrorWindow(d);
}

/** A window of Revit's that is no popup to answer: the hidden "<guid>Monitor" helper window that sits under a modal popup. */
export function revitInternal(d: Pick<DialogWindow, "title">): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}monitor$/i.test(d.title.trim());
}

// Revit's "Unresolved References" popup on opening a model whose linked models are missing ("Revit could not find or read 2 references. What do you want to do?",
// command links "Open Manage Links to correct the problem" and "Ignore and continue opening the project"), and the one button that goes on with the open.
const MISSING_LINKS = /unresolved references|could not find or read \d+ references?|neatrisinātas atsauces|nevarēja atrast vai nolasīt \d+ atsauc/i;
const IGNORE_OPEN = /^(ignore and continue opening|ignorēt un turpināt atvēr)/;

/** Revit's missing-links popup on open (its text, or its "Ignore and continue opening" button). */
export function missingLinksPopup(d: Pick<DialogWindow, "title" | "text" | "buttons">): boolean {
	return MISSING_LINKS.test(`${d.title}\n${d.text}`) || d.buttons.some((b) => IGNORE_OPEN.test(clean(b.name)));
}

/** The model-file paths a popup names (title and text). */
export function pathsIn(d: Pick<DialogWindow, "title" | "text">): string[] {
	return [...`${d.title}\n${d.text}`.matchAll(MODEL_PATH)].map((m) => m[0]);
}

export interface PolicyContext {
	/** is this path the project's working copy or inside the app's own folders (agent-work, the app's data)? Anything else is an original. */
	own: (path: string) => boolean;
	/** is the run's last open_document one of the project's working copy? (the missing-links popup on open: the user's ruling of 2026-12-01) Absent = no. */
	openingWorkCopy?: () => boolean;
}

export interface Assessment {
	/** nothing may be clicked: the user has to act */
	person: boolean;
	/** names a model file that is not ours, or a network (B:) path */
	outside: boolean;
	dataLoss: boolean;
	saveQuestion: boolean;
	/** Revit's warnings window (no errors): never pressed from outside, it is the user's */
	warningsOnly: boolean;
	/** Revit's error window ("Error - cannot be ignored"): only Cancel, which rolls the failed change back */
	errorWindow: boolean;
	/** Revit's missing-links popup on open: "Ignore and continue opening" when the agent opens the working copy, else Cancel or Close */
	missingLinks: boolean;
	/** the button kinds that may be answered with; empty = none */
	allowed: ButtonKind[];
	why: string;
}

export function assess(d: DialogWindow, ctx: PolicyContext): Assessment {
	const all = `${d.title}\n${d.text}`;
	const warningsOnly = revitWarningsOnly(d);
	const errorWindow = !warningsOnly && revitErrorWindow(d);
	// A field to fill in is not the user's by itself any more (full computer use types into popups, the user's request of 2026-11-26, built 2026-12-01); a password,
	// a sign-in or a licence stays the user's (PERSON words).
	const person = PERSON.test(all) || warningsOnly;
	const paths = pathsIn(d);
	const outside = paths.some((p) => !ctx.own(p)) || NETWORK_PATH.test(all);
	const dataLoss = DATA_LOSS.test(all);
	const saveQuestion = SAVE_QUESTION.test(all);
	const missingLinks = !errorWindow && missingLinksPopup(d);
	let allowed: ButtonKind[];
	let why: string;
	if (person) {
		allowed = [];
		why = warningsOnly
			? "Revit's warnings window: the app never presses it (pressed from outside during an agent's change it crashed Revit); the add-in clears the agent's own warnings before they show, so this one is yours: OK keeps the change, Cancel undoes it"
			: "licence, sign-in, password, crash or recovery window: that is the user's";
	} else if (errorWindow) {
		// The user's ruling (2026-12-01): an error that cannot be ignored is cancelled. Cancel rolls the failed change back and loses nothing that was there before;
		// OK is greyed out, and the other buttons (Delete Element(s), Unjoin) change the model to make the change pass. One press only (dialog-agent.ts).
		allowed = ["cancel"];
		why = "Revit's error window (\"Error - cannot be ignored\"): only Cancel, once; it rolls the failed change back (OK is greyed out, Delete Element(s) would delete)";
	} else if (missingLinks && ctx.openingWorkCopy?.()) {
		// The user's ruling (2026-12-01): the agent opens its working copy and linked models are missing: "Ignore and continue opening the project", not Cancel.
		// Nothing is written: the links stay as they are (unloaded), so a link path named in the popup does not make it an original's question.
		allowed = ["ignore", "cancel", "close"];
		why = "missing links while the agent opens the project's working copy: «Ignore and continue opening the project» (the user's ruling of 2026-12-01; the links stay as they are), else Cancel";
	} else if (missingLinks) {
		allowed = ["cancel", "close"];
		why = "missing links while opening a file that is not the project's working copy: only Cancel or Close (nothing is opened)";
	} else if (outside) {
		allowed = ["cancel", "close"];
		why = "it names a model file that is not the project's working copy (an original): only Cancel or Close";
	} else if (saveQuestion) {
		allowed = ["cancel", "close"];
		why = "a question about saving or synchronising: only Cancel or Close (nothing is saved or discarded by the app here)";
	} else if (dataLoss) {
		allowed = ["cancel", "close", "no"];
		why = "the popup can lose data: only Cancel, Close or No";
	} else {
		allowed = ["cancel", "close", "ok", "no", "yes", "retry", "ignore", "continue"];
		why = "a plain popup: Cancel, Close, OK, Yes, No, Retry, Ignore, Continue";
	}
	return { person, outside, dataLoss, saveQuestion, warningsOnly, errorWindow, missingLinks, allowed, why };
}

/** The popup's title-bar close box, which no automation tree shows: the top band at the right edge. */
export function titleBarClose(d: DialogWindow, x: number, y: number): boolean {
	return y >= d.rect.top && y <= d.rect.top + 34 && x >= d.rect.right - 56 && x <= d.rect.right;
}

/** The button under a screen point, or null. */
export function buttonAt(d: DialogWindow, x: number, y: number): DialogButton | null {
	for (const b of d.buttons) if (b.rect && x >= b.rect.left && x <= b.rect.right && y >= b.rect.top && y <= b.rect.bottom) return b;
	return null;
}

export const inside = (r: Rect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/** What the screen script found under a point right before a click (resources/revit-screen.ps1 `probe`, UI Automation ElementFromPoint): the click is decided on this, never
 *  on what the model says it sees. `where`: "popup" = inside the popup, "dropdown" = an open drop-down list of the same Revit (it hangs outside the popup),
 *  "other" = anything else (another window, Revit's main window, another program). */
export interface Probe {
	where: "popup" | "dropdown" | "other";
	controlType: string;
	name: string;
	enabled: boolean;
	/** is a drop-down list of the popup open right now? */
	listOpen?: boolean;
}

/** `type` is text typed into the popup's focused field. A click carries the probe of its point (the tools always take one). `listOpen`: a drop-down list of the popup
 *  is open right now (the screen script's look, resources/revit-screen.ps1): Enter and Escape then pick or close the list, and a click beside the list only closes it. */
export type Action =
	| { type: "click"; x: number; y: number; double?: boolean; probe?: Probe; listOpen?: boolean }
	| { type: "press"; name: string }
	| { type: "key"; key: string; listOpen?: boolean }
	| { type: "type"; text: string };

/** Keys that only move inside the popup or open a drop-down list: they change nothing. */
export const NAV_KEYS: readonly string[] = ["tab", "shift+tab", "up", "down", "left", "right", "home", "end", "pageup", "pagedown", "alt+down", "alt+up", "f4"];
/** Keys that edit the text of a field. */
export const EDIT_KEYS: readonly string[] = ["backspace", "delete"];
export const MOVE_KEYS: readonly string[] = [...NAV_KEYS, ...EDIT_KEYS];
/** Keys that may answer the popup: Enter (the default button), Space (the focused button or check box), Alt+letter (a button's access key). */
const ANSWER_KEY = /^(enter|space|alt\+[a-z0-9])$/;

/** A key as the screen script takes it: lower case, no spaces ("Shift + Tab" → "shift+tab", "Esc" → "escape"). Null for a key that is never sent. */
export function keyName(key: string): string | null {
	const k = key
		.toLowerCase()
		.replace(/\s+/g, "")
		.replace(/^esc$/, "escape")
		.replace(/^return$/, "enter")
		.replace(/^(alt\+)?(arrow)?(up|down|left|right)(arrow)?$/, "$1$3")
		.replace(/^del$/, "delete")
		.replace(/^pgup$/, "pageup")
		.replace(/^pgdn$/, "pagedown");
	return k === "escape" || MOVE_KEYS.includes(k) || ANSWER_KEY.test(k) ? k : null;
}

/** May the popup be changed (a click into a field, a list or a check box, typing, editing keys)? Only a plain popup: not one that can lose data, names an original
 *  model, asks about saving, or is Revit's error window. There only the allowed buttons, Escape and the moving keys. */
function mayEdit(as: Assessment): string | null {
	if (as.outside) return "the popup names a model file that is not the project's working copy: only Cancel or Close; nothing is typed, clicked into or changed in it";
	if (as.saveQuestion) return "a question about saving or synchronising: only Cancel or Close; nothing is typed, clicked into or changed in it";
	if (as.errorWindow) return "Revit's error window: only Cancel";
	if (as.dataLoss) return "the popup can lose data: only Cancel, Close or No; nothing is typed, clicked into or changed in it";
	if (as.missingLinks) return "the missing-links popup on open: only its answers (Ignore and continue opening, when the agent opens the working copy; Cancel; Close)";
	return null;
}

/** May a key or a double click press a button the screen cannot name (Enter: the default one, Space: the focused one, Alt+letter: the one with that access key, a double click
 *  on a list item: often the default)? Only on a plain popup whose buttons were all read, and every one of them an allowed answer: whatever is pressed then loses nothing. */
function mayPressUnnamed(d: DialogWindow, as: Assessment, what: string): string | null {
	const no = mayEdit(as);
	if (no) return `«${what}» would press a button the app cannot check here (${no}); press the allowed button by its name or click it`;
	if (!d.buttons.length) return `«${what}» would press a button the app cannot see (the popup's buttons were not read): press a button by its name or click it, or Escape`;
	const bad = d.buttons.find((b) => b.enabled !== false && !as.allowed.includes(buttonKind(b.name)));
	if (bad) return `«${what}» could press «${bad.name}» (${buttonKind(bad.name)}), which is not an allowed answer here: press the allowed button by its name or click it`;
	return null;
}

/** May the focus move inside the popup (Tab, arrows)? Everywhere but a popup about an original model or a save question. */
function mayMove(as: Assessment): string | null {
	if (as.outside || as.saveQuestion) return mayEdit(as);
	return null;
}

// UI Automation control types that answer the popup when clicked (pressed like a button): checked as buttons by their name.
const PRESSABLE = /^(button|splitbutton|hyperlink|menuitem)$/i;
// Control types a click only puts the focus on, opens, selects or ticks: they answer nothing by themselves. Not Pane, Custom, Group or Image: a drawn button can
// show as one of those, so a click there is refused as unknown.
const FREE = /^(edit|combobox|list|listitem|tab|tabitem|checkbox|radiobutton|tree|treeitem|dataitem|datagrid|table|text|document|spinner|slider|scrollbar|thumb|header|headeritem)$/i;

// Items of a list, a table or a tree: a double click there can be the popup's default button.
const ITEM = /^(listitem|dataitem|treeitem)$/i;

export type Decision = { ok: true; button: string; kind: ButtonKind } | { ok: false; reason: string; person: boolean };

const refuse = (reason: string): Decision => ({ ok: false, reason, person: false });

/** A button (read in the popup, or found under the point) against the popup's allowed answers. */
function asAnswer(name: string, enabled: boolean | undefined, as: Assessment): Decision {
	if (enabled === false) return refuse(`«${name}» is greyed out: it cannot be pressed`);
	const kind = buttonKind(name);
	if (!as.allowed.includes(kind)) return refuse(`«${name}» (${kind}) is refused here: ${as.why}`);
	if (as.missingLinks && kind === "ignore" && !IGNORE_OPEN.test(clean(name))) return refuse(`«${name}» is not «Ignore and continue opening the project»: ${as.why}`);
	return { ok: true, button: name, kind };
}

/** May this action be done on this popup? One answer for a click at a point, a button pressed by name, a key and typed text. */
export function decide(d: DialogWindow, a: Action, ctx: PolicyContext): Decision {
	const as = assess(d, ctx);
	if (as.person) return { ok: false, reason: as.why, person: true };
	if (a.type === "key") {
		const k = keyName(a.key);
		if (!k) return refuse(`the key «${a.key}» is not sent (keys: Escape, Enter, Space, Alt+letter, ${MOVE_KEYS.join(", ")})`);
		// with a drop-down list open, Escape only closes the list and Enter picks its highlighted item: they answer nothing (Enter changes the field, so only where
		// a field may be changed)
		if (a.listOpen && k === "escape") return { ok: true, button: "Escape (closes the open list)", kind: "unknown" };
		// Enter with a list open: if the screen's "a list is open" were wrong, Enter would press the default button, so it is held to the same rules as an answer
		// (and the script sends it only while the list is still open, revit-screen.ps1 -ExpectList)
		if (a.listOpen && k === "enter") {
			const no = mayPressUnnamed(d, as, "Enter");
			return no ? refuse(no) : { ok: true, button: "Enter (picks the list item)", kind: "unknown" };
		}
		// Escape is the popup's own Cancel
		if (k === "escape") return { ok: true, button: "Escape", kind: "cancel" };
		// Enter, Space and Alt+letter press a button the screen cannot name: the same rules as an answer (no data loss, no original, every button allowed)
		if (ANSWER_KEY.test(k)) {
			const no = mayPressUnnamed(d, as, a.key);
			if (no) return refuse(no);
			return { ok: true, button: k, kind: "ok" };
		}
		const no = EDIT_KEYS.includes(k) ? mayEdit(as) : mayMove(as);
		if (no) return refuse(no);
		return { ok: true, button: k, kind: "unknown" };
	}
	if (a.type === "type") {
		const no = mayEdit(as);
		if (no) return refuse(no);
		if (!a.text || a.text.length > 500) return refuse("type 1 to 500 characters");
		if (/[\r\n]/.test(a.text)) return refuse("no line breaks in typed text: answer the popup with a button afterwards");
		return { ok: true, button: "(typed text)", kind: "unknown" };
	}
	if (a.type === "press") {
		const b = d.buttons.find((x) => clean(x.name) === clean(a.name));
		if (!b) return refuse(`the popup has no button «${a.name}»`);
		return asAnswer(b.name, b.enabled, as);
	}
	// a click: decided on the control the screen found under the point right before it
	const p = a.probe;
	if (!p) {
		// no probe (an older caller): only a button that was read, or the title-bar close box
		if (!inside(d.rect, a.x, a.y)) return refuse("the point is outside the popup: only the popup itself may be clicked");
		const b = buttonAt(d, a.x, a.y);
		if (b) return asAnswer(b.name, b.enabled, as);
		if (titleBarClose(d, a.x, a.y)) return asAnswer("×", true, as);
		return refuse("the control under that point could not be checked: press a button by its name, or use keys");
	}
	if (p.where === "other") return refuse("that point is not on this popup or its open drop-down list (another window, Revit itself or another program lies there)");
	if (!p.enabled) return refuse(`«${p.name || p.controlType}» is greyed out`);
	if (p.where === "dropdown") {
		const no = mayEdit(as);
		if (no) return refuse(no);
		// the first click picks the item and closes the list; the second would land on whatever lies under it then (a button of the popup), unchecked
		if (a.double) return refuse("a double click on an item of a drop-down list: the first click picks it and closes the list, the second would hit what lies under it; click it once");
		if (!p.name.trim()) return refuse("an unnamed item of the list: the app cannot tell what it is, so it is not clicked");
		return { ok: true, button: `(list item «${p.name}»)`, kind: "unknown" };
	}
	// a drop-down list is open and the click is beside it: Windows only closes the list, the click never reaches the control (a button "pressed" so would count
	// as the popup's one answer while the popup stays open)
	if (a.listOpen) return refuse("a drop-down list of the popup is open: pick its item (click it, or Enter) or close it (Escape) first; a click beside it only closes the list");
	// the title-bar close box: a click on it is Close
	if (/^titlebar$/i.test(p.controlType) && titleBarClose(d, a.x, a.y)) return asAnswer("×", true, as);
	if (PRESSABLE.test(p.controlType)) {
		if (!p.name.trim()) return refuse("an unnamed button: the app cannot tell what it does, so it is not clicked");
		return asAnswer(p.name, p.enabled, as);
	}
	if (FREE.test(p.controlType)) {
		const no = mayEdit(as);
		if (no) return refuse(no);
		// a field, check box or item with no name: the app cannot tell what the click changes (the review of 2026-12-01: unnamed controls of any kind are refused)
		if (!p.name.trim()) return refuse(`an unnamed ${p.controlType.toLowerCase()}: the app cannot tell what it is, so it is not clicked; use Tab to reach it, or press a button by its name`);
		const label = `(${p.controlType.toLowerCase()}${p.name ? ` «${p.name.slice(0, 60)}»` : ""})`;
		// a double click on an item of a list often presses the popup's default button: held to the same rules as Enter, and counted as the popup's one answer
		if (a.double && ITEM.test(p.controlType)) {
			const unnamed = mayPressUnnamed(d, as, "a double click on a list item");
			return unnamed ? refuse(unnamed) : { ok: true, button: `double click ${label}`, kind: "ok" };
		}
		return { ok: true, button: label, kind: "unknown" };
	}
	return refuse(`a ${p.controlType || "control"} the app does not know: not clicked`);
}

// ---- the log -----------------------------------------------------------------------------------------------------------------

export interface DialogLogLine {
	at: string;
	/** where the answer came from: the add-in's handler, or the screen helper */
	source: "addin" | "screen";
	pid?: number;
	/** seen = a popup noticed; click, press, key = done by the screen helper; answered = the add-in answered it; warnings = the add-in dismissed a transaction's warnings; rollback = the add-in
	 *  rolled a failed transaction back (the change did not happen); refused = the policy said no; person = left to the user; gone = it closed on its own; installed = the add-in's handlers started */
	action: "seen" | "click" | "press" | "key" | "answered" | "warnings" | "rollback" | "refused" | "person" | "gone" | "failed" | "installed";
	title?: string;
	text?: string;
	button?: string;
	kind?: ButtonKind;
	reason?: string;
	/** the run that was working when it happened */
	run?: string;
	/** the Revit call that was running (the add-in's lines) */
	call?: string;
}

/** One JSON line per event, in the app's own folder (never an office one). A failed write never stops the work. */
export function appendDialogLog(file: string, line: DialogLogLine): void {
	try {
		mkdirSync(dirname(file), { recursive: true });
		appendFileSync(file, `${JSON.stringify({ ...line, text: line.text?.slice(0, 600) })}\n`, "utf8");
	} catch {
		// the log is a record, not a gate
	}
}

export const dialogLogFile = (appDir: string) => `${appDir.replace(/[\\/]+$/, "")}${appDir.includes("\\") ? "\\" : "/"}revit-dialogs.jsonl`;

/** The chat line for one logged event, in the app's own language of messages (Latvian, as the other «[lietotne]» lines). */
export function chatLine(l: DialogLogLine): string {
	const what = l.title ? `«${l.title}»` : "logs";
	switch (l.action) {
		case "seen":
			return `Revit rāda logu ${what}${l.text ? `: ${l.text.replace(/\s+/g, " ").slice(0, 160)}` : ""}.`;
		case "click":
		case "press":
		case "key":
			return `Revit logs ${what}: ${l.source === "addin" ? "spraudnis" : "uz ekrāna"} nospiests «${l.button ?? "?"}».`;
		case "answered":
			return `Revit logs ${what}: spraudnis atbildēja «${l.button ?? "?"}».`;
		case "warnings":
			return `Revit brīdinājumi noņemti (elementi paliek)${l.text ? `: ${l.text.replace(/\s+/g, " ").slice(0, 160)}` : ""}.`;
		case "rollback":
			return `Revit darbība atcelta (Cancel), izmaiņa NEnotika${l.text ? `: ${l.text.replace(/\s+/g, " ").slice(0, 200)}` : ""}.`;
		case "refused":
			return `Revit logs ${what}: darbība atteikta (${l.reason ?? ""}).`;
		case "person":
			return `Revit logs ${what} gaida tevi: ${l.reason ?? "lietotnei to nevajag atbildēt"}. Aizver to pats; darbs turpināsies.`;
		case "gone":
			return `Revit logs ${what} ir aizvērts.`;
		default:
			return `Revit logs ${what}: neizdevās (${l.reason ?? ""}).`;
	}
}

/** Reads what has been appended to the log since it was created or last read (the add-in writes its lines there from Revit's process). */
export class LogTail {
	private pos: number;
	private rest = "";

	constructor(private file: string) {
		this.pos = existsSync(file) ? statSync(file).size : 0;
	}

	read(): DialogLogLine[] {
		try {
			if (!existsSync(this.file)) return [];
			const size = statSync(this.file).size;
			if (size < this.pos) {
				this.pos = 0;
				this.rest = "";
			}
			if (size === this.pos) return [];
			const buf = Buffer.alloc(size - this.pos);
			const fd = openSync(this.file, "r");
			try {
				readSync(fd, buf, 0, buf.length, this.pos);
			} finally {
				closeSync(fd);
			}
			this.pos = size;
			const lines = (this.rest + buf.toString("utf8")).split("\n");
			this.rest = lines.pop() ?? "";
			const out: DialogLogLine[] = [];
			for (const l of lines) {
				if (!l.trim()) continue;
				try {
					out.push(JSON.parse(l) as DialogLogLine);
				} catch {
					// a half-written or foreign line
				}
			}
			return out;
		} catch {
			return [];
		}
	}
}
