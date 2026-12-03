// How a fact is named and written on screen: the way project documentation says it, never the storage key.
// The key (bim.coordinates.northingMm) is the code's address for a value; the user reads "Ziemeļu koordināta (N)" and
// "315 000,000 m". Order: a name this file knows (in both UI languages) → the name the agent gave with set_fact (Latvian) →
// the key turned into words. Values whose key carries a unit (…Mm, …M2, …Deg) are written in that unit, locale-formatted.
// Node-free and pure, so the renderer and the tests use the same functions.
import { getLang, type Lang } from "./i18n.js";

type Bi = { lv: string; en: string };

/** Fixed names: the profile fields and the values every BIM project has. */
const KNOWN: Record<string, Bi> = {
	"profile.workType": { lv: "Būvniecības veids", en: "Type of construction" },
	"profile.group": { lv: "Ēkas grupa", en: "Building group" },
	"profile.procedure": { lv: "Procedūra", en: "Procedure" },
	"profile.stagesInContract": { lv: "Stadijas līgumā", en: "Stages in contract" },
	"profile.sections": { lv: "Sadaļas", en: "Sections" },
	"profile.funding": { lv: "Finansējums", en: "Funding" },
	"profile.bim.bipPresent": { lv: "BIP ir", en: "BEP present" },
	"profile.bim.lodByStage": { lv: "LOD pa stadijām", en: "LOD by stage" },
	"profile.use": { lv: "Lietošanas veids", en: "Use" },
	"profile.totalAreaM2": { lv: "Kopējā platība", en: "Total area" },
	"profile.floorsAbove": { lv: "Virszemes stāvi", en: "Floors above ground" },
	"profile.floorsBelow": { lv: "Pazemes stāvi", en: "Floors below ground" },
	"profile.address": { lv: "Adrese", en: "Address" },
	"profile.cadastralNo": { lv: "Kadastra apzīmējums", en: "Cadastral designation" },
	"profile.stageDates": { lv: "Stadiju termiņi", en: "Stage deadlines" },

	"bim.coordinates.system": { lv: "Koordinātu un augstumu sistēma", en: "Coordinate and height system" },
	"bim.coordinates.northingMm": { lv: "Ziemeļu koordināta (N)", en: "Northing (N)" },
	"bim.coordinates.eastingMm": { lv: "Austrumu koordināta (E)", en: "Easting (E)" },
	"bim.coordinates.elevationMm": { lv: "Augstuma atzīme (Z)", en: "Elevation (Z)" },
	"bim.coordinates.projectNorthDeg": { lv: "Pagrieziens pret patiesajiem ziemeļiem", en: "Angle to true north" },
	"bim.ifc.building.assignment": { lv: "IFC ēku sadalījums (IfcBuilding)", en: "IFC building breakdown (IfcBuilding)" },
};

/** bim.ifc.<entity>.<attribute>: the IFC spatial hierarchy, named the way a BIP names it. */
const IFC_ENTITY: Record<string, { ifc: string } & Bi> = {
	project: { ifc: "IfcProject", lv: "IFC projekta", en: "IFC project" },
	site: { ifc: "IfcSite", lv: "IFC zemesgabala", en: "IFC site" },
	building: { ifc: "IfcBuilding", lv: "IFC ēkas", en: "IFC building" },
	storey: { ifc: "IfcBuildingStorey", lv: "IFC stāva", en: "IFC storey" },
	buildingStorey: { ifc: "IfcBuildingStorey", lv: "IFC stāva", en: "IFC storey" },
	space: { ifc: "IfcSpace", lv: "IFC telpas", en: "IFC space" },
};
const IFC_ATTR: Record<string, { ifc: string } & Bi> = {
	name: { ifc: "Name", lv: "nosaukums", en: "name" },
	longName: { ifc: "LongName", lv: "pilnais nosaukums", en: "long name" },
	description: { ifc: "Description", lv: "apraksts", en: "description" },
	objectType: { ifc: "ObjectType", lv: "objekta tips", en: "object type" },
	phase: { ifc: "Phase", lv: "fāze", en: "phase" },
};

/** First segment of an agent's own key → the document it came from, for keys nobody named. */
const SECTION: Record<string, Bi> = {
	bim: { lv: "BIM", en: "BIM" },
	topo: { lv: "Topogrāfija", en: "Topographic survey" },
	tn: { lv: "Tehniskie noteikumi", en: "Technical conditions" },
	pu: { lv: "Projektēšanas uzdevums", en: "Design brief" },
	taa: { lv: "Tehniskās apsekošanas atzinums", en: "Technical survey report" },
	building: { lv: "Ēka", en: "Building" },
	contract: { lv: "Līgums", en: "Contract" },
	property: { lv: "Īpašums", en: "Property" },
};

