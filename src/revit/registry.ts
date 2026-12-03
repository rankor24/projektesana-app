// Read-only reader of the Revit MCP add-in's local instance registry (%LOCALAPPDATA%\RevitMCP\instances\*.json).
// Mirrors the file format written by the Revit add-in and read by revit-mcp InstanceRegistry.js so the app can
// resolve and cache target Revit PIDs locally without spawning `tasklist.exe` or extra MCP round-trips per call.
import { readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface LocalRevitDocument {
	title: string;
	path: string | null;
	isFamily: boolean;
}

export interface LocalRevitInstance {
	pid: number;
	port: number;
	host: string;
	version: string;
	document: string | null;
	documentPath: string | null;
	activeView: string | null;
	documents: LocalRevitDocument[];
	updatedAt: string;
}

export interface SessionSelectionRules {
	choice?: Record<string, unknown> | null;
	isWork: (documentPath: string) => boolean;
}

export type LocalSessionResolution =
	| { kind: "none" }
	| { kind: "picked"; instance: LocalRevitInstance }
	| { kind: "server-match"; choice: Record<string, unknown> }
	| { kind: "refused"; instances: LocalRevitInstance[]; activeMatches: LocalRevitInstance[]; backgroundMatches: LocalRevitInstance[] };

export function revitRegistryDir(): string {
	return process.env.REVIT_MCP_REGISTRY_DIR ?? join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "RevitMCP", "instances");
}

function isProcessAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return (e as NodeJS.ErrnoException).code === "EPERM";
	}
}

/**
 * Reads live listening Revit sessions from the local registry directory, most recently active first.
 * Strictly read-only: dead/invalid files are ignored without deleting anything.
 */
export function readLocalRevitInstances(dir = revitRegistryDir()): LocalRevitInstance[] {
	let files: string[];
	try {
		files = readdirSync(dir).filter((f) => f.endsWith(".json"));
	} catch {
		return [];
	}
	const instances: LocalRevitInstance[] = [];
	for (const file of files) {
		let entry: Record<string, unknown>;
		try {
			entry = JSON.parse(readFileSync(join(dir, file), "utf8").replace(/^\uFEFF/, "")) as Record<string, unknown>;
		} catch {
			continue;
		}
		if (typeof entry.pid !== "number" || !Number.isInteger(entry.pid)) continue;
		if (!isProcessAlive(entry.pid)) continue;
		if (entry.state === "starting" || entry.state === "off") continue;
		if (typeof entry.port !== "number" || !Number.isFinite(entry.port)) continue;
		const active = entry.activeDocument && typeof entry.activeDocument === "object" ? (entry.activeDocument as { title?: unknown; path?: unknown }) : null;
		const docsRaw = Array.isArray(entry.documents) ? entry.documents : [];
		const documents: LocalRevitDocument[] = docsRaw
			.filter((d): d is Record<string, unknown> => !!d && typeof d === "object")
			.map((d) => ({
				title: typeof d.title === "string" ? d.title : "",
				path: typeof d.path === "string" && d.path ? d.path : null,
				isFamily: d.isFamily === true,
			}));
		instances.push({
			pid: entry.pid,
			port: entry.port,
			host: typeof entry.host === "string" && entry.host ? entry.host : "127.0.0.1",
			version: typeof entry.revitVersion === "string" ? entry.revitVersion : "",
			document: typeof active?.title === "string" ? active.title : null,
			documentPath: typeof active?.path === "string" && active.path ? active.path : null,
			activeView: typeof entry.activeView === "string" ? entry.activeView : null,
			documents,
			updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : "",
		});
	}
	instances.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	return instances;
}

/** Pure session resolution over `instances` using the exact precedence of `pickSession`. */
export function resolveLocalSession(rules: SessionSelectionRules, instances: readonly LocalRevitInstance[]): LocalSessionResolution {
	if (!instances.length) return { kind: "none" };
	const { choice, isWork } = rules;
	if (instances.length > 1 && choice) {
		if (typeof choice.pid === "number") {
			const hit = instances.find((i) => i.pid === choice.pid);
			if (hit) return { kind: "picked", instance: hit };
		} else if (Object.keys(choice).length > 0) {
			return { kind: "server-match", choice };
		}
	}
	if (instances.length === 1) return { kind: "picked", instance: instances[0]! };
	const activeMatches = instances.filter((i) => i.documentPath !== null && isWork(i.documentPath));
	if (activeMatches.length === 1) return { kind: "picked", instance: activeMatches[0]! };
	const backgroundMatches = instances.filter((i) => (i.documentPath === null || !isWork(i.documentPath)) && i.documents.some((d) => d.path !== null && isWork(d.path)));
	return { kind: "refused", instances: [...instances], activeMatches, backgroundMatches };
}
