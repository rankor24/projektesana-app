// A fake Asana for the Asana tests: an in-memory organization behind a `fetch` the client is given, answering the endpoints the worker uses
// (developers.asana.com, checked 2026-12-01). Invented people and projects only (BD999); the tokens name who calls.
import type { AsanaStory, AsanaTask } from "../src/asana/client.ts";

export interface FakeUser {
	gid: string;
	name: string;
	email?: string;
}

export interface FakeAsana {
	fetch: typeof fetch;
	users: Record<string, FakeUser>;
	tokens: Record<string, string>;
	tasks: Map<string, AsanaTask & { assigneeGid: string | null }>;
	stories: Map<string, AsanaStory[]>;
	attachments: { parent: string; name: string; size: number }[];
	updates: { gid: string; patch: Record<string, unknown> }[];
	calls: { method: string; path: string }[];
	/** answer the next N calls with 429 Retry-After: 2 */
	throttle: number;
	/** hide e-mails from GET /users/{gid} (a Guest token) */
	hideEmails: boolean;
	projects: { gid: string; name: string }[];
	addTask(t: Partial<AsanaTask> & { gid: string; name: string; assigneeGid: string; createdBy: string; projectGid?: string; parentGid?: string }): void;
	comment(taskGid: string, by: string, text: string, at?: string): AsanaStory;
	clock: { now: number };
}

let seq = 5000;

