// Compiles every C# snippet the app sends to Revit (send_code_to_revit) the way the Revit MCP add-in does, against the installed Revit API.
// Needs the .NET 8 SDK and Revit 2026 on this PC (not part of `npm test`). Run: npm run check:revit-snippets
// Why: a snippet that does not compile fails in Revit for every input, and nothing else catches it before an agent calls the tool
// (2.22.0: a `\"` in a template literal reached C# as a bare `"` in revit_set_view_settings and revit_set_parameter).
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CREATE_SNIPPETS } from "../src/agent/tools/revit-commands.js";
import { EDIT_SNIPPETS } from "../src/agent/tools/revit-edit.js";
import { MODEL_SNIPPETS } from "../src/agent/tools/revit-model.js";
import { SNIPPETS } from "../src/revit/commands.js";
import { EXPORT_SNIPPETS, wrap } from "../src/revit/exports.js";
import { OWNERSHIP_SNIPPET } from "../src/revit/open-model.js";

const groups: Record<string, Record<string, string>> = { CREATE_SNIPPETS, EDIT_SNIPPETS, MODEL_SNIPPETS, SNIPPETS, EXPORT_SNIPPETS, OPEN_MODEL: { ownership: OWNERSHIP_SNIPPET } };
const list = Object.entries(groups).flatMap(([g, m]) => Object.entries(m).map(([k, code]) => ({ name: `${g}.${k}`, code: wrap(code, 20) })));
const dir = mkdtempSync(join(tmpdir(), "pj-snippets-"));
const file = join(dir, "snippets.json");
writeFileSync(file, JSON.stringify(list));
const project = join(dirname(fileURLToPath(import.meta.url)), "revit-snippet-check");
try {
	execFileSync("dotnet", ["run", "--project", project, "--", file, ...process.argv.slice(2)], { stdio: "inherit" });
} catch {
	process.exit(1);
}
