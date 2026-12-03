// Projects and sources: registry, scan with progress, role confirmation for free folders, source text and bytes.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { checkRead } from "../../core/guard.js";
import { projectDashboard, projectSummary, stageOf } from "../../core/summary.js";
import type { Registry } from "../../core/registry.js";
import { setSourceRole } from "../../core/planning.js";
import type { ProjectStore } from "../../core/store.js";
import type { EventName, EventSpec, Handlers, ProjectRow, ScanSummaryRow } from "../../shared/api.js";
import { scanProject, type PipelineHooks } from "../../sources/pipeline.js";
import { FREE_ROLES } from "../../sources/roles.js";
import { sourceBytes } from "../../sources/bytes.js";
import { quoteBoxes, type OcrWord } from "../../shared/fact-review.js";
export { sourceBytes };

export interface ProjectDeps {
	registry: Registry;
	emit<E extends EventName>(event: E, payload: EventSpec[E]): void;
	openPath(p: string): Promise<string>;
	hooks: () => PipelineHooks;
	/** runs after a scan or a role change (checks subscribe in phase 2) */
	afterChange?: (store: ProjectStore, what: string) => void | Promise<void>;
	/** a project's first scan has finished: the app starts the agent's first-scan task (main/api.ts) */
	onFirstScan?: (projectId: string) => void | Promise<void>;
	/** a scan finished and its text is saved: the search index picks up the new pages (main/main.ts) */
	onScanned?: (projectId: string) => void;
	/** OCR of one PDF page with word boxes (main: offscreen render + tesseract); absent = no OCR, a scan's quote is not marked */
	ocrWords?: (pdf: Uint8Array, page: number) => Promise<{ width: number; height: number; words: OcrWord[] }>;
}

type K = "projects.list" | "projects.summaries" | "projects.dashboard" | "projects.add" | "projects.forget" | "projects.opened" | "projects.scan" | "projects.scanSummary" | "projects.roleQuestions" | "projects.confirmRole" | "sources.setRole" | "sources.list" | "sources.text" | "sources.bytes" | "sources.quoteBoxes" | "sources.openOriginal";

