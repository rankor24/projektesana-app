// The data model: the shapes every panel, check and agent tool uses (work plan, "Data model").
// Plain types and a few pure helpers, no I/O, so the renderer imports the same file.

/** Who did it: "user" is the person at the app (the one who decides), "agent" the AI, "app" the code itself.
 *  The person's name is not part of the role: it comes from the settings and is stamped where a decision is shown
 *  with attribution (Decision.name, a fact the user wrote). */
export type Who = "user" | "agent" | "app";

/** Shown where a decision has no stamped name (data written before names were kept, or no name in the settings). */
export const USER_LABEL = "lietotājs";

/** Data written before 2026-11-09 calls the user "boris". Mapped on read, in place, on freshly parsed JSON; the files on
 *  disk are not rewritten (the log is append-only, and each collection moves to "user" the next time it is written).
 *  Only the fields that hold an actor are touched: `by`, `plannedFrom`, and the `kind` of a user-written fact source. */
export function upgradeWho<T>(v: T): T {
	if (Array.isArray(v)) {
		for (const x of v) upgradeWho(x);
		return v;
	}
	if (v && typeof v === "object") {
		const o = v as Record<string, unknown>;
		for (const k of Object.keys(o)) {
			if (o[k] === "boris" && (k === "by" || k === "plannedFrom" || k === "kind")) o[k] = "user";
			else if (o[k] && typeof o[k] === "object") upgradeWho(o[k]);
		}
	}
	return v;
}

/** BIM stages of the timeline (design doc 0). */
export const BIM_STAGES = ["Koncept", "Skice", "Tehniskais", "Detalizācijas", "Būvniecība", "As-Built"] as const;
export type BimStage = (typeof BIM_STAGES)[number];

export interface Project {
	/** BD code, e.g. BD999 — the id of the data folder */
	id: string;
	name: string;
	/** office project folder (read-only source root) */
	root: string;
	createdAt: string;
}

// ---- sources -------------------------------------------------------------------------

export type SourceKind = "law" | "document" | "photoSurvey";
export type TextState = "ok" | "ocr" | "empty" | "unsupported" | "error" | "pending";

export interface Version {
	sha256: string;
	size: number;
	mtime: string;
	seenAt: string;
	textState: TextState;
	/** why the text state is not ok */
	textReason?: string;
	/** text cache file name under text\ (sha + .json) when text was read */
	textCache?: string;
	pages?: number;
}

export interface Signer {
	name: string;
	/** signing time as written in the signature */
	at: string | null;
	/** which signature file it came from */
	file: string;
}

export interface Source {
	id: string;
	kind: SourceKind;
	/** office folder key: 1.1.1 … 1.1.7 fixed, 1.1.8+ free */
	folderKey: string;
	/** relative to the project root; duplicates (same sha) share one Source */
	paths: string[];
	title: string;
	role: string;
	/** role came from the fixed folder map, from a remembered confirmation, or still needs the user */
	/** "document": the user set the role on this one document (Avoti); it wins over the folder's role */
	roleFrom: "folder" | "confirmed" | "unconfirmed" | "document";
	versions: Version[];
	signers: Signer[];
	/** for a file inside an .edoc: the container's relative path and the inner name */
	container?: { path: string; inner: string; containerSha?: string };
	/** photo survey: one Source per YYMMDD_FF folder */
	survey?: { date: string | null; count: number; folder: string };
}

// ---- facts and profile -----------------------------------------------------------------

export type FactState = "proposed" | "confirmed" | "rejected";

export type FactSource = { sourceId: string; sha: string; page: number; quote: string } | { kind: "user"; at: string; name?: string };

export interface Fact {
	id: string;
	key: string;
	/** the name project documentation uses for this value (agent's own keys); the screen shows it instead of the key */
	label?: string;
	value: string;
	source: FactSource;
	state: FactState;
	by: Who;
	at: string;
}

/** Profile keys (design doc 3). Each value in the profile is a Fact. */
export const PROFILE_KEYS = ["workType", "group", "procedure", "stagesInContract", "sections", "funding", "bim.bipPresent", "bim.lodByStage", "use", "totalAreaM2", "floorsAbove", "floorsBelow", "address", "cadastralNo"] as const;
export type ProfileKey = (typeof PROFILE_KEYS)[number];

export type Profile = Partial<Record<ProfileKey, Fact>>;

/** The profile is the newest non-rejected fact per profile key; a confirmed fact wins over a proposed one. */
export function profileOf(facts: Fact[]): Profile {
	const out: Profile = {};
	for (const key of PROFILE_KEYS) {
		const k = `profile.${key}`;
		const live = facts.filter((f) => f.key === k && f.state !== "rejected").sort((a, b) => (a.state === b.state ? b.at.localeCompare(a.at) : a.state === "confirmed" ? -1 : 1));
		if (live[0]) out[key] = live[0];
	}
	return out;
}

// ---- requirements, findings ------------------------------------------------------------

export type RequirementOrigin = "law" | "pu" | "bip" | "tn" | "permit" | "office";

