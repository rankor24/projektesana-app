// 35.0 Deferred toolsets and Revit gating: core tools stay small on turn 1, Revit tools/rules are omitted without Revit,
// Lead delegates heavy Revit editing to specialists, and pi / Claude / Antigravity activate deferred toolsets on demand.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { createAssistantMessageEventStream, Type, type AssistantMessage } from "@earendil-works/pi-ai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { standingFor } from "../src/agent/agents.ts";
import { startToolBridge } from "../src/agent/antigravity/bridge.ts";
import { createClaudeRun } from "../src/agent/claude/run.ts";
import { toolServer } from "../src/agent/claude/tools.ts";
import { estimateTextTokens } from "../src/agent/context.ts";
import { LockRegistry } from "../src/agent/locks.ts";
import { createPiRuntime, lookupPiModel, runPi } from "../src/agent/pi/index.ts";
import { ThreadRunner } from "../src/agent/thread-runner.ts";
import { allTools } from "../src/agent/tools/defs.ts";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { revitCommandTools } from "../src/agent/tools/revit-commands.ts";
import { revitEditTools } from "../src/agent/tools/revit-edit.ts";
import { revitFamilyTools } from "../src/agent/tools/revit-families.ts";
import { REVIT_LEVELS } from "../src/agent/tools/revit-levels.ts";
import { revitModelTools } from "../src/agent/tools/revit-model.ts";
import { CALL_TOOL_NAME, LOAD_TOOLS_NAME, REVIT_ALL_EDIT_TOOLS, REVIT_APP_TOOLS, TOOLSETS, deferredToolNames, planDeferredTools } from "../src/agent/toolsets.ts";
import { ThreadStore } from "../src/core/threads.ts";
import type { AgentSpec } from "../src/shared/agent-types.ts";
import { LEAD_ID } from "../src/shared/thread-types.ts";
import { DEFAULT_SETTINGS, type RunEvent } from "../src/shared/types.ts";
import { z } from "zod";
import { tmp } from "./helpers.ts";

// The Claude engine passes the parent environment through. A Claude Code shell sets ENABLE_TOOL_SEARCH; the installed app never does.
delete process.env.ENABLE_TOOL_SEARCH;

const mkTool = (name: string, out = `ok:${name}`): AgentTool<any> => ({
	name,
	label: name,
	description: `Tool ${name}.`,
	parameters: Type.Object({ x: Type.Optional(Type.String()) }),
	execute: async () => ({ content: [{ type: "text" as const, text: out }], details: {} }),
});

test("toolsets: REVIT_APP_TOOLS matches the 47 app-side Revit tools, groups are disjoint, and core lead declarations shrink sharply", () => {
	const actualRevitApp = [...revitCommandTools, ...revitModelTools, ...revitEditTools, ...revitFamilyTools].map((t) => t.name).sort();
	assert.deepEqual([...REVIT_APP_TOOLS].sort(), actualRevitApp);
	assert.equal(REVIT_APP_TOOLS.size, 47);

	const seen = new Map<string, string>();
	for (const g of TOOLSETS) {
		for (const n of g.tools) {
			assert.equal(seen.has(n), false, `tool ${n} in both ${seen.get(n)} and ${g.id}`);
			seen.set(n, g.id);
		}
	}

	const appNames = new Set(allTools().map((t) => t.name));
	assert.equal(appNames.has(LOAD_TOOLS_NAME), false);
	assert.equal(appNames.has(CALL_TOOL_NAME), false);
	assert.equal(Object.hasOwn(REVIT_LEVELS, LOAD_TOOLS_NAME), false);
	assert.equal(Object.hasOwn(REVIT_LEVELS, CALL_TOOL_NAME), false);

	const fullTok = estimateTextTokens(
		JSON.stringify(
			allTools().map((t) => {
				const { $schema: _d, ...p } = z.toJSONSchema(z.object(t.input));
				return { name: t.name, description: t.description, parameters: p };
			}),
		),
	);
	const deferredAll = new Set(TOOLSETS.flatMap((g) => [...g.tools]));
	const coreTok = estimateTextTokens(
		JSON.stringify(
			allTools()
				.filter((t) => !deferredAll.has(t.name))
				.map((t) => {
					const { $schema: _d, ...p } = z.toJSONSchema(z.object(t.input));
					return { name: t.name, description: t.description, parameters: p };
				}),
		),
	);
	assert.ok(fullTok > 28_000, `full app declarations ${fullTok}`);
	assert.ok(coreTok < 12_000, `core app declarations ${coreTok} should be well under 12,000`);
});

