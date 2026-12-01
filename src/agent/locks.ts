// Write locks for agents that run side by side (task 8.15; pattern from BIM Crew runtime/file-locks.ts: a queue per key, a bounded
// wait, release after the tool call). BIM Crew locks one file path. Here the tools run in separate tool-server processes (one per
// lane), so a lock in the main process is taken at the gate, before a write tool is let through, and keyed by what the tool
// changes: the delivery's staging folder, the project's data (facts, notes, pins, remarks …), or the one open Revit. Reads are never
// locked. Two lanes can read and think at the same time; their writes take turns.
import type { Level } from "./tools/levels.js";

export type LockKey = "staging" | "store" | "revit";

/** Tools that change the delivery's staging folder: their files must not be changed by two lanes at once. */
const STAGING = new Set(["docx_apply", "write_document", "stage_source_file", "unstage_file", "rename_staged", "stage_revit_sheets", "stage_ifc"]);

/** The lock a tool call needs, or null when it only reads. `revitTools` = the names the Revit MCP lists. */
export function lockKeyOf(tool: string, level: Level, revitTools: ReadonlySet<string> = new Set()): LockKey | null {
	if (level === "read" || level === "never") return null;
	if (revitTools.has(tool) || tool.startsWith("revit_")) return "revit";
	if (STAGING.has(tool)) return "staging";
	return "store";
}

/** Who holds a lock or Revit batch, so conflict messages name the agent, project and thread — and a thread never mistakes its own stopped previous run for another chat. */
export interface LockOwnerMeta {
	threadId?: string;
	agentId?: string;
	projectId?: string | null;
	revitPid?: number | null;
}

/** What a lane or a run needs of the locks, for one project: `WriteLocks` and `LockRegistry.forProject` both fit. */
export interface ProjectLocks {
	acquire(key: LockKey, owner: string, call: string, signal?: AbortSignal, label?: string): Promise<Acquired>;
	release(call: string): void;
	releaseOwner(owner: string): void;
}

export type Acquired = { ok: true } | { ok: false; reason: string };

interface Waiter {
	owner: string;
	call: string;
	threadId?: string;
	grant: () => void;
	/** the lane ended while waiting: the waiting call is told no */
	cancel: () => void;
}

export interface LockOptions {
	/** how long a lane waits for another lane's write before it is told to do something else first */
	waitMs?: number;
	/** optional label override for the `revit` lock (e.g. "Revit (pid 12345)") */
	revitLabel?: string;
}

/** One queue per key; a call holds the key from `acquire` until `release`. */
export class WriteLocks {
	private holder = new Map<LockKey, { owner: string; call: string; label: string; threadId?: string }>();
	private queue = new Map<LockKey, Waiter[]>();
	private byCall = new Map<string, LockKey>();
	private waitMs: number;
	private revitLabel: string;

	constructor(opts: LockOptions = {}) {
		this.waitMs = opts.waitMs ?? 120_000;
		this.revitLabel = opts.revitLabel ?? LABEL.revit;
	}

	/** Who holds a key now (for the message another lane gets, and for tests). */
	heldBy(key: LockKey): string | null {
		return this.holder.get(key)?.owner ?? null;
	}

