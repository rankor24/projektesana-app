// The document views' data for files a browser cannot draw by itself (preview/SheetView.tsx, MailView.tsx, SourcePdf for old
// Word files): a workbook as cells with Excel's formatting, an Outlook message, and old Word / RTF files as the PDF Word prints.
// Refs are the ones the viewer already uses: "src:<sourceId>" or a Faili ref "file:<root>:<rel>". Nothing here writes into the
// project folder: converted copies and opened attachments live in the project's app folder.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Registry } from "../../core/registry.js";
import type { ProjectStore } from "../../core/store.js";
import type { Handlers } from "../../shared/api.js";
import { msgAttachment, msgView } from "../../sources/view/msg-view.js";
import { type OfficeConvert, previewCopy } from "../../sources/view/office-preview.js";
import { xlsxView } from "../../sources/view/xlsx-view.js";
import { refBytes } from "./compare.js";

type K = "workbook.view" | "mail.view" | "mail.attachment" | "office.pdf";

const extOf = (name: string) => (/\.[^.\\/:]+$/.exec(name)?.[0] ?? "").toLowerCase();

/** The file name behind a ref: the source's file (or its file inside a container) or the Faili path. */
export function refName(store: ProjectStore, ref: string): string {
	if (!ref.startsWith("src:")) return ref;
	const s = store.read("sources").find((x) => x.id === ref.slice(4));
	if (!s) throw new Error(`Avots ${ref.slice(4)} nav atrasts.`);
	return s.container?.inner ?? s.paths.find((p) => !p.includes("::")) ?? s.paths[0]?.split("::")[1] ?? "";
}

const WORKBOOK = /\.(xlsx|xlsm|xls)$/i;
const OLD_WORD = /\.(doc|rtf)$/i;
const MSG = /\.msg$/i;

export function docViewHandlers(d: { registry: Registry; openPath(p: string): Promise<string>; officeConvert?: OfficeConvert }): Pick<Handlers, K> {
	const cacheDir = (store: ProjectStore) => join(store.dir, "preview-cache");
	const bytesOf = (store: ProjectStore, ref: string, ok: RegExp) => {
		const name = refName(store, ref);
		if (!ok.test(name)) throw new Error(`Nepareizs faila veids: ${name || ref}`);
		return { bytes: refBytes(store, ref, ok), ext: extOf(name) };
	};
	return {
		"workbook.view": async (id, ref) => {
			const store = d.registry.store(id);
			const { bytes, ext } = bytesOf(store, ref, WORKBOOK);
			if (ext !== ".xls") return xlsxView(bytes);
			// the old binary workbook: Excel saves an xlsx copy once, the same view reads it
			return { ...xlsxView(await previewCopy(cacheDir(store), bytes, ext, "xlsx", d.officeConvert)), converted: true };
		},
		"office.pdf": async (id, ref) => {
			const store = d.registry.store(id);
			const { bytes, ext } = bytesOf(store, ref, OLD_WORD);
			return previewCopy(cacheDir(store), bytes, ext, "pdf", d.officeConvert);
		},
		"mail.view": (id, ref) => {
			const store = d.registry.store(id);
			return msgView(bytesOf(store, ref, MSG).bytes);
		},
		"mail.attachment": async (id, ref, index) => {
			const store = d.registry.store(id);
			const { bytes } = bytesOf(store, ref, MSG);
			const a = msgAttachment(bytes, index);
			// a copy per message in the app folder, opened with the PC's program for its type
			const dir = join(cacheDir(store), "attachments", createHash("sha256").update(bytes).digest("hex").slice(0, 16));
			mkdirSync(dir, { recursive: true });
			const safe = a.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").slice(0, 150) || `pielikums_${index + 1}`;
			const path = join(dir, safe);
			if (!existsSync(path)) writeFileSync(path, a.content);
			const err = await d.openPath(path);
			if (err) throw new Error(err);
		},
	};
}
