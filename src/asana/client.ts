// A small Asana REST client (https://developers.asana.com, checked 2026-12-01): explicit opt_fields, offset paging, 429 with Retry-After, the
// subtask parent walk, comment stories since a time, and the multipart upload of POST /attachments. `fetch` and `sleep` are injected so the
// tests run against a local fake server with no waiting. The token is never logged and never put in an error.
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";

export const ASANA_API = "https://app.asana.com/api/1.0";

/** The task fields the worker reads (GET /tasks, GET /tasks/{gid}). `created_by` is only { gid } on a task: names come from GET /users. */
export const TASK_FIELDS = "gid,name,notes,due_on,due_at,start_on,completed,modified_at,created_at,permalink_url,created_by,assignee.name,parent.name,projects.name,tags.name,memberships.section.name,memberships.project.name,custom_fields.name,custom_fields.display_value,custom_fields.enum_value.name,num_subtasks";
export const STORY_FIELDS = "gid,created_at,created_by.name,text,resource_subtype,comment_gid";

export interface AsanaRef {
	gid: string;
	name?: string;
}
export interface AsanaTask {
	gid: string;
	name: string;
	notes?: string;
	due_on?: string | null;
	due_at?: string | null;
	start_on?: string | null;
	completed?: boolean;
	modified_at?: string;
	created_at?: string;
	permalink_url?: string;
	created_by?: { gid: string } | null;
	assignee?: AsanaRef | null;
	parent?: AsanaRef | null;
	projects?: AsanaRef[];
	tags?: AsanaRef[];
	memberships?: { section?: AsanaRef | null; project?: AsanaRef | null }[];
	custom_fields?: { name?: string; display_value?: string | null; enum_value?: { name?: string } | null }[];
	num_subtasks?: number;
}
export interface AsanaStory {
	gid: string;
	created_at: string;
	created_by?: AsanaRef | null;
	text?: string;
	resource_subtype?: string;
	comment_gid?: string | null;
}
export interface AsanaUser {
	gid: string;
	name: string;
	email?: string;
	workspaces?: AsanaRef[];
}

export class AsanaError extends Error {
	constructor(
		message: string,
		readonly status: number,
	) {
		super(message);
	}
}

export interface ClientOptions {
	fetch?: typeof fetch;
	base?: string;
	sleep?: (ms: number) => Promise<void>;
	/** how many times a 429 or a 5xx is waited out before the call fails */
	retries?: number;
}

type Query = Record<string, string | number | boolean | undefined>;

export class AsanaClient {
	private f: typeof fetch;
	private base: string;
	private sleep: (ms: number) => Promise<void>;
	private retries: number;

	constructor(
		private token: string,
		o: ClientOptions = {},
	) {
		this.f = o.fetch ?? fetch;
		this.base = (o.base ?? ASANA_API).replace(/\/$/, "");
		this.sleep = o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
		this.retries = o.retries ?? 3;
	}

	private url(path: string, q?: Query): string {
		const u = new URL(this.base + path);
		for (const [k, v] of Object.entries(q ?? {})) if (v !== undefined && v !== "") u.searchParams.set(k, String(v));
		return u.toString();
	}

	/** One call; 429 waits Retry-After (seconds), a 5xx waits a little, both a few times. Asana's own error text is kept, the token never. */
	async request<T>(method: string, path: string, o: { query?: Query; json?: unknown; form?: FormData } = {}): Promise<T> {
		for (let attempt = 0; ; attempt++) {
			const headers: Record<string, string> = { Authorization: `Bearer ${this.token}`, Accept: "application/json" };
			let body: string | FormData | undefined;
			if (o.json !== undefined) {
				headers["Content-Type"] = "application/json";
				body = JSON.stringify(o.json);
			} else if (o.form) body = o.form;
			let res: Response;
			try {
				res = await this.f(this.url(path, o.query), { method, headers, body, signal: AbortSignal.timeout(60_000) });
			} catch (e) {
				if (attempt < this.retries) {
					await this.sleep(1000 * (attempt + 1));
					continue;
				}
				throw new AsanaError(`Asana nav sasniedzama: ${(e as Error).message}`, 0);
			}
			if ((res.status === 429 || res.status >= 500) && attempt < this.retries) {
				const after = Number(res.headers.get("retry-after"));
				await this.sleep(res.status === 429 && Number.isFinite(after) && after > 0 ? Math.min(after, 120) * 1000 : 1000 * (attempt + 1));
				continue;
			}
			const text = await res.text();
			let j: { data?: T; errors?: { message?: string }[]; next_page?: { offset?: string } | null } = {};
			try {
				j = text ? JSON.parse(text) : {};
			} catch {
				// not JSON: the status says enough
			}
			if (!res.ok) {
				const msg = j.errors?.map((e) => e.message).filter(Boolean).join("; ") || res.statusText || "kļūda";
				throw new AsanaError(`Asana ${res.status}: ${msg}`, res.status);
			}
			return j as T;
		}
	}

