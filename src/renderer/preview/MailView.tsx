// An Outlook message (.msg) as an e-mail (2.36.0: it showed as one block of text): subject, sender, recipients, date, the
// attachments (each opens with the PC's program), and the body as the message's own HTML with its inline pictures. The HTML is
// someone else's: it is drawn in a sandboxed frame without scripts, without the app's access and without loading anything from
// the web (only the pictures inside the message); its links open in the browser. Read in the main process (sources/view/msg-view.ts).
import { useEffect, useState } from "react";
import type { MailPerson, MailView as Mail } from "../../shared/doc-view-types";
import type { FileRoot } from "../../shared/api";
import { call, errText } from "../bridge";
import { Err } from "../ui";
import { tr } from "../i18n";
import { TextView } from "./TextView";

const who = (p: MailPerson) => (p.email ? `${p.name} <${p.email}>` : p.name);
const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} kB`);

/** The message's HTML inside its own page: nothing but the message's own pictures and styles may load. */
const page = (html: string) =>
	`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"><base target="_blank"><style>html,body{background:#fff;color:#000;margin:0}body{padding:14px 18px;font:14px/1.45 Calibri,Arial,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>${html.replace(/<meta\b[^>]*http-equiv[^>]*>/gi, "")}</body></html>`;

export function MailView({ projectId, fileRef, title, sourceId }: { projectId: string; fileRef: string; title: string; sourceId?: string }) {
	const [mail, setMail] = useState<Mail | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [mode, setMode] = useState<"mail" | "text">("mail");

	useEffect(() => {
		let gone = false;
		setMail(null);
		setError(null);
		call("mail.view", projectId, fileRef)
			.then((m) => !gone && setMail(m))
			.catch((e) => !gone && setError(errText(e)));
		return () => {
			gone = true;
		};
	}, [projectId, fileRef]);

	const openAttachment = (i: number) => call("mail.attachment", projectId, fileRef, i).catch((e) => setError(errText(e)));
	const openOriginal = () => {
		const f = /^file:([^:]+):(.*)$/.exec(fileRef);
		const p = sourceId ? call("sources.openOriginal", projectId, sourceId) : f ? call("files.open", projectId, f[1] as FileRoot["key"], f[2]!) : Promise.resolve();
		p.catch((e) => setError(errText(e)));
	};
	const date = mail?.date ? new Date(mail.date) : null;
	const files = mail?.attachments.map((a, i) => ({ ...a, i })).filter((a) => !a.inline) ?? [];

	return (
		<div className="fill-col">
			<div className="viewer-bar">
				<b>{title}</b>
				<span className="dim small">{!mail && !error ? tr("lasa vēstuli…") : ""}</span>
				<span className="grow" />
				{sourceId && (
					<button className="ghost small" title={tr("Teksts, ko aģents lasa no šī faila")} onClick={() => setMode(mode === "mail" ? "text" : "mail")}>
						{mode === "mail" ? tr("Teksts") : tr("Vēstule")}
					</button>
				)}
				<button className="ghost small" onClick={openOriginal}>{tr("Atvērt oriģinālu")}</button>
			</div>
			{error && <Err error={error} />}
			{mode === "text" && sourceId ? (
				<TextView sourceId={sourceId} title={title} bare />
			) : (
				mail && (
					<div className="mail fill-col">
						<div className="mail-head">
							<div className="mail-subject">{mail.subject || tr("(bez temata)")}</div>
							<div className="mail-grid">
								{mail.from && (
									<>
										<span className="dim">{tr("No")}</span>
										<span>{who(mail.from)}</span>
									</>
								)}
								{mail.to.length > 0 && (
									<>
										<span className="dim">{tr("Kam")}</span>
										<span>{mail.to.map(who).join("; ")}</span>
									</>
								)}
								{mail.cc.length > 0 && (
									<>
										<span className="dim">{tr("Kopija")}</span>
										<span>{mail.cc.map(who).join("; ")}</span>
									</>
								)}
								{date && !Number.isNaN(date.getTime()) && (
									<>
										<span className="dim">{tr("Nosūtīts")}</span>
										<span>{date.toLocaleString("lv-LV", { dateStyle: "long", timeStyle: "short" })}</span>
									</>
								)}
							</div>
							{files.length > 0 && (
								<div className="mail-att">
									{files.map((a) => (
										<button key={a.i} className="ghost small mail-file" title={tr("Atvērt ar datora programmu")} onClick={() => void openAttachment(a.i)}>
											📎 {a.name} <span className="dim">{size(a.size)}</span>
										</button>
									))}
								</div>
							)}
						</div>
						{mail.html ? (
							<iframe className="mail-body" title={mail.subject} sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={page(mail.html)} />
						) : (
							<div className="mail-text">{mail.text || tr("(vēstulē nav teksta)")}</div>
						)}
					</div>
				)
			)}
		</div>
	);
}
