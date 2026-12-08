// Auto mode: what it never answers by itself (the user's ruling 2026-11-27: "keep it guarded with clear command"). Shared so the window can describe these cards in plain words (confirm-text.ts).
/** Auto mode (the button in the agent chat, Settings.autoApprove) answers every approval card with yes, except a batch with one of these: they stay with the user.
 *  - what changes who the agents are or what they may do (agent_configure and the app calls that save an agent, a department, a role, a skill),
 *  - the one sanctioned write into an office folder (the delivery copy into 1.4_Nodevumi) and "sent", which is the user's own word about what he sent out.
 *  The hard refusals are not here: they come before any card (the gate's `never` and `deny`, the working-copy check) and Auto mode never reaches them. */
// revit_open_model: the card line that asks to change the user's open model instead of a working copy (revit/open-model.ts): only the user answers it (2.34.0)
export const AUTO_STILL_ASKS_TOOLS: ReadonlySet<string> = new Set(["agent_configure", "agent_create", "agent_delete", "revit_open_model"]);
export const AUTO_STILL_ASKS_CALLS: ReadonlySet<string> = new Set([
	"agents.save", "agents.move", "departments.save", "agents.role.set", "agents.role.import", "agents.shared.set", "agents.importTeam", "skills.import",
	"deliveries.copy", "deliveries.markSent",
	// SaveAs of the active model into the project's work folder: on a central it re-points the user's open document (2.34.0 review). Only the user answers it
	"revit.workCopy",
]);

/** Agents Auto mode does not widen (the walls of the review, 14.6 / R7): the ekspertīze agent stays on its own short, read-mostly list with Auto on, its
 *  helpers too, and its approval cards still ask. The id is core/process-def.ts EKS, written out here so this file stays import-free (a test holds the two equal). */
export const AUTO_EXEMPT_AGENTS: ReadonlySet<string> = new Set(["eks"]);

/** Whether a run of `agent` gets Auto mode's full power when Auto is `on`. */
export const autoPowers = (agent: string, on: boolean): boolean => on && !AUTO_EXEMPT_AGENTS.has(agent);
