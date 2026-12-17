// The Solibri MCP server shipped inside the app (resources/solibri-mcp, copied at build time by scripts/sync-solibri-mcp.mjs; Vanderjohnny/solibri-mcp, MIT).
// It is an ordinary node stdio server, so an agent gets it as one of its own MCP servers (AgentMcpServer), started on the app's own Electron node
// (ELECTRON_RUN_AS_NODE=1, the way the Revit MCP is started, revit/client.ts launchSpec). Set once by main; nothing here starts a process.
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { AgentMcpServer } from "../shared/agent-types.js";

/** the name an agent's server gets: its tools reach the model as `solibri__<tool>` */
export const SOLIBRI_SERVER_NAME = "solibri";

let bundledDir: string | null = null;
export function setBundledSolibriDir(dir: string | null): void {
	bundledDir = dir;
}
export function bundledSolibriDir(): string | null {
	return bundledDir && existsSync(join(bundledDir, "dist", "index.js")) ? bundledDir : null;
}

/** The ready server entry for an agent, or null when this build has no Solibri MCP. `workspace` is the one folder the server may read and write (models, rulesets, BCF, reports). */
export function bundledSolibriServer(workspace: string, electronNode = process.execPath): AgentMcpServer | null {
	const dir = bundledSolibriDir();
	if (!dir) return null;
	return {
		name: SOLIBRI_SERVER_NAME,
		command: electronNode,
		args: [join(dir, "dist", "index.js")],
		env: { ELECTRON_RUN_AS_NODE: "1", SOLIBRI_WORKSPACE: workspace },
	};
}
