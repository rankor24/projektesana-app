// The agent's read tools for sources and law, extraction candidates, facts as proposals, and the project memory (Atmiņa).
import { join } from "node:path";
import { z } from "zod";
import { seriesPrev } from "../../core/versions.js";
import { revOf } from "../../shared/drawing-sets.js";
import { proposeFact } from "../../core/facts.js";
import { newId, profileOf, type Note, type NoteType } from "../../core/model.js";
import { OfficeMemory } from "../../core/office-memory.js";
import { eksMayRead, readProcess } from "../../core/process.js";
import { EKS } from "../../core/process-def.js";
import { Library } from "../../rules/library.js";
import { EXTRACTION_PROMPT, extractFor } from "../../sources/extract/index.js";
import { norm } from "../../sources/extract/common.js";
import { storeOf, type ToolCtx } from "./context.js";
import { tool, type ToolDef } from "./tool.js";

const MAX_READ = 60_000;

/** The stage that is on, when the project is in process mode: stamped on the notes an agent writes (R39). */
function processStage(ctx: ToolCtx): string | undefined {
	if (!ctx.projectId) return undefined;
	const p = readProcess(storeOf(ctx));
	return p?.mode === "process" ? p.stage : undefined;
}

/** In process mode the expert reads what is not the authors' working agreements: no decision or question note that is not its own (it must not hear their side of the argument). */
function hiddenFromEks(ctx: ToolCtx, n: { type: string; agent?: string }): boolean {
	return ctx.agent === EKS && !eksMayRead(n) && !!ctx.projectId && readProcess(storeOf(ctx))?.mode === "process";
}

/** "1-3,5" → [1,2,3,5]; empty → all. */
export function pageList(spec: string | undefined, n: number): number[] {
	if (!spec?.trim()) return Array.from({ length: n }, (_, i) => i + 1);
	const out = new Set<number>();
	for (const part of spec.split(",")) {
		const [a, b] = part.split("-").map((x) => Number(x.trim()));
		if (!Number.isInteger(a)) throw new Error(`Nederīgs lapu saraksts: ${spec}`);
		for (let p = a; p <= (Number.isInteger(b) ? b : a); p++) if (p >= 1 && p <= n) out.add(p);
	}
	return [...out].sort((x, y) => x - y);
}

function textOf(ctx: ToolCtx, sourceId: string) {
	const store = storeOf(ctx);
	const s = store.read("sources").find((x) => x.id === sourceId);
	if (!s) throw new Error(`Avots ${sourceId} nav atrasts. Izmanto list_sources.`);
	const v = s.versions[s.versions.length - 1];
	const t = v?.sha256 ? store.readText(v.sha256) : null;
	return { store, s, v, t };
}

