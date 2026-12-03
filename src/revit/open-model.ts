import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Working in the model the user has open (2.34.0, Boris 2026-12-03: "sometimes I need to work in the central model, just don't save/sync, or ask").
//
// The rule until now: an agent changes only the project's working copy (<name>_WORK.rvt). Any other active document was refused, and an agent once
// detached the user's central to make a copy of it. Now the gate asks once instead: the card names the open model, and an allow is a permission for
// THAT document in THAT Revit session (path + process id). The permission lives in the main process only: a restart of the app, Revit closing, or the
// user's ✕ on the chip ends it. Batches on it still go through the gate (seat, office folders, per-batch confirmation as for any other document).
//
// What the permission never allows (hard refusals, no click lifts them): saving, Save As, Synchronize with Central, relinquishing, closing; the user
// saves and syncs himself. Two more rules hold for every model: an agent never opens a central detached or as the central itself, and never makes a
// working copy of a workshared model (that is the user's click in Versijas → Revit).
//
// Workshared models: Revit rolls back any change to an element another user has borrowed, or one changed in central since the last reload. Before a
// batch the app reads the ownership of the element ids the batch names (WorksharingUtils.GetCheckoutStatus / GetModelUpdatesStatus) and refuses up
// front, naming the elements and their owner; when the permission is granted it counts what other users hold, so the user knows before the agent starts.

/** The tool name of the approval card's first line when the app asks to use the open model. Not a real tool: the gate puts it at the head of the batch. */
export const OPEN_MODEL_TOOL = "revit_open_model";

export interface OpenModelLease {
	projectId: string;
	/** the document's full path ("" for a model never saved, e.g. a detached one: then the title is what identifies it) */
	path: string;
	title: string;
	/** the Revit process the permission was given in */
	pid: number | null;
	/** ISO time of the click */
	at: string;
	workshared: boolean;
}

/** Is a process still running? (signal 0 only asks; EPERM = it runs under another account) */
export function pidAlive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (e) {
		return (e as NodeJS.ErrnoException).code === "EPERM";
	}
}

