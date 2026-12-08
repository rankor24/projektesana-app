// What broke, read from what the run said, so the app itself knows who can act on it and BPV is not asked about everything (core/incidents.ts
// `wantsAdvice`). The patterns come from this office's own failed runs (2026-11-25 to 12-08: a model that does not exist, a lost tool connection,
// two servers with one tool, a Revit file that is not the working copy, the step limit) and the backup AI's classifier for limits and sign-in.
import type { IncidentView } from "../shared/thread-types.js";
import { classifyFailure } from "./failover/classify.js";

export function causeOf(detail: string): NonNullable<IncidentView["cause"]> {
	const kind = classifyFailure(detail).kind;
	if (kind === "usage_limit" || kind === "credits") return "limit";
	if (kind === "signed_out") return "signed_out";
	if (kind === "transient" || /MCP connection closed|Connection closed|tool servers offer the same tool/i.test(detail)) return "connection";
	if (/Unknown model|darba kopija/i.test(detail)) return "setup";
	if (/soļu limits/i.test(detail)) return "steps";
	return "other";
}
