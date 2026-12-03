// Old Office files made viewable: .doc / .rtf → PDF (Word), .xls → .xlsx (Excel), through resources/office-preview.ps1 under
// the same cross-process Office lock and clean-up as the text reader (office-com.ts, office-procs.ts). Each file is converted
// once: the copy is kept by the file's content hash in the project's app folder (<store>/preview-cache), never next to the
// original, and the original is opened read-only.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { officeHas } from "../text/office-com.js";
import { officeLockDir, withOfficeCleanup } from "../text/office-procs.js";

export type PreviewKind = "pdf" | "xlsx";
export type OfficeConvert = (input: string, kind: PreviewKind, out: string) => Promise<{ ok: boolean; reason?: string }>;

/** Runs the helper once: `input` → `out` (pdf through Word, xlsx through Excel). */
export function officeConvert(script: string, appDir?: string, timeoutMs = 180_000): OfficeConvert {
	return async (input, kind, out) => {
		if (!existsSync(script)) return { ok: false, reason: `Office palīgs nav atrasts: ${script}` };
		const app = kind === "pdf" ? "doc" : "xls";
		if (!(await officeHas(app))) return { ok: false, reason: kind === "pdf" ? "Šo failu rāda caur Microsoft Word, bet Word šajā datorā nav instalēts." : "Šo failu rāda caur Microsoft Excel, bet Excel šajā datorā nav instalēts." };
		const run = () =>
			new Promise<{ ok: boolean; reason?: string }>((resolve) => {
				execFile(
					"powershell.exe",
					["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", input, "-Kind", kind, "-Out", out],
					{ windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024, encoding: "utf8" },
					(err, stdout, stderr) => {
						const line = stdout.split(/\r?\n/).find((l) => l.trim().startsWith("{"));
						if (!line) return resolve({ ok: false, reason: `Office palīgs: ${err?.message ?? ""} ${stderr || stdout}`.trim().slice(0, 400) });
						try {
							const j = JSON.parse(line) as { ok?: boolean; reason?: string };
							resolve(j.ok ? { ok: true } : { ok: false, reason: j.reason ?? "Office kļūda" });
						} catch {
							resolve({ ok: false, reason: `Office palīgs atbildēja ne JSON: ${line.slice(0, 300)}` });
						}
					},
				);
			});
		return withOfficeCleanup(kind === "pdf" ? "WINWORD.EXE" : "EXCEL.EXE", run, (r) => !r.ok, { dir: officeLockDir(appDir), timeoutMs }).catch((e) => ({
			ok: false,
			reason: `Office: ${e instanceof Error ? e.message : String(e)}`,
		}));
	};
}

const running = new Map<string, Promise<Uint8Array>>();

/** The viewable copy of `bytes` (a file with extension `ext`), made once and kept in `cacheDir` by content. */
export function previewCopy(cacheDir: string, bytes: Uint8Array, ext: string, kind: PreviewKind, convert: OfficeConvert | undefined): Promise<Uint8Array> {
	const sha = createHash("sha256").update(bytes).digest("hex");
	const out = join(cacheDir, `${sha}.${kind}`);
	if (existsSync(out)) return Promise.resolve(new Uint8Array(readFileSync(out)));
	const busy = running.get(out);
	if (busy) return busy;
	const job = (async () => {
		if (!convert) throw new Error("Office pārveidošana šeit nav pieejama.");
		mkdirSync(cacheDir, { recursive: true });
		// Office gets a copy named by the hash: the original's path may be long, on a network drive or open in Word
		const input = join(cacheDir, `${sha}.src${ext}`);
		const tmp = join(cacheDir, `${sha}.part.${kind}`);
		writeFileSync(input, bytes);
		try {
			const r = await convert(input, kind, tmp);
			if (!r.ok || !existsSync(tmp)) throw new Error(r.reason ?? "Office nepārveidoja failu.");
			renameSync(tmp, out);
			return new Uint8Array(readFileSync(out));
		} finally {
			rmSync(input, { force: true });
			rmSync(tmp, { force: true });
		}
	})().finally(() => running.delete(out));
	running.set(out, job);
	return job;
}
