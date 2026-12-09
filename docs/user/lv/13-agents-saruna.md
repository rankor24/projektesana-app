# Aģents

## Kam tā domāta
Šis ir logs, kur tu runā ar aģentiem. Katrai sarunai ir sava vēsture; visu sarunu saraksts ir logā **Sarunas** (kreisās joslas vienums Sarunas). Aģents strādā ar lietotnes rīkiem un Revit tikai caur Revit MCP.

## Ko tu dari šeit
1. **Raksti un sūti.** Sūtīšana ir **Ctrl+Enter** (Enter ir jauna rinda). Lauku var pavilkt augstāku aiz augšmalas. Ctrl+V ielīmē ekrānuzņēmumu, skrepste vai ievilkšana pievieno failu. Nesūtītais teksts katrai sarunai paliek, pārslēdzoties starp sarunām.
2. **@ piemin aģentu** vai nodaļu: ziņa, kas sākas ar @, aiziet uz to aģentu. *@visi* aiziet tikai pie BPV, kas izlemj, kam nodot. Sarunu ar vairākiem aģentiem veido ar «Jauna grupa» logā Sarunas (2–6 aģenti, pirmais ir vadītājs).
3. **/ izvēlas prasmi.** Saraksts rāda gatavās prasmes un komandas */learn* (prasmes melnraksts no sarunas), */setup* (aģents tevi iztaujā un iekārtojas darbam), */burst* (darbs vienlaikus daļās), grupā arī */goal*.
4. **Galvenes pogas.** *Saruna / Darbs*: Darbs rāda arī domāšanu, plānu un darbības. *Auto / Manuāli*: Auto katrai ziņai pievieno atvērto failu, lapu, iezīmētos elementus un kameru; Manuāli tikai tavu **Fokuss**. Zibens poga **Auto** ir cits: tā bez klikšķa atļauj aģenta jautājumus. Žurnāla ikona atver Žurnālu, **+** sāk jaunu sarunu ar vadošo aģentu. Modeļa poga apakšā atver Iestatījumus.
5. **Apstiprinājumi.** Kartes **Gaida tevi**: **Atļaut** vai **Noraidīt**. Auto neatļauj pats aģentu izmaiņas, piegādes kopēšanu uz 1.4_Nodevumi, atzīmi «nosūtīts» un modeļa atvēršanu; biroja mapes un darba kopijas pārbaude paliek spēkā.
6. **Vadīšana darba laikā.** Raksti tālāk: ziņa kļūst par karti «Gaida aģentu», ko vari **Labot** vai **Atcelt**; aģents to izlasa pēc tekošā soļa. **Apturēt** aptur šo sarunu, **Apturēt visu** visus darbus, **Pauzēt** rindu.
7. **Zem ziņas.** Kopēt, Labot (pēdējo savu ziņu, jaunā zarā), Atkārtot, Otrs viedoklis, Atzarot sarunu. Ctrl+F meklē sarunā.
8. **Citēt.** Iezīmē tekstu, spied **Citēt** un uzraksti atbildi; tā iet līdzi nākamajai ziņai.
9. **Mikrofons.** Spied, runā, spied vēlreiz: teksts nonāk laukā, neko nesūta. Valoda LV/EN/RU un runas modelis ir ikonas izvēlnē; lejupielāde vienreiz.
10. **Konteksta gredzens.** Klikšķis rāda, cik pilns ir aģenta konteksta logs (cik daudz sarunas viņš vēl var paturēt prātā); **saspiest** vecāko sarunu aizstāj ar kopsavilkumu (pats notiek pie sarkanās atzīmes).

## Ko dara aģents
`ask_user` un `escalate` uzdod tev jautājumu kartē Gaida tevi. `send_message`, `assign_task`, `report_answer` un `close_topic` ir sarakste starp aģentiem. `run_subagent` un `delegate` dod darbu palīgiem. `second_opinion` jautā otram modelim. `search_conversations` meklē agrākās sarunās.

## Zini, ka
- Vienlaikus strādā ierobežots aģentu skaits (Iestatījumi → Aģenti); pārējie rindā ar iemeslu.
- Labošana, atkārtošana un atzarošana parādās tikai tad, kad aģents nestrādā. Labojot, vecā saruna tiek slēgta; to var atgriezt ar **Atjaunot** logā Sarunas.
- Logā Sarunas var meklēt, piespraust, arhivēt un pārdēvēt sarunas, apturēt aģentu vai nodaļu un skatīt **Incidentus** (neizdevušies darbi ar pogu **Atkārtot**).