/** Unit carried by the key's last segment. Only these suffixes: "…M" alone is too often part of a word. */
const UNIT = /(Mm|M2|M3|Deg|Pct)$/;

const pick = (b: Bi, lang: Lang) => b[lang];

/** camelCase / snake_case → "words in lower case"; a unit suffix is dropped (the value carries it). */
function words(seg: string): string {
	const s = seg.replace(UNIT, "").replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").trim().toLowerCase();
	return s || seg;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function ifcLabel(key: string, lang: Lang): string | null {
	const m = /^bim\.ifc\.([a-zA-Z]+)\.([a-zA-Z]+)$/.exec(key);
	if (!m) return null;
	const e = IFC_ENTITY[m[1]!];
	if (!e) return null;
	const a = IFC_ATTR[m[2]!];
	const attr = a ? pick(a, lang) : words(m[2]!);
	return `${pick(e, lang)} ${attr} (${e.ifc}${a ? ` ${a.ifc}` : ""})`;
}

/** The name the user reads for a fact key. `given` = the agent's own name for it (set_fact label), if any. */
export function factLabel(key: string, given?: string, lang: Lang = getLang()): string {
	const k = key.startsWith("profile.") || !KNOWN[`profile.${key}`] ? key : `profile.${key}`;
	const known = KNOWN[k];
	if (known) return pick(known, lang);
	const ifc = ifcLabel(key, lang);
	if (ifc) return ifc;
	if (given?.trim()) return given.trim();
	const segs = key.replace(/^profile\./, "").split(".");
	const head = SECTION[segs[0]!];
	const rest = (head ? segs.slice(1) : segs).map(words).join(" — ");
	return head ? (rest ? `${pick(head, lang)}: ${rest}` : pick(head, lang)) : cap(rest);
}

/** Label lookup over a list of facts: the first label any fact of that key carries (a user-typed value has none). */
export function labelLookup(facts: { key: string; label?: string }[], lang: Lang = getLang()): (key: string) => string {
	const given = new Map<string, string>();
	for (const f of facts) if (f.label && !given.has(f.key)) given.set(f.key, f.label);
	return (key) => factLabel(key, given.get(key), lang);
}

const num = (v: string): number | null => {
	const t = v.trim().replace(/\s/g, "").replace(",", ".");
	return /^[+-]?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};
const fmt = (n: number, digits: number, lang: Lang, min = digits) =>
	new Intl.NumberFormat(lang === "lv" ? "lv-LV" : "en-GB", { minimumFractionDigits: min, maximumFractionDigits: digits }).format(n);

/** Decimal degrees → 7°48′57″ (seconds rounded; a negative angle keeps its sign). */
function dms(deg: number): string {
	const sign = deg < 0 ? "−" : "";
	let total = Math.round(Math.abs(deg) * 3600);
	const d = Math.floor(total / 3600);
	total -= d * 3600;
	const m = Math.floor(total / 60);
	const s = total - m * 60;
	return `${sign}${d}°${String(m).padStart(2, "0")}′${String(s).padStart(2, "0")}″`;
}

/** The value as documentation writes it. Text and non-numbers pass through unchanged. */
export function factValue(key: string, value: string, lang: Lang = getLang()): string {
	const unit = UNIT.exec(key.split(".").pop() ?? "")?.[1];
	const n = unit ? num(value) : null;
	if (n === null) return value;
	switch (unit) {
		case "Mm": {
			// survey coordinates and elevations are written in metres to the millimetre; other lengths stay in mm
			if (/coordinat|northing|easting|elevation|level|altitude/i.test(key)) {
				const m = fmt(n / 1000, 3, lang);
				return /elevation|level|altitude/i.test(key) ? `${n > 0 ? "+" : ""}${m} m` : `${m} m`;
			}
			return `${fmt(n, 1, lang, 0)} mm`;
		}
		case "M2":
			return `${fmt(n, 2, lang, 0)} m²`;
		case "M3":
			return `${fmt(n, 2, lang, 0)} m³`;
		case "Pct":
			return `${fmt(n, 2, lang, 0)} %`;
		case "Deg":
			return dms(n);
	}
	return value;
}