export function fakeAsana(): FakeAsana {
	const users: Record<string, FakeUser> = {
		"900": { gid: "900", name: "AI · Testa", email: "bot+testa@example.com" },
		"100": { gid: "100", name: "Persona Testa", email: "persona@birojs.lv" },
		"200": { gid: "200", name: "Svešinieks", email: "svesais@example.com" },
		"300": { gid: "300", name: "Kolēģe", email: "kolege@birojs.lv" },
	};
	const tokens: Record<string, string> = { BOT: "900", HUMAN: "100" };
	const projects = [
		{ gid: "7001", name: "BD999 Testa projekts" },
		{ gid: "7002", name: "Iekšējie darbi" },
	];
	const fa: FakeAsana = {
		users,
		tokens,
		projects,
		tasks: new Map(),
		stories: new Map(),
		attachments: [],
		updates: [],
		calls: [],
		throttle: 0,
		hideEmails: false,
		clock: { now: Date.parse("2026-12-01T08:00:00Z") },
		addTask(t) {
			const p = projects.find((x) => x.gid === t.projectGid);
			fa.tasks.set(t.gid, {
				gid: t.gid,
				name: t.name,
				notes: t.notes ?? "Apraksts.",
				due_on: t.due_on ?? null,
				completed: false,
				created_at: t.created_at ?? new Date(fa.clock.now).toISOString(),
				permalink_url: `https://app.asana.com/0/0/${t.gid}`,
				created_by: { gid: t.createdBy },
				projects: p ? [p] : [],
				parent: t.parentGid ? { gid: t.parentGid, name: fa.tasks.get(t.parentGid)?.name } : null,
				tags: t.tags ?? [],
				custom_fields: t.custom_fields ?? [],
				num_subtasks: 0,
				assigneeGid: t.assigneeGid,
			});
		},
		comment(taskGid, by, text, at) {
			const st: AsanaStory = { gid: String(++seq), created_at: at ?? new Date(fa.clock.now).toISOString(), created_by: { gid: by, name: users[by]?.name }, text, resource_subtype: "comment_added", comment_gid: `c${seq}` };
			fa.stories.set(taskGid, [...(fa.stories.get(taskGid) ?? []), st]);
			return st;
		},
		fetch: (async (input: string | URL, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? "GET";
			const path = url.pathname.replace(/^\/api\/1\.0/, "");
			fa.calls.push({ method, path });
			const json = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
			if (fa.throttle > 0) {
				fa.throttle--;
				return json(429, { errors: [{ message: "Too many requests" }] }, { "retry-after": "2" });
			}
			const auth = String((init?.headers as Record<string, string>)?.Authorization ?? "").replace(/^Bearer /, "");
			const me = tokens[auth];
			if (!me) return json(401, { errors: [{ message: "Not Authorized" }] });
			const q = url.searchParams;
			const page = <T>(list: T[]) => json(200, { data: list, next_page: null });
			let m: RegExpExecArray | null;
			if (method === "GET" && path === "/users/me") return json(200, { data: { ...users[me], workspaces: [{ gid: "1", name: "Testa birojs" }] } });
			if (method === "GET" && (m = /^\/users\/([^/]+)$/.exec(path))) {
				const key = decodeURIComponent(m[1]);
				const u = users[key] ?? Object.values(users).find((x) => x.email === key);
				if (!u) return json(404, { errors: [{ message: "user not found" }] });
				return json(200, { data: fa.hideEmails && u.gid !== me ? { gid: u.gid, name: u.name } : u });
			}
			if (method === "GET" && path === "/projects") return page(projects);
			if (method === "GET" && path === "/tasks") {
				const who = q.get("assignee") === "me" ? me : q.get("assignee");
				return page([...fa.tasks.values()].filter((t) => t.assigneeGid === who && !t.completed).map(({ assigneeGid: a, ...t }) => ({ ...t, assignee: a ? { gid: a } : null })));
			}
			if (method === "GET" && (m = /^\/tasks\/(\d+)$/.exec(path))) {
				const t = fa.tasks.get(m[1]);
				if (!t) return json(404, { errors: [{ message: "task not found" }] });
				const { assigneeGid: _a, ...rest } = t;
				return json(200, { data: { ...rest, assignee: t.assigneeGid ? { gid: t.assigneeGid, name: users[t.assigneeGid]?.name } : null } });
			}
			if (method === "GET" && (m = /^\/tasks\/(\d+)\/subtasks$/.exec(path))) return page([]);
			if (method === "GET" && (m = /^\/tasks\/(\d+)\/stories$/.exec(path))) {
				const after = q.get("created_after");
				// Asana's bound is per second: a story in the same second as `after` comes back again
				const floor = after ? Math.floor(Date.parse(after) / 1000) * 1000 : -Infinity;
				return page((fa.stories.get(m[1]) ?? []).filter((s) => Date.parse(s.created_at) >= floor));
			}
			if (method === "POST" && (m = /^\/tasks\/(\d+)\/stories$/.exec(path))) {
				const body = JSON.parse(String(init?.body)) as { data: { text: string; parent_comment?: string } };
				if (body.data.parent_comment) return json(400, { errors: [{ message: "parent_comment: unknown field" }] });
				return json(201, { data: fa.comment(m[1], me, body.data.text) });
			}
			if (method === "PUT" && (m = /^\/tasks\/(\d+)$/.exec(path))) {
				const patch = (JSON.parse(String(init?.body)) as { data: Record<string, unknown> }).data;
				const t = fa.tasks.get(m[1]);
				if (!t) return json(404, { errors: [{ message: "task not found" }] });
				fa.updates.push({ gid: m[1], patch });
				if ("assignee" in patch) t.assigneeGid = patch.assignee as string | null;
				if (patch.completed === true) t.completed = true;
				return json(200, { data: { gid: t.gid } });
			}
			if (method === "GET" && path === "/attachments") return page(fa.attachments.filter((a) => a.parent === q.get("parent")).map((a, i) => ({ gid: `a${i}`, name: a.name })));
			if (method === "POST" && path === "/attachments") {
				const form = init?.body as FormData;
				const file = form.get("file") as File;
				fa.attachments.push({ parent: String(form.get("parent")), name: file.name, size: file.size });
				return json(200, { data: { gid: `a${fa.attachments.length}`, name: file.name } });
			}
			return json(404, { errors: [{ message: `no route ${method} ${path}` }] });
		}) as typeof fetch,
	};
	return fa;
}
