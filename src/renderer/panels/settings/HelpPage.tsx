// Iestatījumi → Lietotne → Palīdzība: the user documentation, one topic per page or tool of the app (what it is for, what you do there, what
// the agent does there). The texts are Markdown files in docs/user/lv and docs/user/en (same file names, numbered for the order), bundled into
// the app at build time, so one source serves this page and anyone who opens the folder. The app's own language decides which set shows first;
// the LV / EN switch reads the other without changing the app. The search box filters topics by words in the title or the text.
import { useMemo, useState } from "react";
import { getLang, tr } from "../../i18n";
import { Markdown } from "../../shell/Markdown";
import { LangSwitch } from "./WhatsNewPage";

const files = import.meta.glob("../../../../docs/user/*/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

interface Topic {
	id: string;
	title: string;
	body: string;
}

/** The topics of one language, in file-name order; the first "# " line is the title, the rest is the body. */
function topicsOf(lang: "lv" | "en"): Topic[] {
	const out: Topic[] = [];
	for (const [path, raw] of Object.entries(files)) {
		const m = path.match(/\/docs\/user\/(lv|en)\/([^/]+)\.md$/);
		if (!m || m[1] !== lang) continue;
		const text = raw.replace(/\r\n/g, "\n");
		const t = text.match(/^#\s+(.+)$/m);
		out.push({ id: m[2]!, title: t ? t[1]!.trim() : m[2]!, body: t ? text.replace(t[0], "").trim() : text });
	}
	return out.sort((a, b) => a.id.localeCompare(b.id));
}

export function HelpPage() {
	const [lang, setPageLang] = useState<"lv" | "en">(getLang());
	const [query, setQuery] = useState("");
	const [sel, setSel] = useState<string | null>(null);
	const all = useMemo(() => topicsOf(lang), [lang]);
	const q = query.trim().toLocaleLowerCase();
	const list = q ? all.filter((t) => (t.title + "\n" + t.body).toLocaleLowerCase().includes(q)) : all;
	const chosen = list.find((t) => t.id === sel) ?? list[0] ?? null;
	return (
		<section className="st-block" data-settings-block="help">
			<div className="row" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
				<input type="search" className="grow" style={{ minWidth: 160, maxWidth: 320 }} value={query} placeholder={tr("Meklēt palīdzībā…")} aria-label={tr("Meklēt palīdzībā")} onChange={(e) => setQuery(e.target.value)} />
				<LangSwitch lang={lang} onLang={setPageLang} />
			</div>
			{all.length === 0 ? (
				<div className="dim">{tr("no data: palīdzības tekstu šajā būvē nav.")}</div>
			) : !chosen ? (
				<div className="dim">{tr("Nekas neatbilst «{query}».", { query: query.trim() })}</div>
			) : (
				<div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start" }}>
					<div style={{ display: "flex", flexDirection: "column", gap: 2, flex: "0 1 200px", maxHeight: 520, overflowY: "auto" }} role="listbox" aria-label={tr("Palīdzības temati")}>
						{list.map((t) => (
							<button key={t.id} role="option" aria-selected={t.id === chosen.id} className={`ghost ${t.id === chosen.id ? "on" : ""}`} style={{ textAlign: "left" }} onClick={() => setSel(t.id)}>
								{t.title}
							</button>
						))}
					</div>
					<div style={{ minWidth: 0, flex: "1 1 320px" }}>
						<div className="section-title">{chosen.title}</div>
						<Markdown text={chosen.body} />
					</div>
				</div>
			)}
		</section>
	);
}