	/** `owner` identifies the lane (what releaseOwner frees); `label` is how another lane's message names it. */
	acquire(key: LockKey, owner: string, call: string, signal?: AbortSignal, label = owner, threadId?: string): Promise<Acquired> {
		if (signal?.aborted) return Promise.resolve({ ok: false, reason: "Apturēts." });
		if (!this.holder.has(key)) {
			this.holder.set(key, { owner, call, label, threadId });
			this.byCall.set(call, key);
			return Promise.resolve({ ok: true });
		}
		const by = this.holder.get(key)!.label;
		const keyLabel = key === "revit" ? this.revitLabel : LABEL[key];
		const hint = key === "revit" ? " Ja strādā citā Revit logā, pārbaudi select_revit_instance; citādi dari citu darbu vai mēģini vēlāk." : " Dari citu darbu vai mēģini vēlāk.";
		return new Promise<Acquired>((resolve) => {
			let done = false;
			const finish = (r: Acquired) => {
				if (done) return;
				done = true;
				clearTimeout(timer);
				signal?.removeEventListener("abort", onAbort);
				resolve(r);
			};
			const waiter: Waiter = {
				owner,
				call,
				threadId,
				grant: () => {
					if (done) return;
					this.holder.set(key, { owner, call, label, threadId });
					this.byCall.set(call, key);
					finish({ ok: true });
				},
				cancel: () => finish({ ok: false, reason: "Aģents beidza darbu, gaidot rindā." }),
			};
			const leave = () => this.queue.set(key, (this.queue.get(key) ?? []).filter((w) => w !== waiter));
			const onAbort = () => {
				leave();
				finish({ ok: false, reason: "Apturēts, gaidot citu aģentu." });
			};
			const timer = setTimeout(() => {
				leave();
				finish({ ok: false, reason: `${keyLabel} šobrīd maina ${by}; gaidīts ${Math.round(this.waitMs / 1000)} s.${hint}` });
			}, this.waitMs);
			signal?.addEventListener("abort", onAbort, { once: true });
			this.queue.set(key, [...(this.queue.get(key) ?? []), waiter]);
		});
	}

	/** The call finished (well or not): the next in line goes on. */
	release(call: string): void {
		const key = this.byCall.get(call);
		if (!key) return;
		this.byCall.delete(call);
		this.holder.delete(key);
		const next = this.queue.get(key)?.shift();
		if (next) next.grant();
	}

	/** A lane ended (or was stopped): free whatever it still holds and take it out of every queue. */
	releaseOwner(owner: string): void {
		for (const [call, key] of [...this.byCall]) if (this.holder.get(key)?.owner === owner) this.release(call);
		for (const [key, q] of this.queue) {
			for (const w of q) if (w.owner === owner) w.cancel();
			this.queue.set(key, q.filter((w) => w.owner !== owner));
		}
	}

	/** Frees any lock held or awaited by a previous run of this thread. */
	releaseThread(threadId: string): void {
		for (const [call, key] of [...this.byCall]) if (this.holder.get(key)?.threadId === threadId) this.release(call);
		for (const [key, q] of this.queue) {
			for (const w of q) if (w.threadId === threadId) w.cancel();
			this.queue.set(key, q.filter((w) => w.threadId !== threadId));
		}
	}
}

const LABEL: Record<LockKey, string> = { staging: "Nodevuma mapi", store: "Projekta datus", revit: "Revit" };

const sessionKeyOf = (pid?: number | null): string => (typeof pid === "number" && Number.isFinite(pid) ? `pid:${pid}` : "default");
const revitLabelOf = (pid?: number | null): string => (typeof pid === "number" && Number.isFinite(pid) ? `Revit (pid ${pid})` : LABEL.revit);

interface BatchHold {
	owner: string;
	label: string;
	meta?: LockOwnerMeta;
}

interface BatchWaiter {
	owner: string;
	threadId?: string;
	go: () => void;
	cancel: () => void;
}

interface SeatHold {
	owner: string;
	label: string;
	meta?: LockOwnerMeta;
}

/**
 * Locks for every run at once (task 10.3; updated for multi-Revit per-PID isolation).
 * - `staging` and `store` are per project (two projects never wait on each other).
 * - `revit` write locks and batch holds are per Revit session (`pid`): chats targeting different Revit processes run in parallel without blocking;
 *   chats targeting the same Revit `pid` serialize their writes cleanly without stripping Revit tools from each other.
 * - Every holder carries optional `LockOwnerMeta` (threadId, agentId, projectId, revitPid) so a thread never mistakes its own stopped previous run for another chat.
 */
export class LockRegistry {
	private perProject = new Map<string, WriteLocks>();
	private revitBySession = new Map<string, WriteLocks>();
	private batches = new Map<string, BatchHold>();
	private batchWaiters = new Map<string, BatchWaiter[]>();
	/** per-session active seat record (kept for backward compatibility and observability; keyed by Revit session key) */
	private seats = new Map<string, SeatHold>();
	private waitMs: number;

	constructor(private opts: LockOptions = {}) {
		this.waitMs = opts.waitMs ?? 120_000;
	}

