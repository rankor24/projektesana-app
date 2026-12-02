// Iestatījumi → Asana → Pamācība: how a colleague gets their own agent in Asana, step by step. How it works (one line of boxes), the bot's
// e-mail (Gmail with a +alias, or AgentMail, or the office's own domain), the bot's Asana account, the guest invite, the key, connecting it
// on the Savienojums page, how colleagues give it work, one bot per colleague, and what the app's messages mean.
// Facts checked 2026-12-02: Asana personal access tokens at app.asana.com/0/my-apps; AgentMail console.agentmail.to (Inboxes → + Create
// Inbox; free tier 3 inboxes, 100 e-mails a day; a custom domain on every plan); an @buvdizains.lv account is a paid Asana member, any
// other domain is a free guest.
import type { ReactNode } from "react";
import { tr } from "../../i18n";
import { requestSettings } from "./settings-jump";

function Block({ anchor, title, children }: { anchor: string; title: string; children: ReactNode }) {
	return (
		<section className="st-block" data-settings-block={anchor}>
			<div className="section-title">{title}</div>
			{children}
		</section>
	);
}

/** An outside link: the main process opens https links in the browser. */
const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
	<a href={href} target="_blank" rel="noreferrer">
		{children}
	</a>
);

const card: React.CSSProperties = { border: "1px solid var(--border)", borderRadius: 8, padding: "10px 12px", display: "flex", flexDirection: "column", gap: 6, minWidth: 0 };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 };
const flowBox: React.CSSProperties = { border: "1px solid var(--border)", borderRadius: 6, padding: "6px 10px", textAlign: "center", flex: "1 1 120px" };

const toConnection = () => requestSettings({ page: "asana", anchor: "asana-bot" });