export type Citation =
	| { kind: "law"; act: string; actId: string; actVersionDate: string | null; readOn: string; point: string; url: string; quote: string }
	| { kind: "document"; sourceId: string; sha: string; page: number; quote: string }
	/** the office standard document, read at run time from the file the user set (never shipped: it is company-internal) */
	| { kind: "office"; file: string; page: number; quote: string };

export interface AppliesTo {
	stages?: BimStage[];
	deliveries?: string[];
	sections?: string[];
	sheets?: string[];
}

export type RequirementStatus = "open" | "met" | "failed" | "justified";

export interface Requirement {
	id: string;
	origin: RequirementOrigin;
	citation: Citation;
	text: string;
	appliesTo: AppliesTo;
	checkId: string | null;
	status: RequirementStatus;
	evidence: string[];
	state: FactState;
	by: Who;
	at: string;
}

export type Severity = "error" | "warning" | "info";

export interface Where {
	sourceId?: string;
	page?: number;
	/** the text at that place (a value, a remark, a room name): the source opens at the page with it marked */
	quote?: string;
	sheet?: string;
	elementGuid?: string;
	roomNo?: string;
	deliveryId?: string;
	path?: string;
}

export interface Decision {
	by: Who;
	/** the user's name from the settings when the decision was made (absent in older data) */
	name?: string;
	at: string;
	reason: string;
}

/** one cited place a finding rests on: the viewer opens the source at the page with the quote marked */
export interface SourceRef {
	sourceId: string;
	page?: number;
	quote?: string;
	/** how the place reads in the list ("Talejas iela 1 — 1_pielikums, lpp. 4") */
	label: string;
}

export interface Finding {
	id: string;
	checkId: string;
	requirementId: string | null;
	severity: Severity;
	where: Where;
	/** every place the finding cites when it rests on several (the same value read in different documents) */
	refs?: SourceRef[];
	message: string;
	/** a stable key per check so a re-run updates the same finding instead of adding a copy */
	key: string;
	state: "open" | "closed" | "overridden";
	decision?: Decision;
	/** an agent's proposed justification, waiting for the user */
	proposal?: { reason: string; at: string };
	firstSeen: string;
	lastSeen: string;
}

// ---- deliveries, revisions, pins, notes, events -------------------------------------------------

/** PR = paskaidrojuma raksts (MK 529 route for simpler works) */
export type DeliveryKind = "SKICE" | "MBP" | "BP" | "PR" | "DT" | "STARP" | "custom";

export interface DeliveryItem {
	sheetNo: string | null;
	title: string;
	file: string;
	sha: string | null;
}

export interface Delivery {
	id: string;
	stage: BimStage;
	kind: DeliveryKind;
	label: string;
	plannedDate: string | null;
	plannedFrom?: "bip" | "user" | "agent";
	submittedDate: string | null;
	folder: string | null;
	items: DeliveryItem[];
	/** set = fingerprint of a draft's staged files when the check ran (7.6: the copy needs the set that was checked) */
	checksRun: { at: string; open: number; set?: string }[];
	sent?: { at: string; by: "user" };
	/** A delivery being made in the app (work plan 7.1): its items are the files in the staging folder (absolute paths in the
	 *  app's data folder) until the user copies it into 1.4_Nodevumi; then the real folder's delivery takes this id and keeps
	 *  this field, so checks, findings and history stay with it. */
	draft?: DeliveryDraft;
}

export interface DeliveryDraft {
	/** absolute: <data>\nodevumi\<KIND>\<YYMMDD> */
	stagingDir: string;
	startedAt: string;
	/** the delivery date the folder is named after (ISO) */
	date: string;
	/** folder relative to the project root, set by the copy (7.6) */
	copiedTo: string | null;
}

export interface Revision {
	id: string;
	at: string;
	trigger: "agentBatch" | "manualSave";
	ifc: string | null;
	sheets: string[];
	roomTable: string | null;
	summary: string;
	diffFromPrev: { added: number; removed: number; changed: number } | null;
}

/** The 3D camera of a pin in BimCraft's viewer space (three.js, Y up), so a click on the pin flies back to the same view. */
export interface PinCamera {
	position: [number, number, number];
	target: [number, number, number];
	fov: number;
}

/** The same view in IFC coordinates (metres, Z up) as a BCF perspective camera, for the pin's BCF topic. */
export interface PinViewpoint {
	kind: "perspective";
	viewPoint: [number, number, number];
	direction: [number, number, number];
	up: [number, number, number];
	fov: number;
}

/** A pin on a page (fractions of the page) or on a model element: its GlobalId, the model it was placed in, the view. */
export type PagePinTarget = { sheet?: string; sourceId?: string; page?: number; x: number; y: number; viewId?: string };
export type ElementPinTarget = { elementGuid: string; model?: string; camera?: PinCamera; viewpoint?: PinViewpoint };

