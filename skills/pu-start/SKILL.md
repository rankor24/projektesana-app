---
name: pu-start
description: Prasību panelis no projektēšanas uzdevuma: katra prasība ar lapu un citātu
kind: app
---

# /pu-start: prasības no projektēšanas uzdevuma

**Kad lietot:** projekta sākumā, kad Prasību panelī nav PU prasību vai tajās ir nepilnības; kad ienākusi jauna PU versija.

**Rezultāts lietotājam:** Prasību panelī ir katra PU prasība ar lapu un burtisku citātu no dokumenta, ar stadiju, daļu un nodevumu, ja PU to norāda. Lietotājs tās apstiprina vai noraida.

**Rīki:** list_sources, set_source_role, read_source, view_page, extract_candidates, list_requirements, add_requirement, show_source, open_panel, app_change, app_confirm.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja set_source_role vai app_change nav tavā rīku sarakstā, 1. un 2. soli izpildi tikai lasot un lomas maiņu vai atjaunošanu nodod BPV ar send_message.

## Soļi

1. **Atrodi PU.** list_sources ar role «PU». Vairākas versijas: ņem jaunāko (supersededBy norāda jaunāko). Ja PU ir citā lomā (piem., pielikums pie iepirkuma vai «Info no pasūtītāja»), pārliec to uz «PU» ar set_source_role. Ja PU nav, pasaki, ka tas jāieliek mapē 1.1.4, un beidz.

2. **Paskaties, ko kods jau nolasīja.** app_change requirements.refresh (no PU numurētajām rindām kods pats taisa priekšlikumus), tad list_requirements ar origin «pu». Katrai rindai ir lapa un citāts. Kods nolasa rindas ar numuru; tabulas, apakšpunktus bez numura un prasības teikuma vidū neredz.

3. **Izlasi PU pilnībā.** read_source pa lapām (skenētai lapai view_page). Katram teikumam, kas uzliek pienākumu («jāizstrādā», «jānodrošina», «jāparedz», «nav pieļaujams», skaitliska robeža), pārbaudi, vai tam jau ir rinda (tā pati lapa un tas pats citāts). Ja nav:
   - add_requirement ar origin «pu», text (prasība vienā teikumā, tuvu dokumenta vārdiem), sourceId, page un quote burtiski no šīs lapas. Lietotne citātu pārbauda; atteiktu citātu labo, neatkārto.
   - stages tikai tad, ja PU norāda stadiju (Skice, Tehniskais, Detalizācijas…), sections tikai ar PU nosauktām daļām, deliveries ar nodevuma veidu (MBP, BP).
   - BIM prasības (LOD, IFC, BIP) arī ir PU prasības, ja tās ir PU tekstā.

4. **Labo kļūdainās rindas.** Ja koda rinda ir virsraksts, saplūdusi ar blakus rindu vai citāts neatbilst tekstam, ieraksti pareizo rindu ar add_requirement un lietotājam piedāvā kļūdaino noraidīt: app_confirm requirements.decide ar prasības id un «rejected». Pats neizlem.

5. **Parādi.** show_source dažām rindām ar lapu un citātu, open_panel «prasibas». Atbildē: PU nosaukums (nevis id), cik rindu kods nolasīja, cik pievienoji, cik labojumu piedāvāji, kas PU palika neskaidrs (ar lapu) un kuras prasības runā pretī citam dokumentam.

## Gatavs, kad

- Katram PU pienākumu teikumam ir viena rinda ar pareizu lapu un citātu.
- Dublikātu nav; neskaidrie un pretrunīgie gadījumi ir nosaukti lietotājam.

## Nedari

- Neapstiprini un nenoraidi prasības pats; statusu «izpildīta» vai «pamatota» nemaini.
- Neraksti prasību bez lapas un citāta, neparafrāzē skaitli; ja skaitli nevar droši izlasīt, pasaki lapu.
- Nepievieno likuma prasības: tās lietotne izveido pēc profila (/norms-start).

**Tālāk:** /tn-start, /inputs-check; /schedule-start, ja PU nosaka termiņus.