export const sourceTools: ToolDef[] = [
	tool({
		name: "list_sources",
		level: "read",
		description:
			"All input documents of the project (from 01_Projektesana\\1.1_Izejas dati): id, title, office folder, role, text state, pages, signers, the revision in the name (rev) and the file's date. Several issues of one document: use the newest (highest rev, then latest date); supersededBy names the newer issue of an older one. Name documents by title to the user, never by id. Photo surveys are one row each.",
		input: { role: z.string().optional().describe("only this role, e.g. PU, Tehniskie noteikumi") },
		run: (ctx, { role }) => {
			const all = storeOf(ctx).read("sources");
			// the series of reissues (…_01 → …_02 → …_03, core/versions.ts): an older issue points at the one that replaced it
			const newer = new Map<string, string>();
			for (const [id, prev] of seriesPrev(all)) newer.set(prev.id, all.find((s) => s.id === id)?.title ?? id);
			const rows = all
				.filter((s) => !role || s.role === role)
				.map((s) => {
					const v = s.versions[s.versions.length - 1];
					return {
						id: s.id,
						title: s.title,
						folder: s.folderKey,
						role: s.role,
						kind: s.kind,
						text: v?.textState,
						pages: v?.pages,
						...(revOf(s.title) ? { rev: revOf(s.title) } : {}),
						...(v?.mtime ? { date: v.mtime.slice(0, 10) } : {}),
						...(newer.has(s.id) ? { supersededBy: newer.get(s.id) } : {}),
						...(s.paths.length > 1 ? { places: s.paths.length } : {}),
						...(s.signers.length ? { signers: s.signers.map((x) => `${x.name} ${x.at ?? ""}`.trim()) } : {}),
						...(s.container ? { inside: s.container.path } : {}),
						...(s.survey ? { survey: s.survey } : {}),
					};
				});
			return rows.length ? rows : "no data: projekts vēl nav nolasīts (run scan).";
		},
	}),
	tool({
		name: "read_source",
		level: "read",
		description: "Read the text of one source, page by page, with page markers. Quote from this text only.",
		input: { id: z.string(), pages: z.string().optional().describe('e.g. "1-3,7"; empty = all') },
		run: (ctx, { id, pages }) => {
			const { s, v, t } = textOf(ctx, id);
			if (!t) return `no data: ${s.title} — teksts nav nolasīts (${v?.textState ?? "nav versijas"}${v?.textReason ? `: ${v.textReason}` : ""}).`;
			let out = `${s.title} [${s.id}] — ${t.state}${t.reason ? ` (${t.reason})` : ""}\n`;
			for (const p of pageList(pages, t.pages.length)) {
				const chunk = `\n--- lpp. ${p} ---\n${t.pages[p - 1]}\n`;
				if (out.length + chunk.length > MAX_READ) {
					out += `\n[… apgriezts pie ${MAX_READ} zīmēm; lasi tālāk ar pages="${p}-${t.pages.length}"]`;
					break;
				}
				out += chunk;
			}
			return out;
		},
	}),
	tool({
		name: "search_sources",
		level: "read",
		description: "Find lines in the project's documents that contain all the words (case-insensitive). Returns source id, title, page and the line.",
		input: { q: z.string(), limit: z.number().int().min(1).max(200).optional() },
		run: (ctx, { q, limit }) => {
			const words = q.toLocaleLowerCase("lv").split(/\s+/).filter((w) => w.length > 1);
			if (!words.length) throw new Error("Tukšs meklējums.");
			const store = storeOf(ctx);
			const out: { sourceId: string; title: string; page: number; line: string }[] = [];
			for (const s of store.read("sources")) {
				const v = s.versions[s.versions.length - 1];
				const t = v?.sha256 ? store.readText(v.sha256) : null;
				if (!t) continue;
				t.pages.forEach((p, i) => {
					for (const line of p.split("\n")) {
						const low = line.toLocaleLowerCase("lv");
						if (words.every((w) => low.includes(w)) && out.length < (limit ?? 40)) out.push({ sourceId: s.id, title: s.title, page: i + 1, line: norm(line).slice(0, 400) });
					}
				});
			}
			return out.length ? out : `no data: neviena rinda ar "${q}".`;
		},
	}),
	tool({
		name: "search_law",
		level: "read",
		description: "Search the law library (likumi.lv acts shipped with the app: Būvniecības likums, MK 500, MK 529, LBN 202-18, LBN 200-21, holidays act; plus what the user added). Returns verbatim paragraphs with URL and read date. Cite them; never paraphrase as law.",
		input: { q: z.string(), limit: z.number().int().min(1).max(60).optional() },
		run: (ctx, { q, limit }) => {
			const hits = new Library(join(ctx.appDir, "library"), join(ctx.dataDir, "law-snapshots")).search(q, { limit: limit ?? 20 });
			return hits.length ? hits : `no data: bibliotēkā nav rindkopas ar "${q}".`;
		},
	}),
	tool({
		name: "get_profile",
		level: "read",
		description: "The project profile: one value per key (work type, group, procedure, stages, sections, address, cadastral number, …), each with its source and state (proposed / confirmed).",
		input: {},
		run: (ctx) => {
			const p = profileOf(storeOf(ctx).read("facts"));
			return Object.keys(p).length ? p : "no data: profils vēl tukšs.";
		},
	}),
	tool({
		name: "extract_candidates",
		level: "read",
		description: "Values the code found in a source for its role (PU, property documents, topo, TAA, TN), each with page and verbatim quote. Check them in the text, then propose the right ones with set_fact.",
		input: { id: z.string() },
		run: (ctx, { id }) => {
			const { s, t } = textOf(ctx, id);
			if (!t) return `no data: ${s.title} teksts nav nolasīts.`;
			const c = extractFor(s.role, t.pages);
			return { role: s.role, lookFor: EXTRACTION_PROMPT[s.role] ?? "Šai lomai nav koda ekstraktora; lasi tekstu.", candidates: c };
		},
	}),
	tool({
		name: "set_fact",
		level: "propose",
		description:
			"Propose a fact with its source: the source id, the page and a verbatim quote from that page (read_source). The code checks the quote; a quote not on that page is refused. The user confirms. Keys: profile.workType|group|procedure|stagesInContract|sections|funding|use|totalAreaM2|floorsAbove|floorsBelow|address|cadastralNo, bim.bipPresent, bim.lodByStage. A value for one of those fields always takes its key (the Project panel shows only them as fields); anything else takes a dotted key of your own (topo.approvedOn, tn.number, …) and shows under Citi fakti. The key is an address for code and is never shown: for your own keys always give label = the value's name as project documentation writes it, in Latvian (\"Topogrāfijas apstiprināšanas datums\", \"Tehnisko noteikumu numurs\"). A key ending Mm / M2 / Deg holds a plain number in that unit (mm, m², decimal degrees); the screen writes it in metres / m² / °′″.",
		input: {
			key: z.string(),
			label: z.string().optional().describe("the value's name in project documentation, Latvian; required for keys outside the list"),
			value: z.string(),
			sourceId: z.string(),
			page: z.number().int().min(1),
			quote: z.string(),
		},
		run: (ctx, a) => {
			const f = proposeFact(storeOf(ctx), { key: a.key, label: a.label, value: a.value, source: { sourceId: a.sourceId, page: a.page, quote: a.quote }, by: "agent" });
			return { ok: true, fact: f.id, state: f.state, note: "Priekšlikums. Lietotājs to apstiprina panelī Projekts." };
		},
	}),
	tool({
		name: "read_notes",
		level: "read",
		description: "The memory (Atmiņa): decisions, answers, learnings and open questions written earlier, newest first. scope 'projekts' = this project's; 'birojs' = the office memory, lessons that hold for every project (only the ones the user has accepted); 'visi' (default) = both, each marked with its scope.",
		input: {
			type: z.enum(["decision", "answer", "learning", "question"]).optional(),
			scope: z.enum(["projekts", "birojs", "visi"]).optional(),
			topic: z.string().optional().describe("only the notes of this message topic id"),
			agent: z.string().optional().describe("only the notes this agent wrote"),
			status: z.enum(["open", "closed"]).optional().describe("only open or closed questions"),
		},
		run: (ctx, { type, scope, topic, agent, status }) => {
			const s = scope ?? "visi";
			const mailOnly = !!(topic || agent || status); // these fields exist on project notes only: the office memory has none
			const keep = (n: Note) => (!topic || n.topic === topic) && (!agent || n.agent === agent) && (!status || n.status === status) && !hiddenFromEks(ctx, n);
			const mine = s !== "birojs" && ctx.projectId ? storeOf(ctx).notes(type as NoteType | undefined).filter(keep).map((n) => ({ scope: "projekts", ...n })) : [];
			const office = s !== "projekts" && !mailOnly ? new OfficeMemory(join(ctx.appDir, "memory")).list({ type: type as NoteType | undefined, standing: true }).filter((n) => !hiddenFromEks(ctx, n)).map((n) => ({ scope: "birojs", ...n })) : [];
			const all = [...mine, ...office];
			return all.length ? all : "no data: atmiņā nav ierakstu.";
		},
	}),
	tool({
		name: "write_note",
		level: "propose",
		description: "Write to the memory: a decision the user made, an answer to a question, a learning, or a question for the user. Short markdown; refs = ids it is about. scope 'projekts' (default) = this project's memory; 'birojs' = a lesson that holds for every project: it is only a proposal until the user accepts it, so write it as a rule that can stand on its own, with no client names or addresses.",
		input: { type: z.enum(["decision", "answer", "learning", "question"]), title: z.string().min(3), body: z.string(), refs: z.array(z.string()).optional(), scope: z.enum(["projekts", "birojs"]).optional() },
		run: (ctx, a) => {
			if (a.scope === "birojs") {
				const n = new OfficeMemory(join(ctx.appDir, "memory")).write({ type: a.type, title: a.title, body: a.body, refs: a.refs, ...(ctx.agent ? { agent: ctx.agent } : {}) }, "agent");
				return { ok: true, note: n.id, state: n.state, message: "Priekšlikums biroja atmiņai. Lietotājs to pieņem: Atmiņa → Birojs." };
			}
			const stage = processStage(ctx);
			const note = { id: newId("n"), type: a.type, title: a.title, body: a.body, refs: a.refs ?? [], by: "agent" as const, at: new Date().toISOString(), ...(ctx.agent ? { agent: ctx.agent } : {}), ...(stage ? { stage } : {}) };
			storeOf(ctx).writeNote(note);
			return { ok: true, note: note.id };
		},
	}),
];

