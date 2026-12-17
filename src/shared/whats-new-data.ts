import type { VersionNotes } from "./whats-new.js";

// Newest first. One entry per version that changes something a colleague sees or can do; internal-only versions are left out.
export const WHATS_NEW_DATA: readonly VersionNotes[] = [
	{
		version: "2.49.0",
		date: "2026-12-17",
		changes: [
			{
				kind: "new",
				lv: "Solibri MCP serveris ir iekļauts lietotnē: aģenta logā, sadaļā MCP serveri, poga «Pievienot Solibri (iekļauts lietotnē)» pievieno to un uzreiz parāda tā rīkus (modeļi, noteikumu kopas, pārbaudes, BCF). Lai rīki atbildētu, Solibri jāstartē ar REST API.",
				en: "The Solibri MCP server is now included in the app: in an agent's window, in the MCP servers section, the button \"Pievienot Solibri (iekļauts lietotnē)\" adds it and lists its tools at once (models, rulesets, checks, BCF). For the tools to answer, Solibri must be started with its REST API.",
			},
			{
				kind: "new",
				lv: "Iestatījumos, grupā Komponentes, ir rinda «Solibri MCP», kas rāda, vai šī lietotnes versija to satur.",
				en: "Settings, in the Components group, has a new \"Solibri MCP\" row that shows whether this version of the app includes it.",
			},
			{
				kind: "fixed",
				lv: "Aģentu darba skatā katrs apstiprinājums («Apstiprināt partiju») vairs netiek zīmēts divreiz: tas redzams tikai darba plūsmā, un uzkrātās kartītes virs ievades lauka vairs neparādās.",
				en: "In the agents' Work view every approval (\"Confirm the batch\") is no longer drawn twice: it shows only in the work stream, and the cards that piled up above the input no longer appear.",
			},
		],
	},
	{
		version: "2.47.1",
		date: "2026-12-10",
		changes: [
			{
				kind: "fixed",
				lv: "Aģentu savstarpējās ziņas (piemēram, «Galvenais aģents → Arhitekts, UZDEVUMS») tumšajā tēmā vairs nav gaišs teksts uz balta fona: ziņas teksts ir lasāms gan gaišajā, gan tumšajā tēmā.",
				en: "Messages between agents (for example \"Lead agent → Arhitekts, TASK\") no longer show light text on a white background in the dark theme: the message text is readable in both the light and the dark theme.",
			},
		],
	},
	{
		version: "2.47.0",
		date: "2026-12-09",
		changes: [
			{
				kind: "new",
				lv: "Iestatījumos, grupā Lietotne, ir jaunā lapa «Kas jauns»: katras versijas izmaiņas tavā darbā latviski un angliski. Pēc atjaunināšanas lietotne to vienreiz paziņo.",
				en: "Settings, in the Lietotne group, has a new \"Kas jauns\" page: what each version changes in your work, in Latvian and English. After an update the app tells you once.",
			},
			{
				kind: "new",
				lv: "Jaunā lapa «Palīdzība» apraksta katru lietotnes lapu un rīku: kam tas domāts, ko tu tur dari un ko dara aģents. Tekstus var meklēt un lasīt latviski vai angliski.",
				en: "The new \"Palīdzība\" page describes every page and tool of the app: what it is for, what you do there and what the agent does. The texts are searchable and readable in Latvian or English.",
			},
		],
	},
	{
		version: "2.46.0",
		date: "2026-12-09",
		changes: [
			{
				kind: "new",
				lv: "Aģenta logā ar «/» var izsaukt 21 lietotnes prasmi (piemēram, projekta sākšana, telpu pārbaude, lapu un IFC izvade, nodevuma pārbaude); visas prasmes kopā: 39.",
				en: "In the Aģents window, typing \"/\" calls any of 21 in-app skills (for example project start, room check, sheet and IFC output, delivery check); 39 skills in all.",
			},
		],
	},
	{
		version: "2.45.0",
		date: "2026-12-09",
		changes: [
			{
				kind: "better",
				lv: "Aģenti sarakstā pēc «@» un sarunās redzami kā krāsaini lielie burti (@AR, @BPV) savas nodaļas krāsā, tāpēc tos vairs nesajauc ar projekta daļas marku.",
				en: "Agents show as coloured capital codes (@AR, @BPV) in their department's colour in the \"@\" list and in conversations, so they are no longer mixed up with a design section mark.",
			},
			{
				kind: "fixed",
				lv: "Grupas sarunā citēta vai pārcitēta atbilde vairs nenosaka, kurš aģents runās nākamais.",
				en: "In a group conversation, a quoted or cited answer no longer decides which agent speaks next.",
			},
		],
	},
	{
		version: "2.44.0",
		date: "2026-12-09",
		changes: [
			{
				kind: "better",
				lv: "Sarunu saraksts ir kompaktāks: katra saruna ir viena rinda ar nosaukumu, īsu sūtītāja atzīmi un laiku, un vadības pogas aizņem mazāk vietas.",
				en: "The conversation list is more compact: each conversation is one line with its title, a short sender mark and the time, and the controls take less space.",
			},
			{
				kind: "new",
				lv: "Sarunām ir jauns skats «Pēc aktivitātes»: visas sarunas vienā sarakstā ar grupām Strādā, Gaida, Šodien, Vakar un Agrāk.",
				en: "A new \"Pēc aktivitātes\" view lists all conversations together, grouped as Working, Waiting, Today, Yesterday and Earlier.",
			},
			{
				kind: "fixed",
				lv: "Atvērta saruna vairs nepaliek nelasīta; sarunas, aģenta un nodaļas izvēlnē ir arī «Atzīmēt kā izlasītu».",
				en: "A conversation you have opened no longer stays marked as unread; the conversation, agent and department menus also have \"Atzīmēt kā izlasītu\".",
			},
		],
	},
	{
		version: "2.43.0",
		date: "2026-12-08",
		changes: [
			{
				kind: "new",
				lv: "Vienā sarunā var runāt ar 2–6 aģentiem (grupas telpa): ar «@» izvēlas, kurš atbild, citādi atbild vadītājs; mērķi uzstāda ar /goal.",
				en: "One conversation can hold 2–6 agents (a group room): \"@\" picks who answers, otherwise the lead does; the goal is set with /goal.",
			},
			{
				kind: "new",
				lv: "Aģents var vēlāk atgriezties pie darba noteiktā laikā vai tad, kad mainās fails, programma vai cits aģents, un var palūgt citam modelim izlasīt savu darbu (otrs viedoklis).",
				en: "An agent can return to its work at a set time or when a file, a program or another agent changes, and can ask another model to read its work for a second opinion.",
			},
			{
				kind: "new",
				lv: "Rutīnas var palaist vienreiz vai atkārtot ik pēc N stundām vai dienām.",
				en: "Routines can run once or repeat every N hours or days.",
			},
			{
				kind: "new",
				lv: "Lapā Aģenti ir jauna cilne «Karte», kas parāda, kurš aģents kuram ir rakstījis.",
				en: "The Aģenti page has a new \"Karte\" tab showing which agent has written to which.",
			},
			{
				kind: "new",
				lv: "Ziņas sākumā ar «/» var izsaukt prasmi, bet /learn palūdz aģentam sagatavot prasmes melnrakstu no šīs sarunas.",
				en: "Typing \"/\" at the start of a message calls a skill, and /learn asks the agent to draft a skill from this conversation.",
			},
		],
	},
	{
		version: "2.42.0",
		date: "2026-12-08",
		changes: [
			{
				kind: "better",
				lv: "«@» darbojas jebkurā ziņas vietā, ne tikai sākumā: saraksts atveras pie kursora, grupē aģentus un nodaļas un atrod nosaukumu pēc jebkura vārda, neņemot vērā garumzīmes.",
				en: "\"@\" now works anywhere in a message, not only at the start: the list opens at the cursor, groups agents and departments, and finds a name by any word, ignoring diacritics.",
			},
			{
				kind: "better",
				lv: "Atzīmētie aģenti ir iekrāsoti gan ievades laukā, gan nosūtītajā ziņā, un aģents zina, kam tu esi rakstījis.",
				en: "Tagged agents are coloured both in the message box and in the sent message, and the agent knows whom you tagged.",
			},
		],
	},
	{
		version: "2.41.0",
		date: "2026-12-07",
		changes: [
			{
				kind: "new",
				lv: "Telpu inventarizācijas tabulai ir kopīga meklēšana (numurs, nosaukums, grupa) un filtri pēc stāva, lapas un platības intervāla.",
				en: "The Telpas inventory table has one search (number, name, group) and filters by floor, sheet and area range.",
			},
			{
				kind: "new",
				lv: "Katru tabulas kolonnu var kārtot ar klikšķi uz virsraksta; salīdzinājuma tabulai ir meklēšana, filtrs pēc atšķirības veida un atsevišķa platības starpības kolonna.",
				en: "Every column can be sorted by clicking its header; the comparison table has search, a filter by kind of difference and a separate area-difference column.",
			},
			{
				kind: "fixed",
				lv: "Atlasīt visu un atlase ar Shift tagad skar tikai redzamās rindas.",
				en: "Select all and Shift selection now affect only the rows that are shown.",
			},
		],
	},
	{
		version: "2.39.0",
		date: "2026-12-04",
		changes: [
			{
				kind: "better",
				lv: "Lietotnes paziņojumi (Revit logi, atteiktas Revit izmaiņas, atvērtais modelis, pakalpojuma maiņa) sarunā redzami kā zīmes «Revit» un «Lietotne», nevis kā teksts aģenta atbildes vidū.",
				en: "App notices (Revit windows, refused Revit changes, the open model, provider switches) appear in the conversation as \"Revit\" and \"Lietotne\" tags instead of text inside the agent's answer.",
			},
			{
				kind: "better",
				lv: "Katrs aģenta teksta gabals ir atsevišķa rinda ar savu pulksteņa laiku.",
				en: "Each piece of text from the agent is its own row with its clock time.",
			},
		],
	},
	{
		version: "2.37.0",
		date: "2026-12-04",
		changes: [
			{
				kind: "new",
				lv: "Jebkuru ziņas tekstu var iezīmēt un citēt ar pogu «Citēt» vai Ctrl+L; citāts parādās kā karte, un klikšķis uz tās atrod vietu ziņā.",
				en: "You can select text in any message and quote it with \"Citēt\" or Ctrl+L; the quote shows as a card, and clicking it jumps to the place in the message.",
			},
			{
				kind: "new",
				lv: "Aģents var uzdot 1–4 jautājumus ar atbilžu pogām un brīvu teksta lauku sadaļā «Gaida tevi».",
				en: "An agent can ask 1–4 questions with answer buttons and a free-text field in \"Gaida tevi\".",
			},
			{
				kind: "new",
				lv: "Pārejot ar peli virs ziņas, parādās «Kopēt», «Labot» (pēdējās ziņas labošana un atkārtota sūtīšana), «Atkārtot» un «Atzarot» (jauna saruna no šīs atbildes).",
				en: "Hovering over a message shows \"Kopēt\", \"Labot\" (edit and resend the last message), \"Atkārtot\" and \"Atzarot\" (a new conversation branching from this answer).",
			},
			{
				kind: "new",
				lv: "Ctrl+F meklē tekstu sarunā, poga «Uz jaunāko» atgriež pie beigām, un neaizsūtīts melnraksts katrai sarunai tiek saglabāts.",
				en: "Ctrl+F searches the conversation, the \"Uz jaunāko\" button returns to the end, and an unsent draft is kept for each conversation.",
			},
			{
				kind: "new",
				lv: "Kad tavs darbs beidzas vai aģents gaida apstiprinājumu, bet lietotne nav priekšplānā, parādās Windows paziņojums.",
				en: "When your run finishes or an agent waits for approval while the app is not in front, a Windows notification appears.",
			},
		],
	},
	{
		version: "2.36.0",
		date: "2026-12-03",
		changes: [
			{
				kind: "new",
				lv: "Word, Excel, e-pasta (.msg, .eml) un vecākos Office failus (.doc, .rtf, .xls) priekšskatījumā redz tādus, kādi tie izskatās: dokumentu kā dokumentu, darbgrāmatu kā lapas.",
				en: "Word, Excel, e-mail (.msg, .eml) and older Office files (.doc, .rtf, .xls) now preview as they look: a document as a document, a workbook as sheets.",
			},
			{
				kind: "new",
				lv: "Aģenta ievades laukā ir mikrofona poga: runu pārvērš tekstā šajā datorā (Whisper), un teksts tiek ielikts laukā, nenosūtot to; modeli lejupielādē vienreiz pēc tavas pogas.",
				en: "The message box has a microphone button: speech is turned into text on this PC (Whisper) and put in the box without sending; the model is downloaded once, on your button press.",
			},
			{
				kind: "better",
				lv: "Atsauce uz avotu atver pareizo lappusi ar iezīmētu citātu, arī skenētām lappusēm un citātiem ar nelielām OCR kļūdām.",
				en: "A citation opens the right page with the quote marked, also on scanned pages and for quotes with small OCR misreads.",
			},
			{
				kind: "better",
				lv: "Faktu kartēs un sarakstā «Citi fakti» rādīti saprotami nosaukumi un mērvienības, nevis tehniskās atslēgas un neapstrādātas vērtības.",
				en: "Fact cards and \"Citi fakti\" now show readable names and units instead of technical keys and raw values.",
			},
		],
	},
	{
		version: "2.35.0",
		date: "2026-12-03",
		changes: [
			{
				kind: "new",
				lv: "Aģenti var strādāt ar punktu mākoņiem skenēšanas un modeļa salīdzināšanai: atrast stāvus, noteikt sienu un cauruļu atrašanās vietu, atrast atveres, salīdzināt divus mākoņus un pārbaudīt sadursmes ar modeli.",
				en: "Agents can work with point clouds for scan-to-model checks: detect levels, fit walls and pipes, find openings, compare two clouds and check clashes with the model.",
			},
			{
				kind: "better",
				lv: "Telpās dokuments, kura visas telpas ir izdzēstas, sakļaujas vienā blāvā rindā ar «Atjaunot no dokumenta» un vairs neveido kopsummas; blakus Excel eksportam ir poga «Noņemt dokumentu».",
				en: "In Telpas, a document whose rooms were all deleted collapses to one dim line with \"Atjaunot no dokumenta\" and no longer adds to any totals; next to the Excel export there is a \"Noņemt dokumentu\" button.",
			},
		],
	},
	{
		version: "2.34.0",
		date: "2026-12-03",
		changes: [
			{
				kind: "new",
				lv: "Ja Revit aktīvais modelis nav darba kopija, aģents drīkst strādāt tieši atvērtajā modelī pēc vienas tavas atļaujas; lietotne to nesaglabā, nesinhronizē un nekopē, un apakšējā joslā ir atļaujas zīme ar izslēgšanas pogu.",
				en: "When the model open in Revit is not the working copy, an agent may work directly in it after one permission from you; the app never saves, syncs or copies it, and the bottom strip shows the permission with a switch-off.",
			},
			{
				kind: "better",
				lv: "Pirms izmaiņām aģents nosauc elementus, kurus tur cits lietotājs vai kas mainīti centrālajā failā, nevis ļauj Revit tos atmest.",
				en: "Before a change, the agent names elements held by another user or changed in the central file instead of letting Revit roll them back.",
			},
			{
				kind: "better",
				lv: "Lapu salīdzināšana vairs neuzkar programmu: izmaiņu saraksts ir sagrupēts pa veidiem, klikšķis parāda izmaiņu uz lapas, ar Ctrl un Shift var atlasīt vairākas, un atlasi var pārvērst par piespraudi vai nosūtīt aģentam.",
				en: "Sheet comparison no longer freezes the app: the change list is grouped by kind, a click shows the change on the sheet, Ctrl and Shift select several, and the selection can become a pin or go to the agent.",
			},
		],
	},
	{
		version: "2.33.0",
		date: "2026-12-03",
		changes: [
			{
				kind: "new",
				lv: "Lapā Projekti katram projektam ir sava karte: kas gaida tevi, kuri aģenti tur strādā vai stāv rindā, kad projekts atvērts pēdējo reizi un cik failu mainīts 30 dienās; projekti, kas gaida tevi, ir pirmie.",
				en: "On the Projekti page each project has its own card: what waits for you, which agents work or queue there, when it was last opened and how many files changed in 30 days; projects waiting for you come first.",
			},
			{
				kind: "new",
				lv: "Apakšējā josla ir viena ritoša rinda ar visiem aktīvajiem darbiem (projekts, nodaļa, aģents, saruna, uzdevums, darbība) un pazūd, kad nekas nenotiek.",
				en: "The bottom strip is one rolling line with every active run (project, department, agent, conversation, task, action) and disappears when nothing is running.",
			},
		],
	},
	{
		version: "2.32.0",
		date: "2026-12-02",
		changes: [
			{
				kind: "new",
				lv: "Aģenti var strādāt ar BD Point Cloud iespējām: uzskaitīt un pievienot punktu mākoņus, mainīt krāsu režīmu, izlīdzināt, mērīt novirzes un uzlikt griezumus; izmaiņas tikai darba kopijā.",
				en: "Agents can use the BD Point Cloud features: list and link point clouds, change the colour mode, align, measure deviation and set clips; changes only in the working copy.",
			},
		],
	},
	{
		version: "2.31.0",
		date: "2026-12-02",
		changes: [
			{
				kind: "better",
				lv: "Eksporti tiek saglabāti mapēs pēc stadijas un datuma, katra lapa vai skats kā atsevišķs PDF.",
				en: "Exports are saved in folders by stage and date, each sheet or view as its own PDF.",
			},
			{
				kind: "new",
				lv: "Katra izvades faila (PDF, IFC, XLSX, DOCX, BCF, HTML) katra versija tiek reģistrēta un tai tiek paturēta kopija; aģenti redz šo vēsturi.",
				en: "Every version of every output file (PDF, IFC, XLSX, DOCX, BCF, HTML) is recorded and a copy is kept; agents can see this history.",
			},
			{
				kind: "new",
				lv: "Sadaļā Versijas redzamas izvades versijas, viena rinda katrai eksporta reizei, un tās var salīdzināt ar iepriekšējo versiju.",
				en: "Versijas shows output versions, one row per export batch, and each can be compared with the previous version.",
			},
		],
	},
	{
		version: "2.30.0",
		date: "2026-12-02",
		changes: [
			{
				kind: "new",
				lv: "Ziņa, ko viens aģents nosūta citam, sarunā redzama kā karte (no kā kam, uzdevums, stadija, kārta) ar stāvokli (rindā, strādā, atbildēts, saskaņots, nodots augstāk), nevis kā tevis rakstīts teksts; klikšķis atver saņēmēja sarunu.",
				en: "A message one agent sends to another shows in the conversation as a card (from, to, task, stage, round) with its state (queued, working, answered, agreed, passed up) instead of looking typed by you; a click opens the recipient's conversation.",
			},
			{
				kind: "new",
				lv: "Sarunu sarakstā var filtrēt Visas, Tiešās un Aģentu sarunas, un pārskatā «Aģentu saziņa» ziņas ir sagrupētas pa tēmām.",
				en: "The conversation list can be filtered to All, Direct and Agent conversations, and the overview \"Aģentu saziņa\" groups messages by topic.",
			},
			{
				kind: "better",
				lv: "Darba kartē katrs palīgs redzams atsevišķi: uzdevums, visi soļi ar rezultātiem, atskaite un saite uz žurnālu; Žurnālā katrs palīgs ir viens bloks.",
				en: "On the run card each helper agent is shown separately with its brief, every step with results, its report and a link to the log; in Žurnāls each helper is one block.",
			},
			{
				kind: "better",
				lv: "Konteksta gredzens un poga «saspiest» ir pieejami katrai sarunai, ne tikai vadītāja.",
				en: "The context ring and the «saspiest» button are available on every conversation, not only the lead's.",
			},
			{
				kind: "better",
				lv: "Ekspertīzes aģents arī automātiskajā režīmā paliek ierobežots: nesaņem papildu rīkus un neapstiprina kartes pats.",
				en: "The expert-review agent stays restricted even in Auto mode: it gets no extra tools and does not approve cards by itself.",
			},
		],
	},
	{
		version: "2.29.0",
		date: "2026-12-01",
		changes: [
			{
				kind: "new",
				lv: "Aģenti var pildīt Asana uzdevumus, kas piešķirti šī datora robota kontam: dators tos pārbauda reizi stundā vai ar pogu, un rezultāts tiek ierakstīts atpakaļ uzdevumā.",
				en: "Agents can carry out Asana tasks assigned to this PC's bot account: the PC checks for them every hour or on a button, and the result is written back into the task.",
			},
			{
				kind: "new",
				lv: "Rindā «Mani uzdevumi» redzami paša cilvēka Asana uzdevumi, taču lietotne tos nepilda, bet «Aģenta rinda» rāda tikai robotam piešķirtos.",
				en: "\"Mani uzdevumi\" shows the person's own Asana tasks but the app never runs them, while \"Aģenta rinda\" shows only the ones assigned to the bot.",
			},
		],
	},
	{
		version: "2.28.1",
		date: "2026-12-01",
		changes: [
			{
				kind: "new",
				lv: "Lietotne tagad ved līdzi savas 18 prasmes (demontāžas plāns, modelēšana, rasējumu veidošana, izmēri, režģi, inventarizācijas plāns, logu saimes, durvju augstumi pēc punktu mākoņa, BIS augšupielāde, BIM dokumenti u.c.) un izsniedz tās aģentiem pēc lomas.",
				en: "The app now ships its own 18 skills (demolition plan, modelling, drafting, dimensions, grids, inventory plan, window families, door heights from a point cloud, BIS upload, BIM documents and more) and gives them to agents by role.",
			},
			{
				kind: "fixed",
				lv: "Telpu izmēru atkārtota palaišana nedublē jau uzliktos izmērus un ziņo, kuras telpas izlaistas vai neizdevās.",
				en: "Re-running room dimensions no longer duplicates dimensions already placed and reports which rooms were skipped or failed.",
			},
		],
	},
	{
		version: "2.28.0",
		date: "2026-12-01",
		changes: [
			{
				kind: "new",
				lv: "Aģenti var iestatīt Revit specifikāciju kopsummas un formatējumu.",
				en: "Agents can set totals and formatting of Revit schedules.",
			},
			{
				kind: "new",
				lv: "Aģenti var uzlikt telpu izmērus arī telpām ar slīpām (diagonālām) sienām.",
				en: "Agents can place room dimensions also for rooms with diagonal walls.",
			},
		],
	},
	{
		version: "2.27.0",
		date: "2026-12-01",
		changes: [
			{
				kind: "new",
				lv: "Aģenti var apskatīt un labot Revit saimes atsevišķā darba mapē projekta mapē; biroja servera mape ir tikai lasāma.",
				en: "Agents can inspect and edit Revit families in a separate work folder inside the project; the office server folder is read-only.",
			},
		],
	},
	{
		version: "2.26.0",
		date: "2026-12-01",
		changes: [
			{
				kind: "better",
				lv: "Sadaļa Pārskats ir kļuvusi par vadības paneli: projekta plāns ar izpildes joslu un bloķētiem soļiem, aktīvais darbs (kurš aģents strādā, stāv rindā vai gaida apstiprinājumu), kļūmes ar pogām «Atkārtot» un «Noņemt» un aģentu savstarpējā saziņa.",
				en: "Pārskats is now a control panel: a project plan with a progress bar and blocked steps, active work (which agent runs, queues or waits for approval), failures with \"Atkārtot\" and \"Noņemt\" buttons, and the agents' messages to each other.",
			},
			{
				kind: "new",
				lv: "Aģents piedāvā plāna soļus, ko apstiprini ar «Pieņemt» vai «Noraidīt», un soļus var pievienot arī pats.",
				en: "The agent proposes plan steps that you accept or reject, and you can add steps yourself.",
			},
			{
				kind: "better",
				lv: "Žurnāls ir kompaktāks, un darba kartes sarunā ir labāk lasāmas.",
				en: "Žurnāls is more compact, and run cards in the conversation are easier to read.",
			},
		],
	},
	{
		version: "2.25.0",
		date: "2026-12-01",
		changes: [
			{
				kind: "new",
				lv: "Komentāru rīkus var piekabināt jebkura loga vai paneļa malai kā «ausi»: tuvinot līdz 24 pikseļiem parādās līnija, rīki pielīp un seko loga kustībai.",
				en: "The comment tools can be attached to the side of any window or panel like an ear: within 24 pixels a snap line appears, the tools stick and follow the window.",
			},
			{
				kind: "fixed",
				lv: "Sarkanā poga «Uz kolonnu blakus čatam» atkal pārvieto komentāru rīkus uz kolonnu.",
				en: "The red button \"Uz kolonnu blakus čatam\" moves the comment tools back to the column again.",
			},
			{
				kind: "better",
				lv: "Logu galvenēm noņemta poga «Iznest atsevišķā logā»; logi paliek lietotnes iekšienē.",
				en: "The \"Iznest atsevišķā logā\" button is removed from window headers; windows stay inside the app.",
			},
			{
				kind: "better",
				lv: "Revit kļūdu logu, kas aptur aģenta darbu, aģents tagad var aizvērt ar «Atcelt» (izmaiņa tiek atcelta), nevis gaidīt uz tevi; Revit brīdinājumu logs paliek tavā ziņā.",
				en: "An agent can now close a Revit error window that stops its work with Cancel (the change is rolled back) instead of waiting for you; Revit's warnings window stays yours.",
			},
		],
	},
	{
		version: "2.24.0",
		date: "2026-12-01",
		changes: [
			{
				kind: "new",
				lv: "Var strādāt ar vairākiem Revit vienlaikus: sarunas dažādos Revit darbojas paralēli, bet rakstīšana vienā Revit nostājas rindā un norāda, kurš gaida.",
				en: "Several Revits can be used at once: conversations on different Revits run in parallel, while writes to the same Revit queue and say who is waiting.",
			},
			{
				kind: "better",
				lv: "Kods, ko aģents sūta Revit, tiek izpildīts ierobežotā, aizsargātā vidē.",
				en: "Code an agent sends to Revit runs in a restricted, protected environment.",
			},
		],
	},
	{
		version: "2.23.2",
		date: "2026-12-01",
		changes: [
			{
				kind: "fixed",
				lv: "Komentāru rīku josla velkot tikai pārvietojas: tā vairs nepiestiprinās apakšā un nepaplašinās, un tā saglabā savu izmēru.",
				en: "Dragging the comment tool bar only moves it: it no longer docks at the bottom or grows, and it keeps its size.",
			},
			{
				kind: "fixed",
				lv: "Katrs logs atceras pēdējo peldošo izmēru un pēc pārvietošanas, piestiprināšanas vai aizvēršanas atgriežas tādā pašā izmērā.",
				en: "Every window remembers its last floating size and returns to it after being moved, docked or closed.",
			},
		],
	},
	{
		version: "2.23.0",
		date: "2026-11-30",
		changes: [
			{
				kind: "better",
				lv: "Aģenti var modelēt brīvāk: tiem pieejami visi Revit MCP rīki, un, ja nav piemērota rīka, tie drīkst nosūtīt savu kodu darba kopijā.",
				en: "Agents can model more freely: every Revit MCP tool is offered, and when none fits they may send their own code in the working copy.",
			},
			{
				kind: "new",
				lv: "Aģenti var veidot un labot līmeņus, režģus, atveres, kāpnes, margas, marķējumus, skatus, lapas, materiālus, darba kopas un saites.",
				en: "Agents can create and edit levels, grids, openings, stairs, railings, tags, views, sheets, materials, worksets and links.",
			},
			{
				kind: "fixed",
				lv: "Rīki skata iestatījumu un parametru maiņai atkal darbojas; iepriekšējā versijā tie neizdevās katrai ievadei.",
				en: "The tools for changing view settings and parameters work again; in the previous version they failed for every input.",
			},
		],
	},
	{
		version: "2.22.0",
		date: "2026-11-30",
		changes: [
			{
				kind: "new",
				lv: "Aģenti uzliek elementiem fāzi un fāzi, kurā tie nojaukti, var mainīt fāzi un iestatīt skata fāzi un fāzes filtru; iepriekš jaunie elementi vienmēr nonāca Revit noklusētajā fāzē.",
				en: "Agents set an element's phase and demolition phase, can change a phase, and set a view's phase and phase filter; before, new elements always landed in Revit's default phase.",
			},
			{
				kind: "new",
				lv: "Aģenti paši izveido tipus (sienu biezums, izmēri, slāņi), maina elementu tipu un meklē saimes modelī, biroja bibliotēkā un Revit bibliotēkā, ielādē tās un tikai pēc tam veido jaunu saimi.",
				en: "Agents make types themselves (wall thickness, sizes, layers), change an element's type, and look for families in the model, the office library and Revit's library, loading them before creating a new family.",
			},
		],
	},
	{
		version: "2.21.0",
		date: "2026-11-30",
		changes: [
			{
				kind: "new",
				lv: "Kolēģu aģentu ziņojumi par lietotnes problēmām bez kontiem nonāk pie lietotnes autora caur biroja failu serveri, un lapā Atmiņa katrs dators redz, kas ar tā ziņojumiem noticis (labots versijā, dublikāts, gaida, nodots tālāk).",
				en: "Problem reports written by agents on colleagues' PCs reach the app's author through the office file server with no accounts, and each PC's Atmiņa page shows what happened to its reports (fixed in a version, duplicate, waiting, passed on).",
			},
		],
	},
	{
		version: "2.20.0",
		date: "2026-11-30",
		changes: [
			{
				kind: "better",
				lv: "Automātiskajā režīmā katrs aģents saņem visus rīkus, arī Revit rīkus, un Claude abonements saņem Claude Code paša rīkus; aģents vairs neatbild «nevaru», bet atsakās tikai tad, ja lietotne to aizliedz, un norāda iemeslu.",
				en: "In Auto mode every agent gets every tool, Revit tools included, and the Claude subscription gets Claude Code's own tools; an agent no longer answers \"I can't\" but refuses only when the app forbids it, and says why.",
			},
			{
				kind: "better",
				lv: "Aizliegumi paliek spēkā: biroja mapes ir tikai lasāmas, Revit netiek vadīts caur čaulu un mapes netiek dzēstas.",
				en: "The hard limits stay: office folders are read-only, Revit is never driven through the shell and folders are never deleted.",
			},
		],
	},
	{
		version: "2.19.0",
		date: "2026-11-27",
		changes: [
			{
				kind: "new",
				lv: "Aģenta logā ir poga «Auto», kas atbild «jā» uz visām apstiprinājuma kartēm, izņemot kategoriskos atteikumus; aģenta izmaiņas un kopēšana uz 1.4_Nodevumi joprojām prasa tavu atļauju.",
				en: "The Aģents window has an \"Auto\" button that answers every approval card yes except the hard refusals; agent changes and copying into 1.4_Nodevumi still ask you.",
			},
			{
				kind: "better",
				lv: "Apstiprinājuma kartes vienkāršiem vārdiem saka, ko aģents darīs (aģenta izmaiņas, nodevuma kopēšana uz 1.4_Nodevumi, atzīmēšana kā nosūtītam).",
				en: "Approval cards say in plain words what the agent would do (agent changes, delivery copy into 1.4_Nodevumi, mark as sent).",
			},
			{
				kind: "new",
				lv: "Ziņas ievades lauku var padarīt augstāku, velkot tā augšmalu uz augšu; izmērs tiek atcerēts, dubultklikšķis to atjauno.",
				en: "The message box can be made taller by dragging its top edge up; the size is remembered and a double click resets it.",
			},
		],
	},
	{
		version: "2.18.0",
		date: "2026-11-26",
		changes: [
			{
				kind: "new",
				lv: "Revit uznirstošos logus, kas aptur aģenta darbu, lietotne atbild drošākajā veidā vai paziņo tev, un šie paziņojumi nonāk pie aģenta neatkarīgi no izmantotā modeļa piegādātāja.",
				en: "Revit popup windows that stop an agent are answered the safe way or reported to you, and these notices reach the agent whichever model provider it uses.",
			},
		],
	},
	{
		version: "2.17.0",
		date: "2026-11-26",
		changes: [
			{
				kind: "new",
				lv: "Aģentu soļu ierobežojumi ir iestatāmi sadaļā Iestatījumi → Aģenti (vadītājam 1000, palīgiem 500), un tos ievēro visi modeļu piegādātāji.",
				en: "Agent step limits are settings under Iestatījumi → Aģenti (1000 for the main agent, 500 for helpers), and every model provider honours them.",
			},
			{
				kind: "fixed",
				lv: "Aģenti vairs nepārtrauc darbu pēc 80 soļiem, lai prasītu «go», bet strādā līdz galam.",
				en: "Agents no longer stop after 80 steps to ask for \"go\" but work to the end.",
			},
		],
	},
	{
		version: "2.16.0",
		date: "2026-11-26",
		changes: [
			{
				kind: "new",
				lv: "VZD Būves eksplikācija tiek nolasīta ar savu lasītāju: grupu un būves kopsummas tiek pārbaudītas, un telpu grupa redzama sadaļā Telpas.",
				en: "The VZD building explication (Būves eksplikācija) is read by its own reader: group and building totals are checked and the room group shows in Telpas.",
			},
		],
	},
	{
		version: "2.15.0",
		date: "2026-11-26",
		changes: [
			{
				kind: "better",
				lv: "Aģenti strādā patstāvīgāk, kur skar tikai savu kopiju: izmaiņas Revit darba kopijā (veidošana, labošana, dzēšana, saglabāšana, skati, parametri), kopijas aģenta darba mapē un nodevuma sākšana vairs neprasa klikšķi.",
				en: "Agents work more on their own where they touch only their own copy: changes in the Revit working copy (create, edit, delete, save, views, parameters), copies in the agent's work folder and starting a delivery no longer ask for a click.",
			},
			{
				kind: "better",
				lv: "Joprojām jāapstiprina komandu palaišana, faili ārpus aģenta mapes, biroja atmiņas ieraksti, aģentu iestatījumu maiņa un tavi lēmumi.",
				en: "Running commands, files outside the agent's folder, office memory writes, changes to agent settings and your own decisions still ask.",
			},
		],
	},
	{
		version: "2.14.0",
		date: "2026-11-25",
		changes: [
			{
				kind: "fixed",
				lv: "Katrai BD lomai ir tai piemēroti rīki un prasmes; iepriekš ievestajiem aģentiem tie trūka, tāpēc viņi nevarēja ne modelēt, ne pat nolasīt Revit.",
				en: "Every BD role now has the tools and skills that fit it; the imported agents lacked them, so they could neither model nor even read Revit.",
			},
			{
				kind: "new",
				lv: "BPV var mainīt citu aģentu iestatījumus (rīkus, prasmes, modeli, lomas tekstu), ar tavu apstiprinājumu un pierakstu žurnālā.",
				en: "BPV can change another agent's settings (tools, skills, model, role text), with your approval and a log entry.",
			},
			{
				kind: "new",
				lv: "Aģenti var apskatīt attēlus un PDF vai DWG lapas ar tuvinājumu, atvērt arhīvus, pārvērst failus, rakstīt Excel ar formulām un lasīt DWG un DXF rasējumus.",
				en: "Agents can view images and PDF or DWG sheets with zoom, open archives, convert files, write Excel with formulas and read DWG and DXF drawings.",
			},
		],
	},
	{
		version: "2.13.0",
		date: "2026-11-25",
		changes: [
			{
				kind: "new",
				lv: "Aģentu modeļu piegādātājs «Google Gemini (Antigravity)»: pieslēgšanās ar Google kontu, bez paroles ievades lietotnē.",
				en: "A new agent model provider, \"Google Gemini (Antigravity)\": sign in with a Google account, with no password entered in the app.",
			},
		],
	},
	{
		version: "2.12.0",
		date: "2026-11-25",
		changes: [
			{
				kind: "new",
				lv: "Pogu «Sūtīt» var spiest arī tad, kad aģents strādā: tikmēr uzrakstītā ziņa tiek turēta sarunā (var labot vai atcelt), aģents to izlasa pēc pašreizējā soļa, vai arī tā tiek nosūtīta kā jauns darbs, kad pašreizējais beidzas.",
				en: "Send stays active while the agent works: a message you write meanwhile is held in the conversation (edit or cancel), read by the agent after its current step, or else sent as a new run when this one ends.",
			},
			{
				kind: "better",
				lv: "Apturēta vai neizdevusies darba laikā uzrakstīta ziņa tiek saglabāta, un to var nosūtīt ar «Sūtīt tagad».",
				en: "If a run is stopped or fails, the message held for it is kept and can be sent with \"Sūtīt tagad\".",
			},
		],
	},
	{
		version: "2.10.0",
		date: "2026-11-24",
		changes: [
			{
				kind: "new",
				lv: "Jauns Žurnāls rāda visu, ko aģents dara un saņem: katra darba notikumus, modeļa tekstu, rīku izsaukumus ar atbildēm, laikus un kļūdas, ar filtriem, meklēšanu un saglabāšanu Markdown vai JSONL; paroles tiek maskētas, ieraksti glabājas 30 dienas.",
				en: "A new Žurnāls shows everything an agent does and receives: each run's events, model text, tool calls with answers, timings and errors, with filters, search and saving as Markdown or JSONL; secrets are masked and entries are kept for 30 days.",
			},
			{
				kind: "better",
				lv: "Aģenta sarunas logs ir mazāk pārblīvēts: modeļa izvēle ir ziņas joslā, apstiprinātās kartes sakļaujas vienā rindā, un domāšanu var rādīt sakļautu, atvērtu vai paslēptu.",
				en: "The conversation window is less cluttered: the model choice is in the message bar, answered approval cards fold into one line, and reasoning can be shown folded, open or hidden.",
			},
			{
				kind: "better",
				lv: "Sadaļā Normatīvi sadaļa «Piemērojamie normatīvi» ir sakļaujama.",
				en: "In Normatīvi the \"Piemērojamie normatīvi\" section can be collapsed.",
			},
		],
	},
	{
		version: "2.9.0",
		date: "2026-11-24",
		changes: [
			{
				kind: "new",
				lv: "LBN 202-18 projekta daļu markas visā lietotnē: atzīme pie katra speciālista, lauks «Markas», aģentu zināšanas un markas nodevumu failu sarakstā.",
				en: "LBN 202-18 section marks across the app: a pill on each specialist, a \"Markas\" field, agent knowledge, and marks in a delivery's file list.",
			},
			{
				kind: "better",
				lv: "Grafikā var tuvināt un stumt ar peli un vilkt stadiju joslas; neizdevies saglabājums atgriež joslu vietā.",
				en: "In Grafiks you can zoom and pan with the mouse and drag stage bars; a failed save puts the bar back.",
			},
			{
				kind: "better",
				lv: "Telpu plānu var tuvināt un stumt, meklēt telpas, filtrēt pēc statusa un kārtot.",
				en: "The Telpas plan can be zoomed and panned, with room search, a status filter and sorting.",
			},
			{
				kind: "new",
				lv: "Inventarizācijas tabulā var atlasīt un dzēst nepareizas telpas un atjaunot tās no dokumenta; aģents var telpas labot un dzēst.",
				en: "In the inventory table you can select and delete wrong rooms and restore them from the document; the agent can edit and delete rooms too.",
			},
		],
	},
	{
		version: "2.8.0",
		date: "2026-11-23",
		changes: [
			{
				kind: "new",
				lv: "BD aģentu komandu var ievest no lomu failiem; lapā Aģenti tie sakārtoti pa nodaļām, un katram aģentam ir iestatījumu logs (loma, modelis, rīki, prasmes).",
				en: "The BD agent team can be imported from the role files; the Aģenti page groups them by department, and each agent has a settings window (role, model, tools, skills).",
			},
			{
				kind: "new",
				lv: "BPV kā vadītājs sadala uzdevumus aģentiem un uzdod tev jautājumu ar variantiem, ja darbs stāv; var pauzēt aģentu, nodaļu vai apturēt visu, bet neizdevušies darbi parādās kā incidenti ar «Atkārtot».",
				en: "BPV as chief hands out tasks to agents and asks you a question with options when work stalls; you can pause an agent, a department or stop everything, and failed runs show as incidents with Retry.",
			},
			{
				kind: "new",
				lv: "Katrs aģents var pārbaudīt savu atbildi pirms nodošanas, un katras pārbaudes izmaksas redzamas darba kartē.",
				en: "An agent can have its answer checked before handing it in, and each check's cost shows on the run card.",
			},
			{
				kind: "new",
				lv: "Jauni Iestatījumi ar kreiso izvēlni četrās grupās un meklēšanu pa visiem iestatījumiem; aģenti var mainīt drošus iestatījumus, un tu redzi paziņojumu ar «Atsaukt».",
				en: "New Iestatījumi with a left menu in four groups and a search over every setting; agents can change safe settings and you see a notice with Undo.",
			},
			{
				kind: "new",
				lv: "Aģentu atmiņa Markdown failos sadaļā Atmiņa, rutīnas Grafikā un meklēšana pa projekta avotiem un sarunām, kas notiek šajā datorā.",
				en: "Agent memory in Markdown files under Atmiņa, routines in Grafiks, and a search over project sources and conversations that runs on this PC.",
			},
		],
	},
	{
		version: "2.7.0",
		date: "2026-11-23",
		changes: [
			{
				kind: "new",
				lv: "Aģentus var sadalīt nodaļās, un sarunu panelī redzams koks nodaļas, aģenti, sarunas ar meklēšanu, vilkšanu un pārsaukšanu.",
				en: "Agents can be organised into departments, and the conversation panel shows a tree of departments, agents and conversations with search, drag and rename.",
			},
			{
				kind: "new",
				lv: "Katram aģentam var norādīt rezerves modeli: ja piegādātājs atsaka limita, kredīta vai pieteikšanās dēļ, darbs automātiski turpinās ar rezerves modeli.",
				en: "Each agent can have a backup model: if a provider refuses because of a usage limit, credit or sign-in, work continues automatically on the backup.",
			},
			{
				kind: "new",
				lv: "Pieteikšanās Claude abonementam notiek lietotnē: tiek rādīta Anthropic saite, un tu ielīmē kodu.",
				en: "Signing in to the Claude subscription happens in the app: it shows Anthropic's link and you paste the code.",
			},
			{
				kind: "new",
				lv: "Sarunas projektā tiek glabātas vienā datubāzē ar pilnteksta meklēšanu un eksportu uz JSONL vai Markdown.",
				en: "Conversations are stored per project in one database with full-text search and export to JSONL or Markdown.",
			},
		],
	},
	{
		version: "2.6.9",
		date: "2026-11-20",
		changes: [
			{
				kind: "new",
				lv: "Aģenti var izsaukt lietotnes darbības, ko tu vari izdarīt ekrānā (ar tavu atļauju, kur tā vajadzīga), un var paši nolasīt skenētas lappuses kā attēlus.",
				en: "Agents can call the app's actions that you can do on screen (asking you where permission is needed), and can read scanned pages themselves as images.",
			},
			{
				kind: "new",
				lv: "Aģenti saņem vispārīgus rīkus: meklēšana tīmeklī, failu lasīšana un rakstīšana, komandu palaišana; rakstīšana un komandas gaida tavu klikšķi, un pārrakstīts fails vispirms tiek saglabāts rezerves kopijā.",
				en: "Agents get general tools: web search, reading and writing files, running commands; writing and commands wait for your click, and an overwritten file is backed up first.",
			},
			{
				kind: "fixed",
				lv: "Telpu inventarizāciju var labot: nepareizas rindas (piemēram, no skenēta dokumenta) var izlabot, un labojums ir spēkā visur, arī salīdzinājumā ar modeli un Excel eksportā; tabula, kas lasīta no skenējuma, to arī norāda.",
				en: "The room inventory can be corrected: wrong rows (for example from a scanned document) can be fixed and the fix applies everywhere, including the comparison with the model and the Excel export; a table read from a scan says so.",
			},
			{
				kind: "better",
				lv: "PDF skatā piezīmju kolonna parādās tikai tad, ja failam ir piezīmes, un to var vilkt platāku vai sakļaut.",
				en: "In the PDF view the notes column appears only when the file has notes, and it can be dragged wider or folded.",
			},
		],
	},
	{
		version: "2.6.8",
		date: "2026-11-20",
		changes: [
			{
				kind: "better",
				lv: "Pēc projekta pirmās skenēšanas vadošais aģents pats saņem pirmo uzdevumu: fakti no avotiem, koordinātas, IFC un LOD no BIP, grafika pārbaude un telpas.",
				en: "After a project's first scan the lead agent automatically gets a first task: facts from the sources, coordinates, IFC and LOD from the BIP, a schedule check and rooms.",
			},
			{
				kind: "better",
				lv: "Grafiks nolasa BIP datumus, kas rakstīti vārdiem («2026. gada 30. septembris»), un aizpilda stadiju joslas no jaunākā BIP.",
				en: "Grafiks reads BIP dates written in words (\"2026. gada 30. septembris\") and fills the stage bars from the newest BIP.",
			},
			{
				kind: "better",
				lv: "Aģenta atbildes sarunā parādās kā noformēts teksts ar tabulām, treknrakstu un sarakstiem, un saites uz avotiem atver dokumentu.",
				en: "Agent answers appear in the conversation as formatted text with tables, bold and lists, and links to sources open the document.",
			},
			{
				kind: "fixed",
				lv: "Claude darbi vairs neizgāžas ekspertīzes piezīmju dēļ, un telpu tabulas atkal tiek atrastas visos dokumentos, nevis tikai eksplikācijās.",
				en: "Claude runs no longer fail on expert-review remarks, and room tables are found again in every document, not only in explications.",
			},
			{
				kind: "fixed",
				lv: "DWG skats un salīdzināšana vairs neapstājas pie viena nenolasāma objekta; modeļu saraksti katram piegādātājam tiek atjaunoti paši.",
				en: "The DWG view and compare no longer stop at one unreadable object; each provider's model list now refreshes by itself.",
			},
		],
	},
	{
		version: "2.6.5",
		date: "2026-11-20",
		changes: [
			{
				kind: "new",
				lv: "Grafiks atveras kā projekta Ganta diagramma: stadiju joslas, nodevumu rombi, TN un saskaņošanas termiņu joslas, vilkšanai pieejamas uzdevumu joslas un šodienas līnija.",
				en: "Grafiks opens as a project Gantt chart: stage bars, delivery diamonds, TN and approval clock bars, draggable task bars and a today line.",
			},
			{
				kind: "new",
				lv: "Klikšķis uz tukšas vietas vai kalendāra dienas atver nelielu logu uzdevuma pievienošanai (nosaukums, datumi, prioritāte, izpildītājs, statuss, piezīmes, kontrolsaraksts) kā BIM Crew.",
				en: "A click on an empty place or a calendar day opens a small window to add a task (title, dates, priority, assignee, status, notes, checklist), as in BIM Crew.",
			},
		],
	},
	{
		version: "2.6.1",
		date: "2026-11-20",
		changes: [
			{
				kind: "better",
				lv: "Logu sistēma ir kā BIM Crew: viens kopīgs izkārtojums visai lietotnei, logs paliek tur, kur to novietoji, arī mainot lapu, un aizvērts logs paliek aizvērts, līdz to atver izvēlnē Logi.",
				en: "The window system now works like BIM Crew's: one layout for the whole app, a window stays where you put it when you change pages, and a closed window stays closed until you reopen it from the Windows menu.",
			},
			{
				kind: "better",
				lv: "Logus var vilkt un mainīt to izmēru tieši un vieglāk, ar lielākām satveršanas vietām; logu var maksimizēt ar dubultklikšķi uz virsraksta, vai vilkt ar Alt jebkurā vietā.",
				en: "Windows are dragged and resized directly and more smoothly, with bigger handles; double-click on the title maximises a window and Alt plus drag moves it from anywhere.",
			},
			{
				kind: "better",
				lv: "Komentāru rīku josla ir logs, ko var piestiprināt malai, atstāt peldošu vai ielikt cilnē; lietotne atveras maksimizēta.",
				en: "The comment tool bar is a window that can dock to a side, float or join a tab group; the app opens maximised.",
			},
		],
	},
	{
		version: "2.6.0",
		date: "2026-11-20",
		changes: [
			{
				kind: "new",
				lv: "DWG rasējumus var apskatīt un salīdzināt lietotnē (CadCraft): izmaiņas redzamas uz rasējuma, un abi skati ir sasaistīti.",
				en: "DWG drawings can be viewed and compared in the app (CadCraft): changes are drawn on the drawing and the two views are linked.",
			},
			{
				kind: "new",
				lv: "Jebkurus divus failus var salīdzināt 2D: PDF kā pārklājumu vai blakus ar sasaistītu ritināšanu un tuvināšanu, Word, Excel un teksta failus kā vārdu atšķirības.",
				en: "Any two files can be compared in 2D: PDFs as an overlay or side by side with linked scroll and zoom, Word, Excel and text files as word differences.",
			},
			{
				kind: "better",
				lv: "Komentāru rīki ir kolonna lapas malā ar krāsu kā rīku, un modeļa lapā ir arī piespraude, atzīmes, skice, izolēšana un krāsošana.",
				en: "The comment tools are a column at the edge of the page with colour as a tool, and the model page also has pin, marks, sketch, isolate and colour by.",
			},
			{
				kind: "new",
				lv: "Katrai lapai ir izvēlne Logi, kas parāda visus tās logus un ļauj aizvērtu logu atvērt atpakaļ vai atjaunot lapas izkārtojumu.",
				en: "Each page has a Windows menu listing all its windows, to reopen a closed window or reset the page layout.",
			},
		],
	},
	{
		version: "2.0.0",
		date: "2026-11-06",
		changes: [
			{
				kind: "new",
				lv: "Projekta mapes skenēšana un avotu saraksts: PDF un teksta priekšskatījums, OCR latviešu valodā, vecie Office faili (.doc, .xls, .msg, .ppt, .rtf) un .edoc konteineri ar parakstītājiem.",
				en: "Project folder scan and source list: PDF and text preview, OCR in Latvian, old Office files (.doc, .xls, .msg, .ppt, .rtf) and .edoc containers with signers.",
			},
			{
				kind: "new",
				lv: "Prasības ar atsaucēm uz likumu punktiem, pārbaudes ar atradumiem un Ekspertīze, kas nolasa ekspertīzes atzinumu piezīmēs pa daļām.",
				en: "Prasības with citations to law points, checks that produce findings, and Ekspertīze, which reads an expert review into remarks per section.",
			},
			{
				kind: "new",
				lv: "Telpu tabula no inventarizācijas ar kopsummu pārbaudi, salīdzinājums ar Revit telpām, INV platību ierakstīšana modelī un Koordinācijas audits.",
				en: "A room table from the inventory with a sum check, a comparison with the Revit rooms, writing INV area into the model, and a Koordinācija audit.",
			},
			{
				kind: "new",
				lv: "Nodevumi: kontrolsaraksts, lapu PDF un IFC eksports no Revit, kopēšana uz 1.4_Nodevumi tikai pēc tava klikšķa; Versijas ar IFC un lapu salīdzināšanu un BCF.",
				en: "Nodevumi: a checklist, sheet PDFs and IFC export from Revit, and copying into 1.4_Nodevumi only on your click; Versijas with IFC and sheet comparison and BCF.",
			},
			{
				kind: "new",
				lv: "Aģenta sarunas logs ar apstiprināšanu, paralēliem palīgiem un aģentu savstarpējām ziņām; Pārskats, Grafiks, komandu palete (Ctrl+K) un piespraudes uz elementiem un lappusēm.",
				en: "An agent conversation window with approval, parallel helpers and messages between agents; Pārskats, Grafiks, the command palette (Ctrl+K) and pins on elements and pages.",
			},
		],
	},
];
