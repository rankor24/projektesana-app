// A second opinion on request (OpenMausBot's start_thread on another model, kept inside the turn): a read-only helper on another provider, or on
// the one the user named, reads the question and the files and says where it disagrees. Every agent has it; the report comes back to the agent,
// which tells the user. "Check before done" (core/check-work.ts) is the automatic cousin; this one is only when asked.
import type { AgentTool } from "@earendil-works/pi-agent-core";
import { Type, type Static } from "@earendil-works/pi-ai";
import type { Target } from "./failover/index.js";
import { result } from "./mail.js";
import { laneTools, runLanes, type LaneDeps } from "./subagents.js";

export const SECOND_SYSTEM =
	"You give a second opinion on another agent's work in a BIM and design office. Check it yourself with the read tools; do not take its claims on trust. You change nothing. " +
	"Answer in the language of the question. First line: your verdict in one sentence. Then, only what matters: what you disagree with and why (with the file, element or clause), what is missing, and what you could not check.";

const schema = Type.Object({
	question: Type.String({ description: "what to judge, with the answer or proposal under review in full" }),
	context: Type.Optional(Type.String({ description: "facts and file paths it needs; it has not seen this conversation" })),
	provider: Type.Optional(Type.String({ description: "only if the user named one" })),
	model: Type.Optional(Type.String({ description: "only if the user named one" })),
});

export function secondOpinionTool(deps: () => LaneDeps, other: () => Promise<Target | null>, label: (provider: string) => string): AgentTool<any> {
	const tool: AgentTool<typeof schema> = {
		name: "second_opinion",
		label: "Otrs viedoklis",
		description: "When the user asks for a second opinion: another AI model reviews your answer or a question, read-only, and reports back to you. Then tell the user which model said what, and where you agree or not.",
		parameters: schema,
		execute: async (_id, p: Static<typeof schema>, signal) => {
			const named = p.provider?.trim() || p.model?.trim();
			const on = named ? { provider: p.provider?.trim() ?? "", model: p.model?.trim() ?? "" } : await other();
			if (!on) return result("Cita AI pakalpojuma nav: lietotājam jāpierakstās vēl vienā (Iestatījumi → AI) vai jānosauc modelis.", true);
			const who = [on.provider && label(on.provider), on.model].filter(Boolean).join(" · ");
			const d = deps();
			const [r] = await runLanes(
				d,
				[
					{
						id: `o${Date.now().toString(36)}`,
						label: `Otrs viedoklis · ${who}`,
						task: [p.question.trim(), p.context?.trim()].filter(Boolean).join("\n\n"),
						system: SECOND_SYSTEM,
						allowed: laneTools(d.listed, d.levelOf, "read").filter((n) => !d.revitTools.has(n)),
						...(on.provider ? { provider: on.provider } : {}),
						...(on.model ? { model: on.model } : {}),
					},
				],
				signal ?? new AbortController().signal,
			);
			return r.ok ? result(`Otrs viedoklis (${who}):\n\n${r.report}`) : result(`Otru viedokli neizdevās dabūt (${who}): ${r.report}`, true);
		},
	};
	return tool;
}

export function secondOpinionDeclarations(): { name: string; description: string; parameters: unknown }[] {
	const t = secondOpinionTool(
		() => ({}) as LaneDeps,
		async () => null,
		(p) => p,
	);
	return [{ name: t.name, description: t.description, parameters: t.parameters }];
}
