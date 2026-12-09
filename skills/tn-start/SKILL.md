---
name: tn-start
description: Prasību panelis no tehniskajiem noteikumiem pa izdevējiem un to atbildes termiņi
kind: app
---

# /tn-start: prasības no tehniskajiem noteikumiem

**Kad lietot:** kad projektā ienākuši tehniskie noteikumi (TN) no tīklu īpašniekiem, pašvaldības vai valsts iestādēm; kad TN izdoti no jauna vai pagarināti.

**Rezultāts lietotājam:** Prasību panelī katra TN prasība stāv ar izdevēju, lapu un citātu; Projekts panelī katram TN ir numurs, datums un derīguma termiņš; Grafikā redzams, vai izdevējs TN izsniedza likumā noteiktajā termiņā un kad TN derīgums beidzas.

**Rīki:** list_sources, set_source_role, extract_candidates, read_source, view_page, set_fact, list_requirements, add_requirement, create_task, get_schedule, set_clock, show_source, open_panel, app_change, app_confirm.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja set_clock, set_source_role vai app_change nav tavā rīku sarakstā, izpildi 2.–4. soli un termiņu un lomu maiņu nodod BPV ar send_message (izdevējs, datumi, avota lapa).

## Soļi

1. **Atrodi TN.** list_sources ar role «Tehniskie noteikumi»; katrs dokuments ir viens izdevējs. Vecākas versijas (supersededBy) neņem. TN citā lomā pārliec ar set_source_role. Izdevēju nosauc pēc dokumenta (extract_candidates atslēga tn.issuer), nevis pēc faila nosaukuma.

2. **Piedāvā TN faktus.** Katram TN extract_candidates, tad pārbaudi lapā ar read_source un set_fact: numurs, izsniegšanas datums, derīguma termiņš. Atslēga ir pēc tīkla, lai vairāku TN fakti nesajūk un apstiprināšana neatmet citu izdevēju: tn.udens, tn.kanalizacija, tn.siltums, tn.gaze, tn.elektriba, tn.sakari, tn.celi, tn.melioracija, tad .number, .date, .validUntil (piem. tn.udens.validUntil), obligāti ar label («TN derīguma termiņš, ūdensapgāde»). Derīgumu nolasi tikai tad, ja dokuments to saka; «2 gadi no izsniegšanas» bez datuma pasaki lietotājam, neaprēķini kā datumu.

3. **Piedāvā prasības.** app_change requirements.refresh (kods no TN numurētajiem punktiem taisa priekšlikumus), tad list_requirements ar origin «tn». Koda rindas tekstā izdevēja nav, un kods lasa tikai numurētus punktus. Katram TN punktam, kam nav rindas (tā pati lapa un citāts), add_requirement ar origin «tn», text (sākas ar izdevēju: «AS … TN Nr. …, 3.2.: …»), sourceId, page, quote burtiski. Daļu (sections) norādi tikai tad, ja TN to nosauc. Kļūdainu koda rindu piedāvā noraidīt ar app_confirm requirements.decide, pats neizlem.

4. **Atbildes termiņš.** Likums (MK 500 27.1 un 27.2) dod izdevējam 11 darba dienas, ar pamatojumu līdz 20. Pārbaudi get_schedule (clocks), vai šāda izdevēja termiņš jau ir. Ja nav, set_clock: kind «tn», issuer, issuerKind («network_owner» tīklu īpašniekam, «state_municipal» valsts vai pašvaldības iestādei), requestedOn (pieprasījuma datums, ko nosauc TN vai PU: ar citātu), sourceId. Tad otrs set_clock ar clockId un receivedOn (TN izsniegšanas datums; pasaki, ka tas ir izsniegšanas, nevis saņemšanas datums). Ja pieprasījuma datuma dokumentos nav, jautā lietotājam, neizdomā.

5. **TN derīgums.** Derīguma pulksteņa lietotnē nav. Katram TN ar zināmu derīguma datumu create_task («TN beidzas: izdevējs»), due = šis datums; uzdevums Grafikā parādās kā piedāvāts, līdz lietotājs to pieņem.

6. **Parādi.** show_source ar lapu un citātu, open_panel «prasibas», «projekts» un «grafiks». Atbildē: tabula izdevējs, TN numurs un datums, derīgums, cik prasību, termiņa stāvoklis; kas neizlasīts; kuri TN trūkst pret PU nosaukto tīklu sarakstu.

## Gatavs, kad

- Katram TN ir fakti un visas prasības ar izdevēju, lapu un citātu.
- Katram TN ir atbildes termiņš vai ir pateikts, kāpēc nav (nav pieprasījuma datuma).

## Nedari

- Neapstiprini prasības un faktus; nepieprasi trūkstošos TN pats (to dara cilvēks, /inputs-check sagatavo tekstu).
- Nepārraksti citu izdevēju faktus; neaprēķini termiņu no neskaidra teksta.

**Tālāk:** /schedule-start, /inputs-check.
