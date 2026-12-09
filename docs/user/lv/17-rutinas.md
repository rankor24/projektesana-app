# Rutīnas

## Kam tā domāta
Rutīna ir aģenta darbs pēc grafika: aģents, instrukcija un laiks, piemēram, katru pirmdienu plkst. 9:00 sagatavot nedēļas kopsavilkumu. Rutīnas atrodas lapā **Grafiks**, cilnē **Rutīnas**; blakus ir cilne **Asana** ar uzdevumiem, kas doti aģentam.

## Ko tu dari šeit
1. Augšā izvēlies, kam rutīna pieder: **Projekts** (pašreizējam projektam) vai **Visa lietotne**. Spied **＋ Rutīna**.
2. Formā ieraksti nosaukumu, izvēlies aģentu (arī *Galvenais aģents*) un uzraksti, ko viņam darīt; viņš to saņem kā ziņu.
3. Laiku raksti vārdiem («katru pirmdienu 9:00», «darba dienās 8:30», «rīt 9:00», «pēc 2 stundām», «ik pēc 3 dienām 9:00») vai kā cron izteiksmi. Pirms saglabāšanas lietotne parāda, kā to sapratusi, un nākamās trīs reizes; ja tas nav tas, ko domāji, pārfrāzē. Laika josla pēc noklusējuma ir Europe/Riga.
4. Projekta rutīnai vari izvēlēties, vai katrai reizei izveidot uzdevumu Grafikā: *bez uzdevuma*, *izveido uzdevumu šai dienai* vai *uzdevums + rezultāts tā piezīmē*.
5. Pie katras rutīnas: **Apturēt** / **Turpināt**, **Palaist tagad** (neskar grafiku), **Labot**, **Dzēst**. Zem tās ir žurnāls: *gaida*, *darbojas*, *izpildīta*, *neizdevās*, *izlaista*, ar pogu **sarunā**.
6. Ko aģents piedāvājis, ir atzīmēts *aģenta piedāvājums* un nedarbojas, kamēr nespied **Sākt**.
7. Bloks **Aģenti gaida** rāda, ko aģents pats nolicis atgriezties savā sarunā; atcelt var tu vai viņš.

## Asana cilne
- **Aģenta rinda**: uzdevumi, ko Asanā uzdevis šī datora botam. Katram redzi stāvokli (*rindā*, *gaida atļauju*, *strādā*, *gaida apstiprinājumu*, *gaida uzdevēju*, *izpildīts*, *neizdevās*), aģentu un saiti uz sarunu. **Atļaut** vai **Ignorēt** parādās uzdevumam no cilvēka, kuru noteikums neļauj automātiski; **Sākt no jauna** pēc labojuma; **Pārbaudīt tagad**, **Pauzēt**.
- **Mani uzdevumi**: tavi paša Asana uzdevumi, tikai apskatei. **Uzdot aģentam** piešķir uzdevumu botam.

## Ko dara aģents
`routine_list`, `routine_create` un `routine_change` (apturēt vai izdzēst pašam izveidotu) strādā ar rutīnām; izveidotā rutīna gaida tavu **Sākt**. `check_back` ļauj aģentam pašam atgriezties sarunā vēlāk. Asana uzdevumiem ir `asana_list_tasks`, `asana_get_task`, `asana_post_comment`, `asana_attach_file` un `asana_ask_human`; prasme `/asana-in` ieliek Asana uzdevumus lietotnes uzdevumu sarakstā.

## Zini, ka
- Rutīnas darbojas tikai, kamēr lietotne ir atvērta; kas nokavēts, tiek palaists vienreiz startā un atzīmēts *novēlots*.
- Rutīnu, ko izveidojis cits, aģents nevar izdzēst, tikai apturēt.
- Asana tiek lasīta ne biežāk kā ik 5 minūtes. Bota atslēgu un savu Asana pieslēdz Iestatījumi → Asana → Savienojums.