const same = (a: string, b: string) => a.replace(/\//g, "\\").toLowerCase() === b.replace(/\//g, "\\").toLowerCase();

/** Is this document (path, or title when it has no path) the one the lease names? */
export function leaseMatches(l: Pick<OpenModelLease, "path" | "title">, doc: { path: string; title: string }): boolean {
	return l.path ? !!doc.path && same(l.path, doc.path) : !doc.path && doc.title === l.title;
}

/** The permissions, one per project (a second allow in the same project replaces the first: one open model per project at a time). */
export class OpenModelLeases {
	private byProject = new Map<string, OpenModelLease>();
	/** `file`: where the permissions are written for the tools server's own Revit client (another process: its session picker reads them, readOpenModelFile).
	 *  Written empty at the start, so a permission never outlives the app. */
	constructor(
		private changed: () => void = () => undefined,
		private file: string | null = null,
	) {
		this.save();
	}
	private save(): void {
		if (!this.file) return;
		try {
			mkdirSync(dirname(this.file), { recursive: true });
			writeFileSync(this.file, JSON.stringify(this.list()), "utf8");
		} catch {
			// the tools server then knows only the working copy: its revit_* calls refuse with several Revits open, nothing worse
		}
	}
	private touched(): void {
		this.save();
		this.changed();
	}

	get(projectId: string | null | undefined): OpenModelLease | null {
		return (projectId && this.byProject.get(projectId)) || null;
	}
	list(): OpenModelLease[] {
		return [...this.byProject.values()];
	}
	grant(l: Omit<OpenModelLease, "at"> & { at?: string }): OpenModelLease {
		const lease = { ...l, at: l.at ?? new Date().toISOString() };
		this.byProject.set(l.projectId, lease);
		this.touched();
		return lease;
	}
	revoke(projectId: string): boolean {
		const had = this.byProject.delete(projectId);
		if (had) this.touched();
		return had;
	}
	/** Drops the permissions whose Revit process is gone (Revit closed or restarted: a new process). A lease without a pid stays until the user's ✕. */
	prune(alive: (pid: number) => boolean = pidAlive): void {
		let n = 0;
		for (const [k, l] of this.byProject) if (l.pid != null && !alive(l.pid)) (this.byProject.delete(k), n++);
		if (n) this.touched();
	}
	/** Does the permission of this project cover this document in this session? A pid of null on either side does not rule it out (a single Revit). */
	covers(projectId: string | null | undefined, doc: { path: string; title: string }, pid: number | null | undefined): boolean {
		const l = this.get(projectId);
		return !!l && leaseMatches(l, doc) && (l.pid == null || pid == null || l.pid === pid);
	}
	/** For the session picker: is this path the project's open model? */
	coversPath(projectId: string | null | undefined, path: string): boolean {
		const l = this.get(projectId);
		return !!l && !!l.path && !!path && same(l.path, path);
	}
}

/** The tools server's side (another process): is this path the open model the user allowed for this project? Read at each call; unreadable = no. */
export function readOpenModelFile(file: string, projectId: string | null | undefined, path: string): boolean {
	if (!projectId || !path) return false;
	try {
		const list = JSON.parse(readFileSync(file, "utf8")) as OpenModelLease[];
		return Array.isArray(list) && list.some((l) => l?.projectId === projectId && typeof l.path === "string" && !!l.path && same(l.path, path));
	} catch {
		return false;
	}
}

/** Where main writes the permissions (OpenModelLeases `file`). */
export const openModelFile = (appDir: string): string => join(appDir, "open-models.json");

const bareName = (tool: string) => tool.replace(/^.*__/, "");

/**
 * The refusals that hold on every model, read from the call's arguments alone (the gate's `deny`: no click lifts them).
 *  - open_document: never detached, never the central itself (the agent made a detached copy of the user's central, 2026-12-03).
 *  - save_document: only a plain save of the active document; never Synchronize with Central, Save As, or other documents.
 */
export function revitArgsBlock(tool: string, args: unknown): string | null {
	const n = bareName(tool);
	const a = (args && typeof args === "object" ? args : {}) as Record<string, unknown>;
	if (n === "open_document") {
		if (a.detach && a.detach !== "none") return "open_document ar detach nav atļauts: aģents centrālo modeli neatdala. Ja vajag strādāt lietotāja atvērtajā modelī, maini to tieši (lietotne prasīs atļauju); darba kopiju no koplietojama modeļa veido tikai lietotājs (Versijas → Revit → Darba kopija).";
		if (a.openCentralDirectly === true) return "open_document centrālajam failam pašam nav atļauts: aģents strādā lokālajā kopijā vai lietotāja atvērtajā modelī.";
	}
	if (n === "save_document") {
		if (a.syncWithCentral === true) return "Synchronize with Central aģentam nav atļauts: sinhronizē lietotājs pats.";
		if (typeof a.saveAsPath === "string" && a.saveAsPath.trim()) return "save_document ar saveAsPath (Save As) aģentam nav atļauts: darba kopiju veido revit_save_copy vai lietotājs.";
		if (a.target !== undefined && a.target !== "active") return "save_document drīkst saglabāt tikai aktīvo darba kopiju (target: active), ne citus atvērtos modeļus.";
	}
	return null;
}

/** revit_save_copy is a "run" tool (it never reaches the gate's batch): while the user's open-model permission is on for the project, the gate's `deny` refuses it,
 *  so the open model is never Save-As'd into a copy (2.34.0 review). The user's own Versijas → Revit → Darba kopija still can. */
export function openModelCopyBlock(tool: string, permissionOn: boolean): string | null {
	if (!permissionOn || bareName(tool) !== "revit_save_copy") return null;
	return "revit_save_copy nav atļauts, kamēr lietotājs ir atļāvis strādāt atvērtajā modelī: lietotne to nesaglabā un no tā neveido kopiju. Turpini izmaiņas atvērtajā modelī, vai lūdz lietotāju izslēgt atļauju apakšējā joslā un izveidot darba kopiju pašam (Versijas → Revit → Darba kopija).";
}

/** The tools that write the model's file (or another file from it), refused on an open model whatever the arguments. */
const SAVES = new Set(["save_document", "revit_save_copy"]);

/** On the user's open model (not a working copy): the calls of the batch that would save it. Null when none. */
export function openModelSaveBlock(batch: readonly { tool: string }[]): string | null {
	const hit = batch.map((b) => bareName(b.tool)).filter((n) => SAVES.has(n));
	if (!hit.length) return null;
	return `Revit izmaiņa NAV izpildīta, un lietotājs partiju NENORAIDĪJA: ${[...new Set(hit)].join(", ")} lietotāja atvērtajā modelī nav atļauts. Šajā režīmā lietotne modeli nekad nesaglabā, nesinhronizē un neveido no tā kopiju: to dara lietotājs pats. Turpini izmaiņas bez saglabāšanas.`;
}

/** The element ids a batch names: any integer (or digit string) under a key that says id, ids, elementId, roomIds… Enough for the ownership check; a call that
 *  names none (create_*, send_code_to_revit) is checked by Revit itself, and its failure is reported. */
export function elementIdsOf(batch: readonly { args: unknown }[]): string[] {
	const out = new Set<string>();
	// only the elements a call changes: not the references it places by (levelId, typeId, viewId, tagTypeId…), which are routinely "updated in central"
	// and which Revit does not need to own (the 2.34.0 review)
	const idKey = /^(ids?|(element|room|wall|door|window|floor|roof|ceiling|column|beam|grid|opening|target|source|selected|instance)_?ids?)$/i;
	const take = (v: unknown) => {
		if (typeof v === "number" && Number.isInteger(v) && v > 0) out.add(String(v));
		else if (typeof v === "string" && /^\d{1,12}$/.test(v.trim()) && v.trim() !== "0") out.add(v.trim());
	};
	const walk = (v: unknown, depth: number) => {
		if (depth > 6 || !v || typeof v !== "object") return;
		for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
			if (idKey.test(k)) {
				if (Array.isArray(x)) x.forEach(take);
				else take(x);
			}
			if (typeof x === "object") walk(x, depth + 1);
		}
	};
	for (const b of batch) walk(b.args, 0);
	return [...out].slice(0, 2000);
}

