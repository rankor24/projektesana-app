// 25.3 A Revit that is still loading. Seen 2026-11-30: the agent opened the working copy, Revit took about six minutes to load, the agent asked list_revit_instances three times
// in 15 s, read "Revit may be closed, its MCP switch off" and told the user to click "MCP ON", although the add-in starts listening by itself when loading ends.
// Against the REAL Revit MCP server the app ships (resources/revit-mcp) and an invented registry in a temp folder; a live node process stands in for Revit. No Revit is touched:
// with the registry in a sandbox the server neither scans the PC's Revit processes nor probes the legacy port.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { REVIT_RULES } from "../src/agent/tools/revit.ts";
import { RevitClient } from "../src/revit/client.ts";
import { noSessionMessage, parseInstances } from "../src/revit/commands.ts";
import { tmp } from "./helpers.ts";

const serverJs = join(import.meta.dirname, "..", "resources", "revit-mcp", "node-server", "build", "index.js");
const skip = existsSync(serverJs) ? false : "resources/revit-mcp is not there (npm run dist copies it)";
const launch = { serverJs, node: null };
const registry = join(tmp("revit-loading-"), "registry");
const send = { code: "return 1;", parameters: [], transactionMode: "none" };

let revit: ChildProcess;
let pid: number;
const entry = () => join(registry, `${pid}.json`);
const since = new Date().toISOString();
const write = (o: Record<string, unknown>) => {
	mkdirSync(registry, { recursive: true });
	writeFileSync(entry(), JSON.stringify({ schema: 1, pid, revitVersion: "2026", startedAt: since, updatedAt: new Date().toISOString(), ...o }), "utf8");
};
const starting = () => write({ state: "starting" });
const listening = (port: number) =>
	write({ state: "listening", host: "127.0.0.1", port, activeDocument: { title: "XY_AR_WORK", path: "C:\\x\\XY_AR_WORK.rvt" }, activeView: "1", documents: [{ title: "XY_AR_WORK", path: "C:\\x\\XY_AR_WORK.rvt", isFamily: false }] });
const freePort = () =>
	new Promise<number>((resolve) => {
		const s = createServer().listen(0, "127.0.0.1", () => {
			const port = (s.address() as { port: number }).port;
			s.close(() => resolve(port));
		});
	});

before(() => {
	process.env.REVIT_MCP_REGISTRY_DIR = registry;
	process.env.REVIT_MCP_START_WAIT_MS = "1500";
	process.env.REVIT_MCP_POLL_MS = "200";
	revit = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
	pid = revit.pid!;
});
after(() => {
	revit.kill();
	for (const k of ["REVIT_MCP_REGISTRY_DIR", "REVIT_MCP_START_WAIT_MS", "REVIT_MCP_POLL_MS"]) delete process.env[k];
});

async function withClient(fn: (c: RevitClient) => Promise<void>) {
	const c = new RevitClient(() => launch, process.execPath);
	try {
		await fn(c);
	} finally {
		await c.close();
	}
}

test("25.3 a call while Revit loads says 'still loading, wait', never 'MCP switch off' or a button", { skip }, async () => {
	starting();
	await withClient(async (c) => {
		const t0 = Date.now();
		const text = await c.call("send_code_to_revit", send).catch((e: Error) => e.message);
		assert.ok(Date.now() - t0 >= 1400, "the call waited for the loading Revit first");
		assert.match(text, /still loading/);
		assert.match(text, /nobody has to click anything/);
		assert.doesNotMatch(text, /MCP switch off|MCP ON|Revit MCP Switch/);
		const listed = parseInstances(await c.call("list_revit_instances", {}));
		assert.equal(listed.instances.length, 0);
		assert.deepEqual(listed.pending.map((p) => [p.pid, p.state]), [[pid, "loading"]]);
		assert.match(noSessionMessage(listed.pending), /ielādējas.*nekas nav jāspiež/);
	});
});

test("25.3 list_revit_instances waitSeconds returns as soon as the loading Revit listens (and for the model asked for)", { skip }, async () => {
	starting();
	const port = await freePort();
	const flip = setTimeout(() => listening(port), 700);
	await withClient(async (c) => {
		const t0 = Date.now();
		const listed = parseInstances(await c.call("list_revit_instances", { waitSeconds: 30, model: "XY_AR_WORK" }));
		clearTimeout(flip);
		assert.ok(Date.now() - t0 < 10_000, "it did not wait the whole 30 s");
		assert.deepEqual(listed.instances.map((i) => [i.pid, i.document]), [[pid, "XY_AR_WORK"]]);
		assert.equal(listed.pending.length, 0);
	});
});

test("25.3 only a Revit whose MCP the user switched off sends the user to the switch", { skip }, async () => {
	write({ state: "off", reason: "switched off on the ribbon (Revit MCP Switch)" });
	await withClient(async (c) => {
		const t0 = Date.now();
		const text = await c.call("send_code_to_revit", send).catch((e: Error) => e.message);
		assert.ok(Date.now() - t0 < 1400, "nothing to wait for");
		assert.match(text, /MCP is off/);
		const listed = parseInstances(await c.call("list_revit_instances", { waitSeconds: 30 }));
		assert.ok(Date.now() - t0 < 10_000, "a switched-off Revit is not waited for");
		assert.deepEqual(listed.pending.map((p) => [p.pid, p.state]), [[pid, "off"]]);
		assert.match(noSessionMessage(listed.pending), /izslēgts/);
	});
});

test("25.3 no Revit at all: open the model, it connects by itself", { skip }, async () => {
	rmSync(entry(), { force: true });
	await withClient(async (c) => {
		const text = await c.call("send_code_to_revit", send).catch((e: Error) => e.message);
		assert.match(text, /No Revit is running/);
		assert.match(text, /starts listening by itself/);
		assert.match(noSessionMessage(parseInstances(await c.call("list_revit_instances", {})).pending), /Neviens Revit nav palaists/);
	});
});

test("25.3 the agent's Revit rules: never ask for MCP ON, open the file and wait", () => {
	assert.match(REVIT_RULES, /Nekad neprasi lietotājam ieslēgt «MCP ON»/);
	assert.match(REVIT_RULES, /files\.open/);
	assert.match(REVIT_RULES, /waitSeconds: 240/);
});
