// Copies the Revit MCP payload (node-server, node-runtime, addins/<year>) from a built Revit MCP bundle into resources/revit-mcp/,
// so the app ships its own server and add-in. The copy is build output and git-ignored; the bundle is never changed.
//   REVIT_MCP_BUNDLE=<folder with payload\> node scripts/sync-revit-mcp.mjs [--strict]
// Where it looks: REVIT_MCP_BUNDLE, else the one bundle the sibling repo builds, ..\revit-mcp\packaging\out\Revit-MCP-Bundle
// (D:\Code\BIM\revit-mcp\packaging\Build-Bundle.ps1 replaces it on every build; nothing in Downloads). Not found = a warning and a
// build without it (Settings then says so); --strict stops the build instead.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(root, "resources", "revit-mcp");
const strict = process.argv.includes("--strict");
const stop = (msg) => {
	if (strict) {
		console.error(`revit-mcp: ${msg}`);
		process.exit(1);
	}
	console.warn(`revit-mcp: ${msg} — skipped; the app will say the Revit MCP server is not included`);
	process.exit(0);
};

const bundle = process.env.REVIT_MCP_BUNDLE || join(root, "..", "revit-mcp", "packaging", "out", "Revit-MCP-Bundle");
if (!existsSync(join(bundle, "payload", "node-server", "build", "index.js")))
	stop(`no built Revit MCP bundle at ${bundle}. Run revit-mcp\\packaging\\Build-Bundle.ps1, or set REVIT_MCP_BUNDLE to the folder that holds payload\\.`);

const payload = join(bundle, "payload");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const name of ["node-runtime", "node-server", "addins"]) {
	if (existsSync(join(payload, name))) cpSync(join(payload, name), join(out, name), { recursive: true });
}
// the licenses the bundle carries (Node, mcp-servers-for-revit)
if (existsSync(join(bundle, "licenses"))) cpSync(join(bundle, "licenses"), join(out, "licenses"), { recursive: true });
console.log(`revit-mcp: copied from ${bundle}`);
