---
name: schedule-start
description: Grafika joslas no līguma, PU un iepirkuma datumiem; neatbilstības tiek atzīmētas
kind: app
---

# /schedule-start: stadiju joslas Grafikā

**Kad lietot:** projekta sākumā, kad Grafikā nav stadiju joslu vai tās nesakrīt ar dokumentiem; kad ienācis līgums, grozījums vai jauns PU ar termiņiem.

**Rezultāts lietotājam:** Grafikā katrai stadijai, kuras datumus dokuments nosaka, ir josla ar sākumu un beigām; nodevumu termiņi stāv savās joslās; datumi, kas nesaskan ar citiem datumiem vai dokumentiem, ir nosaukti ar abiem avotiem.

**Rīki:** get_schedule, list_deliveries, process_status, list_sources, read_source, search_sources, extract_candidates, set_stage_dates, plan_delivery, write_note, show_source, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
set_stage_dates un plan_delivery ir BPV rīki. Ja to nav tavā sarakstā, izpildi 1.–3. soli un datumu ierakstīšanu nodod BPV ar send_message (josla, sākums, beigas, avota lapa).

## Soļi

1. **Paskaties, kas jau ir.** get_schedule: stadiju sākums un beigas (null = nav uzstādīts), plānotie un nosūtītie nodevumi, TN un saskaņojumu termiņi. Joslas, ko lietotne nolasīja no BIP grafika, neaiztiec, ja dokumenti tām neiebilst. process_status dod procesa stadiju, ja režīms ir ieslēgts.

2. **Atrodi datumus dokumentos.** Pēc lomām: Iepirkums (nolikums, līgums, tehniskā specifikācija), PU, Grafiks, BIP / BIM prasības, Saskaņojumi. Ar search_sources meklē «termiņš», «nodošana», «līdz», «no līguma», bet katru datumu pārbaudi lapā ar read_source. Pieraksti: stadija vai nodevums, datums, dokuments (nosaukums), lapa, burtisks citāts. extract_candidates dod līgumā ietvertās stadijas (profile.stagesInContract).

3. **Sagatavo joslas.** Stadijas ir Koncept, Skice, Tehniskais, Detalizācijas, Būvniecība, As-Built. Nodevums nosaka joslu: SKICE un MBP ir Skice; BP ir Tehniskais un Detalizācijas; DT ir Detalizācijas; PR ir Tehniskais.
   - Joslai vajag gan sākumu, gan beigas. Dokumentā rakstīts datums ir derīgs; «90 dienas no līguma» tikai tad, ja zināms līguma datums (aprēķinu parādi).
   - Viens BP termiņš, ko nevar sadalīt starp Tehniskais un Detalizācijas, un termiņš bez sākuma ir jautājums lietotājam (write_note, type «question»: A, B, ieteikums), nevis pieņēmums.

4. **Ieraksti.** set_stage_dates ar stage, start un end (GGGG-MM-DD) tām joslām, kam abi datumi ir dokumentā vai aprēķināti no dokumenta; pasaki, kuru dokumentu ņēmi. Viena nodevuma termiņam bez joslas: plan_delivery ar kind (SKICE, MBP, BP, PR, DT, STARP) un date. Esošu nodevumu pārvieto ar deliveryId (id no get_schedule). Citu avotu datumu, kas atšķiras no jau uzstādītā, nepārraksti, bet atzīmē 5. solī.

5. **Atzīmē, kas nesaskan.** get_schedule vēlreiz un pārbaudi:
   - joslas ir pretēji secībai (Skice sākas pēc Tehniskais beigām) vai pārklājas bez dokumenta pamatojuma;
   - nodevuma plānotais datums ārpus savas joslas;
   - TN vai saskaņojuma termiņš (clocks) beidzas pēc stadijas sākuma, kurai tas vajadzīgs, vai ir «kavē»;
   - datums pagātnē nodevumam, kas nav nosūtīts (list_deliveries, sent);
   - divi dokumenti nosauc dažādus datumus vienam notikumam.
   Katrai neatbilstībai viens write_note ar type «question»: abi datumi ar dokumentiem un lapām, varianti, ieteikums.

6. **Parādi.** open_panel «grafiks». Atbildē: tabula stadija vai nodevums, sākums, beigas, avots un lapa; kas ierakstīts un kas nē, un kāpēc; neatbilstības ar jautājumiem.

## Gatavs, kad

- Katra josla un katrs nodevuma termiņš, ko dokumenti nosaka, ir Grafikā ar avotu.
- Katra neatbilstība ir nosaukta ar abiem avotiem; neviens datums nav uzminēts.

## Nedari

- Neizdomā datumus un neaprēķini no nenoteikta teksta («savlaicīgi», «pēc saskaņošanas»).
- Nemaini TN un saskaņojumu termiņus (/tn-start) un neatzīmē nodevumus kā nosūtītus.
- Nepārraksti lietotāja uzstādītus datumus bez jautājuma.

**Tālāk:** /tn-start, ja TN termiņi vēl nav; /inputs-check.