/**
 * parameters: [ids comma-separated, "1" = also count every element other users hold]. A model that is not workshared answers { workshared: false }.
 * blocked: the named elements Revit would refuse (borrowed by someone else, or changed in central since the last Reload Latest).
 */
export const OWNERSHIP_SNIPPET = `if (!document.IsWorkshared) return new { workshared = false, user = document.Application.Username, blocked = new object[0], others = new object[0] };
var me = document.Application.Username;
var blocked = new List<object>();
foreach (var s in ((string)parameters[0]).Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries)) {
  long n; if (!long.TryParse(s, out n)) continue;
  var id = new ElementId(n); var e = document.GetElement(id); if (e == null) continue;
  string owner = "";
  var st = WorksharingUtils.GetCheckoutStatus(document, id, out owner);
  var cat = e.Category != null ? e.Category.Name : "";
  if (st == CheckoutStatus.OwnedByOtherUser) { blocked.Add(new { id = s, owner = owner, category = cat, name = e.Name, reason = "owned" }); continue; }
  var up = WorksharingUtils.GetModelUpdatesStatus(document, id);
  if (up == ModelUpdatesStatus.UpdatedInCentral || up == ModelUpdatesStatus.DeletedInCentral) blocked.Add(new { id = s, owner = "", category = cat, name = e.Name, reason = "reload" });
}
var others = new List<object>();
if ((string)parameters[1] == "1") {
  var byOwner = new Dictionary<string, Dictionary<string, int>>();
  foreach (var e in new FilteredElementCollector(document).WhereElementIsNotElementType()) {
    string owner = "";
    if (WorksharingUtils.GetCheckoutStatus(document, e.Id, out owner) != CheckoutStatus.OwnedByOtherUser) continue;
    var cat = e.Category != null ? e.Category.Name : "(bez kategorijas)";
    if (!byOwner.ContainsKey(owner)) byOwner[owner] = new Dictionary<string, int>();
    byOwner[owner][cat] = (byOwner[owner].ContainsKey(cat) ? byOwner[owner][cat] : 0) + 1;
  }
  foreach (var kv in byOwner) others.Add(new { owner = kv.Key, count = kv.Value.Values.Sum(), categories = kv.Value.OrderByDescending(x => x.Value).Take(6).Select(x => x.Key + " " + x.Value).ToList() });
}
return new { workshared = true, user = me, blocked = blocked, others = others };`;

export interface Ownership {
	workshared: boolean;
	user?: string;
	blocked: { id: string; owner: string; category: string; name: string; reason: "owned" | "reload" }[];
	others: { owner: string; count: number; categories: string[] }[];
}

export function parseOwnership(v: unknown): Ownership {
	const o = (v && typeof v === "object" ? v : {}) as Partial<Ownership>;
	return { workshared: o.workshared === true, user: typeof o.user === "string" ? o.user : undefined, blocked: Array.isArray(o.blocked) ? o.blocked : [], others: Array.isArray(o.others) ? o.others : [] };
}

