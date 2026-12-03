// A citation opens its proof: the source at the cited page with the quoted text marked (PdfView finds it in the text layer, or by
// OCR on a scanned page). One opener for every place that shows a citation — the fact card, Prasības (citations and findings),
// the profile, Ekspertīze, the search, the chat's activity — so all of them turn the page and mark the quote the same way.
import type { SourceRef } from "../core/model";
import { ui } from "./state";

export interface CiteTarget {
	sourceId: string;
	page?: number | null;
	quote?: string | null;
}

/** Opens the source at the page with the quote marked (ui.show stamps the jump, so a second click turns the page again). */
export function openCite(c: CiteTarget): void {
	ui.show({ kind: "source", sourceId: c.sourceId, ...(c.page ? { page: c.page } : {}), ...(c.quote?.trim() ? { quote: c.quote.trim() } : {}) });
}

/** A search hit's text as a quote: its start, without the "…" of a cut chunk (enough to find the place, short enough to match). */
export const snippetQuote = (text: string): string => text.replace(/…/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);

/** Every place a finding cites, as small links under it: each opens its document at the page with the value marked. */
export function CiteLinks({ refs }: { refs: SourceRef[] }) {
	if (!refs.length) return null;
	return (
		<div className="cite-links">
			{refs.map((r, i) => (
				<button
					key={`${r.sourceId}:${r.page ?? ""}:${i}`}
					className="small ghost"
					title={r.quote ? `„${r.quote}”` : r.label}
					onClick={(e) => {
						// the finding's card under it picks the comment subject on click: the link only opens the proof
						e.stopPropagation();
						openCite(r);
					}}
				>
					{r.quote ? <b>{r.quote.length > 48 ? `${r.quote.slice(0, 46)}…` : r.quote}</b> : null}
					{r.quote ? " · " : ""}
					<span className="dim">{r.label}</span>
				</button>
			))}
		</div>
	);
}
