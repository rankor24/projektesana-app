// Which Revit session a call goes to, decided before every call.
//
// The Revit MCP server keeps ONE selection per server process (`let selectedPid`, ConnectionManager.ts) and has no per-call target argument: with several sessions and none selected,
// every tool answers "2 Revit sessions are running. Call select_revit_instance first". The app runs several such processes (the agent's own, its tools server's, its own), new ones for
// every message, so a selection made earlier or elsewhere is never there. Each of them therefore lists the sessions and selects one by the pid listed NOW, right before the call:
//   1. the agent's own select_revit_instance choice, if that session still runs;
//   2. else the only session, when one runs;
//   3. else the one session whose active document is a working copy that counts (the project's);
//   4. else the call is refused, naming the sessions. Nothing is ever sent to a session nobody chose.
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { revitRead, selectSession, type RevitInstance } from "./commands.js";
import type { RevitCaller } from "./client.js";
import { readLocalRevitInstances, resolveLocalSession, type LocalRevitInstance } from "./registry.js";

export interface SessionRules {
	/** the arguments of the agent's last select_revit_instance (pid, or match), if it made one */
	choice?: Record<string, unknown> | null;
	/** is this file a working copy that counts here: of the run's project; for a screen without a project, of any project */
	isWork: (documentPath: string) => boolean;
}

export interface SessionPickInfo {
	pid: number;
	document?: string | null;
	documentPath?: string | null;
	port?: number;
}

export interface SessionPickOptions {
	/** Reads the local Revit instance registry when available; omitted = only use it when REVIT_MCP_REGISTRY_DIR is set (isolates pure mock tests). */
	local?: () => LocalRevitInstance[];
}

/** Puts a Revit MCP connection on the right session; `r` talks to that connection directly. */
export type SessionPicker = (r: RevitCaller) => Promise<void>;

/** No session can be told apart: the message names the sessions and says what to do. */
export class SessionRefused extends Error {
	override name = "SessionRefused";
}

/** The tools that name or list sessions themselves: nothing is selected before them. */
export const SESSION_TOOLS: ReadonlySet<string> = new Set(["list_revit_instances", "select_revit_instance"]);

const selectedByCaller = new WeakMap<RevitCaller, number>();
const pickerMeta = new WeakMap<SessionPicker, { rules: () => SessionRules; local: () => LocalRevitInstance[] }>();

/** Clears the cached session selection for a connection (call on disconnect or explicit `select_revit_instance`). */
export function clearSelectedSession(r: RevitCaller): void {
	selectedByCaller.delete(r);
}

/** Synchronously resolves the target Revit PID for a `pickSession` picker using the local registry (null if unknown/ambiguous/absent). */
export function resolvePickedPidLocally(pick: SessionPicker | null | undefined, localFallback?: () => LocalRevitInstance[]): number | null {
	if (!pick) return null;
	const meta = pickerMeta.get(pick);
	if (!meta) return null;
	const instances = meta.local();
	const list = instances.length ? instances : (localFallback?.() ?? []);
	if (!list.length) return null;
	const res = resolveLocalSession(meta.rules(), list);
	return res.kind === "picked" ? res.instance.pid : null;
}

const named = (list: readonly { pid: number; document: string | null }[]) => list.map((i) => `pid ${i.pid} (${i.document ?? "nav atvērta modeļa"})`).join(", ");

function refusedMessage(
	instances: readonly { pid: number; document: string | null; documentPath: string | null; documents?: readonly { title: string; path: string | null }[] }[],
	only: readonly unknown[],
	isWork: (p: string) => boolean,
): string {
	if (!only.length) {
		const bg = instances.filter((i) => i.documents?.some((d) => d.path !== null && isWork(d.path)));
		if (bg.length) {
			return `Darbojas ${instances.length} Revit sesijas, un projekta darba kopija ir atvērta fona cilnē sesijā ${bg.map((i) => `pid ${i.pid} (aktīvais dokuments: «${i.document ?? "nav"}»)`).join(", ")}, nevis kā aktīvais dokuments. Pārslēdz cilni Revit vai lūdz lietotāju to aktivizēt; netaisi jaunu darba kopiju ar revit_save_copy. Sesijas: ${named(instances)}.`;
		}
	}
	return `Darbojas ${instances.length} Revit sesijas, un lietotne nevar droši pateikt, kurā strādāt: ${only.length ? `projekta darba kopija ir aktīva ${only.length} sesijās` : "nevienā aktīvais dokuments nav projekta darba kopija"}. Sesijas: ${named(instances)}. Izvēlies ar select_revit_instance (pid), vai atstāj darba kopiju aktīvu tieši vienā sesijā.`;
}

