// An Outlook message (.msg) as the mail view draws it (preview/MailView.tsx): who wrote to whom and when, the body as the
// message's own HTML (or the HTML Outlook keeps wrapped inside its compressed RTF body, or the plain text), inline pictures
// as data: URLs, and the attachment list. Read from the file itself (msgreader), so no Outlook is needed and Outlook's
// "a program is trying to access e-mail addresses" prompt never comes up.
import { createRequire } from "node:module";
import type { MailPerson, MailView } from "../../shared/doc-view-types.js";

type FieldsData = import("@kenjiuno/msgreader").FieldsData;
type MsgReaderCtor = new (b: ArrayBuffer | DataView) => { getFileData(): FieldsData; getAttachment(a: number | FieldsData): { fileName: string; content: Uint8Array } };
const require = createRequire(import.meta.url);
const MsgReader = (require("@kenjiuno/msgreader") as { default: MsgReaderCtor }).default;
const { decompressRTF } = require("@kenjiuno/decompressrtf") as { decompressRTF: (input: number[]) => number[] };
const { deEncapsulateSync } = require("rtf-stream-parser") as typeof import("rtf-stream-parser");

/** Inline pictures larger than this stay in the attachment list only. */
const INLINE_MAX = 8 * 1024 * 1024;
const IMAGE_TYPE: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp", svg: "image/svg+xml" };

/** An RTF code page ("cp1257") through the runtime's own decoders; Latvian letters in an old message come out right. */
function decodeCp(buf: Buffer, enc: string): string {
	const n = /^cp(\d+)$/i.exec(enc)?.[1];
	const label = !n ? enc : n === "65001" ? "utf-8" : n === "20127" ? "us-ascii" : ["874", "1250", "1251", "1252", "1253", "1254", "1255", "1256", "1257", "1258"].includes(n) ? `windows-${n}` : n === "866" ? "ibm866" : `windows-${n}`;
	try {
		return new TextDecoder(label).decode(buf);
	} catch {
		return new TextDecoder("windows-1252").decode(buf);
	}
}

/** The HTML (or text) Outlook stored inside the compressed RTF body; null when the RTF is a real RTF document. */
function bodyFromRtf(compressed: Uint8Array): { html?: string; text?: string } | null {
	const rtf = Buffer.from(decompressRTF(Array.from(compressed)));
	try {
		const r = deEncapsulateSync(rtf, { decode: decodeCp, mode: "either", warn: () => undefined });
		const s = typeof r.text === "string" ? r.text : r.text.toString("utf8");
		return r.mode === "html" ? { html: s } : { text: s };
	} catch {
		return null;
	}
}

const person = (name?: string, email?: string): MailPerson | null => {
	const n = (name ?? "").trim();
	const e = (email ?? "").trim();
	if (!n && !e) return null;
	return { name: n || e, ...(e && e !== n && /@/.test(e) ? { email: e } : {}) };
};

const readerOf = (buf: Uint8Array) => new MsgReader(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);

/** One attachment's name and bytes (the mail view's «Atvērt»); an attached message comes out as its own .msg. */
export function msgAttachment(buf: Uint8Array, index: number): { name: string; content: Uint8Array } {
	const reader = readerOf(buf);
	const d = reader.getFileData();
	const a = d.attachments?.[index];
	if (!a) throw new Error(`Vēstulei nav pielikuma nr. ${index + 1}.`);
	const got = reader.getAttachment(index);
	return { name: got.fileName || a.fileName || `pielikums_${index + 1}`, content: got.content };
}

export function msgView(buf: Uint8Array): MailView {
	const reader = readerOf(buf);
	const d = reader.getFileData();
	if (d.error) throw new Error(`Outlook vēstuli nevar nolasīt: ${d.error}`);
	const recips = (d.recipients ?? []).map((r) => ({ p: person(r.name, r.smtpAddress ?? r.email), type: r.recipType ?? "to" }));
	const to = recips.filter((r) => r.type === "to" && r.p).map((r) => r.p!);
	const cc = recips.filter((r) => r.type === "cc" && r.p).map((r) => r.p!);

	let html: string | undefined = d.bodyHtml || (d.html ? new TextDecoder("utf-8").decode(d.html) : undefined);
	let text: string | undefined;
	if (!html && d.compressedRtf?.length) {
		const fromRtf = bodyFromRtf(d.compressedRtf);
		html = fromRtf?.html;
		text = fromRtf?.text;
	}
	if (!html && !text) text = d.body ?? "";

	const attachments: MailView["attachments"] = [];
	(d.attachments ?? []).forEach((a, i) => {
		const name = a.fileName ?? a.fileNameShort ?? a.name ?? `pielikums ${i + 1}`;
		const cid = (a.pidContentId ?? "").replace(/^<|>$/g, "");
		const ext = (/\.([^.]+)$/.exec(name)?.[1] ?? "").toLowerCase();
		const mime = a.attachMimeTag || IMAGE_TYPE[ext];
		// a picture the HTML shows by its Content-ID becomes part of the body
		const used = !!(html && cid && html.includes(`cid:${cid}`));
		if (used && mime?.startsWith("image/") && (a.contentLength ?? 0) <= INLINE_MAX) {
			try {
				const content = reader.getAttachment(i).content;
				const url = `data:${mime};base64,${Buffer.from(content).toString("base64")}`;
				html = html!.split(`cid:${cid}`).join(url);
			} catch {
				/* the picture stays a broken link; the attachment is still listed */
			}
		}
		attachments.push({ name, size: a.contentLength ?? 0, inline: used || !!a.attachmentHidden });
	});

	return {
		subject: d.subject ?? "",
		from: person(d.senderName, d.senderSmtpAddress ?? d.senderEmail),
		to,
		cc,
		date: d.clientSubmitTime ?? d.messageDeliveryTime ?? d.creationTime,
		...(html ? { html } : { text: text ?? "" }),
		attachments,
	};
}
