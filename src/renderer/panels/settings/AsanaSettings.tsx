// Iestatījumi → Lietotne → Asana: five blocks. 1 the bot account (its key, Pārbaudīt, the workspace, the worker on/off); 2 when the app
// looks at Asana (hourly, fixed times, the button); 3 safety (Auto or confirm for Asana runs, whose tasks are taken without a click, the
// daily cap, handing back); 4 the person's own Asana (Lane 1: shown only, never run); 5 which Asana project is which BD project.
// Keys go in and are never shown again: the page sees only whether one is there (asana.status).
import { useState, type ReactNode } from "react";
import { call, errText } from "../../bridge";
import { Badge, Err, useLoad } from "../../ui";
import { locale, tr, trDyn } from "../../i18n";
import { POLL_CHOICES, type AsanaBotTest, type AsanaSettingsPatch, type AsanaStatus } from "../../../shared/asana-types";

function Block({ anchor, title, children }: { anchor: string; title: string; children: ReactNode }) {
	return (
		<section className="st-block" data-settings-block={anchor}>
			<div className="section-title">{title}</div>
			{children}
		</section>
	);
}
function Field({ label, children }: { label: string; children: ReactNode }) {
	return (
		<label className="st-field">
			<span className="st-field-label">{label}</span>
			{children}
		</label>
	);
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(locale(), { dateStyle: "short", timeStyle: "short" }) : "—");