const defaultLocal = (): LocalRevitInstance[] => (process.env.REVIT_MCP_REGISTRY_DIR ? readLocalRevitInstances() : []);

/** `onPick`: the pid (and instance details when known) of the session the calls went to. */
export function pickSession(rules: () => SessionRules, onPick?: (pid: number, info?: SessionPickInfo) => void, opts?: SessionPickOptions): SessionPicker {
	const readLocal = opts?.local ?? defaultLocal;
	const picker: SessionPicker = async (r) => {
		const local = readLocal();
		if (local.length > 0) {
			const rRules = rules();
			const res = resolveLocalSession(rRules, local);
			if (res.kind === "picked") {
				const inst = res.instance;
				const info: SessionPickInfo = { pid: inst.pid, document: inst.document, documentPath: inst.documentPath, port: inst.port };
				if (selectedByCaller.get(r) === inst.pid) {
					onPick?.(inst.pid, info);
					return;
				}
				if (await selectSession(r, { pid: inst.pid })) {
					selectedByCaller.set(r, inst.pid);
					onPick?.(inst.pid, info);
					return;
				}
				selectedByCaller.delete(r);
			} else if (res.kind === "server-match") {
				selectedByCaller.delete(r);
				if (await selectSession(r, res.choice)) {
					if (onPick) {
						const now = await revitRead.instances(r).catch(() => null);
						if (now?.selectedPid != null) {
							const hit = now.instances.find((i) => i.pid === now.selectedPid);
							onPick(now.selectedPid, hit ? { pid: hit.pid, document: hit.document, documentPath: hit.documentPath, port: hit.port } : { pid: now.selectedPid });
						}
					}
					return;
				}
			} else if (res.kind === "refused") {
				throw new SessionRefused(refusedMessage(res.instances, res.activeMatches, rRules.isWork));
			}
		}
		const { instances } = await revitRead.instances(r);
		// no session takes calls (Revit closed, still loading, MCP switched off, an old plugin): the server's own answer to the call counts; it waits for a Revit that is loading
		if (!instances.length) return;
		const { choice, isWork } = rules();
		if (instances.length > 1 && choice) {
			// a pid that is not listed any more is never sent (a restarted Revit has a new one); `match` is for the server to resolve
			const gone = typeof choice.pid === "number" && !instances.some((i) => i.pid === choice.pid);
			if (!gone && (await selectSession(r, choice))) {
				if (typeof choice.pid === "number") {
					selectedByCaller.set(r, choice.pid);
					const hit = instances.find((i) => i.pid === choice.pid);
					onPick?.(choice.pid, hit ? { pid: hit.pid, document: hit.document, documentPath: hit.documentPath, port: hit.port } : { pid: choice.pid });
				}
				// a `match` choice is resolved by the server: ask it which session that was (only when someone needs the pid)
				else if (onPick) {
					selectedByCaller.delete(r);
					const now = await revitRead.instances(r).catch(() => null);
					if (now?.selectedPid != null) {
						const hit = now.instances.find((i) => i.pid === now.selectedPid);
						onPick(now.selectedPid, hit ? { pid: hit.pid, document: hit.document, documentPath: hit.documentPath, port: hit.port } : { pid: now.selectedPid });
					}
				}
				return;
			}
		}
		let only: RevitInstance[] = instances;
		if (instances.length > 1) {
			only = instances.filter((i) => i.documentPath !== null && isWork(i.documentPath));
			if (only.length !== 1) throw new SessionRefused(refusedMessage(instances, only, isWork));
		}
		const chosen = only[0]!;
		const pid = chosen.pid;
		if (selectedByCaller.get(r) !== pid) {
			if (!(await selectSession(r, { pid }))) throw new SessionRefused(`Revit sesiju pid ${pid} neizdevās izvēlēties. Sesijas: ${named(instances)}.`);
			selectedByCaller.set(r, pid);
		}
		onPick?.(pid, { pid, document: chosen.document, documentPath: chosen.documentPath, port: chosen.port });
	};
	pickerMeta.set(picker, { rules, local: readLocal });
	return picker;
}

/** Where a conversation's own session choice is kept: it outlives one message, because the agent chooses once and goes on in later ones. */
export const choiceFile = (appDir: string, threadId: string): string => join(appDir, "revit-choice", `${threadId.replace(/[^\w-]/g, "_")}.json`);

export function readChoice(file: string | null): Record<string, unknown> | null {
	if (!file) return null;
	try {
		const v = JSON.parse(readFileSync(file, "utf8")) as unknown;
		return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}