	private locksOf(projectId: string | null): WriteLocks {
		const id = projectId ?? "_";
		let l = this.perProject.get(id);
		if (!l) this.perProject.set(id, (l = new WriteLocks(this.opts)));
		return l;
	}

	private revitOf(pid?: number | null): WriteLocks {
		const k = sessionKeyOf(pid);
		let l = this.revitBySession.get(k);
		if (!l) this.revitBySession.set(k, (l = new WriteLocks({ ...this.opts, revitLabel: revitLabelOf(pid) })));
		return l;
	}

	async acquire(projectId: string | null, key: LockKey, owner: string, call: string, signal?: AbortSignal, label = owner, revitPid?: number | null, meta?: LockOwnerMeta): Promise<Acquired> {
		if (key !== "revit") return this.locksOf(projectId).acquire(key, owner, call, signal, label, meta?.threadId);
		const sk = sessionKeyOf(revitPid);
		const revit = this.revitOf(revitPid);
		// A batch can open while this call sits in the revit queue, so the hold is re-checked after every grant: a call
		// never keeps this Revit session while another owner's batch is open; it gives it back and waits for the batch again.
		for (;;) {
			const batch = this.batches.get(sk);
			if (batch && !this.inBatch(batch, owner, meta?.threadId)) {
				const held = await this.waitBatch(sk, revitPid, owner, signal, meta?.threadId);
				if (!held.ok) return held;
			}
			const got = await revit.acquire("revit", owner, call, signal, label, meta?.threadId);
			const after = this.batches.get(sk);
			if (!got.ok || !after || this.inBatch(after, owner, meta?.threadId)) return got;
			revit.release(call);
		}
	}

	/** The registry seen from one project (and optionally the parent run's live Revit pid + metadata): the shape lanes take (task 10.4). */
	forProject(projectId: string | null, revitPid?: () => number | null, meta?: LockOwnerMeta): ProjectLocks {
		return {
			acquire: (key, owner, call, signal, label) => this.acquire(projectId, key, owner, call, signal, label, revitPid?.() ?? null, meta),
			release: (call) => this.release(call),
			releaseOwner: (owner) => this.releaseOwner(owner),
		};
	}

	/** The batch holder, one of its lanes (owner `<holder>/lane:<job>`), or a new run of the same thread. */
	private inBatch(batch: BatchHold, owner: string, threadId?: string): boolean {
		if (owner === batch.owner || owner.startsWith(`${batch.owner}/`)) return true;
		return !!threadId && !!batch.meta?.threadId && batch.meta.threadId === threadId;
	}

	/** Waits until the batch on this Revit session ends; same timeout, abort and owner-ended outcomes as a lock wait. */
	private waitBatch(sk: string, revitPid: number | null | undefined, owner: string, signal?: AbortSignal, threadId?: string): Promise<Acquired> {
		if (signal?.aborted) return Promise.resolve({ ok: false, reason: "Apturēts." });
		const by = this.batches.get(sk)!.label;
		const revitLabel = revitLabelOf(revitPid);
		return new Promise<Acquired>((resolve) => {
			let done = false;
			const finish = (r: Acquired) => {
				if (done) return;
				done = true;
				clearTimeout(timer);
				signal?.removeEventListener("abort", onAbort);
				const list = this.batchWaiters.get(sk);
				if (list) this.batchWaiters.set(sk, list.filter((w) => w !== waiter));
				resolve(r);
			};
			const waiter: BatchWaiter = {
				owner,
				threadId,
				go: () => finish({ ok: true }),
				cancel: () => finish({ ok: false, reason: "Aģents beidza darbu, gaidot rindā." }),
			};
			const onAbort = () => finish({ ok: false, reason: "Apturēts, gaidot citu aģentu." });
			const timer = setTimeout(
				() => finish({ ok: false, reason: `${revitLabel} šobrīd maina ${by}; gaidīts ${Math.round(this.waitMs / 1000)} s. Ja strādā citā Revit logā, pārbaudi select_revit_instance; citādi dari citu darbu vai mēģini vēlāk.` }),
				this.waitMs,
			);
			signal?.addEventListener("abort", onAbort, { once: true });
			const list = this.batchWaiters.get(sk) ?? [];
			list.push(waiter);
			this.batchWaiters.set(sk, list);
		});
	}

