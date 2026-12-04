// Grafiks → Asana: the two lanes side by side and never mixed.
//   Aģenta rinda — the tasks given to this PC's bot («AI · Vārds»): their state, the agent, the thread, the Asana link; Atļaut / Ignorēt for a
//                  task from someone the requester rule does not take, Sākt no jauna after a fix, Pārbaudīt tagad, Pauzēt.
//   Mani uzdevumi — the person's own Asana tasks, shown only. «Uzdot aģentam» assigns one to the bot in Asana; nothing here runs by itself.
import { useState } from "react";
import type { AsanaPersonalTask, AsanaQueueRow, AsanaState, AsanaStatus } from "../../shared/asana-types";
import { call, errText } from "../bridge";
import { ui } from "../state";
import { openThread } from "../shell/useThreads";
import { openSetting } from "./settings/ChangesToast";
import { Badge, Empty, Err, useLoad } from "../ui";
import { locale, tr, trDyn } from "../i18n";

const WORD: Record<AsanaState, string> = {
	queued: tr("rindā"),
	needs_approval: tr("gaida atļauju"),
	running: tr("strādā"),
	waiting_app_confirm: tr("gaida apstiprinājumu"),
	waiting_human: tr("gaida uzdevēju"),
	done: tr("izpildīts"),
	failed: tr("neizdevās"),
	skipped_unmatched: tr("projekts nav piesaistīts"),
	ignored: tr("ignorēts"),
};
const TONE: Record<AsanaState, "ok" | "warn" | "bad" | "dim" | "info"> = { queued: "info", needs_approval: "warn", running: "info", waiting_app_confirm: "warn", waiting_human: "warn", done: "ok", failed: "bad", skipped_unmatched: "dim", ignored: "dim" };

const openAsana = (url: string) => window.open(url, "_blank");

