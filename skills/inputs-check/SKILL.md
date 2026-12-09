---
name: inputs-check
description: Trūkstošie ievaddati pret stadiju: katrs trūkums kā viens jautājums lietotājam
kind: app
---

# /inputs-check: trūkstošie ievaddati pret stadiju

**Kad lietot:** projekta sākumā (S1 izejas datu analīze) un pirms katras stadijas; kad ienākuši jauni ievaddokumenti vai mainījies būves veids.

**Rezultāts lietotājam:** Atmiņā ir atvērti jautājumi, katrs par vienu trūkumu vai vienu pretrunu, ar variantiem, ieteikumu un steidzamību. Lietotājs atbild uz tiem, nevis pats meklē, kas trūkst.

**Rīki:** process_status, get_profile, list_sources, read_source, search_sources, search_law, read_notes, get_schedule, write_note, show_source, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.

## Soļi

1. **Noskaidro stadiju un būvi.** process_status: procesa režīmā stadija (S1 izejas datu analīze, S2 izpētes…), citādi stadijas no get_profile (profile.stagesInContract) un get_schedule. get_profile dod būvniecības veidu, lietošanas veidu, grupu, daļas. Ja tie ir tukši, vispirms /project-start un /process-start.

2. **Salīdzini ar katalogu.** list_sources un katrai pozīcijai atzīmē: ir / nav / nav vajadzīgs / novecojis. Loma norāda dokumentu:
   - tiesiskie dati: Īpašuma dokumenti (zemesgrāmata, kadastra dati; īpašnieks, apgrūtinājumi); pilnvara, ja ierosinātājs nav īpašnieks; Būvatļauja / nosacījumi;
   - plānošana: TIAN, detālplānojums, būvvaldes nosacījumi (meklē ar search_sources; atsevišķas lomas nav);
   - uzdevums: PU (parakstīts, jaunākā versija, telpu programma);
   - izpēte: Topogrāfija (datums, koordinātu sistēma), Ģeoloģija, TAA un uzmērījumi esošai ēkai, vēsturiskā izpēte kultūras piemineklim;
   - tīkli: Tehniskie noteikumi katram tīklam, ko PU nosauc (derīgums, izdevējs);
   - citi: Saskaņojumi, īpašie noteikumi, ietekmes uz vidi novērtējums, BIP / BIM prasības.
   Vajadzīgumu nosaka profils un PU; ja no tiem nevar noteikt (piem., vai ēka ir kultūras piemineklis), tas ir jautājums, nevis pieņēmums.

3. **Pārbaudi derīgumu un pretrunas.** Katram esošajam dokumentam datums un derīgums (fakti topo.approvedOn, tn.*.validUntil, ja ir), adrese un kadastra apzīmējums pret profilu. Pretrunas meklē starp PU un tehniskajiem noteikumiem, PU un plānošanas dokumentiem, topogrāfiju un kadastru. Nolasīto pārbaudi lapā ar read_source; ar search_sources un search_law vispirms noskaidro to, ko var noskaidrot pats.

4. **Sakārto pēc steidzamības.** Bloķē darbu / jāizlemj līdz stadijai X / informatīvs. «Līdz stadijai X» ņem no dokumenta veida: izpētes un TN vajadzīgi pirms projekta izstrādes.

5. **Uzdod jautājumus.** read_notes ar type «question», status «open»: neatkārto jau uzdoto. Katram trūkumam un katrai pretrunai viens write_note ar type «question»:
   - title: kas trūkst vai kas ir pretrunā, īsi;
   - body: Steidzamība; Situācija (2–4 teikumi: kas zināms, kas nē, kāpēc jālemj tagad); Varianti A, B (reāli, ar ietekmi uz termiņu un izmaksām, vai «nav aprēķināts»); Ieteikums; Ja atbilde nav saņemta (gaida vai turpina ar atzīmētu pieņēmumu); pretrunai abi citāti ar lappusēm;
   - refs: dokumentu id, par kuriem jautājums.
   Trūkstošiem tehniskajiem noteikumiem pieprasījuma tekstu sagatavo kā variantu, bet pieprasa cilvēks.

6. **Parādi.** open_panel «atmina». Atbildē: kopsavilkums ar trim sadaļām (ir, trūkst, pretrunas), dokumentu nosaukumi, nevis id, un cik jautājumu uzdots.

## Gatavs, kad

- Katram katalogā vajadzīgam dokumentam ir stāvoklis, un katram trūkumam un katrai pretrunai ir viens atvērts jautājums.
- Neviens jautājums neatkārto jau atvērtu.

## Nedari

- Nejautā to, ko dod normatīvs, modelis vai projekta dokumenti.
- Neraksti «trūkst», ja dokuments ir, bet nav izlasāms (skenējums bez teksta): pasaki to atsevišķi. Pieņēmumu neraksti kā faktu.
- Neapvieno vairākus trūkumus vienā jautājumā; neraksti juridisku slēdzienu, nosauc aktu un punktu.

**Tālāk:** /tn-start, kad TN ienākuši; /schedule-start, kad termiņi zināmi.
