// The computer-use helper for Revit's popup windows (the fallback behind the add-in's own handler, docs/revit-dialogs-plan.md).
// A model of the run's own provider gets the popup (its text, its buttons, a picture of it) and a handful of tools that see and act on Revit's popup windows and nothing else:
//   screen_look, screen_press, screen_click, screen_key, screen_type, screen_wait, ask_user.
// Full computer use inside Revit's popups (the user's request of 2026-11-26, widened 2026-12-01): a picture, a click or double click anywhere in the popup or its open
// drop-down list, keys (Escape, Enter, Space, Tab, arrows, Alt+letter, F4, editing keys) and typed text. Every action is checked against the user's rules (`decide`):
// an answer (a button, Escape, Enter, Space, Alt+letter, a double click on a list item) only where it loses nothing; clicking into fields, lists and check boxes, editing
// keys and typing only on a plain popup (never one that can lose data, names an original model, asks about saving, or is Revit's error window). A click is decided on
// the control the screen script finds under the point right before it, never on what the model says it sees. Only popups of the Revit session the run works in.
// The agent of the run gets the same tools itself (popupAgentTools: popup_look, popup_press, popup_click, popup_key, popup_type, popup_wait), for a popup that is still open after its
// Revit call timed out or failed: the user's ruling of 2026-11-26 (computer use is the fallback for Revit's popups, and for nothing else), built 2026-12-01 after an agent
// stood before "Error - cannot be ignored: Can't make stairs" with no tool to press Cancel. Both share one lock and one record of presses (PopupShared): one action at a time,
// and never a second action on the same popup while it may still be closing.
// The model chooses; the code decides whether the action may be done (revit/dialog-policy.ts `decide`): data-losing answers, anything about a model file that is not the
// project's working copy, sign-in, licence, crash and typing are refused, and the user is told instead. Every action is logged and shown in the chat.
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { Type, type Static } from "@earendil-works/pi-ai";
import { decide, assess, buttonAt, keyName, MOVE_KEYS, type DialogLogLine, type DialogWindow, type PolicyContext, type Rect } from "../revit/dialog-policy.js";
import { around, type RevitScreen } from "../revit/screen.js";
import type { RunEvent } from "../shared/types.js";
import type { PiRunOptions } from "./pi/index.js";

/** What the helper and the agent's own popup tools of one run share. */
export interface PopupShared {
	/** the screen actions, one after the other (a chain of promises) */
	chain: Promise<unknown>;
	/** popup key → when it was answered (a button, Escape, Enter, Space, Alt+letter). One answer per popup for the whole run: a second one is always refused (a second
	 *  press on a closing popup crashed Revit, 2026-11-27). A popup still open after its answer is the user's. */
	pressed: Map<string, number>;
	/** where our last click left the mouse: anywhere else means the user's hand is on it */
	lastPoint: { x: number; y: number } | null;
}

export const newPopupShared = (): PopupShared => ({ chain: Promise.resolve(), pressed: new Map(), lastPoint: null });

export const popupKey = (d: Pick<DialogWindow, "pid" | "hwnd">) => `${d.pid}:${d.hwnd}`;

/** Runs one screen action after any other one of this run is done. */
function serial<T>(shared: PopupShared, f: () => Promise<T>): Promise<T> {
	const next = shared.chain.then(f, f);
	shared.chain = next.catch(() => undefined);
	return next;
}

export interface DialogAgentDeps {
	screen: Pick<RevitScreen, "popups" | "shot" | "cursor" | "click" | "key" | "type" | "press" | "probe" | "listOpen">;
	/** shared with the agent's own popup tools of the same run (default: its own) */
	shared?: PopupShared;
	/** which popups it sees and acts on: the Revit session the run works in (default: all) */
	only?: (d: DialogWindow) => boolean;
	ctx: PolicyContext;
	/** writes the log line and tells the chat */
	log: (l: Omit<DialogLogLine, "at" | "source">) => void;
	run: (o: PiRunOptions) => Promise<void>;
	/** the run's model choice: the helper asks the same model */
	base: Pick<PiRunOptions, "runtime" | "provider" | "modelId" | "model" | "effort">;
	signal: AbortSignal;
	/** does the model take pictures? Without, the helper works from the text and the button list */
	seesImages: boolean;
	onEvent?: (e: RunEvent) => void;
	maxTurns?: number;
	sleep?: (ms: number) => Promise<void>;
}

