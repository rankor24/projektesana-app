// One path into Revit: an MCP client that starts the Revit MCP server (mcp-server-for-revit) over stdio.
// Carried from v1 src/main/revit/client.ts; changed: the server's own node runtime can be used (the installer puts one
// next to the server), the connection is kept and re-opened when it drops, and every call has a timeout.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { clearSelectedSession, resolvePickedPidLocally, SESSION_TOOLS, type SessionPicker } from "./target.js";
import { readLocalRevitInstances } from "./registry.js";

export interface RevitCaller {
	call(tool: string, args?: Record<string, unknown>): Promise<string>;
}

/** Public surface shared by `RevitClient` and `RevitClientPool`. */
export interface RevitSessionClient extends RevitCaller {
	pick: SessionPicker | null;
	configured(): boolean;
	where(): RevitLaunch | null;
	session<T>(fn: (r: RevitCaller) => Promise<T>, pick?: SessionPicker | null): Promise<T>;
	close(): Promise<void>;
}

export interface RevitLaunch {
	serverJs: string;
	/** node.exe for the server; null = Electron's own node (ELECTRON_RUN_AS_NODE) */
	node: string | null;
	/** where it was found: the user's path in Iestatījumi, or the standard install in %LOCALAPPDATA%\Revit-MCP-Node */
	source?: "iestatījumi" | "automātiski" | "iekļauts";
}

/** %LOCALAPPDATA%; when a launcher dropped it from the environment, the same folder under the user's home. */
export function localAppDataDir(): string {
	return process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
}

/** Where the installer puts the server's entry file (the path the "not found" message names). */
export function defaultServerJs(localAppData = localAppDataDir()): string {
	return join(localAppData, "Revit-MCP-Node", "node-server", "build", "index.js");
}

/** The Revit MCP server shipped inside the app (resources/revit-mcp: node-server, node-runtime, addins). Set once by main; the tools server gets it by environment. */
let bundledDir: string | null = null;
export function setBundledRevitDir(dir: string | null): void {
	bundledDir = dir;
}
export function bundledRevitDir(): string | null {
	return bundledDir;
}
export function bundledRevitLaunch(dir = bundledDir): RevitLaunch | null {
	if (!dir) return null;
	const serverJs = join(dir, "node-server", "build", "index.js");
	if (!existsSync(serverJs)) return null;
	const node = join(dir, "node-runtime", "node.exe");
	return { serverJs, node: existsSync(node) ? node : null, source: "iekļauts" };
}

/** The standard install of the Revit MCP bundle (Revit-MCP-Node in the user's local app data): used only when the app has no server of its own. */
export function defaultRevitLaunch(localAppData = localAppDataDir()): RevitLaunch | null {
	const base = join(localAppData, "Revit-MCP-Node");
	const serverJs = defaultServerJs(localAppData);
	if (!localAppData || !existsSync(serverJs)) return null;
	const node = join(base, "node-runtime", "node.exe");
	return { serverJs, node: existsSync(node) ? node : null, source: "automātiski" };
}

export function resolveRevitLaunch(settings: { revitServerJs: string | null; revitNode: string | null }): RevitLaunch | null {
	if (settings.revitServerJs) return existsSync(settings.revitServerJs) ? { serverJs: settings.revitServerJs, node: settings.revitNode && existsSync(settings.revitNode) ? settings.revitNode : null, source: "iestatījumi" } : null;
	// the server shipped inside the app first (2026-11-24): it is the version this app's tools and add-in were made for; an older Revit-MCP-Node install next to it no longer wins
	return bundledRevitLaunch() ?? defaultRevitLaunch();
}

/** The app's agents send code to the add-in's sandbox (revit-mcp send_code_to_revit.ts sandboxedByLauncher). Since 2026-12-07 the Revit MCP server runs
 *  send_code_to_revit with the full Revit API unless its launcher sets this, so Claude Code / Codex on the standard install keep export, print, save and files;
 *  the app sets it on every server it starts. The app's own fixed snippets keep run_app_snippet. */
export const REVIT_SANDBOX_ENV = { REVIT_MCP_SANDBOX: "1" } as const;

/** The MCP launch spec (for the agent run and for the app's own client). */
export function launchSpec(l: RevitLaunch, electronNode: string): { command: string; args: string[]; env: Record<string, string> } {
	return l.node ? { command: l.node, args: [l.serverJs], env: { ...REVIT_SANDBOX_ENV } } : { command: electronNode, args: [l.serverJs], env: { ELECTRON_RUN_AS_NODE: "1", ...REVIT_SANDBOX_ENV } };
}

/** What the user and the agent are told when the Revit add-in does not know a command: seen 2026-11-30 after an update made while Revit was open (Revit keeps
 *  the add-in it loaded at start, so every command added since answers "Method not found" until Revit restarts). The Revit MCP server words it the same way
 *  for the agent's own calls (revit-mcp server/src/utils/SocketClient.ts addinTooOld). */
export const ADDIN_TOO_OLD =
	"Revit spraudnis ir vecāks par lietotni: Revit bija atvērts, kad lietotne un tās Revit spraudnis tika atjaunināti, un Revit tur veco spraudni līdz restartam. Lūdz lietotāju saglabāt darbu un restartēt Revit, tad atkārto. Neapej to ar citiem rīkiem vai kodu.";