/** What a comment on a page other than a model or a document points at (task 9.4): a thing the page shows. */
export const COORD_GROUPS = ["Novietne", "Hierarhija", "Stāvi"] as const;
export const TILE_IDS = ["findings", "delivery", "deadline", "coordination", "rooms", "stage", "attention", "facts", "changes", "folders"] as const;
export type ThingTarget =
	/** a coordination cell: one model × one group of the matrix */
	| { thing: "cell"; model: string; group: (typeof COORD_GROUPS)[number] }
	/** a change between two versions: the row, the side it is on, and a region of the page it points at (page fractions) */
	| { thing: "change"; version: string; side: "A" | "B"; region?: { x: number; y: number; w: number; h: number } }
	| { thing: "room"; no: string; floor?: string }
	| { thing: "fact"; key: string }
	| { thing: "tile"; id: (typeof TILE_IDS)[number] }
	/** one row of a delivery's checklist */
	| { thing: "item"; delivery: string; item: string }
	| { thing: "requirement"; id: string }
	| { thing: "finding"; id: string };
export type PinTarget = PagePinTarget | ElementPinTarget | ThingTarget;

/** What the user means by a comment: how he steers the agent. A plain note is `note`. */
export const PIN_INTENTS = ["note", "fix", "correct", "mark", "colour", "boundary", "accept", "reject", "override", "justify", "block", "approve", "move-date"] as const;
export type PinIntent = (typeof PIN_INTENTS)[number];

/** A mark drawn on a 2D page (page fractions) or over a 3D view (fractions of the view at the pin's camera). */
export interface Markup {
	shape: "line" | "circle" | "rect" | "free";
	/** line, rect: two points (corners); circle: centre and a point on the edge; free: 2 to 200 points */
	points: [number, number][];
}

export interface Pin {
	id: string;
	target: PinTarget;
	text: string;
	comments: { by: Who; at: string; text: string }[];
	by: Who;
	at: string;
	/** open → resolved (agent says done) → closed (the user) */
	state: "open" | "resolved" | "closed";
	findingId: string | null;
	requirementId: string | null;
	/** what the user means (task 9.4); absent = a plain note */
	intent?: PinIntent;
	/** marks drawn with the comment (task 9.4) */
	markup?: Markup[];
}

/** `gate`, `risk` and `change` belong to process mode (14.3 on): agents and code write them, the notes form does not offer them. */
export type NoteType = "decision" | "answer" | "learning" | "question" | "gate" | "risk" | "change";

export interface Note {
	id: string;
	type: NoteType;
	title: string;
	body: string;
	refs: string[];
	by: Who;
	at: string;
	/** office memory only (task 8.8): the project note this was lifted from */
	from?: { project: string; note: string };
	/** office memory only: an agent's note waits as "proposed" until the user accepts it */
	state?: "proposed";
	/** which agent wrote it (task 10.2) */
	agent?: string;
	/** mail between agents: the addressee, the topic, the stage, whether it is still open, whether the lead has reviewed it */
	to?: string;
	topic?: string;
	stage?: string;
	status?: "open" | "closed";
	reviewed?: boolean;
	/** a decision the user cancelled (task 12.3): this note cancels the note with that id. Written only by `notes.cancel`, never by an agent's tool */
	cancels?: string;
}

export interface Event {
	seq: number;
	at: string;
	by: string;
	kind: string;
	data?: Record<string, unknown>;
}

/** The JSON collections of a project's data folder. */
/** A thing the user or the agent wants done in a project (task 8.5). The agent only proposes one; the user accepts it (open),
 *  finishes it (done) or drops it. It may point at the finding, pin or delivery it came from. */
export interface ChecklistItem {
	id: string;
	text: string;
	done: boolean;
}
export type TaskPriority = "low" | "normal" | "high";

export interface Task {
	id: string;
	title: string;
	/** ISO date or null */
	due: string | null;
	/** the first day of a task that lasts (the Gantt bar runs start → due); without it the task is the day of `due` */
	start?: string;
	priority?: TaskPriority;
	assignee?: string;
	checklist?: ChecklistItem[];
	state: "proposed" | "open" | "done";
	refs: { findingId?: string; pinId?: string; deliveryId?: string };
	note?: string;
	by: Who;
	at: string;
	doneAt?: string;
}

/** The plan above the chat input (task 9.2): one document per project. */
export interface PlanDoc {
	steps: import("../shared/plan.js").PlanStep[];
	by: Who;
	at: string;
	/** the user changed it and no prompt has carried the change yet */
	pending: boolean;
}

export interface Collections {
	sources: Source[];
	facts: Fact[];
	requirements: Requirement[];
	findings: Finding[];
	deliveries: Delivery[];
	pins: Pin[];
	revisions: Revision[];
	tasks: Task[];
	/** zero or one document */
	plan: PlanDoc[];
}

export type CollectionName = keyof Collections;
export const COLLECTIONS: CollectionName[] = ["sources", "facts", "requirements", "findings", "deliveries", "pins", "revisions", "tasks", "plan"];

/** BD code from an office folder name: "BD427-2026_Pilseta_Iela 9" → "BD427"; a prefix such as "AU_" (autoruzraudzība)
 *  before the code is allowed. */
export function bdCodeOf(folderName: string): string | null {
	const m = /^\s*(?:[A-Z]{1,4}_)?(BD\s?\d{3,4})(?![\d])/i.exec(folderName);
	return m ? m[1].replace(/\s/, "").toUpperCase() : null;
}

export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