export interface DialogOutcome {
	/** no popup of Revit is open any more */
	cleared: boolean;
	/** a popup was left to the user */
	person: boolean;
	actions: number;
	report: string;
}

export const DIALOG_SYSTEM = `You are a helper in an architect's design workstation. Revit has shown a popup window and waits for an answer; the agent's Revit calls are stuck until it is answered. You can see and act on Revit's popup windows only (screen_look, screen_press, screen_click, screen_key, screen_type, screen_wait, ask_user): a picture, the mouse, the keyboard and typing, inside the popup and its open drop-down lists; nothing else on the screen, and no other program.

Rules (the program also enforces them and refuses the rest):
1. screen_look first: read the popup's text and its buttons.
2. Answer the way that loses nothing: Cancel, Close or No. Never press Delete, Remove, Overwrite, Replace, Save, Don't save, Synchronize, Relinquish, Detach or Discard. Leave check boxes as they are unless the popup cannot be answered otherwise.
3. A popup that asks for a sign-in, a licence or a password, or reports a crash or recovery: do not answer it. Call ask_user with the reason and stop. A popup that names a model file that is not this project's working copy (an original model, any B: path): only Cancel or Close, nothing typed or changed in it.
4. A plain information or warning popup (OK, Close, Continue, Retry): answer it with the button that lets work go on. If it is a question you do not understand, Cancel or Escape.
5. Revit's own warnings window ("0 Errors, N Warnings", buttons OK, Cancel, Show, More Info, Expand, OK pressable) is never pressed: call ask_user and stop. Pressed from outside while a change was running, it crashed Revit.
6. Revit's error window ("Error - cannot be ignored", OK greyed out, Cancel, maybe Delete Element(s)): press Cancel once. It rolls the failed change back; never Delete Element(s).
7. Missing linked models while the agent opens the project's working copy ("Unresolved References", "Revit could not find or read N references"): press «Ignore and continue opening the project» (the user's ruling), never "Open Manage Links". On any other file: Cancel.
8. One answer per popup, once: never press the same popup twice. If a press reports an error, screen_look: the popup may already be gone or changed. A second press on a closing popup can crash Revit.
9. Prefer screen_press with the button's name. Use screen_click with coordinates when the button cannot be pressed by name, or to click into a field, a list, a tab or an item of an open drop-down list. Keys are screen_key: Escape, Enter, Space, Tab, arrows, Alt+Down or F4 (open a drop-down list), Alt+letter. With a drop-down list open, pick its item (click it, or Enter) or close it (Escape) before you press a button. screen_type types into the focused field, only when the popup cannot be answered without it, never a password.
10. After every action screen_look again. Stop when no popup is open. Do not repeat an action that did not work: ask_user.
Finish with one or two sentences: what the popup said, what you pressed, whether it is gone. Write the report in English.`;

const lookSchema = Type.Object({});
const pressSchema = Type.Object({ button: Type.String({ description: "The button's text exactly as the look lists it." }) });
const clickSchema = Type.Object({
	x: Type.Number({ description: "Screen x (pixels) as the look gives it." }),
	y: Type.Number({ description: "Screen y (pixels)." }),
	double: Type.Optional(Type.Boolean({ description: "A double click (an item of a list)." })),
});
const keySchema = Type.Object({ key: Type.String({ description: `One key: Escape, Enter, Space, Alt+<letter>, or ${MOVE_KEYS.join(", ")}.` }) });
const typeSchema = Type.Object({ text: Type.String({ description: "The text to type into the popup's focused field (click into the field first). No line breaks." }) });
const waitSchema = Type.Object({ seconds: Type.Number({ minimum: 1, maximum: 10 }) });
const askSchema = Type.Object({ reason: Type.String({ description: "Why the user has to act, in one sentence." }) });

// a double click on these is one answer (decide holds it to Enter's rules), not a second press
const ITEM_CLICK = /^(listitem|dataitem|treeitem)$/i;

const centre = (r: Rect | null) => (r ? `(${Math.round((r.left + r.right) / 2)}, ${Math.round((r.top + r.bottom) / 2)})` : "(no position)");