	release(call: string): void {
		for (const l of this.revitBySession.values()) l.release(call);
		for (const l of this.perProject.values()) l.release(call);
	}

	releaseOwner(owner: string): void {
		for (const [sk, b] of [...this.batches]) if (b.owner === owner) this.endBatchKey(sk, owner);
		for (const [sk, list] of this.batchWaiters) {
			for (const w of list) if (w.owner === owner) w.cancel();
			this.batchWaiters.set(sk, list.filter((w) => w.owner !== owner));
		}
		for (const l of this.revitBySession.values()) l.releaseOwner(owner);
		for (const l of this.perProject.values()) l.releaseOwner(owner);
		this.releaseSeat(owner);
	}

	/** Clears any stale locks, batches or seats left behind by an earlier stopped/winding-down run of the same thread. */
	releaseThread(threadId: string): void {
		if (!threadId) return;
		for (const [sk, b] of [...this.batches]) if (b.meta?.threadId === threadId) this.endBatchKey(sk, b.owner);
		for (const [sk, list] of this.batchWaiters) {
			for (const w of list) if (w.threadId === threadId) w.cancel();
			this.batchWaiters.set(sk, list.filter((w) => w.threadId !== threadId));
		}
		for (const l of this.revitBySession.values()) l.releaseThread(threadId);
		for (const l of this.perProject.values()) l.releaseThread(threadId);
		for (const [sk, s] of [...this.seats]) if (s.meta?.threadId === threadId) this.seats.delete(sk);
	}

	beginBatch(owner: string, label: string, revitPid?: number | null, meta?: LockOwnerMeta): void {
		const sk = sessionKeyOf(revitPid);
		const existing = this.batches.get(sk);
		if (existing && !this.inBatch(existing, owner, meta?.threadId)) {
			throw new Error(`${revitLabelOf(revitPid)} partiju jau veic ${existing.label}.`);
		}
		this.batches.set(sk, { owner, label, meta: meta ? { ...meta, revitPid: revitPid ?? meta.revitPid ?? null } : undefined });
	}

	endBatch(owner: string, revitPid?: number | null): void {
		if (revitPid !== undefined) {
			this.endBatchKey(sessionKeyOf(revitPid), owner);
			return;
		}
		for (const [sk, b] of [...this.batches]) if (b.owner === owner) this.endBatchKey(sk, owner);
	}

	private endBatchKey(sk: string, owner: string): void {
		if (this.batches.get(sk)?.owner !== owner) return;
		this.batches.delete(sk);
		const waiters = this.batchWaiters.get(sk);
		if (waiters) for (const w of [...waiters]) w.go();
	}

	/** Per-session Revit seat (kept for callers/tests). Different Revit PIDs never block each other, and a thread never blocks itself. */
	takeSeat(owner: string, label: string, revitPid?: number | null, meta?: LockOwnerMeta): boolean {
		const sk = sessionKeyOf(revitPid);
		const existing = this.seats.get(sk);
		if (existing && existing.owner !== owner && !(meta?.threadId && existing.meta?.threadId === meta.threadId)) return false;
		this.seats.set(sk, { owner, label, meta: meta ? { ...meta, revitPid: revitPid ?? meta.revitPid ?? null } : undefined });
		return true;
	}

	/** Frees any seat held by `owner`; any other owner frees nothing. */
	releaseSeat(owner: string): void {
		for (const [sk, s] of [...this.seats]) if (s.owner === owner) this.seats.delete(sk);
	}

	seatHeldBy(revitPid?: number | null): string | null {
		return this.seats.get(sessionKeyOf(revitPid))?.owner ?? null;
	}

	/** How the holder is named for a given Revit session (default session when omitted). */
	seatLabel(revitPid?: number | null): string | null {
		return this.seats.get(sessionKeyOf(revitPid))?.label ?? null;
	}

	revitHeldBy(revitPid?: number | null): string | null {
		const sk = sessionKeyOf(revitPid);
		return this.batches.get(sk)?.owner ?? this.revitBySession.get(sk)?.heldBy("revit") ?? null;
	}
}
