// Settings tabs, the drawing sets of Lapu izmaiņas and the Revit file list (2.6.6); the icon-only comment tools (2.6.7).
import { asana } from "./asana";

/** the Asana strings travel with the settings dictionary, so every place that registers it (the app, the i18n and settings tests) has them */
export const settings: Record<string, string> = {
	...asana,
	"Vispārīgi": "General",
	"Integrācijas": "Integrations",
	"Ceļi": "Paths",
	"Komponentes": "Components",
	"Komponente": "Component",
	"Kas tas ir": "What it is",
	"Lasa un raksta atvērto Revit modeli.": "Reads and writes the model open in Revit.",
	"3D skats un IFC salīdzināšana.": "3D view and IFC comparison.",
	"Tilts uz lietotni ieslēgts.": "Bridge to the app is on.",
	"Tilts uz lietotni nav ieslēgts.": "Bridge to the app is off.",
	"nav iekļauts": "not included",
	"DWG skats un DWG salīdzināšana.": "DWG view and DWG comparison.",
	"Bez tā DWG rāda vienkāršā līniju skatā.": "Without it, DWG shows in the plain line view.",
	"salīdzina lapas…": "comparing sheets…",
	"{k}: nav": "{k}: none",
	"1. izd.": "1st issue",
	"Rasējumi (visi projekta PDF un DWG, pa rasējumiem: PDF salīdzina ar PDF, DWG ar DWG)": "Drawings (all PDF and DWG of the project, per drawing: PDF is compared with PDF, DWG with DWG)",
	"visi {n}": "all {n}",
	"ar vairākām versijām {n}": "with several versions {n}",
	"PDF ≠ DWG {n}": "PDF ≠ DWG {n}",
	"pārlasīt mapi": "re-read folder",
	"Salīdzināt {a} → {b}": "Compare {a} → {b}",
	"lasa projekta mapi…": "reading the project folder…",
	"no data: projekta mapē PDF un DWG failu nav.": "no data: no PDF or DWG files in the project folder.",
	"PDF = DWG pārbauda nosaukuma versiju un datumu, ne rasējuma saturu.": "PDF = DWG checks the version in the name and the date, not the drawing's content.",
	"pēdējās divas PDF versijas": "the last two PDF versions",
	"pēdējās divas DWG versijas": "the last two DWG versions",
	"Revit faili projekta mapē": "Revit files in the project folder",
	"Revit atvērts:": "Open in Revit:",
	"šis projekta fails": "this project file",
	"sakrīt tikai nosaukums": "only the name matches",
	"nav no šī projekta mapes": "not from this project folder",
	"pārbauda Revit…": "checking Revit…",
	"no data: projekta mapē RVT failu nav.": "no data: no RVT files in the project folder.",
	"atvērts Revit": "open in Revit",
	"Atver failu Revit (datora programmā)": "Opens the file in Revit (the PC's program)",
	"{n} Revit rezerves kopijas (.0001.rvt) nav uzskaitītas.": "{n} Revit backup copies (.0001.rvt) not listed.",
	"sakrīt": "match",
	"tikai PDF": "PDF only",
	"tikai DWG": "DWG only",
	"versijas nesakrīt": "versions differ",
	"DWG jaunāks": "DWG newer",
	"Revit MCP serveris nav atrasts (Iestatījumi → Integrācijas).": "Revit MCP server not found (Settings → Integrations).",
	"DWG ar šo nosaukumu projekta mapē nav.": "No DWG with this name in the project folder.",
	"PDF ar šo nosaukumu projekta mapē nav.": "No PDF with this name in the project folder.",
	"klikšķis: notīrīt": "click: clear",
	"Vilkt, lai pārvietotu": "Drag to move",
	"nolasīts no skenēta dokumenta": "read from a scanned document",
	"Rindas var būt kļūdainas vai trūkt; pārbaudi pret lapām.": "Rows may be wrong or missing; check them against the pages.",
	"Lūgt aģentam pārbaudīt un salabot": "Ask the agent to check and fix",
	"labojis aģents": "corrected by the agent",
	"labots": "corrected",
	"Šīs rindas aizstāj no dokumenta nolasītās visur: salīdzinājumā ar modeli un pārbaudēs.": "These rows replace the ones read from the document everywhere: in the comparison with the model and in the checks.",
	"Rādīt piezīmes": "Show notes",
	"Vilkt, lai mainītu platumu": "Drag to change the width",
	"Sakļaut piezīmes": "Fold the notes",
	"Claude abonements: pieteikšanās": "Claude subscription: sign-in",
	"statuss nav nolasīts": "status not read",
	"pieteicies": "signed in",
	"nav pieteicies": "not signed in",
	"statuss nav zināms": "status unknown",
	"Claude Code neatbildēja uz statusa pārbaudi; tas nenozīmē, ka pieteikšanās nav.": "Claude Code did not answer the status check; that does not mean there is no sign-in.",
	"Pieteikties ar Claude": "Sign in with Claude",
	"Atteikties": "Sign out",
	"Pārbaudīt": "Check",
	"Ielīmēta setup-token atslēga ir spēkā un ir svarīgāka par pieteikšanos. Lai izmantotu pieteikšanos, izdzēs atslēgu.": "A pasted setup-token key is in use and takes priority over the sign-in. To use the sign-in, delete the key.",
	"Palaiž Claude Code…": "Starting Claude Code…",
	"Atver Anthropic lapu, piesakies ar savu Claude abonementu un ielīmē šeit kodu, ko lapa parāda. Ja pārlūks pats pabeidza pieteikšanos, kods nav vajadzīgs.": "Open Anthropic's page, sign in with your own Claude subscription and paste the code the page shows here. If the browser finished the sign-in by itself, no code is needed.",
	"Atvērt pieteikšanās lapu": "Open the sign-in page",
	"Gaida saiti no Claude Code…": "Waiting for the link from Claude Code…",
	"Kods no Anthropic lapas": "Code from Anthropic's page",
	"Kods nosūtīts, gaida apstiprinājumu…": "Code sent, waiting for confirmation…",
	"Nodaļa": "Department",
	"bez nodaļas": "no department",
	"Pēc noklusējuma raksta visu projektēšanas nodaļu aģentiem un BPV; Kvalitāte (EKS) ir atsevišķi (skat. «Drīkst rakstīt» zemāk).": "By default it writes to the agents of every design department and to BPV; Kvalitāte (EKS) stays apart (see «May write to» below).",
	"Rezerve": "Backup",
	"izvēlies modeli": "pick a model",
	"Bez modeļa rezerve netiks saglabāta.": "Without a model the backup is not saved.",
	"Kur turpināt, ja pakalpojumam ir limits vai tas nav pieslēgts.": "Where to carry on when the provider is at a limit or signed out.",
	"Bez nodaļas": "No department",
	"Sarunas nosaukums": "Conversation title",
	"Arhivēt": "Archive",
	"Nevar arhivēt, kamēr saruna strādā": "Cannot archive while the conversation is working",
	"Slēdz sarunu; pieraksts paliek": "Closes the conversation; its record stays",
	"Sarunas darbības": "Conversation actions",
	"Sakļaut sarunas": "Fold the conversations",
	"Rādīt sarunas": "Show the conversations",
	"Meklēt sarunās, aģentos un nodaļās": "Search conversations, agents and departments",
	"Nodaļas nosaukums": "Department name",
	"Atvērt nodaļu": "Open the department",
	"Sakļaut nodaļu": "Fold the department",
	"Nodaļas darbības": "Department actions",
	"Dzēst nodaļu": "Delete department",
	"Nodaļā ir aģenti: vispirms pārvieto tos citur": "The department has agents: move them elsewhere first",
	"Noņem tukšo nodaļu": "Removes the empty department",
	"Atlaid šeit": "Drop here",
	"nav aģentu": "no agents",
	"atlaid šeit, lai izņemtu no nodaļas": "drop here to take out of its department",
	"Noņemtie aģenti": "Removed agents",
	"Nekas nav atrasts.": "Nothing found.",
	"Jauna nodaļa": "New department",
	"+ nodaļa": "+ department",
	"Rādīt arhivētās": "Show archived",
	"Rezerves AI": "Backup AI",
	"Kad aģenta pakalpojums sasniedz lietojuma limitu vai tā pieteikšanās beidzas, aģenta jaunie darbi sākas ar rezerves AI, līdz limits atjaunojas. Aģenta paša rezerve (Aģenti) ir svarīgāka par šo.":
		"When an agent's provider reaches its usage limit or its sign-in expires, the agent's new work starts on the backup AI until the limit resets. An agent's own backup (Agents) wins over this one.",
	"Rezerves pakalpojums": "Backup provider",
	"nav": "none",
	"Tas pats pakalpojums nepārņem darbu, kad limits ir visam kontam; tas palīdz tikai tad, ja limits skar vienu modeli.":
		"The same provider does not take over when the limit is on the whole account; it helps only when the limit is on one model.",
	"Automātiskā atkopšana": "Automatic recovery",
	"Ieslēgta: ja gājiens neizdodas, pirms kāds rīks ir darbojies (limits, beigusies pieteikšanās, pakalpojums nedarbojas), to mēģina vēlreiz vienu reizi ar rezerves AI. Izslēgta: tu nosūti ziņu vēlreiz. Cita aģenta uzdevumu pēc limita pārsūta uz rezervi vienmēr, ar tām pašām tiesībām.":
		"On: when a run fails before any tool has run (a limit, an expired sign-in, a provider that is down), it is tried once more on the backup AI. Off: you send the message again. Another agent's task is resent to the backup after a limit in any case, with the same rights.",
	"Revit logi": "Revit popups",
	"Revit logu atbildēšana uz ekrāna": "Answering Revit popups on the screen",
	"Revit logus atbild ekrāna palīgs": "Revit popups are answered by the screen helper",
	"Ieslēgts: ja Revit logs paliek atvērts, kamēr aģents strādā ar Revit, to aizver ekrāna palīgs vai pats aģents (pilna datora vadība, bet tikai Revit uznirstošajos logos: attēls, pele, taustiņi, teksts) ar drošāko atbildi: Atcelt, Aizvērt vai Nē; Revit kļūdas logā («cannot be ignored») Atcelt, un izmaiņa nenotiek. Nekad nespiež Dzēst, Pārrakstīt, Saglabāt vai Sinhronizēt un neskar oriģinālos modeļus; pieteikšanās, licences, avāriju logus un Revit brīdinājumu logu atstāj tev. Katra darbība ir čatā un žurnālā revit-dialogs.jsonl. Izslēgts: lietotne tikai pasaka tev, ka logs gaida.":
		"On: when a Revit popup stays open while an agent works with Revit, the screen helper or the agent itself (full computer use, but in Revit's popups only: a picture, the mouse, keys, text) closes it with the safest answer: Cancel, Close or No; in Revit's error window (\"cannot be ignored\") Cancel, and the change does not happen. It never presses Delete, Overwrite, Save or Synchronize and never touches original models; sign-in, licence and crash windows and Revit's warnings window are left to you. Every action is in the chat and in the log revit-dialogs.jsonl. Off: the app only tells you that a popup is waiting.",
	"Aizturēts": "On hold",
	"Iemesls": "Reason",
	"Mēģina vēlreiz": "Tried again",
	"pieteikšanās beigusies": "sign-in expired",
	"kredīti iztērēti": "credits used up",
	"lietojuma limits": "usage limit",
	"Atbrīvot": "Release",
	// the new Settings window (panels/settings/*): the search box, the pages and their one-line descriptions, the agent's changes with Undo
	"nomainīja iestatījumu": "changed the setting",
	"Atvērt iestatījumu": "Open the setting",
	"Lietotnes datu mape": "App data folder",
	"Šeit lietotne glabā iestatījumus, projektus un žurnālus. Tikai lasāma.": "The app keeps its settings, projects and logs here. Read-only.",
	"Pakalpojumi": "Providers",
	"Aizturētie pakalpojumi": "Held providers",
	"Nekas nav aizturēts: neviens pakalpojums šobrīd nav sasniedzis limitu.": "Nothing is on hold: no provider has reached a limit right now.",
	"Nodaļas": "Departments",
	"neviena aģenta": "no agents",
	"Atvērt Aģentu lapu…": "Open the Agents page…",
	"Aģentu lomas, nodaļas, modeļi, rezerves un tiesības tiek iestatītas tur.": "Agent roles, departments, models, backups and rights are set there.",
	"Prasmju bibliotēka": "Skills library",
	"Prasmes: {n}, no tām biroja {office}.": "Skills: {n}, of them {office} from the office.",
	"Vienlaikus": "At the same time",
	"Revit spraudnis": "Revit add-in",
	"Aģenta izmaiņas iestatījumos ({n})": "Changes the agent made to settings ({n})",
	"Iestatījumu navigācija": "Settings navigation",
	"Meklēt iestatījumu…": "Search settings…",
	"Meklēt iestatījumu": "Search settings",
	"Nekas neatbilst «{query}». Mēģini citu vārdu, latviski vai angliski.": "Nothing matches “{query}”. Try another word, in Latvian or English.",
	"atver citu lapu": "opens another page",
	// groups, pages and settings of shared/settings-index.ts (shown through trDyn)
	"Projekts": "Project",
	"Aģenti": "Agents",
	"Lietotne": "App",
	"Ceļi un standarts": "Paths and standard",
	"Kur lietotne meklē biroja standartu un Revit MCP serveri, un kur tā glabā savus datus.": "Where the app looks for the office standard and the Revit MCP server, and where it keeps its data.",
	"Pakalpojums un modelis": "Provider and model",
	"Kuru AI pakalpojumu aģenti izmanto, kā tajā pieteikties un kurš modelis un piepūle ir noklusējumā.": "Which AI provider the agents use, how to sign in to it, and which model and effort are the default.",
	"Rezerve un atkopšana": "Backup and recovery",
	"Uz ko aģenti pārslēdzas, kad pakalpojumam ir limits vai pieteikšanās beigusies.": "What the agents switch to when the provider has a limit or the sign-in has expired.",
	"Cik tokenu un naudas aģenta darbi ir izmantojuši, pa projektiem.": "How many tokens and how much money the agent's work has used, per project.",
	"Komanda un prasmes": "Team and skills",
	"Aģentu nodaļas un paši aģenti (pievienot, pārdēvēt, pārkārtot, pārvilkt, iestatīt) un prasmju bibliotēka.": "The agents' departments and the agents themselves (add, rename, reorder, drag, set up) and the skills library.",
	"Kopējie noteikumi, ko saņem katrs aģents, ir Aģentu lapā.": "The rules every agent gets are on the Agents page.",
	"Aģentu ierobežojumi": "Agent limits",
	"Cik aģenti drīkst strādāt reizē un cik tālu drīkst sarunāties savā starpā.": "How many agents may work at once and how far they may talk to each other.",
	"Tavs vārds, saskarnes valoda un izskats.": "Your name, the interface language and the look.",
	"Revit MCP, BimCraft un CadCraft: vai tie ir gatavi, un Revit spraudņa ielikšana.": "Revit MCP, BimCraft and CadCraft: whether they are ready, and installing the Revit add-in.",
	"Biroja standarta PDF": "Office standard PDF",
	"Revit MCP servera fails (index.js)": "Revit MCP server file (index.js)",
	"Revit MCP node.exe": "Revit MCP node.exe",
	"AI pakalpojums": "AI provider",
	"Pieteikšanās pakalpojumā": "Sign-in to a provider",
	"API atslēgas": "API keys",
	"Aģentu lapa": "Agents page",
	"Cik palīgi drīkst strādāt reizē": "How many helpers may work at once",
	"Soļu limits aģenta darbam": "Step limit for the main agent",
	"Soļu limits palīgiem un speciālistiem": "Step limit for helpers and specialists",
	"Soļu limits": "Step limit",
	"Galvenajam aģentam (soļi vienā skrējienā)": "Main agent (steps per run)",
	"Palīgiem un speciālistiem (soļi vienā skrējienā)": "Helpers and specialists (steps per run)",
	"Cik modeļa atbilžu viens skrējiens drīkst veikt, pirms to aptur. Augsts skaitlis (noklusējums 1000 un 500) nozīmē, ka aģents strādā, līdz uzdevums ir gatavs, un neprasa «turpini» pēc katra soļa. Sasniedzot limitu, skrējiens beidzas ar kļūdu «Sasniegts soļu limits». Darbojas ar visiem AI pakalpojumiem.": "How many model responses one run may take before it is stopped. A high number (default 1000 and 500) means the agent works until the task is done and does not ask you to say \"continue\" after every step. At the limit the run ends with the error \"Sasniegts soļu limits\" (step limit reached). Works with every AI provider.",
	"Ziņas par vienu tematu": "Messages per topic",
	"Ziņu ķēdes dziļums": "Message chain depth",
	"Skrējieni vienā vilnī": "Runs per wave",
	"Viļņa izmaksu robeža ($)": "Wave cost limit ($)",
	"Uzdevuma iterācijas": "Task iterations",
	"Vārds, uzvārds": "Name",
	// memory, routines, self-improvement, app problem log (Atmiņa → Aģentu atmiņa, Grafiks → Rutīnas)
	"Aģentu Markdown atmiņa, viņu izmaiņas sevī un lietotnes problēmas": "The agents' Markdown memory, their changes to themselves and the app's problems",
	"Aģentu atmiņa": "Agent memory",
	"atmiņa": "memory",
	"loma": "role",
	"prasme": "skill",
	"Markdown atmiņa": "Markdown memory",
	"Vienkārši Markdown faili mapē memory. Katru failu raksta tikai viens aģents (turētājs); tu vari rediģēt jebkuru. Aģents starta brīdī saņem biroja, savas nodaļas un savu atmiņu (jaunākais un visvairāk lietotais vispirms); nodaļas atmiņa uzvar pretrunā.": "Plain Markdown files in the memory folder. Each file is written by one agent only (its keeper); you can edit any of them. At the start of a run an agent receives the office's, its department's and its own memory (newest and most used first); the department's memory wins on a contradiction.",
	"Vienīgais aģents, kas raksta šo failu": "The only agent that writes this file",
	"raksta:": "keeper:",
	"Zīmes, ko aģents saņem starta brīdī, no visām faila zīmēm; pārējo viņš lasa ar memory_read": "Characters the agent receives at the start of a run, of all the file's characters; it reads the rest with memory_read",
	"ielādē {loaded} no {chars} zīmēm": "loads {loaded} of {chars} characters",
	"- 2026-11-23 · ieraksts (katrs ieraksts savā rindā ar domuzīmi)": "- 2026-11-23 · an entry (each entry on its own line with a dash)",
	"Saglabājot, iepriekšējais teksts paliek versijās un izmaiņu sarakstā zemāk.": "When you save, the previous text stays in the versions and in the list of changes below.",
	"Atcelt izmaiņas": "Discard changes",
	"Atsaukt šo izmaiņu? Pašreizējais teksts paliek versijās.": "Undo this change? The current text stays in the versions.",
	"Aģentu izmaiņas sevī": "Agents' changes to themselves",
	"Ko aģenti mainījuši savā atmiņā, lomā un prasmju melnrakstos, ar tekstu pirms un pēc. Jauna prasme ir melnraksts, līdz to atzīmē kā pārbaudītu Prasmēs.": "What agents changed in their memory, role and skill drafts, with the text before and after. A new skill is a draft until you mark it tested on the Prasmes page.",
	"Aģenti vēl nav mainījuši neko sevī.": "Agents have not changed anything in themselves yet.",
	"lietotājs": "user",
	"Pirms un pēc": "Before and after",
	"Pirms": "Before",
	"(nebija)": "(none)",
	"Pēc": "After",
	"Lietotnes problēmas": "App problems",
	"Ko aģenti ziņojuši par pašu lietotni (trūkst rīka, nepareizs nolasījums, avārija) ar report_app_issue; projekta piezīmēs tas neiekļūst.": "What agents reported about the app itself (a missing tool, a wrong reading, a crash) with report_app_issue; it does not go into the project's notes.",
	"Atvērtās": "Open",
	"Visas": "All",
	"Nokopēts": "Copied",
	"Kopēt visas atvērtās": "Copy all open",
	"Neviens aģents vēl nav ziņojis par lietotnes problēmu.": "No agent has reported an app problem yet.",
	"Atvērtu problēmu nav.": "There are no open problems.",
	"izlabota": "fixed",
	"Kur:": "Where:",
	"Atzīmēt kā izlabotu": "Mark as fixed",
	"Atvērt no jauna": "Reopen",
	// the office folder: reports reach the app's author through the file server; the author decides on them
	"Ziņojumi paši aiziet lietotnes autoram caur biroja serveri; te redzams, ko autors ar tiem izdarījis.": "Reports reach the app's author by themselves through the office server; here you see what the author did about them.",
	"Pārbauda biroja mapi…": "Checking the office folder…",
	"{n} vēl gaida nosūtīšanu.": "{n} still waiting to be sent.",
	"Visi nosūtīti.": "All sent.",
	"Biroja mape nav sasniedzama; ziņojumi aizies, kad dators būs biroja tīklā.": "The office folder cannot be reached; the reports go when this PC is on the office network.",
	"Biroja mape nav sasniedzama.": "The office folder cannot be reached.",
	"gaida autora lēmumu": "waiting for the author's decision",
	"apstiprināta, tiks izdarīta": "approved, will be done",
	"noraidīta": "rejected",
	"dublikāts": "duplicate",
	"nodota citai programmai": "passed to another program",
	"versijā {version}": "in version {version}",
	"nosūtīta autoram": "sent to the author",
	"gaida nosūtīšanu": "waiting to be sent",
	"Visa biroja ziņojumi (autors)": "Reports from the whole office (author)",
	"Gaida lēmumu": "Waiting for a decision",
	"Birojā vēl nav neviena ziņojuma.": "No reports from the office yet.",
	"Nekas negaida tavu lēmumu.": "Nothing is waiting for your decision.",
	"tu apstiprināji": "you approved",
	"tu noraidīji": "you rejected",
	"Rutīnas": "Routines",
	"atkārtojas; pārvaldība: Rutīnas cilnē": "recurring; manage them in the Routines tab",
	"visa lietotne": "whole app",
	"Aģenta darbi pēc grafika: katru pirmdienu, katra mēneša 1. datumā…": "An agent's work on a schedule: every Monday, on the 1st of each month…",
	"rutīna": "routine",
	"bez uzdevuma": "no task",
	"izveido uzdevumu šai dienai": "makes a task for that day",
	"uzdevums + rezultāts tā piezīmē": "task + the result in its note",
	"izpildīta": "done",
	"Galvenais aģents": "Main agent",
	"Rutīnas, kas nepieder projektam": "Routines that belong to no project",
	"Visa lietotne": "Whole app",
	"Rutīnas darbojas tikai, kamēr lietotne ir atvērta; kas nokavēts, tiek palaists vienreiz startā.": "Routines run only while the app is open; what came due meanwhile runs once at start.",
	"Rutīna": "Routine",
	"Visas lietotnes rutīnu vēl nav.": "The whole app has no routines yet.",
	"Šajā projektā rutīnu vēl nav.": "This project has no routines yet.",
	"Dzēst rutīnu «{name}»? Tās žurnāls pazudīs.": "Delete the routine \"{name}\"? Its log will be gone.",
	"Aģents, kas rutīnu izpilda": "The agent that runs the routine",
	"Aģents to piedāvāja; tā nedarbojas, kamēr tu to nesāc": "An agent proposed it; it does not run until you start it",
	"apturēta": "paused",
	"Nākamo reižu nav, kamēr nesāc.": "No next runs until you start it.",
	"Nākamo reižu nav, kamēr apturēta.": "No next runs while it is paused.",
	"Nākamās reizes:": "Next runs:",
	"Sākt": "Start",
	"Palaist aģentu tūlīt, neskarot grafiku": "Run the agent now, without touching the schedule",
	"Palaist tagad": "Run now",
	"Žurnāls: {n} ieraksti": "Log: {n} entries",
	"novēlots": "late",
	"sarunā": "open chat",
	"Nosaukums (piem. Nedēļas kopsavilkums)": "Name (e.g. Weekly summary)",
	"Kurš aģents rutīnu izpilda": "Which agent runs the routine",
	"Ko aģentam darīt (viņš to saņem kā ziņu)": "What the agent should do (it receives this as a message)",
	"Kad: vārdiem («katru pirmdienu 9:00», «darba dienās 8:30», «katra mēneša 1. datumā 9:00») vai cron": "When: in words (\"katru pirmdienu 9:00\", \"every weekday at 8:30\", \"first of every month at 9\") or cron",
	"Laika josla (IANA)": "Time zone (IANA)",
	"Nākamās trīs reizes:": "Next three runs:",
	"Ja tas nav tas, ko domāji, pārfrāzē vai ieraksti cron izteiksmi tieši.": "If that is not what you meant, rephrase it or type the cron expression directly.",
	"Uzdevums:": "Task:",
	"Uzdevums parādās Grafikā uz dienu, kad rutīna palaista.": "The task appears in Grafiks on the day the routine runs.",
	"Saglabāt izmaiņas": "Save changes",
	"Saglabāt rutīnu": "Save routine",
	// Aģenti: the team by department, the agent dialog, the team import, MCP servers
	"Identifikators: mazie burti, cipari un domuzīme, 2–31 zīmes (piem. dokumenti).":
		"Identifier: lower case letters, digits and hyphens, 2–31 characters (e.g. dokumenti).",
	"Izņemt aģentu {name}? Tā sarunas paliek, lomas fails paliek mapē agents.":
		"Remove the agent {name}? Its conversations stay and its role file stays in the agents folder.",
	"Lomas apraksts (.md)":
		"Role description (.md)",
	"Modelis un rezerve":
		"Model and backup",
	"Rīki":
		"Tools",
	"Sazināšanās":
		"Messaging",
	"MCP serveri":
		"MCP servers",
	"Pārbaude pirms nodošanas":
		"Check before done",
	"Aģenta iestatījumi":
		"Agent settings",
	"Jauns aģents":
		"New agent",
	"Vispirms ieraksti nosaukumu un identifikatoru (Vispārīgi)":
		"Enter a name and an identifier first (General)",
	"Esoša aģenta identifikators nav maināms: pie tā ir sarunas un lomas fails":
		"The identifier of an existing agent cannot be changed: its conversations and role file belong to it",
	"Šīs nodaļas vadītājs":
		"Lead of this department",
	"Vadītājs uzdod darbus savā nodaļā un uztur tās atmiņu; bez vadītāja to dara BPV. Katrai nodaļai ir viens.":
		"The lead hands out work in its department and keeps its memory; without a lead BPV does. A department has one.",
	"Meklēt prasmi":
		"Search skills",
	"{n} izvēlētas":
		"{n} chosen",
	"Aģents zina tikai gatavās prasmes (bez vietturiem un ar tavu atzīmi «pārbaudīta» lapā Prasmes). Melnraksta prasmi var piešķirt jau tagad.":
		"An agent knows only ready skills (no placeholders and marked tested by you on the Skills page). A draft skill can be assigned now.",
	"Ielādē…":
		"Loading…",
	"Prasmju bibliotēka ir tukša: importē prasmes lapā Prasmes vai importē komandu.":
		"The skills library is empty: import skills on the Skills page or import the team.",
	"gatava":
		"ready",
	"Pirms aģents nodod atbildi, to izlasa pārbaudītājs un salīdzina ar pieprasījumu: līdz {n} pārbaudēm. Labāk citam pakalpojumam nekā autoram: modelis reti ievēro savas kļūdas.":
		"Before the agent hands over an answer, a checker reads it against the request: up to {n} checks. Better another provider than the author's: a model rarely notices its own mistakes.",
	"cits aģents":
		"another agent",
	"modelis":
		"model",
	"pakalpojuma noklusējums":
		"provider default",
	"Pārbaužu skaits":
		"Number of checks",
	"Katra pārbaude ir pilns modeļa gājiens (izmaksas redzamas darba kartītē).":
		"Each check is a full model turn (the cost shows in the run card).",
	"Izņemt aģentu":
		"Remove agent",
	"Komandas imports":
		"Team import",
	"Izveidoti: {n}":
		"Created: {n}",
	"Atjaunoti (tavi iestatījumi paturēti): {n}":
		"Updated (your own settings kept): {n}",
	"Izlaisti: {n}":
		"Skipped: {n}",
	"Mapē nav lomu failu ar numuriem: {list}":
		"The folder has no role files with the numbers: {list}",
	"Prasmes: importētas {a}, jau bija bibliotēkā {b}, atteiktas {c}; aģentiem piešķirti nosaukumi kopā: {d}":
		"Skills: imported {a}, already in the library {b}, refused {c}; skill names now on the agents' lists: {d}",
	"{n} prasmes vēl ir melnraksti: aģents tās zinās pēc tam, kad tās atzīmēsi kā pārbaudītas.":
		"{n} skills are still drafts: the agent will know them once you mark them as tested.",
	"Nodaļas vadītājs":
		"Department lead",
	"vadītājs":
		"lead",
	"nav apraksta":
		"no description",
	"rezerve":
		"backup",
	"prasmes":
		"skills",
	"pārbaude":
		"check",
	"Mape ar BD komandu (01_….md … 16_….md un mape skilli)":
		"Folder with the BD team (01_….md … 16_….md and the skilli folder)",
	"noklusējuma modelis":
		"default model",
	" Šobrīd ir piegādātais saraksts; tas saglabājas, kad saglabā kādu aģentu vai importē komandu.":
		" The shipped list is in use now; it is saved when you save an agent or import the team.",
	"Nolasa mapi ar 16 lomu failiem un prasmēm un izveido vai atjauno aģentus":
		"Reads a folder with the 16 role files and the skills and creates or updates the agents",
	"Importē…":
		"Importing…",
	"Importēt BD komandu…":
		"Import the BD team…",
	"Vēlreiz no pēdējās mapes":
		"Again from the last folder",
	"Vadītājs uzdod darbus savā nodaļā un uztur tās atmiņu; bez vadītāja to dara BPV.":
		"The lead hands out work in its department and keeps its memory; without a lead BPV does.",
	"BPV (noklusējums)":
		"BPV (default)",
	"Augstāk":
		"Higher",
	"Zemāk":
		"Lower",
	"Nodaļa nav tukša: vispirms pārvieto aģentus":
		"The department is not empty: move its agents first",
	"Izņemt tukšo nodaļu":
		"Remove the empty department",
	"Izņemt nodaļu {name}?":
		"Remove the department {name}?",
	"+ aģents":
		"+ agent",
	"Nomet šeit":
		"Drop here",
	"Pievieno piegādātos trīs speciālistus, kuru vēl nav sarakstā (esošie netiek mainīti)":
		"Adds the three shipped specialists that are not in the list yet (existing ones are not changed)",
	"iestatīts":
		"set",
	"nav iestatīts":
		"not set",
	"jauna vērtība (tukšs = atstāt)":
		"new value (empty = keep)",
	"ievadi vērtību":
		"enter a value",
	"Šī aģenta paša MCP serveri: citi aģenti to rīkus neredz. Katrs rīks prasa tavu apstiprinājumu (pa partijām), ja neatzīmē «tikai lasa».":
		"This agent's own MCP servers: other agents do not see their tools. Every tool asks for your confirmation (per batch) unless it is marked \"read only\".",
	"Ielīmē claude mcp add …, claude mcp add-json …, npx/uvx/docker run rindu, servera adresi vai mcpServers JSON":
		"Paste claude mcp add …, claude mcp add-json …, an npx/uvx/docker run line, a server address or mcpServers JSON",
	"Nav pievienotu MCP serveru.":
		"No MCP servers added.",
	"adrese":
		"address",
	"programma":
		"program",
	"{n} rīki":
		"{n} tools",
	"Vispirms ievadi trūkstošās vērtības":
		"Enter the missing values first",
	"Pārbauda…":
		"Checking…",
	"Ielīmētajā tekstā nebija vērtību: {names}. Ievadi tās zemāk.":
		"The pasted text had no values for: {names}. Enter them below.",
	"Serveris neatbild:":
		"The server does not answer:",
	"Rīks":
		"Tool",
	"dot aģentam":
		"give to agent",
	"tikai lasa":
		"read only",
	"Rīks, kas nav atzīmēts «tikai lasa», prasa apstiprinājumu pirms katras partijas. Serveris var vēlāk pievienot jaunus rīkus: tie netiek doti, kamēr nenospied «Pārbaudīt».":
		"A tool not marked \"read only\" asks for confirmation before each batch. The server may add new tools later: they are not given until you press \"Check\".",
	// phase C: pause, incidents, pins, BPV's escalation
	"Piesprausta": "Pinned",
	"Piespraust": "Pin",
	"Atspraust": "Unpin",
	"Piespraustās sarunas ir aģenta sarakstā pirmās": "Pinned conversations come first in the agent's list",
	"Atver arhivēto sarunu atkal": "Opens the archived conversation again",
	"Nodaļa ir apturēta: aģents nesāk jaunu darbu": "The department is paused: the agent starts no new work",
	"Aģents ir apturēts: tas nesāk jaunu darbu, kamēr neatsāc": "The agent is paused: it starts no new work until you resume it",
	"Aģenta darbības": "Agent actions",
	"Atsākt aģentu": "Resume agent",
	"Aģents atkal sāk darbu": "The agent starts work again",
	"Apturēt aģentu": "Pause agent",
	"Aptur tā darbu tūlīt un neļauj sākt jaunu, kamēr neatsāc": "Stops its work now and lets it start nothing new until you resume it",
	"Viss apturēts": "Everything stopped",
	"Nekas nesāk darbu, kamēr neatsāc.": "Nothing starts work until you resume.",
	"Atsākt visu": "Resume everything",
	"Pilna apturēšana: aptur visus darbus, rindu, palīgus un apakšaģentus; nekas nesākas, kamēr neatsāc": "Full stop: stops every run, the queue, helpers and subagents; nothing starts until you resume",
	"Pilna apturēšana": "Full stop",
	"Incidenti": "Incidents",
	"Nodaļa ir apturēta: tās aģenti nesāk jaunu darbu": "The department is paused: its agents start no new work",
	"Atsākt nodaļu": "Resume department",
	"Nodaļas aģenti atkal sāk darbu": "The department's agents start work again",
	"Apturēt nodaļu": "Pause department",
	"Aptur visu nodaļas darbu tūlīt un neļauj sākt jaunu, kamēr neatsāc": "Stops all the department's work now and lets it start nothing new until you resume it",
	"Visi — nonāk pie BPV": "Everyone — goes to BPV",
	"Rinda visiem nonāk pie BPV vienīgā: viņš izlemj, kam to nodot.": "A line to everyone reaches BPV alone: he decides whom to hand it to.",
	"pārstāja darboties": "stopped responding",
	"nevarēja sākties": "could not start",
	"Prasība: {request}": "Request: {request}",
	"Saruna turpina no vietas, kur apstājās": "The conversation carries on where it stopped",
	"Šī saruna jau ir atkārtota divreiz stundas laikā: izlabo cēloni": "This conversation has already been retried twice within the hour: fix the cause",
	"Atkārtot": "Retry",
	"Noņem no saraksta, neatkārtojot": "Removes it from the list without retrying",
	"jau mēģināts: {n}": "already tried: {n}",
	"{who} atkārtoja": "{who} retried it",
	"BPV eskalācija ({reason}): izvēlies variantu vai uzraksti savu lēmumu": "BPV escalation ({reason}): pick an option or write your own decision",
	"Izvēlos variantu {n}: {text}": "I choose option {n}: {text}",
	"BPV iesaka": "BPV recommends",
	"Ietekme: {impact}": "Impact: {impact}",
	"Meklēšanas indekss": "Search index",
	"Lejupielādē modeli: {file} {loaded} / {total}": "Downloading the model: {file} {loaded} / {total}",
	"Ielādē modeli": "Loading the model",
	"Veido vektorus: {done} / {total}": "Making vectors: {done} / {total}",
	"Sagatavo fragmentus": "Preparing pieces",
	"{done} / {total} fragmenti": "{done} / {total} pieces",
	"nav uzbūvēts": "not built",
	"Vektoru meklēšana: sqlite-vec": "Vector search: sqlite-vec",
	"Vektoru meklēšana: JS (sqlite-vec neielādējās: {reason})": "Vector search: JS scan (sqlite-vec did not load: {reason})",
	"atjaunots {when}": "updated {when}",
	"apm. {size} MB, lokāli, licence {licence}": "about {size} MB, runs on this PC, licence {licence}",
	"lejupielādēts": "downloaded",
	"nav lejupielādēts": "not downloaded",
	"Avoti: {done} / {total} fragmenti no {files} failiem; sarunas: {mdone} / {mtotal}": "Sources: {done} / {total} pieces from {files} files; conversations: {mdone} / {mtotal}",
	"Indeksēšana apstājās: {message}": "Indexing stopped: {message}",
	"Uzbūvē to, kā trūkst; pirmajā reizē lejupielādē modeli": "Builds what is missing; the first time it downloads the model",
	"Atjaunināt": "Update",
	"Lejupielādēt modeli un veidot indeksu": "Download the model and build the index",
	"Izmet visu un uzbūvē no jauna no avotiem, sarunām, atmiņas un žurnāliem": "Throws everything away and builds it again from the sources, conversations, memory and logs",
	"Atmiņa: {done} / {total} fragmenti; žurnāli (lēmumi, jautājumi): {ldone} / {ltotal}": "Memory: {done} / {total} pieces; logs (decisions, questions): {ldone} / {ltotal}",
	"Žurnāli": "Logs",
	"Pārindeksēt": "Reindex",
	"Indekss veidojas pats: pēc nolasīšanas un pēc katras sarunas.": "The index builds itself: after a scan and after each conversation.",
	"Pamēģini to pašu meklēšanu, ko izmanto aģenti: jautājums latviski…": "Try the same search the agents use: a question in Latvian…",
	"Viss": "Everything",
	"Nekas neatbilst.": "Nothing matches.",
	"vārdi": "words",
	"jēga": "meaning",
	"nelasītas ziņas: {n}": "unread messages: {n}",
	// agent save, team import, and skill import errors (trDyn)
	"Galvenā aģenta pastāvīgais konteksts būtu {n} tokeni (limits {max}). Saīsini aģentu aprakstus vai noņem kādu aģentu.":
		"The lead agent's fixed context would be {n} tokens (limit {max}). Shorten agent descriptions or remove an agent.",
	"Aģenta {id} pastāvīgais konteksts ir {n} tokeni (limits {max}).":
		"Agent {id}'s fixed context is {n} tokens (limit {max}).",
	"Aģenta {id} pastāvīgais konteksts būtu {n} tokeni (limits {max}); teksts nav saglabāts.":
		"Agent {id}'s fixed context would be {n} tokens (limit {max}); the text was not saved.",
	"Lomas teksts {n} zīmes (limits {max}).":
		"Role text is {n} characters (limit {max}).",
	"Lomas teksts: līdz {max} zīmēm (ir {n}).":
		"Role text: up to {max} characters (got {n}).",
	"Kopējie noteikumi: līdz {max} zīmēm (ir {n}).":
		"Shared rules: up to {max} characters (got {n}).",
	"Norādi mapi ar komandas failiem.":
		"Choose a folder with the team files.",
	"Mape nav atrasta: {folder}":
		"Folder not found: {folder}",
	"Mapē nav neviena lomas faila (01_….md … 16_….md).":
		"The folder has no role files (01_….md … 16_….md).",
	"Identifikators {id} atkārtojas.":
		"Duplicate id {id}.",
	"{name}: nodaļa {dept} nav nodaļu sarakstā.":
		"{name}: department {dept} is not in the departments list.",
	"SKILL.md sākumā nav front matter ar name.":
		"SKILL.md has no front matter with name at the top.",
	"Nederīgs prasmes nosaukums: {name} (mazie burti, cipari, domuzīme).":
		"Invalid skill name: {name} (lowercase letters, digits, hyphens).",
	"Nosaukums {name} ir Windows rezervēts vārds; pārsauc prasmi.":
		"The name {name} is a Windows reserved name; rename the skill.",
	"Prasme {name} jau ir starp Revit prasmēm.":
		"Skill {name} is already among the built-in Revit skills.",
	"Nosaukums {name} šajā mapē atkārtojas.":
		"Duplicate skill name {name} in this folder.",
	"Neizdevās importēt: {err}. Palikusi pagaidu mape: {dir} (dzēs pats).":
		"Import failed: {err}. Temporary folder left behind: {dir} (delete manually).",
	"Neizdevās importēt: {err}.":
		"Import failed: {err}.",
	"Norādi mapi ar prasmēm.":
		"Choose a folder with skills.",
	"Prasme {name} nav atrasta biroja bibliotēkā.":
		"Skill {name} was not found in the office library.",
	"Prasmei {name} vēl ir {n} vietturi.":
		"Skill {name} still has {n} placeholders.",
};
