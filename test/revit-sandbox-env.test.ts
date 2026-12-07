// The app's agents keep the add-in's code sandbox: every Revit MCP server the app starts gets REVIT_MCP_SANDBOX=1. Since 2026-12-07 the server runs
// send_code_to_revit with the full Revit API when that is not set (Claude Code / Codex on the standard install), so the app must always set it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { REVIT_SANDBOX_ENV, launchSpec } from "../src/revit/client.ts";

test("launchSpec sets REVIT_MCP_SANDBOX with the server's own node", () => {
	const s = launchSpec({ serverJs: "C:/x/node-server/build/index.js", node: "C:/x/node-runtime/node.exe", source: "iekļauts" }, "electron.exe");
	assert.equal(s.env.REVIT_MCP_SANDBOX, "1");
	assert.deepEqual(REVIT_SANDBOX_ENV, { REVIT_MCP_SANDBOX: "1" });
});

test("launchSpec sets REVIT_MCP_SANDBOX when Electron runs the server", () => {
	const s = launchSpec({ serverJs: "C:/x/node-server/build/index.js", node: null, source: "automātiski" }, "electron.exe");
	assert.equal(s.env.REVIT_MCP_SANDBOX, "1");
	assert.equal(s.env.ELECTRON_RUN_AS_NODE, "1");
});