export function AsanaPage() {
	const st = useLoad<AsanaStatus>(() => call("asana.status"), []);
	const [err, setErr] = useState<string | null>(null);
	const [info, setInfo] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const run = (p: () => Promise<unknown>, done?: (r: unknown) => void) => {
		setErr(null);
		setBusy(true);
		return p()
			.then((r) => (done?.(r), st.reload()))
			.catch((e) => setErr(errText(e)))
			.finally(() => setBusy(false));
	};
	const save = (patch: AsanaSettingsPatch) => run(() => call("asana.saveConfig", patch));
	const s = st.data?.settings;
	if (st.error) return <Err error={st.error} />;
	if (!st.data || !s) return <div className="dim small">{tr("ielādē…")}</div>;
	const d = st.data;
	return (
		<>
			{err && <div className="err">{err}</div>}
			{info && <div className="dim small">{info}</div>}
			<BotBlock d={d} busy={busy} run={run} save={save} setInfo={setInfo} />
			<Block anchor="asana-schedule" title={tr("Kad lietotne skatās Asana")}>
				<Field label={tr("Regulāri")}>
					<select value={s.pollMinutes} onChange={(e) => save({ pollMinutes: Number(e.target.value) })}>
						{POLL_CHOICES.map((m) => (
							<option key={m} value={m}>
								{m === 0 ? tr("tikai fiksētos laikos un ar pogu") : m === 60 ? tr("katru stundu") : tr("ik {m} min", { m })}
							</option>
						))}
					</select>
				</Field>
				<Field label={tr("Fiksēti laiki")}>
					<input className="grow mono" defaultValue={s.windows} placeholder={tr("piemēram: 30 8,13 * * 1-5 vai «darba dienās 8:30»")} onBlur={(e) => e.target.value.trim() !== s.windows && save({ windows: e.target.value.trim() })} />
				</Field>
				<div className="row">
					<button disabled={busy || !!d.blocked || !s.enabled} onClick={() => run(() => call("asana.checkNow"))}>{tr("Pārbaudīt Asana tagad")}</button>
					<button disabled={busy} onClick={() => run(() => call("asana.setPaused", !s.paused))}>{s.paused ? tr("Turpināt") : tr("Pauzēt")}</button>
					<span className="dim small">
						{tr("Pēdējā pārbaude: {a} · nākamā: {b} · šodien darbi: {n}/{cap}", { a: when(d.lastCheckAt), b: s.paused ? tr("apturēts") : when(d.nextCheckAt), n: d.runsToday, cap: s.dailyCap })}
					</span>
				</div>
				{d.lastError && <div className="err small">{d.lastError}</div>}
				<div className="dim small">{tr("Lietotne skatās Asana tikai, kamēr tā ir atvērta: arī 15 sekundes pēc palaišanas (uzdevumi, kas doti, kamēr dators bija izslēgts). Asana noteikumi (Rules) var uzdot uzdevumu botam, piemēram, pārvietojot to sadaļā «AI». Saite projektesana://asana/check liek pārbaudīt uzreiz.")}</div>
			</Block>
			<Block anchor="asana-safety" title={tr("Drošība un patstāvība")}>
				<Field label={tr("Asana darbi")}>
					<select value={s.autonomy} onChange={(e) => save({ autonomy: e.target.value as "auto" | "confirm" })}>
						<option value="confirm">{tr("gaida manu apstiprinājumu (Gaida tevi)")}</option>
						<option value="auto">{tr("Auto: apstiprina paši")}</option>
					</select>
				</Field>
				<div className="dim small">{tr("Auto attiecas tikai uz Asana darbiem, ne uz čatu. Arī Auto režīmā nekad: rakstīt biroja mapēs (B:), mainīt Revit modeli, kas nav projekta darba kopija (_WORK.rvt), kopēt uz 1.4_Nodevumi, atzīmēt «nosūtīts», mainīt aģentus vai prasmes — tie gaida tevi, un Asana uzdevumā tiek ierakstīts, ka darbs gaida.")}</div>
				<Field label={tr("Bez klikšķa pieņem")}>
					<select value={s.requesters} onChange={(e) => save({ requesters: e.target.value as AsanaStatus["settings"]["requesters"] })}>
						<option value="me_only">{tr("tikai manus uzdevumus")}</option>
						<option value="allowlist">{tr("manus un sarakstā esošo kolēģu")}</option>
						<option value="org_members">{tr("visu ar biroja e-pastu")}</option>
					</select>
				</Field>
				{s.requesters !== "me_only" && (
					<Field label={tr("Kolēģu Asana ID")}>
						<input className="grow mono" defaultValue={s.allowlist.join(", ")} placeholder="1201234567890, 1209876543210" onBlur={(e) => save({ allowlist: e.target.value.split(/[\s,;]+/).filter(Boolean) })} />
					</Field>
				)}
				{s.requesters === "org_members" && (
					<Field label={tr("Biroja domēns")}>
						<input className="grow mono" defaultValue={s.orgDomain} onBlur={(e) => save({ orgDomain: e.target.value })} />
					</Field>
				)}
				<div className="dim small">{tr("Uzdevums vai komentārs no cita cilvēka netiek izpildīts pats: tas parādās Grafiks → Asana ar pogām Atļaut / Ignorēt. Ja Asana botam neparāda e-pastu, «biroja e-pasts» neko nepieņem (drošāk).")}</div>
				{!s.humanUserGid && <div className="err small">{tr("Tavs Asana lietotājs nav zināms: bez tā arī tavi uzdevumi gaida klikšķi. Norādi to blokā «Mana Asana».")}</div>}
				<Field label={tr("Darbu dienā")}>
					<input type="number" min={1} max={200} defaultValue={s.dailyCap} onBlur={(e) => save({ dailyCap: Number(e.target.value) })} />
				</Field>
				<Field label={tr("Lielākais pielikums, MB")}>
					<input type="number" min={1} max={100} defaultValue={s.uploadMaxMb} onBlur={(e) => save({ uploadMaxMb: Number(e.target.value) })} />
				</Field>
				<label className="row">
					<input type="checkbox" checked={s.autoComplete} onChange={(e) => save({ autoComplete: e.target.checked })} />
					<span>{tr("Pārbaudes un atskaites uzdevumus pēc izpildes atzīmēt kā pabeigtus")}</span>
				</label>
				<div className="dim small">{tr("Citādi uzdevums pēc darba tiek atdots atpakaļ uzdevējam (nepabeigts), lai cilvēks pārskata un aizver. Vienlaikus darbojas viens Asana darbs.")}</div>
			</Block>
			<PersonalBlock d={d} busy={busy} run={run} save={save} />
			<ProjectsBlock d={d} save={save} />
		</>
	);
}

type Run = (p: () => Promise<unknown>, done?: (r: unknown) => void) => Promise<unknown>;