test("standingFor omits REVIT_RULES when revitTools is empty and includes it when non-empty", () => {
	const dir = tmp("st-rv-");
	const ar: AgentSpec = { id: "ar", name: "AR", description: "Arhitekts", prompt: "Modelē ēku.", tools: ["revit_list_views", "create_room"] };
	const leadOff = standingFor(null, { appDir: dir, userName: "B", specs: [ar], skills: [], knowledge: "", revitTools: new Set() });
	const leadOn = standingFor(null, { appDir: dir, userName: "B", specs: [ar], skills: [], knowledge: "", revitTools: new Set(["get_current_view_info"]) });
	assert.doesNotMatch(leadOff, /Revit noteikumi:/);
	assert.match(leadOn, /Revit noteikumi:/);

	const arOff = standingFor(ar, { appDir: dir, userName: "B", specs: [ar], skills: [], knowledge: "", revitTools: new Set() });
	const arOn = standingFor(ar, { appDir: dir, userName: "B", specs: [ar], skills: [], knowledge: "", revitTools: new Set(["create_room"]) });
	assert.doesNotMatch(arOff, /Revit noteikumi:/);
	assert.match(arOn, /Revit noteikumi:/);
});

test("pi: starts with core + load_tools only, activates deferred group + REVIT_RULES hint on demand, and calls deferred tool on turn 2", async () => {
	const rt = createPiRuntime({ path: join(tmp("pi-def-"), "pi.json"), apiKey: () => null });
	const model = lookupPiModel(rt, "anthropic", "claude-sonnet-5-5");
	const coreTool = mkTool("list_sources", "sources: S1");
	const docTool = mkTool("write_document", "wrote: doc.docx");
	const revitTool = mkTool("revit_list_views", "views: Floor 1");

	const activated: string[] = [];
	const plan = planDeferredTools({
		offered: new Set(["list_sources", "write_document", "revit_list_views"]),
		includeRevitRulesHint: true,
		revitConnected: true,
		mode: "load_tools",
		onActivate: (g) => activated.push(g),
	});
	assert.ok(plan.config);

	const turnTools: string[][] = [];
	const toolResultsText: string[] = [];
	let step = 0;

	const assistantMsg = (content: AssistantMessage["content"], stopReason: "toolUse" | "stop"): AssistantMessage =>
		({
			role: "assistant",
			content,
			api: "anthropic-messages",
			provider: "anthropic",
			model: model.id,
			usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
			stopReason,
			timestamp: Date.now(),
		}) as AssistantMessage;

	const fn = async (_m: unknown, context: { messages: { role: string; toolsAdded?: { name: string }[] }[] }) => {
		const stream = createAssistantMessageEventStream();
		const addedNow = context.messages.filter((m) => m.role === "system" && m.toolsAdded).flatMap((m) => m.toolsAdded!.map((t) => t.name));
		turnTools.push(addedNow);
		const callIdx = step++;
		queueMicrotask(() => {
			if (callIdx === 0) {
				const msg = assistantMsg([{ type: "toolCall", id: "c1", name: LOAD_TOOLS_NAME, arguments: { groups: ["docs", "revit_read"] } }], "toolUse");
				stream.push({ type: "start", partial: msg });
				stream.push({ type: "done", reason: "toolUse", message: msg });
			} else if (callIdx === 1) {
				const msg = assistantMsg([{ type: "toolCall", id: "c2", name: "write_document", arguments: { x: "hi" } }], "toolUse");
				stream.push({ type: "start", partial: msg });
				stream.push({ type: "done", reason: "toolUse", message: msg });
			} else {
				const msg = assistantMsg([{ type: "text", text: "gatavs" }], "stop");
				stream.push({ type: "start", partial: msg });
				stream.push({ type: "done", reason: "stop", message: msg });
			}
		});
		return stream;
	};

	const events: RunEvent[] = [];
	await runPi({
		runtime: rt,
		model,
		prompt: "Raksti dokumentu",
		mcp: {},
		extraTools: [coreTool, docTool, revitTool],
		deferred: plan.config,
		signal: new AbortController().signal,
		onEvent: (e) => {
			events.push(e);
			if (e.type === "tool_result") toolResultsText.push(e.output);
		},
		streamFn: fn as never,
	});

	assert.equal(events.some((e) => e.type === "error"), false, JSON.stringify(events.filter((e) => e.type === "error")));
	assert.deepEqual(turnTools[0]!.sort(), ["list_sources", "load_tools"], "turn 1 sees only core tools + load_tools");
	assert.ok(turnTools[1]!.includes("write_document") && turnTools[1]!.includes("revit_list_views"), "turn 2 receives activated tools via toolsAdded");
	assert.deepEqual(activated.sort(), ["docs", "revit_read"]);
	assert.match(toolResultsText[0]!, /Revit noteikumi:/, "load_tools delivers REVIT_RULES hint once");
	assert.match(toolResultsText[1]!, /wrote: doc\.docx/, "deferred tool executes natively on turn 2");
});