export function AsanaQueue() {
	const st = useLoad<AsanaStatus>(() => call("asana.status"), []);
	const q = useLoad<AsanaQueueRow[]>(() => call("asana.queue"), []);
	const mine = useLoad<AsanaPersonalTask[]>(() => (st.data?.humanToken ? call("asana.personalTasks") : Promise.resolve([])), [st.data?.humanToken]);
	const [err, setErr] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [showDone, setShowDone] = useState(false);
	const act = (p: () => Promise<unknown>) => {
		setErr(null);
		setBusy(true);
		return p()
			.then(() => (st.reload(), q.reload(), mine.reload()))
			.catch((e) => setErr(errText(e)))
			.finally(() => setBusy(false));
	};
	const s = st.data?.settings;
	if (st.error) return <Err error={st.error} />;
	const rows = q.data ?? [];
	const live = rows.filter((r) => !["done", "ignored"].includes(r.state));
	const old = rows.filter((r) => ["done", "ignored"].includes(r.state));
	return (
		<div className="pane fill">
			<div className="row">
				<b>{tr("Aģenta rinda")}</b>
				{s?.botName && <span className="dim small">{s.botName}</span>}
				{st.data?.blocked ? <Badge tone="warn">{trDyn(st.data.blocked)}</Badge> : s?.enabled ? (s.paused ? <Badge tone="warn">{tr("apturēts")}</Badge> : <Badge tone="ok">{tr("strādā")}</Badge>) : <Badge tone="dim">{tr("izslēgts")}</Badge>}
				<span className="grow" />
				<span className="dim small">{st.data ? tr("pēdējā pārbaude {a}", { a: st.data.lastCheckAt ? new Date(st.data.lastCheckAt).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }) : "—" }) : ""}</span>
				<button disabled={busy || !s?.enabled || !!st.data?.blocked} onClick={() => act(() => call("asana.checkNow"))}>{tr("Pārbaudīt tagad")}</button>
				<button disabled={busy || !s?.enabled} onClick={() => act(() => call("asana.setPaused", !s?.paused))}>{s?.paused ? tr("Turpināt") : tr("Pauzēt")}</button>
				<button className="ghost" onClick={() => openSetting("asana.bot")}>{tr("Iestatījumi")}</button>
			</div>
			{err && <div className="err">{err}</div>}
			{st.data?.lastError && <div className="err small">{st.data.lastError}</div>}
			{q.error ? <Err error={q.error} /> : null}
			{!s?.enabled && !st.loading && <Empty title={tr("Asana bots nav ieslēgts")}>{tr("Iestatījumi → Asana → Savienojums: ielīmē bota atslēgu, Pārbaudīt un ieslēdz darbu.")}</Empty>}
			{s?.enabled && live.length === 0 && !q.loading && <div className="dim small">{tr("Botam uzdotu atvērtu uzdevumu nav.")}</div>}
			{live.map((r) => (
				<QueueLine key={r.taskGid} r={r} busy={busy} act={act} />
			))}
			{old.length > 0 && (
				<details open={showDone} onToggle={(e) => setShowDone((e.target as HTMLDetailsElement).open)}>
					<summary className="dim small">{tr("Pabeigti un ignorēti ({v})", { v: old.length })}</summary>
					{old.map((r) => (
						<QueueLine key={r.taskGid} r={r} busy={busy} act={act} />
					))}
				</details>
			)}
			<div className="row" style={{ marginTop: 14 }}>
				<b>{tr("Mani uzdevumi")}</b>
				<span className="dim small">{s?.humanName ?? ""}</span>
				<span className="grow" />
				<span className="dim small">{tr("tikai apskatei — nekas netiek izpildīts pats")}</span>
				{st.data?.humanToken && (
					<button className="small ghost" disabled={busy} title={tr("Asana tiek lasīta ne biežāk kā ik 5 minūtes; šī poga nolasa tagad")} onClick={() => act(() => call("asana.personalTasks", true))}>
						{tr("Atsvaidzināt")}
					</button>
				)}
			</div>
			{!st.data?.humanToken ? (
				<div className="dim small">{tr("Tava paša Asana nav pieslēgta (Iestatījumi → Asana → Savienojums → Mana Asana).")}</div>
			) : mine.error ? (
				<Err error={mine.error} />
			) : (mine.data ?? []).length === 0 && !mine.loading ? (
				<div className="dim small">{tr("Atvērtu uzdevumu nav.")}</div>
			) : (
				(mine.data ?? []).map((t) => (
					<div key={t.gid} className="gtask open">
						<span className="grow click" onClick={() => openAsana(t.url)} title={t.url}>
							{t.name}
						</span>
						{t.projectId ? <Badge tone="dim">{t.projectId}</Badge> : t.project ? <span className="dim small">{t.project}</span> : null}
						{t.section && <span className="dim small">{t.section}</span>}
						{t.due && <span className="dim small">{t.due}</span>}
						<button className="small" disabled={busy || !s?.botUserGid} title={tr("Asana uzdevumu piešķir botam; tas tiek izpildīts šajā datorā")} onClick={() => act(() => call("asana.assignToAgent", t.gid))}>
							{tr("Uzdot aģentam")}
						</button>
					</div>
				))
			)}
		</div>
	);
}

function QueueLine({ r, busy, act }: { r: AsanaQueueRow; busy: boolean; act: (p: () => Promise<unknown>) => Promise<unknown> }) {
	return (
		<div className={`gtask ${r.state === "done" ? "done" : "open"}`}>
			<Badge tone={TONE[r.state]}>{WORD[r.state]}</Badge>
			<span className="grow click" title={r.url} onClick={() => openAsana(r.url)}>
				{r.name}
			</span>
			{r.projectId ? <Badge tone="dim">{r.projectId}</Badge> : <span className="dim small">{r.asanaProject || "—"}</span>}
			<span className="dim small">{r.agent}</span>
			{r.requester && <span className="dim small">{tr("no {p}", { p: r.requester })}</span>}
			{r.due && <span className="dim small">{r.due}</span>}
			{r.threadId && (
				<button className="small ghost" onClick={() => openThread(r.projectId ?? ui.get().projectId, r.threadId!)}>
					{tr("sarunā")}
				</button>
			)}
			{r.state === "needs_approval" && (
				<>
					<button className="small primary" disabled={busy} onClick={() => act(() => call("asana.approve", r.taskGid))}>{tr("Atļaut")}</button>
					<button className="small ghost" disabled={busy} onClick={() => act(() => call("asana.ignore", r.taskGid))}>{tr("Ignorēt")}</button>
				</>
			)}
			{["failed", "ignored", "skipped_unmatched"].includes(r.state) && r.projectId && (
				<button className="small" disabled={busy} onClick={() => act(() => call("asana.retry", r.taskGid))}>{tr("Sākt no jauna")}</button>
			)}
			{r.note && <div className="dim small gtask-note">{trDyn(r.note)}</div>}
		</div>
	);
}
