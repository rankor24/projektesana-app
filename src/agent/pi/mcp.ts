// Connects to a stdio MCP server through pi-mcp and turns each of its tools into a pi AgentTool.
//
// Borrowed from BIM Crew apps/server/src/runtime/mcp.ts (McpClient + StdioTransport, listTools, callTool) and
// tools/mcp-tools.ts (toLlmContent for results). BIM Crew hides ~60 tools behind a search tool; here the server
// has nine, so each one is a tool of its own and the model sees exact names and argument schemas.
import type { AgentTool } from "@earendil-works/pi-agent-core";
import type { TSchema } from "typebox";
import { McpClient, StdioTransport, StreamableHttpTransport, toLlmContent } from "@earendil-works/pi-mcp";
import type { RevitCaller } from "../../revit/client.js";
import { clearSelectedSession, SESSION_TOOLS, type SessionPicker } from "../../revit/target.js";

/** How to start the server: command, arguments and extra environment, as the app's `McpLaunch` describes it. */
export interface McpLaunchSpec {
	command: string;
	args: string[];
	env: Record<string, string>;
	cwd?: string;
	/** An agent's own server that is reached by address (agent-mcp.ts): `command` is then "" and is not started; `headers` go with every request. */
	url?: string;
	headers?: Record<string, string>;
	/** The tools reach the model as `<prefix>__<tool>` (agent-mcp.ts `mcpToolName`), so two servers, or a server and the app, cannot offer the same name. The server is still called by the tool's own name. */
	prefix?: string;
	/** An agent's own server that does not start must not stop the agent's run: it is left out and named in `missing` (the app's own and Revit's stay required). */
	optional?: boolean;
	/** Revit's server only: run before each of its tools (but not before the ones that list or select sessions), it puts this connection on the right Revit session (revit/target.ts). */
	pick?: SessionPicker;
	/** Optional post-call hook: can append app notices (e.g. Revit rollback warnings) and force `isError: true` when a transaction rolled back. */
	afterResult?: (toolName: string, isError: boolean) => Promise<{ notices?: string[]; forceError?: boolean } | null> | { notices?: string[]; forceError?: boolean } | null;
}

/** The name the model sees for a tool of a prefixed server: letters, digits, "_" and "-" only and at most 64 characters, as the providers require. */
export const prefixedToolName = (prefix: string, tool: string): string => `${prefix}__${tool}`.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64);

export interface McpToolsOptions {
	/** Only these tools are offered to the model. Everything else the server lists is ignored. */
	allow?: readonly string[];
	/** Name shown to the server as this client. */
	clientName?: string;
	/** One tool call may take this long (documents are slow to read). */
	callTimeoutMs?: number;
	/** Tool results over this many characters are cut, with a note, so one document cannot fill the context. */
	maxResultChars?: number;
}

export interface McpTools {
	tools: AgentTool<TSchema>[];
	/** Tools in `allow` that the server did not list. */
	missing: string[];
	close(): Promise<void>;
}

const DEFAULT_CALL_TIMEOUT_MS = 300_000;

/** The server's JSON Schema as pi wants it: pi validates plain JSON Schema, but `$schema` is noise for providers.
 *  For `send_code_to_revit`, expose an optional `intent` summary field so models can describe C# snippets in plain text; `execute` strips it before calling the external server. */
function parametersOf(inputSchema: Record<string, unknown>, toolName?: string): TSchema {
	const { $schema: _drop, ...rest } = inputSchema;
	const base = Object.keys(rest).length ? rest : { type: "object", properties: {} };
	if (toolName === "send_code_to_revit") {
		const props = (base.properties && typeof base.properties === "object" ? base.properties : {}) as Record<string, unknown>;
		if (!("intent" in props)) {
			return {
				...base,
				properties: {
					...props,
					intent: { type: "string", maxLength: 200, description: "Optional short plain-text summary of what this Revit code does, shown in the UI." },
				},
			} as unknown as TSchema;
		}
	}
	return base as unknown as TSchema;
}

/**
 * Several servers in one run (this app: Revit MCP + projektesana-tools). Each keeps its own allow-list.
 * A tool name offered by two servers: the first server's tool is kept (the app's own server comes first) and the later one is left out and named in `missing`.
 * Until 2.23.0 a clash refused the whole run, so one table entry stopped every agent ("Two tool servers offer the same tool: get_schedule", 2026-11-30).
 */
/** The mark on a `missing` entry that was left out as a repeated name (not a tool the server lacks): the runs never stop on it. */
export const DUPLICATE_NOTE = " (cits serveris jau dod šo rīku)";

/** The list with each name once: the first wins, every later one is passed to `drop`. A run never stops on a repeated name (tool servers, extra tools). */
export function uniqueTools<T>(list: readonly T[], nameOf: (x: T) => string, drop: (x: T) => void = () => undefined): T[] {
	const seen = new Set<string>();
	return list.filter((x) => {
		const n = nameOf(x);
		if (seen.has(n)) {
			drop(x);
			return false;
		}
		seen.add(n);
		return true;
	});
}