test("claude: marks deferred tools with alwaysLoad=false, enables ToolSearch when deferred, and leaves non-deferred behavior unchanged", async () => {
	const coreTool = mkTool("list_sources");
	const docTool = mkTool("write_document");
	const bridge = toolServer("app", [coreTool, docTool], () => "id1", new AbortController().signal, new Set(["write_document"]));
	const [cT, sT] = InMemoryTransport.createLinkedPair();
	await bridge.server.connect(sT);
	const client = new Client({ name: "t", version: "1" });
	await client.connect(cT);
	const listed = (await client.listTools()).tools;
	await client.close();

	const byName = new Map(listed.map((t) => [t.name, t]));
	assert.equal((byName.get("list_sources") as { _meta?: Record<string, unknown> })._meta?.["anthropic/alwaysLoad"], true);
	assert.equal((byName.get("write_document") as { _meta?: Record<string, unknown> })._meta?.["anthropic/alwaysLoad"], false);

	const rt = createPiRuntime({ path: join(tmp("cl-def-"), "pi.json"), apiKey: () => null });
	const model = lookupPiModel(rt, "anthropic", "claude-sonnet-5-5");
	const seen: { tools?: unknown; env?: Record<string, string | undefined>; toolSearchAllowed?: unknown } = {};
	const fn = ({ options }: { options: { tools: unknown; env: Record<string, string | undefined>; canUseTool: (n: string, i: Record<string, unknown>, o: { toolUseID: string; signal: AbortSignal }) => Promise<unknown> } }) =>
		(async function* () {
			seen.tools = options.tools;
			seen.env = options.env;
			seen.toolSearchAllowed = await options.canUseTool("ToolSearch", { query: "docs" }, { toolUseID: "u1", signal: new AbortController().signal });
			yield { type: "result", subtype: "success", is_error: false, result: "gatavs", session_id: "cs-def" };
		})();
	const run = createClaudeRun({ token: () => "x", configDir: tmp("cfg-def-"), cwd: tmp("cwd-def-"), clientApp: "test/0", query: fn as never });
	const plan = planDeferredTools({ offered: new Set(["list_sources", "write_document"]), mode: "tool_search" });
	await run({ runtime: rt, model, prompt: "Sveiki", mcp: {}, extraTools: [coreTool, docTool], deferred: plan.config, signal: new AbortController().signal, onEvent: () => undefined } as never);
	assert.deepEqual(seen.tools, ["ToolSearch"]);
	assert.equal(seen.env?.ENABLE_TOOL_SEARCH, undefined);
	assert.equal((seen.toolSearchAllowed as { behavior: string }).behavior, "allow");
});