/** What the model reads about the popups: titles, texts, buttons with their centres. */
export function describe(popups: DialogWindow[], ctx: PolicyContext): string {
	if (!popups.length) return "No popup of Revit is open now.";
	return popups
		.map((d, i) => {
			const a = assess(d, ctx);
			return [
				`Popup ${i + 1}: «${d.title}» (Revit pid ${d.pid}), at (${d.rect.left}, ${d.rect.top}) to (${d.rect.right}, ${d.rect.bottom})`,
				d.text ? `Text: ${d.text.replace(/\r?\n/g, " | ")}` : "Text: (none read)",
				`Buttons: ${d.buttons.length ? d.buttons.map((b) => `«${b.name}» ${centre(b.rect)}${b.enabled === false ? " (greyed out)" : ""}`).join(", ") : "(none read: look at the picture; click a button by its position and name it, or Escape)"}`,
				d.checkboxes.length ? `Check boxes (never changed): ${d.checkboxes.map((c) => `«${c}»`).join(", ")}` : "",
				a.person ? `The program says: this one is the user's: ${a.why}.` : `Allowed answers: ${a.allowed.join(", ")}. ${a.why}.`,
			]
				.filter(Boolean)
				.join("\n");
		})
		.join("\n\n");
}

const union = (ps: DialogWindow[]): Rect => ({ left: Math.min(...ps.map((p) => p.rect.left)), top: Math.min(...ps.map((p) => p.rect.top)), right: Math.max(...ps.map((p) => p.rect.right)), bottom: Math.max(...ps.map((p) => p.rect.bottom)) });

export interface ToolsOptions {
	/** "screen" for the helper (screen_look, …), "popup" for the run's agent (popup_look, …) */
	prefix?: "screen" | "popup";
	/** may an action be done on this popup now? A reason when not (the agent's tools: the switch in Iestatījumi, a popup that is the user's own) */
	mayAct?: (d: DialogWindow) => string | null | Promise<string | null>;
	/** which popups the tools see and act on (the Revit session the run works in); the rest are only counted in the look. Default: all. */
	only?: (d: DialogWindow) => boolean;
	now?: () => number;
}