/** What the agent is told when the batch names elements Revit would refuse: which, whose, and what the user can do. Null when nothing is blocked. */
export function ownershipRefusal(o: Ownership): string | null {
	if (!o.blocked.length) return null;
	const owned = o.blocked.filter((b) => b.reason === "owned");
	const reload = o.blocked.filter((b) => b.reason === "reload");
	const list = (xs: Ownership["blocked"]) => xs.slice(0, 12).map((b) => `${b.id} ${b.category}${b.name ? ` «${b.name}»` : ""}${b.owner ? ` (${b.owner})` : ""}`).join("; ") + (xs.length > 12 ? `; … vēl ${xs.length - 12}` : "");
	const parts: string[] = [];
	if (owned.length) parts.push(`${owned.length} elementus ir aizņēmušies citi lietotāji (${[...new Set(owned.map((b) => b.owner))].join(", ")}): ${list(owned)}. ${FREE_OWNED}`);
	if (reload.length) parts.push(`${reload.length} elementi centrālajā mainīti pēc pēdējās ielādes: ${list(reload)}. ${FREE_RELOAD}`);
	return `Revit izmaiņa NAV izpildīta (lietotājs partiju NENORAIDĪJA), jo Revit to atceltu: ${parts.join(" ")} Pasaki to lietotājam; pārējo, ko vari mainīt, dari atsevišķā partijā.`;
}

const FREE_OWNED = "Lai tos atbrīvotu: tajā sesijā Synchronize with Central ar atzīmētu Relinquish vai Collaborate → Relinquish All Mine; ja tas lietotājs ir kolēģis, viņš to dara pats vai apstiprina tavu rediģēšanas pieprasījumu (Revit to piedāvā, kad mēģini mainīt elementu); ja tā lokālā kopija ir zudusi, Revit lietotājvārdu uz laiku nomaina uz to pašu, atver jaunu lokālo kopiju un spiež Relinquish All Mine.";
const FREE_RELOAD = "Spied Collaborate → Reload Latest.";

/** The chat line for the user when a batch is refused for ownership: which elements, whose, and what he does about it. */
export function ownershipUserLine(o: Ownership): string | null {
	if (!o.blocked.length) return null;
	const owned = o.blocked.filter((b) => b.reason === "owned");
	const reload = o.blocked.filter((b) => b.reason === "reload");
	const parts: string[] = [];
	if (owned.length) {
		const byOwner = [...new Set(owned.map((b) => b.owner))].map((w) => `${w}: ${owned.filter((b) => b.owner === w).length}`).join(", ");
		parts.push(`elementus ir aizņēmušies citi lietotāji (${byOwner}). ${FREE_OWNED}`);
	}
	if (reload.length) parts.push(`${reload.length} elementi centrālajā mainīti pēc pēdējās ielādes. ${FREE_RELOAD}`);
	return `Revit partija nav izpildīta, jo Revit to atceltu: ${parts.join(" ")}`;
}

/** The chat line when the permission is granted: what other users hold in the model, so the user can free it before the agent runs into it. */
export function ownershipNotice(o: Ownership): string | null {
	if (!o.workshared || !o.others.length) return null;
	const who = o.others.map((x) => `${x.owner} — ${x.count} (${x.categories.join(", ")})`).join("; ");
	return `Šajā koplietojamā modelī elementus ir aizņēmušies citi lietotāji: ${who}. Tos aģents mainīt nevarēs, kamēr tie nav atbrīvoti. ${FREE_OWNED}`;
}

/** The approval card's first line when the gate asks for the open model: what the user allows, in the card's own words (shared/confirm-text.ts explains it). */
export function openModelCardLine(o: { title: string; path: string; pid: number | null; workshared: boolean }): { tool: string; args: Record<string, unknown> } {
	return { tool: OPEN_MODEL_TOOL, args: { model: o.title, path: o.path || "(nav saglabāts)", revitPid: o.pid, workshared: o.workshared, save: "never", sync: "never" } };
}

/** A lane (helper) cannot show the card: what it is told when the open model has not been allowed yet. */
export const openModelLaneRefusal = (title: string): string =>
	`Revit izmaiņa NAV izpildīta, un lietotājs to NENORAIDĪJA: aktīvais dokuments «${title}» nav darba kopija, un lietotājs vēl nav atļāvis strādāt šajā atvērtajā modelī. Atļauju prasa tikai galvenais aģents (tā partija parāda kartīti); atstāj Revit izmaiņas tam.`;