export async function connectMcpServers(servers: Record<string, McpLaunchSpec & { allow: readonly string[] }>, opts: Omit<McpToolsOptions, "allow"> = {}): Promise<McpTools> {
	const opened: McpTools[] = [];
	const closeAll = async () => void (await Promise.all(opened.map((o) => o.close().catch(() => undefined))));
	try {
		for (const [name, s] of Object.entries(servers)) {
			try {
				const t = await connectMcpTools(s, { ...opts, allow: s.allow, clientName: opts.clientName ?? name });
				opened.push({ ...t, missing: t.missing.map((m) => `${name}:${m}`) });
			} catch (e) {
				if (!s.optional) throw e;
				opened.push({ tools: [], missing: [`${name}:${(e as Error).message}`], close: async () => undefined });
			}
		}
		const names = Object.keys(servers);
		const dropped: string[] = [];
		const tools = uniqueTools(opened.flatMap((o, i) => o.tools.map((t) => ({ t, server: names[i] ?? "?" }))), (x) => x.t.name, (x) => dropped.push(`${x.server}:${x.t.name}${DUPLICATE_NOTE}`)).map((x) => x.t);
		if (dropped.length) console.warn(`[mcp] tool name offered twice, later one left out: ${dropped.join(", ")}`);
		return { tools, missing: [...opened.flatMap((o) => o.missing), ...dropped], close: closeAll };
	} catch (e) {
		await closeAll();
		throw e;
	}
}

export async function connectMcpTools(spec: McpLaunchSpec, opts: McpToolsOptions = {}): Promise<McpTools> {
	const client = new McpClient({ name: opts.clientName ?? "agent-pi", version: "1.0.0", requestTimeoutMs: opts.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS });
	await client.connect(spec.url ? new StreamableHttpTransport({ url: spec.url, ...(spec.headers ? { headers: spec.headers } : {}) }) : new StdioTransport({ command: spec.command, args: spec.args, cwd: spec.cwd, env: spec.env, stderr: "pipe" }));
	const timeoutMs = opts.callTimeoutMs ?? DEFAULT_CALL_TIMEOUT_MS;
	const maxChars = opts.maxResultChars;
	try {
		const listed = await client.listTools();
		const allow = opts.allow ? new Set(opts.allow) : null;
		const offered = listed.filter((t) => !allow || allow.has(t.name));
		// with a session to pick, the calls of this connection run one at a time: nothing moves the session between its selection and the tool
		let queue: Promise<unknown> = Promise.resolve();
		const direct: RevitCaller = {
			call: async (tool, args = {}) => {
				const r = await client.callTool(tool, args, { timeoutMs });
				const text = toLlmContent(r).map((c) => (c.type === "text" ? c.text : "")).join("\n");
				if (r.isError === true) throw new Error(text || tool);
				return text;
			},
		};
		// a server without sessions to list (an older one) has nothing to pick
		const pick = listed.some((t) => t.name === "list_revit_instances") ? spec.pick : undefined;
		const onSession = <T>(tool: string, call: () => Promise<T>): Promise<T> => {
			if (!pick) return call();
			const run = async () => {
				if (tool === "select_revit_instance") clearSelectedSession(direct);
				if (!SESSION_TOOLS.has(tool)) await pick(direct);
				return call();
			};
			const next = queue.then(run, run);
			queue = next.catch(() => undefined);
			return next;
		};
		const tools: AgentTool<TSchema>[] = offered.map((t) => ({
			name: spec.prefix ? prefixedToolName(spec.prefix, t.name) : t.name,
			label: t.title ?? t.name,
			description: t.description ?? t.name,
			parameters: parametersOf(t.inputSchema, t.name),
			execute: async (_toolCallId, params, signal) => {
				let forwardParams = (params ?? {}) as Record<string, unknown>;
				if (t.name === "send_code_to_revit" && "intent" in forwardParams) {
					const { intent: _drop, ...rest } = forwardParams;
					forwardParams = rest;
				}
				const result = await onSession(t.name, () => client.callTool(t.name, forwardParams, { signal, timeoutMs }));
				let content = toLlmContent(result);
				if (maxChars !== undefined) {
					content = content.map((c) => (c.type === "text" && c.text.length > maxChars ? { type: "text" as const, text: `${c.text.slice(0, maxChars)}\n[… cut: ${c.text.length} characters in all]` } : c));
				}
				let isError = result.isError === true;
				if (spec.afterResult) {
					const extra = await spec.afterResult(t.name, isError);
					if (extra?.notices?.length) content = [...content, { type: "text" as const, text: extra.notices.join("\n\n") }];
					if (extra?.forceError) isError = true;
				}
				return {
					content: content.length ? content : [{ type: "text" as const, text: "(empty result)" }],
					details: { tool: t.name },
					isError,
				};
			},
		}));
		const have = new Set(offered.map((t) => t.name));
		return { tools, missing: allow ? [...allow].filter((n) => !have.has(n)) : [], close: () => client.close() };
	} catch (e) {
		await client.close().catch(() => undefined);
		throw e;
	}
}
