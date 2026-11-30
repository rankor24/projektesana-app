// 29.1 No run may die on a tool name (2.23.1). Seen 2026-11-30 in 2.23.0: every agent run failed with "Two tool servers offer the same tool: get_schedule" — the Revit table
// listed the Revit MCP's get_schedule, and the app's own tools server has a get_schedule (the project's Grafiks). Now: no name is shared between the app's tools, the Revit
// tools an agent is offered and the main process's own tools; every name a role list gives exists; every app tool's schema converts; and if a clash ever slips through,
// the run keeps the first tool and goes on (connectMcpServers, uniqueTools), naming the one left out.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { allTools } from "../src/agent/tools/defs.ts";
import { REVIT_LEVELS } from "../src/agent/tools/revit-levels.ts";
import { MAIN_TOOLS } from "../src/agent/subagents.ts";
import { connectMcpServers, uniqueTools } from "../src/agent/pi/mcp.ts";
import { FLEET_ADDITIONS, FLEET_DEFAULTS } from "../src/shared/fleet-defaults.ts";
import { tmp } from "./helpers.ts";

const app = allTools().map((t) => t.name);
const revit = Object.keys(REVIT_LEVELS).filter((n) => REVIT_LEVELS[n] !== "never");
const main = [...MAIN_TOOLS];
const both = (a: readonly string[], b: readonly string[]) => a.filter((n) => b.includes(n));

test("no tool name twice: within the app's tools, and between the app's, the offered Revit tools and the main process's own", () => {
	assert.deepEqual(app.filter((n, i) => app.indexOf(n) !== i), [], "the app's tools server");
	assert.deepEqual(both(app, revit), [], "app tools vs Revit tools (2.23.0: get_schedule)");
	assert.deepEqual(both(app, main), [], "app tools vs main-process tools");
	assert.deepEqual(both(revit, main), [], "Revit tools vs main-process tools");
});

test("every tool a role list or a one-time addition names exists; every app tool's input converts to a JSON schema", () => {
	const known = new Set([...app, ...Object.keys(REVIT_LEVELS), ...main]);
	for (const [id, d] of Object.entries(FLEET_DEFAULTS)) for (const t of d.tools) assert.ok(known.has(t), `${id}: ${t}`);
	for (const a of FLEET_ADDITIONS) for (const [id, list] of Object.entries(a.tools)) for (const t of list) assert.ok(known.has(t), `${a.marker} ${id}: ${t}`);
	for (const t of allTools()) assert.doesNotThrow(() => z.toJSONSchema(z.object(t.input)), t.name);
});

const serverJs = join(import.meta.dirname, "..", "resources", "revit-mcp", "node-server", "build", "index.js");
test("the bundled Revit MCP: every name it serves that the app also has is one the agents are never offered", { skip: existsSync(serverJs) ? false : "resources/revit-mcp is not there" }, async () => {
	const client = new Client({ name: "test", version: "1" });
	await client.connect(new StdioClientTransport({ command: process.execPath, args: [serverJs], env: { ...(process.env as Record<string, string>), REVIT_MCP_REGISTRY_DIR: join(tmp("names-"), "registry") }, stderr: "pipe" }));
	try {
		const served = (await client.listTools()).tools.map((t) => t.name);
		for (const n of both(served, [...app, ...main])) assert.ok(!revit.includes(n), `${n} is served by Revit and by the app: it must stay out of REVIT_LEVELS`);
	} finally {
		await client.close();
	}
});

const FAKE = join(import.meta.dirname, "fixtures", "fake-mcp-server.mjs");
test("a name offered twice never stops a run: the first server's tool is kept, the later one is named in missing", async () => {
	const spec = { command: process.execPath, args: [FAKE], env: {} };
	const mcp = await connectMcpServers({ first: { ...spec, allow: ["lookup", "whoami"] }, second: { ...spec, allow: ["lookup"] } }, {});
	try {
		assert.deepEqual(mcp.tools.map((t) => t.name).sort(), ["lookup", "whoami"]);
		assert.ok(mcp.missing.some((m) => m.startsWith("second:lookup")), mcp.missing.join(", "));
	} finally {
		await mcp.close();
	}
	const dropped: string[] = [];
	assert.deepEqual(uniqueTools([{ name: "a" }, { name: "b" }, { name: "a" }], (t) => t.name, (t) => dropped.push(t.name)).map((t) => t.name), ["a", "b"]);
	assert.deepEqual(dropped, ["a"]);
});