export function AsanaHelpPage() {
	return (
		<>
			<Block anchor="asana-help-how" title={tr("Kā tas strādā")}>
				<div className="row" style={{ flexWrap: "wrap", gap: 6, alignItems: "center" }}>
					<div style={flowBox}>{tr("Kolēģis Asana uzdod uzdevumu «AI · Vārds»")}</div>
					<span className="dim">→</span>
					<div style={flowBox}>{tr("Tavs dators to ierauga (katru stundu vai ar pogu)")}</div>
					<span className="dim">→</span>
					<div style={flowBox}>{tr("Aģents strādā savā sarunā")}</div>
					<span className="dim">→</span>
					<div style={flowBox}>{tr("Atbilde un faili Asana; uzdevums atpakaļ kolēģim")}</div>
				</div>
				<div className="dim small">{tr("Katram kolēģim ir savs bots un savs dators. Tavi paša Asana uzdevumi netiek aiztikti: dators izpilda tikai tos, kas uzdoti tavam botam.")}</div>
			</Block>

			<Block anchor="asana-help-email" title={tr("1. Botam vajag e-pastu (izvēlies vienu)")}>
				<div className="dim small">{tr("Neizmanto @buvdizains.lv adresi: biroja domēna konts Asana kļūst par pilntiesīgu (maksas) dalībnieku. Ar citu domēnu bots ir viesis (Guest); maksas Asana organizācijā viesi maksas vietu neaizņem.")}</div>
				<div style={grid}>
					<div style={card}>
						<b>{tr("A. Gmail (vienkāršākais)")}</b>
						<ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
							<li>{tr("Birojs izveido vienu Gmail kasti, piemēram, bd.projektesana@gmail.com.")}</li>
							<li>{tr("Katram botam adrese ar «+»: bd.projektesana+boris@gmail.com, bd.projektesana+anna@gmail.com.")}</li>
							<li>{tr("Jauns konts nav jāveido: visas bota vēstules (Asana apstiprinājumi, ielūgumi) nonāk tajā pašā kastē.")}</li>
						</ol>
						<div className="dim small">{tr("Labi: bez maksas, 1 minūte. Jāatceras: kastes paroli un atkopšanu glabā birojs, ne viens cilvēks.")}</div>
					</div>
					<div style={card}>
						<b>{tr("B. AgentMail (e-pasts aģentiem)")}</b>
						<ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
							<li>
								{tr("Atver")} <Ext href="https://console.agentmail.to">console.agentmail.to</Ext> {tr("un izveido kontu.")}
							</li>
							<li>{tr("Inboxes → «+ Create Inbox» → adrese, piemēram, ai-boris@agentmail.to.")}</li>
							<li>{tr("Asana apstiprinājuma vēstule parādās AgentMail konsoles iesūtnē.")}</li>
						</ol>
						<div className="dim small">{tr("Bez maksas: 3 kastes un 100 vēstules dienā. Var pievienot savu domēnu. Vēstules glabā ārējs pakalpojums.")}</div>
					</div>
					<div style={card}>
						<b>{tr("C. Biroja paša domēns (ilgtermiņā labākais)")}</b>
						<div className="small">{tr("Atsevišķs lēts domēns, piemēram, buvdizains-ai.lv, ar pāradresāciju «visas adreses → viena biroja kaste» (piemēram, Cloudflare Email Routing). Tad ai-boris@buvdizains-ai.lv darbojas uzreiz, neko neveidojot.")}</div>
						<div className="dim small">{tr("Adreses pieder birojam; katram jaunam botam nekas nav jādara.")}</div>
					</div>
				</div>
			</Block>

			<Block anchor="asana-help-account" title={tr("2. Bota Asana konts")}>
				<ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
					<li>
						{tr("Privātā pārlūka logā atver")} <Ext href="https://asana.com">asana.com</Ext> {tr("→ Sign up ar bota e-pastu (piemēram, bd.projektesana+boris@gmail.com).")}
					</li>
					<li>{tr("Apstiprini e-pastu ar saiti vēstulē (Gmail kastē vai AgentMail iesūtnē).")}</li>
					<li>{tr("Reģistrējies ar e-pastu un paroli vai kodu, nevis «Continue with Google»: Google pieteikšanās pieslēgtu pamata kasti, ne «+» adresi. Vārds: «AI · Vārds» (piemēram, «AI · Boris»); profila attēls: robots, lai kolēģi to atšķir no cilvēkiem.")}</li>
				</ol>
			</Block>

			<Block anchor="asana-help-invite" title={tr("3. Uzaicini botu biroja Asana")}>
				<ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
					<li>{tr("Biroja Asana administrators vai projekta īpašnieks uzaicina bota e-pastu kā viesi (Guest) uz projektiem, kuros botam jāstrādā (uz visu komandu — ja jūsu Asana to atļauj).")}</li>
					<li>{tr("Bots pieņem ielūgumu (vēstule tajā pašā kastē).")}</li>
					<li>{tr("Bots redz tikai projektus, uz kuriem uzaicināts. Ja botu nevar izvēlēties laukā Assignee, tas nav uzaicināts uz to projektu.")}</li>
				</ol>
			</Block>

			<Block anchor="asana-help-token" title={tr("4. Bota atslēga (Personal Access Token)")}>
				<ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
					<li>
						{tr("Joprojām ielogojies kā bots, atver")} <Ext href="https://app.asana.com/0/my-apps">app.asana.com/0/my-apps</Ext>.
					</li>
					<li>{tr("«Create new token» → nosaukums «Projektēšanas lietotne» → piekrīti noteikumiem → nokopē atslēgu.")}</li>
					<li>{tr("Atslēga ir kā parole: ielīmē to tikai lietotnē, nesūti e-pastā vai čatā. Lietotne to glabā šifrētu.")}</li>
				</ol>
				<div className="dim small">{tr("Nekad neielīmē savu, cilvēka, atslēgu kā bota atslēgu: lietotne to atpazīst un atsaka.")}</div>
			</Block>

			<Block anchor="asana-help-connect" title={tr("5. Pieslēdz lietotnē")}>
				<ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
					<li>{tr("Savienojums → «Bota Personal Access Token» → ielīmē → Pārbaudīt. Lietotne parāda bota vārdu un cik projektu tas redz.")}</li>
					<li>{tr("Ja birojam ir vairākas darbvietas, izvēlies biroja darbvietu.")}</li>
					<li>{tr("Mana Asana → «Mans Asana lietotājs»: ieraksti savu Asana e-pastu → Atrast. Bez tā bots nestrādā (tā lietotne pārbauda, ka bots nav tu).")}</li>
					<li>{tr("Ieslēdz «Izpildīt botam uzdotos uzdevumus šajā datorā». Ja gribi, pieslēdz arī savu Asana, lai savi uzdevumi redzami Grafiks → Asana.")}</li>
				</ol>
				<div className="row">
					<button className="primary" onClick={toConnection}>{tr("Atvērt Savienojums")}</button>
				</div>
			</Block>

			<Block anchor="asana-help-use" title={tr("6. Kā kolēģi uzdod darbu")}>
				<ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
					<li>{tr("Asana uzdevumā Assignee = «AI · Vārds». Uzdevumam jābūt projektā ar BD kodu nosaukumā (piemēram, «BD427 …») vai piesaistītā Projektu sasaistē.")}</li>
					<li>{tr("Virsraksta sākums izvēlas aģentu: [AR], [BK], [ŪK], [EKS]…; bez tā darbu sadala BPV.")}</li>
					<li>{tr("Aprakstā raksti, ko vajag un kādā formā (PDF, DOCX, saraksts). Aģents beigās ieraksta komentārā īsu atbildi (ATBILDE: statuss, rezultāts, faili) un atdod uzdevumu atpakaļ.")}</li>
					<li>{tr("Ja aģentam vajag atbildi, tas jautā komentārā. Atbildi tajā pašā uzdevumā: darbs turpinās pats.")}</li>
					<li>{tr("Uzdevums no cilvēka, kas nav atļauto sarakstā, gaida tavu «Atļaut» (Grafiks → Asana).")}</li>
					<li>{tr("Asana noteikumi (Rules) var uzdot darbu automātiski, piemēram: pārvieto uzdevumu sadaļā «AI» → Assignee = bots.")}</li>
				</ul>
				<div className="dim small">{tr("Lietotne skatās Asana tikai, kamēr tā ir atvērta. Uzdevumi, kas doti, kamēr dators bija izslēgts, tiek paņemti 15 sekundes pēc palaišanas.")}</div>
			</Block>

			<Block anchor="asana-help-team" title={tr("7. Katram kolēģim savs bots")}>
				<div className="small">{tr("Annai: bots «AI · Anna» ar bd.projektesana+anna@gmail.com vai ai-anna@agentmail.to, sava atslēga viņas datorā. Tavs dators nekad neizpilda Annas bota uzdevumus, un otrādi. Viena e-pasta kaste der visiem botiem.")}</div>
			</Block>

			<Block anchor="asana-help-trouble" title={tr("Ja kaut kas nestrādā")}>
				<div className="st-scroll">
					<table className="small">
						<thead>
							<tr>
								<th>{tr("Ko redzi")}</th>
								<th>{tr("Ko darīt")}</th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td>{tr("«Šī atslēga pieder tavam personīgajam Asana kontam»")}</td>
								<td>{tr("Ielīmēta tava atslēga. Ielogojies kā bots un izveido atslēgu tur.")}</td>
							</tr>
							<tr>
								<td>{tr("«Tavs Asana lietotājs nav zināms»")}</td>
								<td>{tr("Mana Asana → ieraksti savu e-pastu → Atrast.")}</td>
							</tr>
							<tr>
								<td>{tr("Uzdevums «projekts nav piesaistīts»")}</td>
								<td>{tr("Savienojums → Projektu sasaiste: izvēlies BD projektu, tad Grafiks → Asana → Sākt no jauna.")}</td>
							</tr>
							<tr>
								<td>{tr("Uzdevums «gaida atļauju»")}</td>
								<td>{tr("Grafiks → Asana → Atļaut, vai pievieno kolēģa Asana ID atļauto sarakstam (Drošība un patstāvība).")}</td>
							</tr>
							<tr>
								<td>{tr("Botu nevar izvēlēties laukā Assignee")}</td>
								<td>{tr("Bots nav uzaicināts uz šo projektu vai komandu (3. solis).")}</td>
							</tr>
							<tr>
								<td>{tr("Nekas nenotiek")}</td>
								<td>{tr("Vai lietotne ir atvērta un bots ieslēgts? Spied «Pārbaudīt Asana tagad» (arī Ctrl+K).")}</td>
							</tr>
						</tbody>
					</table>
				</div>
			</Block>
		</>
	);
}
