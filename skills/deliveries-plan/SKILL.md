---
name: deliveries-plan
description: Nodevumu plāns: plānotie nodevumi pa stadijām ar veidu un datumu no BIP un grafika
kind: app
---

# /deliveries-plan: Nodevumu plāns pa stadijām

**Kad lietot:** projekta sākumā, kad Nodevumu panelī nav plānotu nodevumu vai tiem nav datuma; kad ienācis jauns BIP vai grafiks; kad lietotājs ir pateicis jaunu termiņu.

**Rezultāts lietotājam:** Nodevumu panelī katram plānotajam nodevumam ir veids (SKICE, MBP, BP, PR, DT, STARP) un datums, un katram datumam ir norādīts avots vai lietotāja vārds.

**Rīki:** get_schedule, list_deliveries, list_sources, search_sources, read_source, process_status, plan_delivery, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja plan_delivery nav tavā rīku sarakstā, ieraksti ar app_change: call «deliveries.addPlanned» (veids, datums) vai «deliveries.setPlanned» (nodevuma id, datums). Ja arī app_change nav, izpildi 1.–3. soli un ierakstu nodod BPV ar send_message.

## Soļi

1. **Nolasi, kas jau ir.** get_schedule dod stadiju sākumu un beigas, nodevumus ar veidu, stadiju, plannedDate un plannedFrom, kā arī termiņu pulksteņus. plannedFrom «bip» nozīmē, ka lietotne datumu pati nolasīja no BIP vai grafika; «user» un «agent» ir ierakstīti ar roku. list_deliveries parāda, kuri nodevumi jau iesniegti vai sākti (draft). process_status pasaka stadiju; ja atbilde ir «Procesa režīms nav ieslēgts», tas netraucē.

2. **Atrodi datumus dokumentos.** list_sources ar role «Grafiks» un «BIP / BIM prasības»; ar search_sources meklē «skiču projekts», «MBP», «būvprojekts», «tehniskais projekts», «starpnodevums»; ar read_source izlasi tabulas rindu. Katram datumam pieraksti dokumentu, lappusi un burtisku citātu.

3. **Salīdzini.**
   - Vai katrs veids, ko dokuments nosauc, ir plānā? Trūkstošos pievieno.
   - Vai plānotais datums sakrīt ar dokumentu? Nesakritību parādi lietotājam; ar «user» atzīmētu datumu nepārraksti bez viņa vārda.
   - Vai secība ir loģiska: SKICE, MBP, BP, DT; STARP drīkst būt starp tiem?
   - Vai nesakrīt ar stadijas datumiem, ko rāda get_schedule? To tikai nosauc, stadiju datumus nemaini.

4. **Ieraksti.**
   - Datums ir dokumentā: plan_delivery ar kind un date (GGGG-MM-DD) jaunam nodevumam vai ar deliveryId un date esošam. Viens veids ar vienu datumu ir viens ieraksts; tas pats vēlreiz to aizstāj.
   - Datuma nav nevienā dokumentā: neuzmini. Ieraksti jautājumu ar write_note type «question» un piemēru («BP 2027-03-15?») un nosauc to atbildē.
   - Datuma dzēšana (date null) tikai pēc lietotāja vārda.

5. **Parādi.** get_schedule vēlreiz, tad open_panel «nodevumi». Atbildē: tabula «veids, datums, stadija, avots (dokuments, lpp.)», kas pievienots, kas labots un kāpēc, kas palika bez datuma.

## Gatavs, kad

- Katrs veids, ko BIP vai grafiks nosauc, ir plānā.
- Katram datumam ir avots vai lietotāja vārds; neviens nav uzminēts.
- Secības un stadiju datumu nesakritības ir pateiktas lietotājam.

## Nedari

- Nesāc nodevumu (start_delivery) un nesūti to: Nodevumu panelī pogu «Nodot šo» spiež lietotājs.
- Nemaini stadiju datumus (set_stage_dates) un termiņu pulksteņus (set_clock), ja lietotājs to nav lūdzis.
- Neizdomā veidus un datumus, kuru dokumentos nav.

**Tālāk:** poga «Nodot šo» Nodevumu panelī sāk sagatavošanu; /handover-check pirms nodošanas; /status nedēļas pārskatam.
