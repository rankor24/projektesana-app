---
name: rooms-start
description: Telpas panelis no inventarizācijas lietas: atrod dokumentu, pārbauda nolasīto, labo skenēto
kind: app
---

# /rooms-start: Telpas panelis no inventarizācijas lietas

**Kad lietot:** projekta sākumā, kad Telpas panelis ir tukšs vai tajā ir rindas ar stāvokli «skenēts»; kad ienākusi jauna inventarizācijas lietas versija.

**Rezultāts lietotājam:** Telpas panelī ir visas dokumenta telpas, un katrā stāvā telpu platību summa sakrīt ar dokumenta kopsummu.

**Rīki:** list_sources, set_source_role, list_rooms, read_source, view_page, show_source, set_inventory_rooms, edit_inventory_room, delete_inventory_rooms, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja set_inventory_rooms vai edit_inventory_room nav tavā rīku sarakstā, izpildi 1.–3. soli un labošanu nodod AR aģentam ar send_message (uzraksti, kuras rindas un kāpēc).

## Soļi

1. **Atrodi dokumentu.** list_sources (bez lomas filtra) un atrodi inventarizācijas lietu: parasti lomā «Īpašuma dokumenti», bet tā var būt arī PU, «Iepirkums», «Info no pasūtītāja» vai «Cits» pielikumā. No visām šīm lomām lietotne telpu tabulu nolasa pati, tāpēc lomu nemaini; set_source_role vajag tikai tad, ja dokuments ir lomā, no kuras tabulu nelasa (piem., «Topogrāfija», «Arhīvs»). PU dokumentu, kam inventarizācija ir pielikumā, nepārliec: tad /pu-start to vairs neredzēs. Ja ir vairākas versijas, ņem jaunāko (supersededBy norāda jaunāko). Ja dokumenta nav vispār, pasaki lietotājam, ka tas jāieliek izejas datu mapē 1.1.2, un beidz.

2. **Nolasi, ko lietotne jau atrada.** list_rooms. Katrai tabulai skaties stāvokli:
   - «teksts»: kods nolasīja teksta slāni; parasti pareizi, pārbaudi pēc 3. soļa;
   - «skenēts»: nolasīts no skenējuma, bieži kļūdains; pārlasi visas tabulas lapas (4. solis);
   - «labots»: jau labots; nepārraksti bez iemesla;
   - tabulas nav: lietotne to neatpazina; lasi lapas pats (4. solis).

3. **Pārbaudi.** Ar read_source vai view_page atver dokumenta eksplikāciju un salīdzini:
   - telpu skaitu un platību summu katrā stāvā ar dokumenta «Kopā» rindu (pieļaujamā starpība 0,1 m² noapaļošanas dēļ);
   - trīs nejauši izvēlētas rindas ar lapu (numurs, nosaukums, platība, augstums);
   - vai vienā stāvā nav divu vienādu numuru;
   - vai kopsummu rindas nav ielīdušas kā telpas.

4. **Labo.**
   - Stāvoklis «skenēts», nav tabulas vai vairāk nekā trīs kļūdainas rindas: set_inventory_rooms ar VISĀM dokumenta telpām, nolasītām no lapām: stāvs, kā dokuments to raksta; numurs; nosaukums bez telpas tipa; platība m²; augstums m; lapa. Kopsummas neiekļauj.
   - Viena līdz trīs kļūdas: edit_inventory_room katrai rindai.
   - Liekas rindas (kopsummas, dubulti): delete_inventory_rooms; lietotājs apstiprina. Ja tev šī rīka nav (AR to nesaņem), nosauc rindas (id, numurs, stāvs) un dzēšanu nodod BPV ar send_message.
   - Ciparu, ko nevar droši izlasīt, neuzmini: ieraksti labāko nolasījumu, parādi lapu ar show_source un nosauc to atbildē.

5. **Parādi.** open_panel «telpas». Atbildē: dokumenta nosaukums (nevis id), telpu skaits un platību summa katrā stāvā pret dokumenta kopsummu, kas labots un kāpēc, kas palika neskaidrs (ar lapu).

## Gatavs, kad

- Telpas panelī ir visas dokumenta telpas, kopsummu rindu nav.
- Katrā stāvā summa sakrīt ar dokumenta kopsummu vai starpība ir nosaukta ar iemeslu.
- Katrs labojums un katrs neskaidrais cipars ir pateikts lietotājam.

## Nedari

- Neveido un nemaini telpas Revit modelī: tas ir /rooms-to-revit.
- Nemaini pašu dokumenta failu.
- Neizdomā telpas, kuru dokumentā nav, un neaizpildi trūkstošu augstumu.

**Tālāk:** /rooms-check, ja Revit modelī jau ir telpas; /rooms-to-revit, ja nav.