export function projectHandlers(d: ProjectDeps): Pick<Handlers, K> {
	const scanning = new Set<string>();
	const row = (id: string): ProjectRow => {
		const p = d.registry.get(id);
		const store = d.registry.store(id);
		const open = store.read("findings").filter((f) => f.state === "open");
		const openFindings = open.filter((f) => f.severity !== "info").length;
		const openInfo = open.length - openFindings;
		const openedAt = store.readMeta<{ at?: string } | null>("opened", null)?.at ?? null;
		return { ...p, missing: !existsSync(p.root), stage: stageOf(store.read("deliveries")), openFindings, openInfo, openedAt };
	};
	return {
		"projects.list": () => d.registry.list().map((p) => row(p.id)),
		"projects.dashboard": (id) => projectDashboard(d.registry.store(id), new Date().toISOString().slice(0, 10), !existsSync(d.registry.get(id).root)),
		"projects.summaries": () => d.registry.list().map((p) => projectSummary(d.registry.store(p.id), new Date().toISOString().slice(0, 10), !existsSync(p.root))),
		"projects.add": (root) => {
			const p = d.registry.add(root);
			d.emit("data.changed", { projectId: p.id, what: ["projects"] });
			return row(p.id);
		},
		"projects.forget": (id) => {
			d.registry.forget(id);
			d.emit("data.changed", { projectId: id, what: ["projects"] });
		},
		"projects.opened": (id) => {
			// no log entry and no kept version: a time stamp, not a change of the project
			d.registry.store(id).writeMeta("opened", { at: new Date().toISOString() });
		},
		"projects.scan": (id) => {
			if (scanning.has(id)) throw new Error("Šis projekts jau tiek nolasīts.");
			const store = d.registry.store(id);
			if (!existsSync(store.project.root)) throw new Error(`Projekta mape nav pieejama: ${store.project.root}`);
			scanning.add(id);
			// the first scan of a project: no scan summary yet
			const first = !store.readMeta<ScanSummaryRow | null>("scan", null);
			void scanProject(store, (p) => d.emit("scan.progress", { projectId: id, ...p }), d.hooks())
				.then(async () => {
					await d.afterChange?.(store, "sources");
					d.onScanned?.(id);
					if (first) await d.onFirstScan?.(id);
				})
				.catch((e: Error) => d.emit("scan.progress", { projectId: id, phase: "error", done: 0, total: 0, message: e.message }))
				.finally(() => {
					scanning.delete(id);
					d.emit("data.changed", { projectId: id, what: ["sources", "projects"] });
				});
		},
		"projects.scanSummary": (id) => d.registry.store(id).readMeta<ScanSummaryRow | null>("scan", null),
		"projects.roleQuestions": (id) => {
			const s = d.registry.store(id).readMeta<ScanSummaryRow | null>("scan", null);
			return (s?.folders ?? []).filter((f) => f.roleFrom === "unconfirmed").map((f) => ({ folderKey: f.folderKey, folderName: f.name, proposed: f.role, files: f.files, options: FREE_ROLES }));
		},
		"projects.confirmRole": async (id, folderKey, role) => {
			if (!(FREE_ROLES as readonly string[]).includes(role)) throw new Error(`Nezināma loma: ${role}`);
			const store = d.registry.store(id);
			const roles = store.readMeta<Record<string, string>>("roles", {});
			store.writeMeta("roles", { ...roles, [folderKey]: role }, { kind: "role.confirmed", by: "user", data: { folderKey, role } });
			// a document with its own role keeps it
			store.update("sources", (all) => all.map((s) => (s.folderKey === folderKey && s.roleFrom !== "document" ? { ...s, role, roleFrom: "confirmed" as const } : s)), { kind: "sources.role", by: "user", data: { folderKey, role } });
			const summary = store.readMeta<ScanSummaryRow | null>("scan", null);
			if (summary) store.writeMeta("scan", { ...summary, folders: summary.folders.map((f) => (f.folderKey === folderKey ? { ...f, role, roleFrom: "confirmed" } : f)) });
			await d.afterChange?.(store, "roles");
			d.emit("data.changed", { projectId: id, what: ["sources"] });
		},
		"sources.setRole": async (id, sourceId, role) => {
			const store = d.registry.store(id);
			setSourceRole(store, sourceId, role, "user");
			await d.afterChange?.(store, "roles");
			d.emit("data.changed", { projectId: id, what: ["sources", "findings", "requirements"] });
		},
		"sources.list": (id) => d.registry.store(id).read("sources"),
		"sources.text": (id, sourceId) => {
			const store = d.registry.store(id);
			const s = store.read("sources").find((x) => x.id === sourceId);
			const v = s?.versions[s.versions.length - 1];
			return v?.sha256 ? store.readText(v.sha256) : null;
		},
		"sources.bytes": (id, sourceId) => sourceBytes(d.registry.store(id), sourceId),
		"sources.quoteBoxes": async (id, sourceId, page, quote) => {
			// a scanned page has no text layer: its words and boxes come from OCR, made once per file and page and kept
			const store = d.registry.store(id);
			const s = store.read("sources").find((x) => x.id === sourceId);
			const sha = s?.versions[s.versions.length - 1]?.sha256;
			if (!sha || !d.ocrWords || !Number.isInteger(page) || page < 1) return null;
			let w = store.readOcrWords(sha, page);
			if (!w) {
				w = await d.ocrWords(sourceBytes(store, sourceId), page);
				// nothing read (no OCR model, a blank page): not kept, the next ask tries again
				if (w.words.length) store.writeOcrWords(sha, page, w);
			}
			return quoteBoxes(w.words, quote, w.width, w.height);
		},
		"sources.openOriginal": async (id, sourceId) => {
			const store = d.registry.store(id);
			const s = store.read("sources").find((x) => x.id === sourceId);
			if (!s) throw new Error(`Avots ${sourceId} nav atrasts.`);
			const rel = s.paths.find((p) => !p.includes("::")) ?? s.container?.path ?? s.paths[0]?.split("::")[0];
			if (!rel) throw new Error("Avotam vairs nav faila mapē.");
			const g = checkRead(store.guard, rel);
			if (!g.ok) throw new Error(g.reason);
			const err = await d.openPath(join(g.path));
			if (err) throw new Error(err);
		},
	};
}
