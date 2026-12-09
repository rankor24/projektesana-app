---
name: norms-start
description: Normatīvu panelis: piemērojamo aktu saraksts no profila faktiem, trūkstošie akti
kind: app
---

# /norms-start: piemērojamie normatīvi

**Kad lietot:** pēc /process-start, kad Normatīvu panelī «Piemērojamie normatīvi» ir rindas ar stāvokli «nav zināms» vai akts nav bibliotēkā; kad mainījies būvniecības veids vai lietošanas veids; kad akts, iespējams, grozīts.

**Rezultāts lietotājam:** Normatīvu panelī katra rinda ir «attiecas» vai «neattiecas» ar iemeslu, katram piemērojamam aktam ir teksts bibliotēkā, un rindkopas, uz kurām atsaucas atbildes, ir citētas burtiski ar saiti un nolasīšanas datumu.

**Rīki:** get_profile, list_sources, extract_candidates, set_fact, search_law, show_source, open_panel, app_read, app_change, app_confirm.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja app_confirm nav tavā rīku sarakstā, izpildi 1.–3. soli un 4. solī lietotājam pasaki, kuru aktu viņam jāpievieno panelī («Ielādēt no likumi.lv» vai «Pievienot PDF»).

## Kā saraksts rodas

Sarakstu aprēķina lietotne pati, no **apstiprinātiem** profila faktiem un biroja sastādītās tabulas (data/applicable-acts.json). Izšķir profile.workType un profile.use (tabula paredz arī profile.group un profile.stagesInContract). Piedāvāts, bet neapstiprināts fakts skaitās nezināms. Tabulā ir fiksēts aktu skaits; modelis aktus nemin.

## Soļi

1. **Pārbaudi faktus.** get_profile: vai profile.workType un profile.use ir apstiprināti (state «confirmed»). Ja nav piedāvāti, atrodi tos PU ar extract_candidates un piedāvā ar set_fact (lapa un burtisks citāts); ja ir piedāvāti, palūdz apstiprināt panelī Projekts. Būves veidu un lietošanas veidu tikai pēc dokumenta; ja dokumenta nav, /process-start.

2. **Nolasi aprēķināto sarakstu.** app_read library.applicable. Katrai rindai: state (attiecas / nav zināms / neattiecas), because, missing, notMatched, inLibrary, quoteFound. Ja state «nav zināms», missing nosauc, kura fakta trūkst: atpakaļ uz 1. soli.

3. **Pārbaudi bibliotēku.** Rindām «attiecas» un «nav zināms»:
   - inLibrary nav un kind «likumi»: akts jāpievieno (4. solis);
   - kind «paid» (LVS, EN, ISO): lietotne tos neielādē, tie ir maksas; pasaki lietotājam, kuri standarti vajadzīgi (ref un catalogue), un lūdz PDF faila ceļu;
   - quoteFound ir false vai inLibrary.changedOn ir aizpildīts: akts, iespējams, grozīts. app_change library.reread ar inLibrary.id, tad app_read library.applicable vēlreiz.

4. **Pievieno trūkstošo aktu.** Likuma tekstam: app_confirm library.addUrl ar url no rindas, category no rindas (likums, mk, lvs vai es) un title; lietotājs apstiprina klikšķi. Maksas standartam: app_confirm library.addFile ar lietotāja norādīto PDF ceļu un category «lvs» vai «es». Pievienot var tikai likumi.lv saiti vai lietotāja paša failu.

5. **Atsaucies uz tekstu.** Katrai atbildei, kas balstās uz normatīvu, search_law (q ar atslēgvārdiem): atgriež burtiskas rindkopas ar saiti un nolasīšanas datumu. Citē tās; likumu nepārfrāzē kā pašu likumu. Ja rindkopas nav, nesaki, ka noteikuma nav: pasaki, ka bibliotēkā to neatrada.

6. **Parādi.** open_panel «normativi». Atbildē: tabula akts, stāvoklis, iemesls, vai bibliotēkā; kas pievienots; kas gaida lietotāju (fakta apstiprinājums, PDF); kuri akti tabulā nav (app_read library.applicable lauks notRead: TIAN, daļa LBN un LVS saraksts nav izvērtēti).

## Gatavs, kad

- Katra rinda ir «attiecas» vai «neattiecas» ar iemeslu, vai ir pateikts, kuru faktu lietotājs vēl nav apstiprinājis.
- Katram piemērojamam aktam ir teksts bibliotēkā vai ir pateikts, ko lietotājam jāpievieno.

## Nedari

- Neapstiprini faktus un nemaini sarakstu: tabulu (data/applicable-acts.json) maina izstrādātājs, ne aģents.
- Nelejupielādē maksas standartus un nelieto citas vietnes nekā likumi.lv.
- Neizdomā rindkopu; ja search_law neatrod, tā ir «nav bibliotēkā».

**Tālāk:** /pu-start, /tn-start, /inputs-check.