export function dialogTools(deps: DialogAgentDeps, state: { actions: number; person: boolean; cleared: boolean }, opts: ToolsOptions = {}): AgentTool<any>[] {
	const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
	const shared = deps.shared ?? newPopupShared();
	const now = opts.now ?? Date.now;
	const only = opts.only ?? deps.only;
	const p = opts.prefix ?? "screen";
	const agent = p === "popup";
	const askLine = agent ? "tell the user in your reply that Revit waits for them, and do not call Revit until it is closed" : "call ask_user";
	const text = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], details: {}, isError });

	/** the guard before every action: the run's own rule, then one action per popup */
	const blocked = async (d: DialogWindow): Promise<string | null> => {
		const why = await opts.mayAct?.(d);
		if (why) return why;
		const at = shared.pressed.get(popupKey(d));
		if (at !== undefined)
			return `This popup was already answered ${Math.round((now() - at) / 1000)} s ago: never a second action on it (a second press on a closing popup crashed Revit). It may still be closing: look again with ${p}_wait; if it stays open, ${askLine}.`;
		return null;
	};
	const acted = (d: DialogWindow) => shared.pressed.set(popupKey(d), now());
	/** an answer (a button, Escape, Enter, Space, Alt+letter) may close the popup: one per popup. Moving, a click into a field and typing answer nothing. */
	const answers = (kind: string) => kind !== "unknown";

	/** the popups of the run's Revit session now (`only`), and how many popups of other Revit sessions there are (never shown or touched) */
	const listed = async (): Promise<{ ps: DialogWindow[]; others: number }> => {
		const all = await deps.screen.popups();
		const ps = only ? all.filter(only) : all;
		return { ps, others: all.length - ps.length };
	};
	const othersNote = (n: number) => (n ? `\n(${n} popup${n > 1 ? "s" : ""} of another Revit session, or of a session you have not called yet: not yours, not shown, never touched.)` : "");

	/** the popups now, and a note on what changed since the action */
	const afterAction = async (title: string): Promise<string> => {
		await sleep(1200);
		const nowOpen = (await listed()).ps;
		state.cleared = nowOpen.length === 0;
		if (!nowOpen.length) {
			deps.log({ action: "gone", title });
			return "Done. No popup of Revit is open now.";
		}
		return `Done. Still open:\n${describe(nowOpen, deps.ctx)}`;
	};

	/** the user using the mouse themselves: our last click left it at lastPoint; anywhere else means a hand on it */
	const mouseFree = async (): Promise<string | null> => {
		if (!shared.lastPoint) return null;
		const c = await deps.screen.cursor();
		return Math.abs(c.x - shared.lastPoint.x) > 12 || Math.abs(c.y - shared.lastPoint.y) > 12 ? `The user is moving the mouse: not clicking now. Wait with ${p}_wait, then look again.` : null;
	};

	const find = async (): Promise<DialogWindow | null> => (await listed()).ps[0] ?? null;

	const look: AgentTool<typeof lookSchema> = {
		name: `${p}_look`,
		label: "Revit logs",
		description: agent
			? "Look at Revit's open popup windows (dialogs, error and warning windows that block Revit): their text, their buttons with screen positions, and a picture of them. Only Revit's popups are shown, never the rest of the screen. Use it when a Revit call timed out or failed, or the app says Revit shows a window."
			: "Look at Revit's open popup windows: their text, their buttons with screen positions, and a picture of them. Only Revit's popups are shown.",
		parameters: lookSchema,
		execute: async () => {
			const { ps, others } = await listed();
			state.cleared = ps.length === 0;
			const content: ({ type: "text"; text: string } | { type: "image"; data: string; mimeType: string })[] = [{ type: "text", text: describe(ps, deps.ctx) + othersNote(others) }];
			if (ps.length && deps.seesImages) {
				try {
					const shot = await deps.screen.shot(around(union(ps)));
					content.push({ type: "image", data: shot.png, mimeType: "image/png" });
				} catch (e) {
					content.push({ type: "text", text: `(no picture: ${(e as Error).message})` });
				}
			}
			return { content, details: {} };
		},
	};

	const press: AgentTool<typeof pressSchema> = {
		name: `${p}_press`,
		label: "Revit logs: poga",
		description: agent
			? "Press a button of Revit's popup by its text (as popup_look lists it), once. The app allows only the answer that loses nothing: Cancel, Close or No on a question that can lose data or names an original model, Cancel on Revit's error window (\"cannot be ignored\"); sign-in, licence and crash windows and Revit's warnings window are the user's."
			: "Press a button of the popup by its text.",
		parameters: pressSchema,
		execute: (_id, a: Static<typeof pressSchema>) =>
			serial(shared, async () => {
				const d = await find();
				if (!d) return text("No popup of Revit is open now.");
				const dec = decide(d, { type: "press", name: a.button }, deps.ctx);
				if (!dec.ok) return refuse(d, dec.reason, dec.person, a.button);
				const stop = await blocked(d);
				if (stop) return text(stop, true);
				const busy = await mouseFree();
				if (busy) return text(busy, true);
				acted(d);
				try {
					await deps.screen.press(d.hwnd, dec.button);
				} catch (e) {
					// No click "instead": a press that reports an error may still have reached the button (Invoke waits while Revit works on the answer, and the
					// script can give up first). A second press on that closing popup is what crashed Revit on 2026-11-27 (two presses 52 ms apart, journal.0161).
					state.actions++;
					deps.log({ action: "failed", title: d.title, button: dec.button, reason: `the press reported an error and may still have happened: ${(e as Error).message}`, pid: d.pid });
					return text(`The press reported an error, but it may still have reached the button. Do not press again: ${p}_look, and if the popup is still there ${askLine}.\n${await afterAction(d.title)}`, true);
				}
				state.actions++;
				deps.log({ action: "press", title: d.title, text: d.text, button: dec.button, kind: dec.kind, pid: d.pid });
				return text(await afterAction(d.title));
			}),
	};

	const click: AgentTool<typeof clickSchema> = {
		name: `${p}_click`,
		label: "Revit logs: klikšķis",
		description: `Click (or double-click) a point of the popup with the mouse, in screen pixels as ${p}_look gives them: a button, a field, a list or its item, a tab, a check box, or an item of an open drop-down list. The app checks the control really under the point first: a button is held to the popup's allowed answers, once; fields, lists and check boxes only on a plain popup.`,
		parameters: clickSchema,
		execute: (_id, a: Static<typeof clickSchema>) =>
			serial(shared, async () => {
				const d = await find();
				if (!d) return text("No popup of Revit is open now.");
				// what lies under the point right now (the popup or its open drop-down list, and the control there): the click is decided on that, never on the model's word
				let probe;
				try {
					probe = await deps.screen.probe(d.hwnd, a.x, a.y);
				} catch (e) {
					return failed(d, `the point could not be checked: ${(e as Error).message}`);
				}
				const dec = decide(d, { type: "click", x: a.x, y: a.y, double: a.double === true, probe, listOpen: probe.listOpen === true }, deps.ctx);
				if (!dec.ok) return refuse(d, dec.reason, dec.person, `(${a.x}, ${a.y}) ${probe.controlType} «${probe.name}»`);
				// a double click on a button would be a second press (a double click on a list item is one answer, decided above)
				if (a.double && answers(dec.kind) && !ITEM_CLICK.test(probe.controlType)) return text("A double click on a button is a second press: click it once.", true);
				const stop = await blocked(d);
				if (stop) return text(stop, true);
				const busy = await mouseFree();
				if (busy) return text(busy, true);
				if (answers(dec.kind)) acted(d);
				try {
					// the script probes the point again right before each click and clicks nothing when it is no longer this control (revit-screen.ps1 -Expect*)
					await deps.screen.click(d.hwnd, a.x, a.y, a.double === true, probe);
					shared.lastPoint = { x: Math.round(a.x), y: Math.round(a.y) };
				} catch (e) {
					const msg = (e as Error).message;
					// the script refused before the (first) click: nothing reached Revit, so the popup's one answer is still unused. After the first click of a double
					// click something did reach it: the answer stays used.
					if (!/after the first click/.test(msg)) shared.pressed.delete(popupKey(d));
					return failed(d, msg);
				}
				state.actions++;
				const b = buttonAt(d, a.x, a.y);
				deps.log({ action: "click", title: d.title, text: d.text, button: b?.name ?? dec.button, kind: dec.kind, pid: d.pid });
				return text(await afterAction(d.title));
			}),
	};

	const key: AgentTool<typeof keySchema> = {
		name: `${p}_key`,
		label: "Revit logs: Escape",
		description: `Press one key in the popup: Escape (its Cancel), Enter (the default button), Space (the focused button or check box), Alt+<letter> (a button's access key), or one that moves or edits inside it (${MOVE_KEYS.join(", ")}). Enter, Space and Alt+letter only where every button of the popup is an allowed answer. Alt+Down or F4 opens a drop-down list; while it is open, Enter picks its item and Escape closes it (neither answers the popup).`,
		parameters: keySchema,
		execute: (_id, a: Static<typeof keySchema>) =>
			serial(shared, async () => {
				const d = await find();
				if (!d) return text("No popup of Revit is open now.");
				// Enter and Escape on an open drop-down list pick or close the list and answer nothing: the screen says whether one is open (when it cannot say, the
				// key counts as an answer: the safe side, it is then the popup's one answer)
				const k0 = keyName(a.key);
				const listOpen = k0 === "enter" || k0 === "escape" ? await deps.screen.listOpen(d.hwnd).catch(() => false) : false;
				const dec = decide(d, { type: "key", key: a.key, listOpen }, deps.ctx);
				if (!dec.ok) return refuse(d, dec.reason, dec.person, a.key);
				const stop = await blocked(d);
				if (stop) return text(stop, true);
				if (answers(dec.kind)) acted(d);
				const k = keyName(a.key)!;
				try {
					// Enter and Escape: the script sends them only while the drop-down list is as it was when this was decided (open or closed)
					await deps.screen.key(d.hwnd, k, k === "enter" || k === "escape" ? listOpen : undefined);
				} catch (e) {
					// the script sends no key when the popup is not the active window: nothing reached Revit
					shared.pressed.delete(popupKey(d));
					return failed(d, (e as Error).message);
				}
				state.actions++;
				deps.log({ action: "key", title: d.title, text: d.text, button: dec.button === k ? k : dec.button, kind: dec.kind, pid: d.pid });
				return text(await afterAction(d.title));
			}),
	};

	const typeTool: AgentTool<typeof typeSchema> = {
		name: `${p}_type`,
		label: "Revit logs: teksts",
		description: "Type text into the popup's focused field (click into the field first; a name, a number). Never a password or a sign-in: those windows are the user's. Typing answers nothing: press the button afterwards.",
		parameters: typeSchema,
		execute: (_id, a: Static<typeof typeSchema>) =>
			serial(shared, async () => {
				const d = await find();
				if (!d) return text("No popup of Revit is open now.");
				const dec = decide(d, { type: "type", text: a.text }, deps.ctx);
				if (!dec.ok) return refuse(d, dec.reason, dec.person, "(text)");
				const stop = await blocked(d);
				if (stop) return text(stop, true);
				try {
					await deps.screen.type(d.hwnd, a.text);
				} catch (e) {
					return failed(d, (e as Error).message);
				}
				state.actions++;
				deps.log({ action: "key", title: d.title, text: d.text, button: `typed «${a.text.slice(0, 60)}»`, kind: "unknown", pid: d.pid });
				return text(await afterAction(d.title));
			}),
	};

	const wait: AgentTool<typeof waitSchema> = {
		name: `${p}_wait`,
		label: "Revit logs: gaida",
		description: "Wait a few seconds, then say what Revit's popups are now.",
		parameters: waitSchema,
		execute: async (_id, a: Static<typeof waitSchema>) => {
			await sleep(Math.max(1, Math.min(10, a.seconds)) * 1000);
			const { ps, others } = await listed();
			state.cleared = ps.length === 0;
			return text(describe(ps, deps.ctx) + othersNote(others));
		},
	};

	const askTool: AgentTool<typeof askSchema> = {
		name: "ask_user",
		label: "Revit logs: lietotājam",
		description: "Leave the popup to the user: the app tells them in the chat. Then stop.",
		parameters: askSchema,
		execute: async (_id, a: Static<typeof askSchema>) => {
			const d = await find();
			state.person = true;
			deps.log({ action: "person", title: d?.title, text: d?.text, reason: a.reason, pid: d?.pid });
			return text("The user has been told. Stop now and report.");
		},
	};

	function refuse(d: DialogWindow, reason: string, person: boolean, what: string) {
		if (person) state.person = true;
		deps.log({ action: person ? "person" : "refused", title: d.title, text: d.text, button: what, reason, pid: d.pid });
		const next = person ? (agent ? "This window is the user's: tell them in your reply, and do not call Revit until it is closed." : "Call ask_user and stop.") : `Choose an allowed answer, or ${askLine}.`;
		return text(`Refused by the program: ${reason}. ${next}`, true);
	}

	function failed(d: DialogWindow, reason: string) {
		deps.log({ action: "failed", title: d.title, reason, pid: d.pid });
		return text(`The action failed: ${reason}`, true);
	}

	return agent ? [look, press, click, key, typeTool, wait] : [look, press, click, key, typeTool, wait, askTool];
}

