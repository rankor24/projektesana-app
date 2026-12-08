// The timer of the agents' waits (core/waits.ts): looks at the open ones, and when one is due or its event happened, starts a run in the
// conversation that asked. Works only while the app runs; a time that passed while it was closed wakes the agent once, late.
//
// From OpenMausBot (Apache-2.0) server/host/check-backs.ts: the record is taken out of the file BEFORE the run is asked for, so a crash
// can lose a wake-up but never start one twice; a busy conversation is simply looked at again later.
import { cancelWait, checkWait, readWaits, systemProbes, updateWaits, waitRow, waitsFile, wakePrompt, type Wait, type WaitProbes } from "../core/waits.js";
import type { WaitRow } from "../shared/routine-types.js";
import type { QueueView, Thread } from "../shared/thread-types.js";

export interface WaitDeps {
	appDir: string;
	session: {
		/** null when the conversation is gone */
		findThread(threadId: string, projectId: string | null): Thread | null;
		reopenThread(threadId: string, projectId: string | null): Thread;
		sendToThread(threadId: string, projectId: string | null, text: string, focus: never[], attachments?: never[], onRunId?: undefined, by?: "user" | "app", level?: "run" | "confirm"): Promise<{ runId: string | null; queued: boolean }>;
		queueView(): QueueView;
		/** a wait ended without waking anyone: whoever handed the work over is told, so they do not wait for ever */
		waitDropped(projectId: string | null, threadId: string, why: string): void;
	};
	changed: (projectId: string | null, what: string[]) => void;
	log?: (line: string) => void;
	now?: () => number;
	probes?: Partial<WaitProbes>;
}

export const WAIT_TICK_MS = 15_000;
const RETRY_MS = 60_000;
const GIVE_UP_MS = 24 * 3_600_000;

export class WaitService {
	private timer: ReturnType<typeof setInterval> | null = null;
	private busy = false;

	constructor(private d: WaitDeps) {}

	private now = () => this.d.now?.() ?? Date.now();
	private file = () => waitsFile(this.d.appDir);

	/** The waits of this project and those of conversations with no project. */
	list(projectId: string | null): WaitRow[] {
		return readWaits(this.file())
			.waits.filter((w) => w.projectId === projectId || w.projectId === null)
			.map(waitRow);
	}

	/** The user's Cancel. */
	cancel(id: string): void {
		const w = cancelWait(this.file(), id);
		if (!w) return;
		this.d.session.waitDropped(w.projectId, w.threadId, "lietotājs atcēla gaidīšanu.");
		this.d.changed(w.projectId, ["routines"]);
	}

	start(firstAfterMs = 6000): void {
		if (this.timer) return;
		this.timer = setInterval(() => void this.tick(), WAIT_TICK_MS);
		setTimeout(() => void this.tick(), firstAfterMs);
	}

	stop(): void {
		if (this.timer) clearInterval(this.timer);
		this.timer = null;
	}

	async tick(): Promise<void> {
		if (this.busy) return;
		this.busy = true;
		try {
			const probes: WaitProbes = {
				...systemProbes((projectId, agent) => {
					const q = this.d.session.queueView();
					return [...q.running, ...q.queued].some((x) => x.agent === agent && x.projectId === projectId);
				}),
				...this.d.probes,
			};
			// one program list for all waits of this look
			const list = probes.processes;
			let programs: Promise<string[]> | undefined;
			probes.processes = () => (programs ??= list());
			for (const w of readWaits(this.file()).waits) {
				try {
					await this.pass(w, probes);
				} catch (e) {
					this.d.log?.(`waits: ${w.id}: ${(e as Error).message}`);
				}
			}
		} finally {
			this.busy = false;
		}
	}

	private async pass(w: Wait, probes: WaitProbes): Promise<void> {
		const thread = this.d.session.findThread(w.threadId, w.projectId);
		// gone, or archived by the user: he does not want it to go on
		if (!thread || (thread.state === "closed" && !thread.done)) return this.drop(w, "saruna ir arhivēta vai dzēsta.");
		const now = this.now();
		if (!w.ending) {
			const ending = await checkWait(w, probes, now);
			if (!ending) return;
			// the decision is saved first: a file that goes away again does not take the wake-up with it
			const kept = updateWaits(this.file(), (f) => {
				const x = f.waits.find((y) => y.id === w.id);
				if (x) Object.assign(x, { ending, endedAt: now });
				return x;
			});
			if (!kept) return;
			w = kept;
		}
		if (w.retryAt && now < w.retryAt) return;
		const q = this.d.session.queueView();
		if ([...q.running, ...q.queued].some((x) => x.threadId === w.threadId)) return;
		const taken = updateWaits(this.file(), (f) => {
			const at = f.waits.findIndex((x) => x.id === w.id);
			if (at < 0) return null;
			f.wakes = [...f.wakes.filter((x) => now - x.at < GIVE_UP_MS), { threadId: w.threadId, at: now }];
			return f.waits.splice(at, 1)[0];
		});
		if (!taken) return;
		try {
			if (thread.state === "closed") this.d.session.reopenThread(w.threadId, w.projectId);
			await this.d.session.sendToThread(w.threadId, w.projectId, wakePrompt(taken, now), [], [], undefined, "app", taken.level);
		} catch (e) {
			const why = (e as Error).message;
			if (now - (taken.endedAt ?? now) > GIVE_UP_MS) return this.drop(taken, `diennakts laikā neizdevās atsākt (${why}).`);
			updateWaits(this.file(), (f) => {
				f.wakes.pop();
				f.waits.push({ ...taken, retryAt: now + RETRY_MS });
			});
		}
		this.d.changed(w.projectId, ["routines"]);
	}

	private drop(w: Wait, why: string): void {
		cancelWait(this.file(), w.id);
		this.d.log?.(`waits: ${w.id} dropped: ${why}`);
		this.d.session.waitDropped(w.projectId, w.threadId, why);
		this.d.changed(w.projectId, ["routines"]);
	}
}