test("antigravity: exposes core + load_tools + call_tool, and call_tool routes through beforeToolCall, afterToolCall, and events under the inner tool name", async () => {
	const coreTool = mkTool("list_sources");
	const docTool = mkTool("write_document", "wrote: ok");
	const events: RunEvent[] = [];
	const gated: string[] = [];
	const freed: string[] = [];
	const plan = planDeferredTools({ offered: new Set(["list_sources", "write_document"]), mode: "load_and_call" });

	const bridge = await startToolBridge({
		tools: [coreTool, docTool],
		deferred: plan.config,
		signal: new AbortController().signal,
		emit: (e) => events.push(e),
		beforeToolCall: async (ctx) => {
			gated.push(ctx.toolCall.name);
			return ctx.args && (ctx.args as { x?: string }).x === "deny" ? { block: true, reason: "aizliegts" } : undefined;
		},
		afterToolCall: async (ctx) => {
			freed.push((ctx as unknown as { toolCall: { id: string } }).toolCall.id);
			return undefined;
		},
	});

	const rpc = async (body: unknown) => {
		const res = await fetch(bridge.url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${bridge.token}` }, body: JSON.stringify(body) });
		return res.json() as Promise<{ result: { isError?: boolean; content?: { text: string }[]; tools?: { name: string }[] } }>;
	};

	try {
		const list = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
		assert.deepEqual(
			list.result.tools!.map((t) => t.name).sort(),
			["call_tool", "list_sources", "load_tools"],
		);
		const loaded = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "load_tools", arguments: { groups: ["docs"] } } });
		assert.match(loaded.result.content![0]!.text, /### write_document/);

		const ok = await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "call_tool", arguments: { name: "write_document", arguments: { x: "ok" } } } });
		assert.equal(ok.result.content![0]!.text, "wrote: ok");

		const blocked = await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "call_tool", arguments: { name: "write_document", arguments: { x: "deny" } } } });
		assert.equal(blocked.result.isError, true);
		assert.equal(blocked.result.content![0]!.text, "aizliegts");

		assert.deepEqual(gated, ["write_document", "write_document"], "gate sees real inner tool name write_document");
		assert.equal(freed.length, 2);
		assert.deepEqual(
			events.filter((e) => e.type === "tool").map((e) => (e as { name: string }).name),
			["write_document", "write_document"],
		);
	} finally {
		await bridge.close();
	}
});

test("ThreadRunner: omits Revit tools/rules when Revit is absent or offline, and keeps heavy Revit edit tools off the Lead when specialists handle Revit", async () => {
	const dir = tmp("tr-rv-");
	const store = new ThreadStore(join(dir, "th"));
	const rt = createPiRuntime({ path: join(dir, "pi.json"), apiKey: () => null });
	const ar: AgentSpec = { id: "ar", name: "Arhitekts", description: "Modelē", prompt: "Modelē ēku.", tools: ["revit_list_views", "create_room"], maxLevel: "confirm" };
	const leadThread = store.create({ projectId: null, agent: LEAD_ID, title: "T", startedBy: "user" });
	const arThread = store.create({ projectId: null, agent: "ar", title: "AR", startedBy: "user" });

	const makeRunner = (opts: { hasServer: boolean; live?: boolean; autoApprove?: boolean }) => {
		const captured: { allow: string[]; system: string; deferredGroups: string[]; hasRevitHint: boolean }[] = [];
		const runner = new ThreadRunner({
			runtime: async () => rt,
			settings: () => ({ ...DEFAULT_SETTINGS, autoApprove: opts.autoApprove === true }),
			toolsServer: () => ({ command: "node", args: [], env: {} }),
			revit: () => (opts.hasServer ? { command: "node", args: [], env: {}, tools: ["get_current_view_info", "create_room", "send_code_to_revit"], levels: REVIT_LEVELS } : null),
			...(opts.live !== undefined ? { revitLive: () => opts.live! } : {}),
			ctx: { projectsDir: dir, dataDir: dir, appDir: dir },
			agents: () => [ar],
			runsDir: join(dir, "runs"),
			chatDir: join(dir, "chat"),
			emit: () => undefined,
			threads: () => store,
			locks: new LockRegistry(),
			runAgent: async (o) => {
				const allow = Object.values(o.mcp).flatMap((m) => [...m.allow]);
				captured.push({
					allow,
					system: o.systemPrompt ?? "",
					deferredGroups: o.deferred?.groups.map((g) => g.id) ?? [],
					hasRevitHint: o.deferred?.groups.some((g) => Boolean(g.hint)) ?? false,
				});
				o.onEvent({ type: "done", text: "gatavs" });
			},
		});
		return { runner, captured };
	};

	// 1. No Revit server at all: 0 REVIT_APP_TOOLS and no REVIT_RULES for both Lead and AR
	const off = makeRunner({ hasServer: false });
	await off.runner.run({ runId: "r1", thread: leadThread, spec: null, text: "Sveiki", focus: [], files: { text: "", refs: [], images: [] }, signal: new AbortController().signal, emit: () => undefined, ask: async () => true });
	await off.runner.run({ runId: "r2", thread: arThread, spec: ar, text: "Sveiki", focus: [], files: { text: "", refs: [], images: [] }, signal: new AbortController().signal, emit: () => undefined, ask: async () => true });
	for (const c of off.captured) {
		assert.equal(c.allow.some((n) => REVIT_APP_TOOLS.has(n)), false, "no app-side Revit tools without Revit");
		assert.doesNotMatch(c.system, /Revit noteikumi:/, "no REVIT_RULES without Revit");
	}

	// 2. Revit server configured, no live Revit session, AR handles Revit: Lead drops REVIT_ALL_EDIT_TOOLS, omits REVIT_RULES at turn 1, and carries revit_read hint on demand
	const standby = makeRunner({ hasServer: true, live: false, autoApprove: false });
	await standby.runner.run({ runId: "r3", thread: leadThread, spec: null, text: "Sveiki", focus: [], files: { text: "", refs: [], images: [] }, signal: new AbortController().signal, emit: () => undefined, ask: async () => true });
	const leadView = standby.captured[0]!;
	assert.equal(leadView.allow.some((n) => REVIT_ALL_EDIT_TOOLS.has(n)), false, "Lead delegates heavy Revit modelling to specialists");
	assert.ok(leadView.allow.includes("revit_list_views") && leadView.allow.includes("get_current_view_info"), "Lead keeps read-only Revit tools deferred");
	assert.doesNotMatch(leadView.system, /Revit noteikumi:/, "turn 1 omits REVIT_RULES while Revit is not live");
	assert.match(leadView.system, /modelēšanas darbus deleģē viņiem/);
	assert.ok(leadView.deferredGroups.includes("revit_read") && !leadView.deferredGroups.includes("revit_edit"));
	assert.equal(leadView.hasRevitHint, true);

	// 3. Auto mode ON: Lead retains revit_edit (deferred)
	const autoOn = makeRunner({ hasServer: true, live: true, autoApprove: true });
	await autoOn.runner.run({ runId: "r4", thread: leadThread, spec: null, text: "Sveiki", focus: [], files: { text: "", refs: [], images: [] }, signal: new AbortController().signal, emit: () => undefined, ask: async () => true });
	assert.ok(autoOn.captured[0]!.allow.includes("revit_create_stairs") && autoOn.captured[0]!.allow.includes("create_room"));
	assert.ok(autoOn.captured[0]!.deferredGroups.includes("revit_edit"));
});