/** The agent's own popup tools (popupAgentTools). Not `revit_*`: the run's gate takes a `revit_*` call for a model change and checks the working copy in Revit first, which a
 *  popup blocks. */
export const POPUP_TOOLS: readonly string[] = ["popup_look", "popup_press", "popup_click", "popup_key", "popup_type", "popup_wait"];

/** The run's agent's own popup tools: the same tools and rules as the helper, under the names popup_*, with no ask_user (the agent tells the user itself). */
export function popupAgentTools(deps: Pick<DialogAgentDeps, "screen" | "shared" | "ctx" | "log" | "seesImages" | "sleep">, opts: Omit<ToolsOptions, "prefix"> = {}): AgentTool<any>[] {
	const state = { actions: 0, person: false, cleared: false };
	const none = { run: async () => undefined, base: {} as DialogAgentDeps["base"], signal: new AbortController().signal };
	return dialogTools({ ...deps, ...none }, state, { ...opts, prefix: "popup" });
}

/** Runs the helper on the popups that are open now. Resolves when it has finished (cleared, left to the user, or out of turns). */
export async function runDialogAgent(deps: DialogAgentDeps, popups: DialogWindow[]): Promise<DialogOutcome> {
	const state = { actions: 0, person: false, cleared: false };
	const tools = dialogTools(deps, state);
	let report = "";
	let error: string | null = null;
	let images: PiRunOptions["images"];
	if (deps.seesImages && popups.length) {
		try {
			const shot = await deps.screen.shot(around(union(popups)));
			images = [{ type: "image", data: shot.png, mimeType: "image/png" }];
		} catch {
			images = undefined;
		}
	}
	await deps.run({
		...deps.base,
		prompt: `Revit has been showing this for a while and the agent's Revit calls are stuck:\n\n${describe(popups, deps.ctx)}\n\nDeal with it by the rules.`,
		...(images ? { images } : {}),
		systemPrompt: DIALOG_SYSTEM,
		mcp: {},
		signal: deps.signal,
		maxTurns: deps.maxTurns ?? 14,
		history: [],
		beforeToolCall: async () => undefined,
		extraTools: tools,
		onEvent: (e) => {
			if (e.type === "done") report = e.text;
			else if (e.type === "error") error = e.message;
			deps.onEvent?.(e);
		},
	});
	const left = state.cleared ? [] : (await deps.screen.popups().catch(() => [] as DialogWindow[])).filter((d) => deps.only?.(d) ?? true);
	return { cleared: state.cleared || left.length === 0, person: state.person, actions: state.actions, report: report || (error ? `(helper failed: ${error})` : "(no report)") };
}