export const projectTools: ToolDef[] = [
	tool({
		name: "list_deliveries",
		level: "read",
		description: "The deliveries read from 1.4_Nodevumi, planned ones, and those being made in the app (draft: true, see delivery_checklist): kind, BIM stage, dates, sheets, whether checked and sent.",
		input: {},
		run: (ctx) => {
			const d = storeOf(ctx).read("deliveries");
			return d.length ? d.map((x) => ({ id: x.id, kind: x.kind, stage: x.stage, label: x.label, submitted: x.submittedDate, planned: x.plannedDate, sent: !!x.sent, draft: x.draft ? { stagingDir: x.draft.stagingDir, copiedTo: x.draft.copiedTo } : undefined, sheets: x.items.map((i) => `${i.sheetNo ?? "?"} ${i.title}`), lastCheck: x.checksRun[x.checksRun.length - 1] ?? null })) : "no data: nodevumu nav.";
		},
	}),
	tool({
		name: "list_rooms",
		level: "read",
		description: "The inventory room table(s) of the property documents: floor, room number, name, area (m²), height, page, and how each was read: state 'teksts' (code, text layer), 'skenēts' (code from a scan: often wrong, check it against the pages and correct it with set_inventory_rooms) or 'labots' (corrected rows). Each room has an id: edit_inventory_room changes one room, delete_inventory_rooms removes wrong ones (the user confirms). For the model's rooms use the Revit tool export_room_data (areas there are in square feet).",
		input: {},
		run: async (ctx) => {
			const { inventoryTables, withRowIds } = await import("../../sources/room-table.js");
			const t = await inventoryTables(storeOf(ctx));
			// the inventory is read, never typed in: an empty one means no source document with a room table was recognised, and the
			// agent should say that and what the user can do, not that a tool is missing
			return t.length
				? t.map((x) => ({ sourceId: x.sourceId, title: x.title, state: x.state, ...(x.correctedBy ? { correctedBy: x.correctedBy } : {}), rows: withRowIds(x.table.rows).map((r) => ({ id: r.id, floor: r.floor, no: r.no, name: r.name, area: r.area, height: r.height, page: r.page })) }))
				: "no data: telpu tabula nav atrasta. Inventarizācija netiek ievadīta ar rīku: lietotne to nolasa pati no avota dokumenta ar telpu tabulu (kadastrālās uzmērīšanas lieta, eksplikācija ar kolonnām «Telpas nosaukums» / platība), ja avota loma ir Īpašuma dokumenti, Iepirkums, PU, Info no pasūtītāja vai Cits un tam ir teksta slānis (skenētam vajag OCR). Pasaki lietotājam: pievienot šo dokumentu avotiem vai nomainīt tā lomu; tad tabula parādīsies Telpas → Inventarizācija.";
		},
	}),
];
