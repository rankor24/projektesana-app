// The IPC calls of Iestatījumi → Asana → Savienojums and Grafiks → Asana. They go through the one AsanaWorkerService main also runs as the
// timer (main/asana-worker.ts); tests and the contract test get one that is never started.
import { AsanaWorkerService } from "../asana-worker.js";
import type { AgentSession } from "../../agent/session.js";
import type { Registry } from "../../core/registry.js";
import type { EventName, EventSpec, Handlers } from "../../shared/api.js";
import type { AppSettings } from "../settings.js";

type K = "asana.status" | "asana.testBot" | "asana.saveConfig" | "asana.setHumanToken" | "asana.setHuman" | "asana.setOauthSecret" | "asana.oauthStart" | "asana.disconnect" | "asana.checkNow" | "asana.setPaused" | "asana.queue" | "asana.personalTasks" | "asana.assignToAgent" | "asana.approve" | "asana.ignore" | "asana.retry" | "asana.projects";

export interface AsanaHandlerDeps {
	registry: Registry;
	settings: AppSettings;
	session: AgentSession;
	emit<E extends EventName>(event: E, payload: EventSpec[E]): void;
	/** the one service main runs as the timer */
	asana?: AsanaWorkerService;
	openUrl?: (url: string) => void;
}

/** The worker for these deps: main passes its own, anything else gets one that is never started. */
export function asanaService(d: AsanaHandlerDeps): AsanaWorkerService {
	return (
		d.asana ??
		new AsanaWorkerService({
			appDir: d.settings.dir,
			settings: () => d.settings.asana(),
			saveSettings: (s) => void d.settings.setAsana(s),
			secret: (name) => d.settings.apiKey(name),
			setSecret: (name, value) => (value ? d.settings.setApiKey(name, value) : d.settings.clearApiKey(name)),
			projectIds: () => d.registry.list().map((p) => p.id),
			agentIds: () => d.settings.agentSpecs().specs.map((s) => s.id),
			session: d.session,
			changed: () => d.emit("data.changed", { projectId: null, what: ["asana"] }),
			openUrl: d.openUrl,
		})
	);
}

export function asanaHandlers(d: AsanaHandlerDeps): Pick<Handlers, K> {
	const w = asanaService(d);
	return {
		"asana.status": () => w.status(),
		"asana.testBot": (token) => w.testBot(token),
		"asana.saveConfig": (patch) => w.saveConfig(patch),
		"asana.setHumanToken": (token) => w.setHumanToken(token),
		"asana.setHuman": (idOrEmail) => w.setHumanByLookup(idOrEmail),
		"asana.setOauthSecret": (secret) => w.setOauthSecret(secret),
		"asana.oauthStart": () => w.oauthStart(),
		"asana.disconnect": (which) => w.disconnect(which === "bot" ? "bot" : "human"),
		"asana.checkNow": async () => {
			await w.checkNow("manual");
			return w.status();
		},
		"asana.setPaused": (paused) => w.setPaused(paused === true),
		"asana.queue": () => w.queue(),
		"asana.personalTasks": (refresh) => w.personalTasks(refresh === true),
		"asana.assignToAgent": (gid) => w.assignToAgent(gid),
		"asana.approve": (gid) => w.approve(gid),
		"asana.ignore": (gid) => w.ignore(gid),
		"asana.retry": (gid) => w.retry(gid),
		"asana.projects": (refresh) => w.asanaProjects(refresh === true),
	};
}