/** The add-in's "Method not found" (its JSON-RPC -32601, or the server's rewording of it) in a reply: the line above with the command named, else null. */
export function addinTooOld(text: string): string | null {
	const m = /Revit add-in is older than this tool[^"]*"([^"]+)"|Method '([^']+)' not found|Method not found: '([^']+)'|未找到方法: '([^']+)'/.exec(text);
	if (!m) return null;
	const command = m[1] ?? m[2] ?? m[3] ?? m[4];
	return `${ADDIN_TOO_OLD} (Spraudnis nezina komandu «${command}».)`;
}

export class RevitClient implements RevitCaller {
	private client: Promise<Client> | null = null;
	/** Run before every call: it puts this connection on the right Revit session (target.ts). Null: calls go as they are. */
	pick: SessionPicker | null = null;
	private queue: Promise<unknown> = Promise.resolve();
	private directCaller: RevitCaller = {
		call: (tool, args = {}) => {
			if (tool === "select_revit_instance") clearSelectedSession(this.directCaller);
			return this.send(tool, args);
		},
	};

	constructor(
		private launch: () => RevitLaunch | null,
		private electronNode: string,
		private timeoutMs = 120_000,
		/** more environment for the server process (2.27.0: the project's REVIT_MCP_WORK_DIR / REVIT_MCP_FAMILIES_DIR, revision.ts revitWorkEnv) */
		private extraEnv: () => Record<string, string> = () => ({}),
	) {}

	configured(): boolean {
		return this.launch() !== null;
	}

	/** the server this client starts, for Iestatījumi to show (null = not found) */
	where(): RevitLaunch | null {
		return this.launch();
	}

	private connect(): Promise<Client> {
		const l = this.launch();
		if (!l) return Promise.reject(new Error("nav konfigurēts: Revit MCP serveris nav atrasts"));
		return (this.client ??= (async () => {
			const spec = launchSpec(l, this.electronNode);
			const transport = new StdioClientTransport({ command: spec.command, args: spec.args, env: { ...(process.env as Record<string, string>), ...spec.env, ...this.extraEnv() }, stderr: "pipe" });
			const c = new Client({ name: "projektesana", version: "2.0.0" });
			transport.onclose = () => {
				this.client = null;
				clearSelectedSession(this.directCaller);
			};
			await c.connect(transport);
			return c;
		})().catch((e) => {
			this.client = null;
			clearSelectedSession(this.directCaller);
			throw e;
		}));
	}

	async call(tool: string, args: Record<string, unknown> = {}): Promise<string> {
		if (tool === "list_revit_instances") return this.send(tool, args);
		// a selection asked for by name goes through the queue too, so it cannot move the session under a running call
		return this.session((r) => r.call(tool, args), SESSION_TOOLS.has(tool) ? null : this.pick);
	}

	/** Runs `fn` against one Revit session: `pick` selects it first, and no other call of this client can move it until `fn` ends. `fn` talks to Revit only through the caller it is given
	 *  (a call on the client itself would wait for `fn` to end). */
	session<T>(fn: (r: RevitCaller) => Promise<T>, pick: SessionPicker | null = this.pick): Promise<T> {
		const run = async () => {
			if (pick) await pick(this.directCaller);
			return fn(this.directCaller);
		};
		const next = this.queue.then(run, run);
		this.queue = next.catch(() => undefined);
		return next;
	}

	private async send(tool: string, args: Record<string, unknown>): Promise<string> {
		const c = await this.connect();
		const res = (await c.callTool({ name: tool, arguments: args }, undefined, { timeout: this.timeoutMs })) as { content?: { type: string; text?: string }[]; isError?: boolean };
		const text = (res.content ?? []).map((x) => (x.type === "text" ? (x.text ?? "") : "")).join("\n");
		const old = addinTooOld(text);
		if (old) throw new Error(old);
		if (res.isError) throw new Error(text || `Revit rīks ${tool} atgrieza kļūdu.`);
		return text;
	}

	async close(): Promise<void> {
		const c = this.client;
		this.client = null;
		clearSelectedSession(this.directCaller);
		if (c) await (await c).close().catch(() => undefined);
	}
}

/**
 * Pool of `RevitClient` connections keyed by target Revit PID (`pid:<N>`, or `"default"` when unknown).
 * Prevents a slow operation on one Revit (e.g. `captureRevision` / IFC export) from blocking `revitWork` or UI reads on another Revit.
 */
export class RevitClientPool implements RevitCaller {
	private clients = new Map<string, RevitClient>();
	pick: SessionPicker | null = null;

	constructor(
		private launch: () => RevitLaunch | null,
		private electronNode: string,
		private timeoutMs = 120_000,
		private extraEnv: () => Record<string, string> = () => ({}),
	) {}

	configured(): boolean {
		return this.launch() !== null;
	}

	where(): RevitLaunch | null {
		return this.launch();
	}

	forPid(pid: number | null | undefined): RevitClient {
		const key = typeof pid === "number" && Number.isFinite(pid) ? `pid:${pid}` : "default";
		let c = this.clients.get(key);
		if (!c) {
			c = new RevitClient(this.launch, this.electronNode, this.timeoutMs, this.extraEnv);
			this.clients.set(key, c);
		}
		return c;
	}

	async call(tool: string, args: Record<string, unknown> = {}): Promise<string> {
		if (tool === "list_revit_instances") return this.forPid(null).call(tool, args);
		if (SESSION_TOOLS.has(tool)) {
			const pid = tool === "select_revit_instance" && typeof args.pid === "number" ? args.pid : null;
			return this.forPid(pid).call(tool, args);
		}
		return this.session((r) => r.call(tool, args), this.pick);
	}

	session<T>(fn: (r: RevitCaller) => Promise<T>, pick: SessionPicker | null = this.pick, hintPid?: number | null): Promise<T> {
		const pid = hintPid ?? resolvePickedPidLocally(pick, readLocalRevitInstances);
		return this.forPid(pid).session(fn, pick);
	}

	async close(): Promise<void> {
		const list = [...this.clients.values()];
		this.clients.clear();
		await Promise.all(list.map((c) => c.close().catch(() => undefined)));
	}
}