function BotBlock({ d, busy, run, save, setInfo }: { d: AsanaStatus; busy: boolean; run: Run; save: (p: AsanaSettingsPatch) => Promise<unknown>; setInfo: (s: string | null) => void }) {
	const s = d.settings;
	const [key, setKey] = useState("");
	const [test, setTest] = useState<AsanaBotTest | null>(null);
	const check = (token?: string) => run(() => call("asana.testBot", token), (r) => {
		const t = r as AsanaBotTest;
		setTest(t);
		setInfo(t.message);
		if (t.ok) setKey("");
	});
	return (
		<Block anchor="asana-bot" title={tr("Aģenta bota konts")}>
			<div className="row">
				{d.botToken ? <Badge tone="ok">{tr("atslēga ievadīta")}</Badge> : <Badge tone="bad">{tr("nav atslēgas")}</Badge>}
				{s.botName && <span>{s.botName}</span>}
				{s.workspaceName && <span className="dim small">{s.workspaceName}</span>}
				{d.blocked ? <Badge tone="warn">{trDyn(d.blocked)}</Badge> : s.enabled ? <Badge tone="ok">{tr("strādā")}</Badge> : <Badge tone="dim">{tr("izslēgts")}</Badge>}
			</div>
			<Field label={tr("Bota Personal Access Token")}>
				<input className="grow mono" type="password" value={key} placeholder={d.botToken ? tr("ievadīta — ielīmē jaunu, lai nomainītu") : tr("ielīmē bota atslēgu")} onChange={(e) => setKey(e.target.value)} autoComplete="off" />
			</Field>
			<div className="row">
				<button className="primary" disabled={busy || (!key.trim() && !d.botToken)} onClick={() => check(key.trim() || undefined)}>{tr("Pārbaudīt")}</button>
				{d.botToken && <button className="ghost" disabled={busy} onClick={() => run(() => call("asana.disconnect", "bot"))}>{tr("Atvienot")}</button>}
				<label className="row">
					<input type="checkbox" checked={s.enabled} disabled={busy || !d.botToken} onChange={(e) => save({ enabled: e.target.checked })} />
					<span>{tr("Izpildīt botam uzdotos uzdevumus šajā datorā")}</span>
				</label>
			</div>
			{test && test.workspaces.length > 1 && (
				<Field label={tr("Darbvieta")}>
					<select value={s.workspaceGid} onChange={(e) => save({ workspaceGid: e.target.value, workspaceName: test.workspaces.find((w) => w.gid === e.target.value)?.name ?? "" })}>
						<option value="">—</option>
						{test.workspaces.map((w) => (
							<option key={w.gid} value={w.gid}>{w.name}</option>
						))}
					</select>
				</Field>
			)}
			{d.botToken && !s.workspaceGid && !test && <div className="err small">{tr("Darbvieta nav izvēlēta: spied Pārbaudīt, lai izvēlētos.")}</div>}
			<details>
				<summary className="dim small">{tr("Kā izveidot bota kontu (vienreiz, ~3 min)")}</summary>
				<ol className="small">
					<li>{tr("Biroja ārējā pastkastē (ne @buvdizains.lv) izveido Asana kontu ar adresi, piemēram, bd.projektesana+vards@gmail.com; nosaukums «AI · Vārds». Cits domēns = bezmaksas viesis (Guest), nevis maksas vieta.")}</li>
					<li>{tr("Uzaicini to kā viesi uz biroja Asana komandu vai uz konkrētiem projektiem.")}</li>
					<li>{tr("Ielogojies kā bots → app.asana.com/0/my-apps → Personal access token → ielīmē šeit → Pārbaudīt.")}</li>
					<li>{tr("Kolēģi uzdevumu botam uzdod kā cilvēkam: Assignee = «AI · Vārds». Virsraksta sākums [AR], [BK], [EKS]… izvēlas aģentu; citādi BPV.")}</li>
				</ol>
			</details>
		</Block>
	);
}