	private async data<T>(method: string, path: string, o: { query?: Query; json?: unknown; form?: FormData } = {}): Promise<T> {
		return (await this.request<{ data: T }>(method, path, o)).data;
	}

	/** Every page of a list call (100 a page, at most `max` items). */
	async all<T>(path: string, query: Query, max = 1000): Promise<T[]> {
		const out: T[] = [];
		let offset: string | undefined;
		do {
			const r = await this.request<{ data: T[]; next_page?: { offset?: string } | null }>("GET", path, { query: { ...query, limit: 100, offset } });
			out.push(...(r.data ?? []));
			offset = r.next_page?.offset ?? undefined;
		} while (offset && out.length < max);
		return out.slice(0, max);
	}

	me(): Promise<AsanaUser> {
		return this.data("GET", "/users/me", { query: { opt_fields: "gid,name,email,workspaces.name" } });
	}

	/** A user by gid, by e-mail or "me". A Guest may get no e-mail back. */
	user(idOrEmail: string): Promise<AsanaUser> {
		return this.data("GET", `/users/${encodeURIComponent(idOrEmail)}`, { query: { opt_fields: "gid,name,email" } });
	}

	projects(workspace: string, max = 500): Promise<AsanaRef[]> {
		return this.all("/projects", { workspace, archived: false, opt_fields: "name" }, max);
	}

	/** The open tasks assigned to the token's own user in a workspace. */
	myTasks(workspace: string): Promise<AsanaTask[]> {
		return this.all("/tasks", { assignee: "me", workspace, completed_since: "now", opt_fields: TASK_FIELDS }, 500);
	}

	task(gid: string): Promise<AsanaTask> {
		return this.data("GET", `/tasks/${gid}`, { query: { opt_fields: TASK_FIELDS } });
	}

	subtasks(gid: string): Promise<AsanaTask[]> {
		return this.all(`/tasks/${gid}/subtasks`, { opt_fields: "name,completed" }, 100);
	}

	attachments(gid: string): Promise<AsanaRef[]> {
		return this.all("/attachments", { parent: gid, opt_fields: "name" }, 100);
	}

	/** Comments of a task, oldest first; `after` = only those created after that time (per second: the caller de-duplicates by gid). */
	comments(gid: string, after?: string): Promise<AsanaStory[]> {
		return this.all(`/tasks/${gid}/stories`, { resource_subtype: "comment_added", created_after: after, opt_fields: STORY_FIELDS }, 2000);
	}

	/** Posts a comment; `parentComment` threads it under a comment (its comment_gid). A parent Asana refuses is dropped and the comment posted plain. */
	async comment(gid: string, text: string, parentComment?: string): Promise<AsanaStory> {
		try {
			return await this.data("POST", `/tasks/${gid}/stories`, { json: { data: { text: text.slice(0, 60_000), ...(parentComment ? { parent_comment: parentComment } : {}) } }, query: { opt_fields: STORY_FIELDS } });
		} catch (e) {
			if (parentComment && e instanceof AsanaError && e.status === 400) return this.comment(gid, text);
			throw e;
		}
	}

	update(gid: string, patch: { assignee?: string | null; completed?: boolean }): Promise<AsanaTask> {
		return this.data("PUT", `/tasks/${gid}`, { json: { data: patch } });
	}

	/** Uploads a file to a task. Asana wants a non-ASCII name URL-encoded in Content-Disposition (createattachmentforobject). */
	async attach(gid: string, path: string, maxBytes: number, name = basename(path)): Promise<AsanaRef> {
		const size = statSync(path).size;
		if (size > maxBytes) throw new Error(`${name}: ${(size / 1e6).toFixed(1)} MB, vairāk nekā atļauti ${(maxBytes / 1e6).toFixed(0)} MB.`);
		const form = new FormData();
		form.set("parent", gid);
		form.set("file", new Blob([readFileSync(path)]), /^[\x20-\x7e]*$/.test(name) ? name : encodeURIComponent(name));
		return this.data("POST", "/attachments", { form, query: { opt_fields: "name,permanent_url" } });
	}

	/** The projects a task belongs to; a subtask with none takes its parent's (up to three levels up). */
	async projectsOf(task: AsanaTask, depth = 3): Promise<AsanaRef[]> {
		let t: AsanaTask = task;
		for (let i = 0; i <= depth; i++) {
			if (t.projects?.length) return t.projects;
			if (!t.parent?.gid || i === depth) break;
			t = await this.task(t.parent.gid);
		}
		return [];
	}
}
