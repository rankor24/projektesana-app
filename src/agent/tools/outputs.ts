// The output register for agents (core/outputs.ts): what was output in this project, every version, and filing a file the agent made
// by a route the app did not see as an output (a script, a shell command). Without list_outputs an agent forgets after a compaction or
// in a new thread what it produced and starts a "v1" again; with it, it finds the series and continues it.
import { copyFileSync, existsSync, statSync } from "node:fs";
import { basename, extname, isAbsolute, join, relative } from "node:path";
import { z } from "zod";
import { isInside } from "../../core/guard.js";
import { autoKey, freeName, listOutputs, nextCheckName, outputDir, outputSeriesKey, recordOutput, safePart, setFile, stageFolder, versionLine, type OutputSeries } from "../../core/outputs.js";
import { storeOf } from "./context.js";
import { officeRoots, resolveRead } from "./project-write.js";
import { tool, type ToolDef } from "./tool.js";

const PURPOSE_LABEL: Record<OutputSeries["purpose"], string> = { set: "komplekts", check: "pārbaude", work: "darba fails" };

/** One line per series: its latest version, how many, when, who, and whether anybody said what it is. */
export function seriesLine(s: OutputSeries): string {
	const last = s.versions[s.versions.length - 1];
	const where = [s.stage, s.set ?? s.topic].filter(Boolean).join(" / ");
	const who = last.agent ?? last.by;
	return `${s.id} · ${s.title} · ${PURPOSE_LABEL[s.purpose]}${where ? ` (${where})` : ""} · v${last.v} ${last.at.slice(0, 16).replace("T", " ")} · ${who}${last.filed ? "" : " · nav iesniegts (atrasts pēc komandas)"}\n   ${last.path}${last.note ? `\n   piezīme: ${last.note}` : ""}`;
}

export const outputTools: ToolDef[] = [
	tool({
		name: "list_outputs",
		level: "read",
		description:
			"What was output in this project (by you, other agents or the user): every exported sheet set, check render, IFC, table, document, BCF, and files found after your commands — each a series with all its versions. Use it BEFORE making an output again: continue the series instead of starting a new 'v1'. series = one series' full history (paths, dates, who, notes). The kept copy of every version stays even when the file was replaced.",
		input: {
			query: z.string().max(100).optional().describe("words in the title, folder or note"),
			purpose: z.enum(["set", "check", "work"]).optional(),
			series: z.string().optional().describe("a series id from the list: its full history"),
			limit: z.number().int().min(1).max(200).default(40),
		},
		run: (ctx, a) => {
			const store = storeOf(ctx);
			const all = listOutputs(store);
			if (a.series) {
				const s = all.find((x) => x.id === a.series || x.key === a.series);
				if (!s) return `Sērija ${a.series} nav atrasta.`;
				return [`${s.title} (${PURPOSE_LABEL[s.purpose]}, ${s.versions.length} versijas)`, ...s.versions.map((v) => `v${v.v} · ${v.at.slice(0, 16).replace("T", " ")} · ${v.agent ?? v.by}${v.tool ? ` (${v.tool})` : ""} · ${Math.round(v.size / 1024)} KB${v.filed ? "" : " · nav iesniegts"}\n   ${v.path}${v.blob ? "" : " (kopija nav saglabāta: par lielu)"}${v.note ? `\n   piezīme: ${v.note}` : ""}`)].join("\n");
			}
			const q = a.query?.trim().toLowerCase();
			const rows = all
				.filter((s) => !a.purpose || s.purpose === a.purpose)
				.filter((s) => !q || [s.title, s.key, s.set, s.topic, s.stage, ...s.versions.map((v) => `${v.path} ${v.note ?? ""}`)].join(" ").toLowerCase().includes(q))
				.sort((x, y) => y.versions[y.versions.length - 1].at.localeCompare(x.versions[x.versions.length - 1].at));
			if (!rows.length) return all.length ? "Nekas neatbilst." : "no data: šajā projektā vēl nav nevienas izvades.";
			const shown = rows.slice(0, a.limit ?? 40);
			return `${rows.length} sērijas${rows.length > shown.length ? ` (rādītas ${shown.length})` : ""}, jaunākās vispirms:\n${shown.map(seriesLine).join("\n")}`;
		},
	}),
	tool({
		name: "file_output",
		level: "run",
		description:
			"File a file you made yourself (a script's or a command's result, a render) as an output, with what it is and why. purpose 'check' = your own look: a copy goes to work\\checks\\<name>\\<file>_v<N>.<ext>; 'set' = a real set to hand over: a copy goes to exports\\<STAGE>\\<YYMMDD>_<HHMM>\\<name>\\; 'work' = your working file: recorded where it is (a copy into work\\agent when it is elsewhere). The original is never moved or changed. Returns its series and version.",
		input: {
			path: z.string().describe("the file: absolute, or relative to your work folder"),
			purpose: z.enum(["check", "set", "work"]),
			name: z.string().min(1).max(80).describe("the topic (check) or the set (set); no date, no version number"),
			stage: z.string().max(20).optional().describe("set only: stage folder (SKICE, MBP, BP, DT…)"),
			note: z.string().max(500).optional().describe("what this version is / what changed"),
		},
		run: (ctx, a) => {
			const store = storeOf(ctx);
			const src = resolveRead(ctx, a.path, existsSync);
			if (!existsSync(src) || !statSync(src).isFile()) throw new Error(`Faila nav: ${src}`);
			const ext = extname(src).slice(1).toLowerCase();
			const seriesName = outputSeriesKey(basename(src));
			const stem = seriesName.replace(/\.[^.]*$/, "") || "fails";
			let target: string;
			let key: string;
			let stage: string | undefined;
			if (a.purpose === "check") {
				const dir = outputDir(store, { purpose: "check", topic: a.name });
				target = nextCheckName(dir, safePart(basename(src, extname(src)).replace(/[ _-]\d{6,14}$/, "")), ext || "bin").file;
				key = autoKey(store, target); // "check:<topic>/<name>": the key a check export or a script's file of this folder gets
			} else if (a.purpose === "set") {
				stage = stageFolder(store, a.stage);
				const f = setFile(store, { set: a.name, name: basename(src, extname(src)), ext: ext || "bin", stage });
				target = f.path;
				key = f.key;
			} else {
				const work = outputDir(store, { purpose: "work" });
				target = isInside(src, store.dir) || isInside(src, work) ? src : freeName(work, basename(src));
				key = autoKey(store, target);
			}
			// the office folders are never written, and a copy never lands on a file
			if (officeRoots(ctx).some((r) => isInside(target, r))) throw new Error("Biroja projekta mapē neraksta.");
			if (target !== src) copyFileSync(src, target);
			const r = recordOutput(store, target, { purpose: a.purpose, key, title: a.purpose === "work" ? basename(target, extname(target)) : `${a.name} · ${stem}`, ...(stage ? { stage, set: a.name } : a.purpose === "check" ? { topic: a.name } : {}), note: a.note, filed: true, by: "agent" });
			const shownPath = isAbsolute(r.version.path) ? r.version.path : join(store.dir, r.version.path);
			return { ok: true, file: shownPath, ...(target !== src ? { copiedFrom: src } : {}), version: versionLine(r), series: r.series.id, relative: relative(store.dir, shownPath) };
		},
	}),
];
