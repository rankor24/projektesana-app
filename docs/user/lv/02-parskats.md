# Pārskats

## Kam tā domāta
Atvērtā projekta vadības lapa: ko darīt vispirms, kas notiek tieši tagad un kādi fakti par projektu jau ir apstiprināti. Visi skaitļi nāk no paša projekta datiem, nekas netiek turēts divreiz.

## Ko tu dari šeit
1. Augšā redzi BD kodu, nosaukumu, stadiju un pēdējās nolasīšanas laiku; **Skenēt** nolasa projekta mapi no jauna.
2. Skaitļu kartītes (**Atradumi**, **Nākamais nodevums**, **Tuvākais termiņš**, **Koordinācija**, **Telpas**) ir pogas: klikšķis atver attiecīgo lapu. **Fakti: N gaida** sāk faktu pārskatu.
3. **Projekta plāns:** atzīmē soļus kā izdarītus, ar **+** pievieno savu. Aģenta uzdevumu priekšlikumi ir atzīmēti kā «piedāvājums»: **Pieņemt** vai **Noraidīt**.
4. **Aktīvais darbs** rāda katru strādājošo aģentu ar laiku un klusuma indikatoru, palīgiem un pogām **Saruna**, **Žurnāls**, **Apturēt**. Gaidošu partiju apstiprini ar **Atļaut** / **Noraidīt**; neizdevušos darbu — ar **Atkārtot**, **Pajautāt BPV** vai **Noņemt**.
5. **Aģentu saziņa** rāda, par ko aģenti sarakstās un cik reižu no atļautā; **Pēdējie gājieni** atver izvēlēto gājienu Žurnālā.
6. **Projekta stāvoklis un fakti** (salokāms): **Jāizdara** ar pogu **→ aģentam**, **Mapes**, **Visas versijas** un faktu tabula. **Pārskatīt N priekšlikumus** atver avota dokumentu pie citāta; Enter apstiprina, Del noraida, bultiņas pāriet uz nākamo. **Visi fakti ar avotiem** ļauj arī ierakstīt vērtību pašam.

## Ko dara aģents
- `update_plan` rāda projekta plānu; ja to labo tu, uzvar tava versija. `create_task` piedāvā uzdevumu, `list_tasks` to nolasa.
- `set_fact` piedāvā faktu ar lapu un citātu (lietotne pārbauda, vai citāts tiešām ir šajā lapā); apstiprini tu.
- `process_status`, `get_schedule`, `get_profile` nolasa stadiju, grafiku un profilu.
- Prasme `/status` sagatavo nedēļas pārskatu: posms, nodevumi, atradumi, uzdevumi, termiņi, lēmumi.

## Zini, ka
- Lapa rāda vienu projektu, to, kas atvērts augšējā joslā.
- Faktu var apstiprināt tikai tad, kad ekrānā ir atvērta citātā minētā avota lapa; līdz tam pogas ir neaktīvas.
- Kartītes **Nākamais nodevums**, **Tuvākais termiņš** un **Koordinācija** tiek paslēptas, ja tām nav ko rādīt; kur datu nav, redzi «nav datu». Lietotne neko neizdomā.
- Ja projekts strādā procesa režīmā, lapā ir arī procesa bloks ar stadijām un vārtiem.
