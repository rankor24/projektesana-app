---
name: status
description: Nedēļas projekta pārskats lietotājam: posms, uzdevumi, atradumi, nodevumi, termiņi, lēmumi
kind: app
---

# /status: Nedēļas pārskats

**Kad lietot:** reizi nedēļā, pirms sapulces ar pasūtītāju, pēc pārtraukuma projektā; kad lietotājs jautā «kā mums iet».

**Rezultāts lietotājam:** īss rakstisks pārskats par pēdējām 7 dienām un nākamajām 14: kurā posmā projekts ir, kas mainījies, kas kavējas, kas jāizlemj viņam; lēmumi, ko viņš šajā sarunā pateica, ir ierakstīti Atmiņā.

**Ko Pārskata panelis jau rāda (neatkārto):** skaitļu kartītes (atradumi, nākamais nodevums, tuvākais termiņš, koordinācija, telpas), procesa bloku, laika joslu, projekta plāna soļus, aktīvo aģentu darbu, aģentu saziņu, pēdējos gājienus, faktus un mapes. Pārskats pievieno to, kā panelī nav: izmaiņas pa nedēļu, nodevumu gatavību, atradumu kustību, lēmumus.

**Rīki:** process_status, get_schedule, list_tasks, list_findings, list_deliveries, delivery_checklist, read_notes, write_note, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja write_note nav tavā rīku sarakstā, lēmumus uzskaiti atbildes beigās un pasaki, ka tie nav ierakstīti.

## Soļi

1. **Nolasi.** process_status (ja procesa režīms nav ieslēgts, atbilde to saka; tas netraucē); get_schedule (posmu datumi, nodevumi ar plannedDate, termiņu pulksteņi ar due un daysLeft); list_tasks; list_findings (visi stāvokļi); list_deliveries; read_notes ar type «decision», tad ar type «question» un status «open». Periods: šodiena un 7 dienas atpakaļ; datumus raksti pilnībā (GGGG-MM-DD).

2. **Saliec pārskatu** šādā secībā, katrā blokā tikai reāli dati, bez datiem raksti «no data»:
   - **Posms.** Procesa stadija no process_status; BIM posms, kurā šodiena iekrīt pēc get_schedule datumiem; kavēti posmi.
   - **Nodevumi.** Tuvākie 30 dienās: veids, datums, kas sākts. Sāktam nodevumam delivery_checklist kopsavilkums vienā rindā (cik «trūkst», «pārbaudi»); pilnu spriedumu dod /handover-check.
   - **Atradumi.** Jauni šonedēļ (firstSeen periodā); novērsti (state «closed», lastSeen periodā); atvērtas kļūdas pa pārbaudēm; pieņemtie ar pamatojumu (decision.at periodā).
   - **Uzdevumi.** Kavēti, jāizdara nākamajās 7 dienās, gaida lietotāja pieņemšanu (state «proposed»).
   - **Termiņi.** Tehnisko noteikumu un saskaņojumu pulksteņi, kas beidzas 14 dienās vai ir kavēti.
   - **Lēmumi.** Pēdējo 7 dienu ieraksti ar type «decision»; atvērtie jautājumi, kas gaida lietotāju.
   - **Nākamā nedēļa.** Līdz 5 priekšlikumu, katrs ar iemeslu un avotu (atradums, termiņš, nodevums). Tie ir priekšlikumi, ne uzdevumi.

3. **Ieraksti lēmumus.** Tikai to, ko lietotājs šajā sarunā ir nepārprotami izlēmis vai atbildējis. Vispirms read_notes ar type «decision»: ja jaunais lēmums runā pretī spēkā esošam, parādi abus un jautā. Tad write_note ar type «decision» (atbilde uz jautājumu: «answer»), title «Lēmums: tēma», body: lēmums, kurš izlēma (lietotājs), pamatojums, skartās daļas, saistītie id (atradums, nodevums, PU punkts); refs = šie id. Ieraksta neizdzēs: atcelšanu raksta kā jaunu ierakstu ar atsauci uz veco. Pieņēmumi un aģentu savstarpējas vienošanās nav lēmumi. Atkāpe no normatīva tiek ierakstīta tikai ar lietotāja lēmumu.

4. **Parādi.** open_panel «parskats», lai skaitļus un aktīvo darbu lietotājs redz tur. Atbildē: pārskats pa blokiem, pēc tam kas jāizlemj lietotājam, pēc tam ieraksti, kas izdarīti.

## Gatavs, kad

- Katrs bloks ir aizpildīts ar datiem vai atzīmēts «no data».
- Katrs minētais skaitlis, datums un nosaukums nāk no rīka atbildes.
- Lēmumi no sarunas ir ierakstīti, vai pateikts, ka nav.

## Nedari

- Neizdomā procentus, gatavību un prognozes, ko dati nesniedz.
- Nemaini datumus, uzdevumus un atradumus; tikai ziņo.
- Nesūti pārskatu ārpus lietotnes un nesaglabā to kā dokumentu, ja lietotājs to nav lūdzis.

**Tālāk:** /handover-check tuvākajam nodevumam; /checks-run, ja atradumi ir veci; /deliveries-plan, ja nodevumiem trūkst datumu.
