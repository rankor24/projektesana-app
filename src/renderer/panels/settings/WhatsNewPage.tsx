// Iestatījumi → Lietotne → Kas jauns: what each version changed for the user, newest first. Versions on the left, the chosen one's notes on
// the right (one column when the window is narrow). The text is Latvian and English side by side in src/shared/whats-new-data.ts; it shows in
// the app's language, and a small LV / EN switch on the page reads the other one without changing the whole app. Opening the page marks the
// installed version as seen, so the update notice (WhatsNewNotice.tsx) does not come again for it.
import { useEffect, useState } from "react";
import { call } from "../../bridge";
import { getLang, tr, trDyn } from "../../i18n";
import { Badge, useLoad } from "../../ui";
import { compareVersions, KIND_LABEL, WHATS_NEW, type ChangeKind } from "../../../shared/whats-new";
import { markSeen, seenVersion } from "./whats-new-seen";

const TONE: Record<ChangeKind, "ok" | "info" | "warn"> = { new: "ok", better: "info", fixed: "warn" };

/** A small LV / EN switch for the text of one page (the app's own language stays as set in Vispārīgi). */
export function LangSwitch({ lang, onLang }: { lang: "lv" | "en"; onLang: (l: "lv" | "en") => void }) {
	return (
		<div className="row" role="group" aria-label={tr("Teksta valoda")} style={{ gap: 4 }}>
			{(["lv", "en"] as const).map((l) => (
				<button key={l} className={`small ${lang === l ? "primary" : "ghost"}`} aria-pressed={lang === l} onClick={() => onLang(l)}>
					{l.toUpperCase()}
				</button>
			))}
		</div>
	);
}

export function WhatsNewPage() {
	const info = useLoad(() => call("app.info"), []);
	const installed = info.data?.version ?? null;
	const [lang, setPageLang] = useState<"lv" | "en">(getLang());
	const [sel, setSel] = useState<string | null>(null);
	const [seen] = useState<string | null>(() => seenVersion());
	useEffect(() => {
		if (installed) markSeen(installed);
	}, [installed]);
	// versions after the installed one are not shown: they are not on this computer
	const list = WHATS_NEW.filter((v) => !installed || compareVersions(v.version, installed) <= 0);
	const chosen = list.find((v) => v.version === sel) ?? list[0] ?? null;
	return (
		<section className="st-block" data-settings-block="whats-new">
			<div className="row" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
				<div className="dim small">{installed ? tr("Uzstādītā versija: {v}", { v: installed }) : tr("Lasa versiju…")}</div>
				<LangSwitch lang={lang} onLang={setPageLang} />
			</div>
			{list.length === 0 || !chosen ? (
				<div className="dim">{tr("no data: šai versijai nav izmaiņu apraksta.")}</div>
			) : (
				<div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start" }}>
					<div style={{ display: "flex", flexDirection: "column", gap: 2, flex: "0 1 200px", maxHeight: 460, overflowY: "auto" }} role="listbox" aria-label={tr("Versijas")}>
						{list.map((v) => {
							// nothing seen yet (first start after this page was added): only the installed version counts as new, not the whole history
							const isNew = seen === null ? v.version === installed : compareVersions(v.version, seen) > 0;
							return (
								<button key={v.version} role="option" aria-selected={v.version === chosen.version} className={`ghost ${v.version === chosen.version ? "on" : ""}`} style={{ textAlign: "left", display: "flex", justifyContent: "space-between", gap: 6 }} onClick={() => setSel(v.version)}>
									<span>
										<b>{v.version}</b> <span className="dim small">{v.date}</span>
									</span>
									{isNew && <Badge tone="info">{tr("jauns")}</Badge>}
								</button>
							);
						})}
					</div>
					<div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0, flex: "1 1 320px" }}>
						<div className="section-title">{tr("Versija {v}", { v: chosen.version })}</div>
						{chosen.changes.map((c, i) => (
							<div key={i} className="row" style={{ gap: 8, alignItems: "baseline" }}>
								<Badge tone={TONE[c.kind]}>{KIND_LABEL[c.kind][lang]}</Badge>
								<span style={{ minWidth: 0 }}>{c[lang]}</span>
							</div>
						))}
					</div>
				</div>
			)}
		</section>
	);
}
