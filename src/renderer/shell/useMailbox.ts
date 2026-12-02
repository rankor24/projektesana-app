// The project's mailbox (agents' topics and messages) and the exchange limit, shared by every card that shows agent-to-agent work: the mail cards and handoff
// chips of the chat, the "waits on" of the conversation list. One read per project for the whole window; it is read again shortly after a thread or the queue
// changes (every send, delivery and answer changes one of them), so a chip's status follows without a mailbox event of its own.
import { useEffect, useState } from "react";
import type { Message, Topic } from "../../shared/message-types";
import { DEFAULT_LIMITS } from "../../shared/thread-types";
import { call, on } from "../bridge";

export interface MailboxView {
	topics: Topic[];
	messages: Message[];
	/** messages one agent may put on one topic (Iestatījumi → limits) */
	exchanges: number;
}

const EMPTY = { topics: [] as Topic[], messages: [] as Message[] };
const cache = new Map<string, Omit<MailboxView, "exchanges">>();
const loading = new Set<string>();
const subs = new Set<() => void>();
let exchanges = DEFAULT_LIMITS.exchangesPerTopic;
let wired = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const keyOf = (projectId: string | null) => projectId ?? "_";

function load(projectId: string | null) {
	const key = keyOf(projectId);
	if (loading.has(key)) return;
	loading.add(key);
	call("mailbox.list", projectId)
		.then((d) => {
			cache.set(key, { topics: d.topics, messages: d.messages });
			for (const f of subs) f();
		})
		.catch(() => undefined)
		.finally(() => loading.delete(key));
}

function wire() {
	if (wired) return;
	wired = true;
	call("settings.get")
		.then((s) => {
			const n = Number(s.limits?.exchangesPerTopic);
			if (Number.isFinite(n) && n > 0) exchanges = Math.round(n);
			for (const f of subs) f();
		})
		.catch(() => undefined);
	const again = () => {
		if (timer) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = null;
			for (const key of cache.keys()) load(key === "_" ? null : key);
		}, 400);
	};
	on("threads.changed", again);
	on("queue.changed", again);
	// a changed limit in Iestatījumi
	on("appSettings.changed", () =>
		call("settings.get")
			.then((s) => {
				const n = Number(s.limits?.exchangesPerTopic);
				if (Number.isFinite(n) && n > 0 && Math.round(n) !== exchanges) {
					exchanges = Math.round(n);
					for (const f of subs) f();
				}
			})
			.catch(() => undefined),
	);
}

export function useMailbox(projectId: string | null): MailboxView {
	const [, bump] = useState(0);
	useEffect(() => {
		wire();
		const f = () => bump((n) => n + 1);
		subs.add(f);
		if (!cache.has(keyOf(projectId))) load(projectId);
		return () => {
			subs.delete(f);
		};
	}, [projectId]);
	// the limit is read live: the settings may arrive after the mailbox, and the user may change it
	return { ...(cache.get(keyOf(projectId)) ?? EMPTY), exchanges };
}
