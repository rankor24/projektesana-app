// 27.2 Auto mode = full power (the user, 2026-11-30: "AGENT MUST BE AS POWERFUL AS YOU ARE, ALL COMMANDS AND TOOLS"). With Auto mode on every agent is offered
// every tool, lanes too, and the Claude engine gets Claude Code's own tools, each through the app's gate. The hard refusals stay. Invented data only.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { autoFullText, builtinAsApp, CLAUDE_BUILTIN_DISALLOWED } from "../src/agent/auto-full.ts";
import { createClaudeRun } from "../src/agent/claude/run.ts";
import { createPiRuntime, lookupPiModel, type PiRunOptions } from "../src/agent/pi/index.ts";
import { fullOwnTools, ownTools, subagentTools, type LaneDeps } from "../src/agent/subagents.ts";
import { makeLevelOf, type Level } from "../src/agent/tools/levels.ts";
import { WriteLocks } from "../src/agent/locks.ts";
import { tmp } from "./helpers.ts";

const LEVELS: Record<string, Level> = { read_file: "read", write_file: "confirm", edit_file: "confirm", run_command: "confirm", write_note: "propose", run_check: "run", agent_configure: "confirm", create_level: "confirm" };
const levelOf = makeLevelOf(LEVELS, { say_hello: "never" });
const listed = Object.keys(LEVELS);
const revit = new Set(["create_level"]);
const spec = { id: "parbaude", name: "Pārbaudītājs", description: "", prompt: "p", tools: ["run_check"] } as never;

test("27.2 a specialist's own thread: outside Auto mode its short list; in Auto mode every tool, Revit included", () => {
	const narrow = ownTools(listed, levelOf, revit, spec);
	assert.equal(narrow.includes("run_command"), false);
	const full = fullOwnTools(listed, levelOf, revit, spec);
	for (const n of ["run_command", "write_file", "edit_file", "run_check", "create_level", "read_file"]) assert.ok(full.includes(n), n);
	assert.equal(fullOwnTools([...listed, "say_hello"], levelOf, revit, spec).includes("say_hello"), false, "never stays never");
});

test("27.2 Claude Code tools map onto the app tool with the same reach; reading tools are free", () => {
	assert.deepEqual(builtinAsApp("Bash", { command: "dir" }), { tool: "run_command", args: { command: "dir" } });
	assert.deepEqual(builtinAsApp("Write", { file_path: "C:\\a.md", content: "x" }), { tool: "write_file", args: { path: "C:\\a.md" } });
	assert.deepEqual(builtinAsApp("Edit", { file_path: "C:\\a.md" }), { tool: "edit_file", args: { path: "C:\\a.md" } });
	for (const n of ["Read", "Glob", "Grep", "WebSearch", "WebFetch", "TodoWrite", "Task"]) assert.equal(builtinAsApp(n, {}), null, n);
	assert.ok(CLAUDE_BUILTIN_DISALLOWED.includes("AskUserQuestion"));
	assert.match(autoFullText(true), /Bash/);
	assert.doesNotMatch(autoFullText(false), /Bash/);
});

function laneRig(full: boolean, answer: boolean | string = true) {
	const runs: PiRunOptions[] = [];
	const asked: string[][] = [];
	const results: unknown[] = [];
	const deps: LaneDeps = {
		run: async (o) => {
			runs.push(o);
			// the lane tries a confirm tool, as a model would
			const call = { type: "toolCall", id: "t1", name: "run_command", arguments: { command: "dir" } };
			results.push(await o.beforeToolCall?.({ toolCall: call, args: call.arguments, assistantMessage: { content: [call] } } as never));
			o.onEvent({ type: "done", text: "gatavs" } as never);
		},
		base: { runtime: null as never },
		mcpFor: (allowed) => ({ "projektesana-tools": { command: "x", args: [], allow: allowed } as never }),
		levelOf,
		listed,
		revitTools: revit,
		locks: new WriteLocks(),
		emit: () => undefined,
		maxParallel: () => 2,
		specs: () => [spec],
		...(full ? { full: true, ask: async (req) => (asked.push(req.batch.map((b) => b.tool)), answer) } : {}),
	};
	const [runSub, delegate] = subagentTools(deps);
	return { runs, asked, results, runSub, delegate };
}

