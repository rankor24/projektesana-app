// Which document view draws a file that is not a PDF, DWG or IFC: Word and Markdown (DocView), workbooks (SheetView), old Word
// and RTF (the PDF Word prints, in the PDF view with its comments), Outlook messages (MailView). The same choice for a scanned
// source and for a file opened from the Faili tab. Anything else stays in the text view.
import { useEffect, useState } from "react";
import { call, errText } from "../bridge";
import { Err } from "../ui";
import { tr } from "../i18n";
import { DocView, isDocExt } from "./DocView";
import { MailView } from "./MailView";
import { SheetView } from "./SheetView";
import { SourcePdf } from "./SourcePdf";
import { TextView } from "./TextView";

const SHEET = new Set([".xlsx", ".xlsm", ".xls"]);
const OLD_WORD = new Set([".doc", ".rtf"]);

/** The file types a document view draws (the rest stay in the text view, or open with the PC's program from Faili). */
export const isViewExt = (ext: string): boolean => {
	const e = ext.toLowerCase();
	return isDocExt(e) || SHEET.has(e) || OLD_WORD.has(e) || e === ".msg";
};

export function FileView(p: { projectId: string; fileRef: string; title: string; ext: string; sourceId?: string; page?: number; jump?: number; quote?: string; paneIndex?: number; focused?: boolean }) {
	const e = p.ext.toLowerCase();
	if (isDocExt(e)) return <DocView projectId={p.projectId} fileRef={p.fileRef} title={p.title} ext={e} sourceId={p.sourceId} page={p.page} jump={p.jump} />;
	if (SHEET.has(e)) return <SheetView projectId={p.projectId} fileRef={p.fileRef} title={p.title} sourceId={p.sourceId} page={p.page} />;
	if (e === ".msg") return <MailView projectId={p.projectId} fileRef={p.fileRef} title={p.title} sourceId={p.sourceId} />;
	if (OLD_WORD.has(e)) return <OfficePdf {...p} />;
	return p.sourceId ? <TextView sourceId={p.sourceId} title={p.title} page={p.page} /> : null;
}

/** An old Word / RTF file as the PDF Word prints: made once (Word starts, ~20 s), then straight from the app folder. */
function OfficePdf({ projectId, fileRef, title, sourceId, page, jump, quote, paneIndex, focused }: { projectId: string; fileRef: string; title: string; sourceId?: string; page?: number; jump?: number; quote?: string; paneIndex?: number; focused?: boolean }) {
	const [pdf, setPdf] = useState<Uint8Array | null>(null);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		let gone = false;
		setPdf(null);
		setError(null);
		call("office.pdf", projectId, fileRef)
			.then((b) => !gone && setPdf(b))
			.catch((x) => !gone && setError(errText(x)));
		return () => {
			gone = true;
		};
	}, [projectId, fileRef]);
	if (pdf) return <SourcePdf projectId={projectId} sourceId={sourceId} sheet={sourceId ? undefined : fileRef} title={title} page={page} jump={jump} quote={quote} paneIndex={paneIndex} focused={focused} load={() => Promise.resolve(pdf)} />;
	return (
		<div className="fill-col">
			<div className="viewer-bar">
				<b>{title}</b>
				<span className="dim small">{error ? "" : tr("Word sagatavo lapas… pirmo reizi tas aizņem līdz pusminūtei, tālāk atveras uzreiz")}</span>
			</div>
			{error && <Err error={error} />}
			{/* without Word the text is still there */}
			{error && sourceId && <TextView sourceId={sourceId} title={title} page={page} bare />}
		</div>
	);
}
