// Copies the Solibri MCP server (Boris's checkout of Vanderjohnny/solibri-mcp, MIT, a node ESM stdio server) into resources/solibri-mcp/,
// so the app ships its own copy and an agent can use it without a separate install. The copy is build output and git-ignored; the checkout is never changed
// (the one exception: its own `npm run build` is run when dist\ is older than src\).
//   SOLIBRI_MCP_DIR=<checkout> node scripts/sync-solibri-mcp.mjs [--strict]
// Where it looks: SOLIBRI_MCP_DIR, else <home>\Code\solibri-mcp, else ..\solibri-mcp next to this repository. Not found = a warning and a build without it
// (the agent's MCP dialog then offers no Solibri button, Settings says so); --strict stops the build instead.
// What goes in: dist\index.js as ONE bundled file (esbuild folds the production dependencies into it: electron-builder never copies a node_modules folder
// into resources, so a loose dependency tree would not be there), package.json, LICENSE, config\, schemas\ and the tools\*.java helpers that dist\ names.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(root, "resources", "solibri-mcp");
const strict = process.argv.includes("--strict");
const stop = (msg) => {
	if (strict) {
		console.error(`solibri-mcp: ${msg}`);
		process.exit(1);
	}
	console.warn(`solibri-mcp: ${msg} — skipped; the app will say the Solibri MCP server is not included`);
	process.exit(0);
};

const candidates = [process.env.SOLIBRI_MCP_DIR, join(homedir(), "Code", "solibri-mcp"), join(root, "..", "solibri-mcp")].filter(Boolean);
const src = candidates.find((d) => existsSync(join(d, "package.json")) && existsSync(join(d, "src", "index.ts")));
if (!src) stop(`no Solibri MCP checkout found (looked in: ${candidates.join("; ")}). Set SOLIBRI_MCP_DIR to the folder that holds package.json and src\\.`);

// ---- dist\ must be at least as new as src\ -----------------------------------------------------------------------------------
const newest = (dir) => {
	let t = 0;
	for (const e of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, e.name);
		t = Math.max(t, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
	}
	return t;
};
const distIndex = join(src, "dist", "index.js");
if (!existsSync(distIndex) || statSync(distIndex).mtimeMs + 2000 < newest(join(src, "src"))) {
	console.log("solibri-mcp: dist is older than src, running its own build");
	const r = spawnSync("npm run build", { cwd: src, shell: true, stdio: "inherit" });
	if (r.status !== 0 || !existsSync(distIndex)) stop(`its build failed in ${src}`);
}

// ---- copy --------------------------------------------------------------------------------------------------------------------
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ["package.json", "LICENSE"]) if (existsSync(join(src, f))) cpSync(join(src, f), join(out, f));
for (const d of ["config", "schemas"]) if (existsSync(join(src, d))) cpSync(join(src, d), join(out, d), { recursive: true });
// the Java helpers the compiled code starts (path.join(PROJECT_ROOT, "tools", "X.java")): only the ones it names, not a work in progress next to them
const helpers = new Set();
for (const f of readdirSync(join(src, "dist")).filter((n) => n.endsWith(".js"))) {
	for (const m of readFileSync(join(src, "dist", f), "utf8").matchAll(/"tools",\s*"([^"]+\.java)"/g)) helpers.add(m[1]);
}
if (helpers.size) mkdirSync(join(out, "tools"), { recursive: true });
for (const h of helpers) if (existsSync(join(src, "tools", h))) cpSync(join(src, "tools", h), join(out, "tools", h));

// ---- one file with its dependencies ------------------------------------------------------------------------------------------
// The server finds config\, schemas\ and tools\ from its own location (PROJECT_ROOT = the folder above dist\), so the bundle takes the place of dist\index.js.
const { build } = await import("esbuild");
rmSync(join(out, "dist"), { recursive: true, force: true });
await build({
	entryPoints: [distIndex],
	outfile: join(out, "dist", "index.js"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node20",
	// a bundled CommonJS dependency may call require() / use __dirname
	banner: { js: 'import { createRequire as __cr } from "node:module"; import { fileURLToPath as __fu } from "node:url"; import { dirname as __dn } from "node:path"; const require = __cr(import.meta.url); const __filename = __fu(import.meta.url); const __dirname = __dn(__filename);' },
	logLevel: "warning",
});
console.log(`solibri-mcp: bundled from ${src} (${helpers.size} Java helpers)`);
