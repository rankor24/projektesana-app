// check_back: the agent's own conversation is woken later, at a time or once something happens (core/waits.ts keeps the records,
// main/waits-scheduler.ts starts the run). Every agent has it, never a lane. It changes nothing in the project.
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { Type, type Static } from "@earendil-works/pi-ai";
import { cancelWait, createWait, describeWait, readWaits, systemProbes, WAIT_CONDITIONS } from "../core/waits.js";
import { result, type MailDeps } from "./mail.js";

const schema = Type.Object({
	when: Type.Optional(Type.String({ description: "«pēc 2 stundām», «rīt 9:00», «in 30 minutes», 2026-12-09 9:00" })),
	until: Type.Optional(Type.String({ description: `${WAIT_CONDITIONS.join(" | ")} (instead of when)` })),
	target: Type.Optional(Type.String({ description: "with until: full file path, program name (revit.exe) or agent id" })),
	hours: Type.Optional(Type.Number({ description: "with until: give up after (default 24, max 168)" })),
	note: Type.Optional(Type.String({ description: "what to check then" })),
	cancel: Type.Optional(Type.String({ description: "id of a wait to drop" })),
});

export function waitTools(d: MailDeps): AgentTool<any>[] {
	const checkBack: AgentTool<typeof schema> = {
		name: "check_back",
		label: "Atgriezties vēlāk",
		description: "Wake this conversation later on your own: at a time (when) or once something happens (until + target). Then end your turn. No arguments: your open waits. cancel: drop one.",
		parameters: schema,
		execute: async (_id, p: Static<typeof schema>) => {
			const w = d.waits;
			if (!w) return result("Gaidīšana šeit nav pieejama.", true);
			try {
				if (p.cancel) {
					const mine = readWaits(w.file).waits.find((x) => x.id === p.cancel && x.agent === d.self.agent);
					if (!mine) return result(`Gaidīšana ${p.cancel} nav atrasta.`, true);
					cancelWait(w.file, mine.id);
					w.changed();
					return result("Atcelts.");
				}
				if (!p.when && !p.until) {
					const mine = readWaits(w.file).waits.filter((x) => x.agent === d.self.agent);
					return result(mine.length ? mine.map((x) => `- ${x.id} · ${describeWait(x)} · ${x.note}`).join("\n") : "Tev nav atvērtu gaidīšanu.");
				}
				const level = d.level?.();
				const made = await createWait(
					w.file,
					{ projectId: d.self.projectId, threadId: d.self.threadId, agent: d.self.agent, note: p.note ?? "", when: p.when, until: p.until, target: p.target, hours: p.hours, ...(level ? { level } : {}) },
					systemProbes(w.agentBusy),
				);
				if ("already" in made) return result(made.already);
				w.changed();
				d.note(`⏳ Atgriezīšos ${describeWait(made.wait)}: ${made.wait.note}`);
				return result(`Ielikts (${made.wait.id}): ${describeWait(made.wait)}. Pabeidz gājienu; saruna tevi pamodinās. Lietotājs to redz un var atcelt Grafiks → Rutīnas.`);
			} catch (e) {
				return result((e as Error).message, true);
			}
		},
	};
	return [checkBack];
}

export function waitDeclarations(): { name: string; description: string; parameters: unknown }[] {
	return waitTools({} as MailDeps).map((x) => ({ name: x.name, description: x.description, parameters: x.parameters }));
}