test("27.2 lanes: outside Auto mode helpers read only; in Auto mode helpers and specialists get every tool but Revit, and their cards go to Auto mode", async () => {
	const off = laneRig(false);
	await off.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	assert.deepEqual([...off.runs[0]!.mcp["projektesana-tools"]!.allow], ["read_file"]);
	assert.equal(off.runs[0]!.builtins, undefined);

	const on = laneRig(true);
	await on.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	const allow = [...on.runs[0]!.mcp["projektesana-tools"]!.allow];
	for (const n of ["run_command", "write_file", "edit_file", "run_check"]) assert.ok(allow.includes(n), n);
	assert.equal(allow.includes("agent_configure"), false, "another agent's process tool stays its own");
	assert.equal(allow.includes("create_level"), false, "no Revit in a lane: the parent run holds the one connection");
	assert.equal(on.runs[0]!.builtins, true);
	assert.match(on.runs[0]!.systemPrompt ?? "", /every tool/);
	assert.deepEqual(on.asked, [["run_command"]], "the lane's card went to Auto mode's ask");
	assert.equal(on.results[0], undefined, "allowed");

	await on.delegate.execute("x", { jobs: [{ agent: "parbaude", task: "t" }] } as never, new AbortController().signal);
	assert.ok([...on.runs[1]!.mcp["projektesana-tools"]!.allow].includes("run_command"), "a delegated specialist is not held to its short list");

	const kept = laneRig(true, false);
	await kept.runSub.execute("x", { tasks: [{ task: "t" }] } as never, new AbortController().signal);
	assert.equal((kept.results[0] as { block: boolean }).block, true, "a card Auto mode leaves to the user, refused, is refused");
});

test("27.2 Claude engine: Claude Code's tools only in Auto mode; Bash goes through the gate as run_command, Read runs freely", async () => {
	const rt = createPiRuntime({ path: join(tmp("auto-cl-"), "pi.json"), apiKey: () => null });
	const model = lookupPiModel(rt, "anthropic", "claude-sonnet-5-5");
	const go = async (builtins: boolean) => {
		const seen: { tools?: unknown; disallowed?: unknown; env?: Record<string, string | undefined>; bash?: unknown; read?: unknown; office?: unknown } = {};
		const gated: { name: string; args: unknown }[] = [];
		const fn = ({ options }: { options: { tools: unknown; disallowedTools?: unknown; env: Record<string, string | undefined>; canUseTool: (n: string, i: Record<string, unknown>, o: { toolUseID: string; signal: AbortSignal }) => Promise<unknown> } }) =>
			(async function* () {
				seen.tools = options.tools;
				seen.disallowed = options.disallowedTools;
				seen.env = options.env;
				yield { type: "system", subtype: "init", session_id: "cs-1" };
				const sig = new AbortController().signal;
				seen.bash = await options.canUseTool("Bash", { command: "dir" }, { toolUseID: "u1", signal: sig });
				seen.read = await options.canUseTool("Read", { file_path: "C:\\x.txt" }, { toolUseID: "u2", signal: sig });
				seen.office = await options.canUseTool("Write", { file_path: "B:\\Projekts\\a.md", content: "x" }, { toolUseID: "u3", signal: sig });
				yield { type: "result", subtype: "success", is_error: false, result: "gatavs", session_id: "cs-1" };
			})();
		const run = createClaudeRun({ token: () => "x", configDir: tmp("cfg-"), cwd: tmp("cwd-"), clientApp: "test/0", query: fn as never });
		await run({
			runtime: rt, model, prompt: "Sveiki", mcp: {}, signal: new AbortController().signal, onEvent: () => undefined, builtins,
			beforeToolCall: async (ctx: { toolCall: { name: string; arguments: unknown } }) => {
				gated.push({ name: ctx.toolCall.name, args: ctx.toolCall.arguments });
				return String((ctx.toolCall.arguments as { path?: string }).path ?? "").startsWith("B:") ? { block: true, reason: "biroja mape" } : undefined;
			},
		} as never);
		return { seen, gated };
	};

	const off = await go(false);
	assert.deepEqual(off.seen.tools, []);
	assert.equal((off.seen.bash as { behavior: string }).behavior, "deny");
	assert.equal(off.gated.length, 0);

	const on = await go(true);
	assert.deepEqual(on.seen.tools, { type: "preset", preset: "claude_code" });
	assert.ok((on.seen.disallowed as string[]).includes("AskUserQuestion"));
	assert.equal(on.seen.env?.ENABLE_TOOL_SEARCH, "false", "the app's tools stay loaded up front");
	assert.equal((on.seen.bash as { behavior: string }).behavior, "allow");
	assert.equal((on.seen.read as { behavior: string }).behavior, "allow");
	assert.deepEqual((on.seen.office as { behavior: string; message: string }), { behavior: "deny", message: "biroja mape" }, "a hard refusal of the gate still holds");
	assert.deepEqual(on.gated, [{ name: "run_command", args: { command: "dir" } }, { name: "write_file", args: { path: "B:\\Projekts\\a.md" } }], "Read never reached the gate");
});
