// The agent's Asana tools. They reach Asana only through the main process (main/agent-bridge.ts /asana → main/asana-worker.ts), which holds
// the bot key encrypted: the key never reaches a tools server or a model. The calling thread comes from the run's own environment.
//   asana_list_tasks   read     the bot's tasks on this PC and their state (Aģenta rinda)
//   asana_get_task     read     one task with its recent comments
//   asana_post_comment confirm  a comment; no click on the thread's OWN Asana task (the worker's freeCall), a click on any other
//   asana_attach_file  confirm  a file from the app's data folder (never an office folder); no click on the own task
//   asana_ask_human    run      a question to the requester on the own task; the task waits, their reply wakes this thread
import { z } from "zod";
import { bridge } from "./app.js";
import type { ToolCtx } from "./context.js";
import { tool, type ToolDef } from "./tool.js";

async function asana(ctx: ToolCtx, action: string, args: Record<string, unknown> = {}): Promise<unknown> {
	const r = await bridge(ctx, "/asana", { thread: ctx.thread, action, args });
	return r.result;
}

export const asanaTools: ToolDef[] = [
	tool({
		name: "asana_list_tasks",
		level: "read",
		description: "Asana tasks given to this PC's bot (state, project, agent, thread). ownTask = the task this conversation works on.",
		input: {},
		run: (ctx) => asana(ctx, "list"),
	}),
	tool({
		name: "asana_get_task",
		level: "read",
		description: "One Asana task with its description and last comments. taskGid omitted = this conversation's task.",
		input: { taskGid: z.string().optional() },
		run: (ctx, a) => asana(ctx, "get", a),
	}),
	tool({
		name: "asana_post_comment",
		level: "confirm",
		description: "Comment on an Asana task (Latvian, short). taskGid omitted = this conversation's task (no approval needed there).",
		input: { text: z.string(), taskGid: z.string().optional() },
		run: (ctx, a) => asana(ctx, "comment", a),
	}),
	tool({
		name: "asana_attach_file",
		level: "confirm",
		description: "Attach a finished file (PDF, DOCX, XLSX, BCF, HTML) to the Asana task. path = absolute, inside the app's data folder (work, Nodevumi draft, exports). taskGid omitted = this conversation's task.",
		input: { path: z.string(), taskGid: z.string().optional() },
		run: (ctx, a) => asana(ctx, "attach", a),
	}),
	tool({
		name: "asana_ask_human",
		level: "run",
		description: "Ask the requester a precise question in this conversation's Asana task, then stop working: their reply in Asana restarts this conversation.",
		input: { question: z.string() },
		run: (ctx, a) => asana(ctx, "ask", a),
	}),
];