function PersonalBlock({ d, busy, run, save }: { d: AsanaStatus; busy: boolean; run: Run; save: (p: AsanaSettingsPatch) => Promise<unknown> }) {
	const s = d.settings;
	const [pat, setPat] = useState("");
	const [who, setWho] = useState("");
	const [secret, setSecret] = useState("");
	return (
		<Block anchor="asana-personal" title={tr("Mana Asana (personīgie uzdevumi)")}>
			<div className="row">
				{d.humanToken ? <Badge tone="ok">{d.humanMethod === "oauth" ? tr("pieslēgts (OAuth)") : tr("pieslēgts (atslēga)")}</Badge> : <Badge tone="dim">{tr("nav pieslēgts")}</Badge>}
				{s.humanName && <span>{s.humanName}</span>}
				{d.humanToken && <button className="ghost small" disabled={busy} onClick={() => run(() => call("asana.disconnect", "human"))}>{tr("Atvienot")}</button>}
			</div>
			<div className="dim small">{tr("Tavi paša uzdevumi parādās Grafiks → Asana → Mani uzdevumi tikai apskatei. Tie nekad netiek izpildīti paši — tikai ar pogu «Uzdot aģentam», kas Asana uzdevumu piešķir botam.")}</div>
			<Field label={tr("Personal Access Token")}>
				<input className="grow mono" type="password" value={pat} placeholder={tr("tava paša atslēga (nav obligāta)")} onChange={(e) => setPat(e.target.value)} autoComplete="off" />
			</Field>
			<div className="row">
				<button disabled={busy || !pat.trim()} onClick={() => run(() => call("asana.setHumanToken", pat), () => setPat(""))}>{tr("Pieslēgt ar atslēgu")}</button>
			</div>
			<details>
				<summary className="dim small">{tr("Pieslēgt ar OAuth (biroja Asana lietotne)")}</summary>
				<Field label={tr("Klienta ID")}>
					<input className="grow mono" defaultValue={s.oauthClientId} onBlur={(e) => save({ oauthClientId: e.target.value.trim() })} />
				</Field>
				<Field label={tr("Klienta noslēpums")}>
					<input className="grow mono" type="password" value={secret} placeholder={d.oauthSecret ? tr("ievadīts") : ""} onChange={(e) => setSecret(e.target.value)} onBlur={() => secret.trim() && run(() => call("asana.setOauthSecret", secret), () => setSecret(""))} autoComplete="off" />
				</Field>
				<Field label={tr("Ports")}>
					<input type="number" min={1024} max={65535} defaultValue={s.oauthPort} onBlur={(e) => save({ oauthPort: Number(e.target.value) })} />
				</Field>
				<div className="dim small mono">{`redirect URL: http://127.0.0.1:${s.oauthPort}/callback`}</div>
				<button disabled={busy || !s.oauthClientId || !d.oauthSecret} onClick={() => run(() => call("asana.oauthStart"))}>{tr("Pieslēgties pārlūkā")}</button>
			</details>
			<Field label={tr("Mans Asana lietotājs")}>
				<input className="grow" value={who} placeholder={s.humanUserGid ? `${s.humanName || ""} (${s.humanUserGid})` : tr("e-pasts vai lietotāja ID")} onChange={(e) => setWho(e.target.value)} />
			</Field>
			<button disabled={busy || !who.trim() || !d.botToken} onClick={() => run(() => call("asana.setHuman", who), () => setWho(""))}>{tr("Atrast")}</button>
			<div className="dim small">{tr("Vajadzīgs, lai tavi uzdevumi botam tiktu pieņemti bez klikšķa un lai darbs tiktu atdots tev. Pieslēdzot savu Asana, tas aizpildās pats.")}</div>
		</Block>
	);
}

function ProjectsBlock({ d, save }: { d: AsanaStatus; save: (p: AsanaSettingsPatch) => Promise<unknown> }) {
	const s = d.settings;
	const [open, setOpen] = useState(false);
	const rows = useLoad(() => (open ? call("asana.projects") : Promise.resolve([])), [open]);
	const projects = useLoad(() => call("projects.list"), []);
	const setMap = (gid: string, code: string) => {
		const next = { ...s.projectMap };
		if (code) next[gid] = code;
		else delete next[gid];
		return save({ projectMap: next });
	};
	return (
		<Block anchor="asana-projects" title={tr("Projektu sasaiste")}>
			<div className="dim small">{tr("Asana projekts ar BD kodu nosaukumā (piemēram, «BD427 Iela 9») tiek atrasts pats. Pārējos piesaisti šeit. Nepiesaistīta projekta uzdevumu lietotne nesāk un vienreiz par to uzraksta Asana.")}</div>
			{!open ? (
				<button disabled={!d.botToken || !s.workspaceGid} onClick={() => setOpen(true)}>{tr("Rādīt bota redzamos projektus")}</button>
			) : rows.error ? (
				<Err error={rows.error} />
			) : (
				<div className="st-scroll">
					<table className="small">
						<thead>
							<tr>
								<th>{tr("Asana projekts")}</th>
								<th>{tr("BD projekts")}</th>
							</tr>
						</thead>
						<tbody>
							{(rows.data ?? []).map((r) => (
								<tr key={r.gid}>
									<td>{r.name}</td>
									<td>
										<select value={s.projectMap[r.gid] ?? ""} onChange={(e) => setMap(r.gid, e.target.value)}>
											<option value="">{r.projectId && !r.mapped ? tr("{p} (pēc nosaukuma)", { p: r.projectId }) : "—"}</option>
											{(projects.data ?? []).map((p) => (
												<option key={p.id} value={p.id}>{p.id}</option>
											))}
										</select>
									</td>
								</tr>
							))}
							{!rows.loading && !(rows.data ?? []).length && (
								<tr>
									<td colSpan={2} className="dim">{tr("no data: bots neredz nevienu projektu.")}</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			)}
		</Block>
	);
}
