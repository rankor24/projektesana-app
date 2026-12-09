---
name: rooms-to-revit
description: Revit telpu izveide un numurēšana no Telpas paneļa, birkas un inventarizācijas platība
kind: app
---

# /rooms-to-revit: Revit telpas no inventarizācijas

**Kad lietot:** kad inventarizācija ir pārbaudīta (/rooms-start), modelī ir sienas, kas veido slēgtus nodalījumus, un trūkst telpu (/rooms-check rāda «nav modelī»).

**Rezultāts lietotājam:** darba kopijā ir telpas ar inventarizācijas numuriem un nosaukumiem pareizajā stāvā un stadijā, tās ir iezīmētas stāva plānā, un platību salīdzinājums ir parādīts.

**Rīki:** app_read (rooms.compare, revit.rooms, rooms.invAreaPlan), app_confirm (rooms.writeInvArea), list_phases, revit_list_grids_levels, revit_list_views, revit_open_view, create_room, tag_all_rooms, revit_draw_boundaries, delete_element, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja create_room nav tavā rīku sarakstā (tas ir AR lomai), izpildi 1.–2. soli un izveidi nodod AR aģentam ar send_message: telpu saraksts ar līmeni, stadiju un punktu avotu.

## Soļi

1. **Saraksts.** app_read «rooms.compare»: izveidojamās ir «nav modelī» telpas (kind: missing-in-model). Ja stāvoklis nav «ok», beidz (nav inventarizācijas: /rooms-start; nav Revit: pasaki). Telpas, kuras modelī ir, bet bez norobežojuma, neveido vēlreiz: tām trūkst sienu vai norobežojuma līniju.

2. **Līmenis un stadija.** revit_list_grids_levels dod līmeņu id; inventarizācijas stāvam piešķir līmeni un parādi to lietotājam. list_phases: telpas stadiju pēc izveides mainīt nevar (Revit noteikums 12), tāpēc rekonstrukcijā izvēlies stadiju (piem. esošā stāvokļa) tagad un nosauc to.

3. **Punkts katrai telpai.** create_room vajag punktu (x, y, z mm) iekšpus slēgta nodalījuma; punkts ārpus nodalījuma tiek klusi izmests. Punktu ņem no modeļa sienām un DWG, kā to apraksta prasme revit-inventory-plan (read_skill: sadaļas par telpu sēklām un telpu izveidi), nevis no dokumenta lapas. Ja nodalījuma nav, telpu neveido; saraksti tās un piedāvā robežlīnijas ar revit_draw_boundaries tikai tur, kur avots rāda robežu bez sienas.

4. **Apstiprinājums.** Parādi tabulu: stāvs, numurs, nosaukums, līmenis, stadija, punkta avots. Lietotājs tikai apstiprina vai labo. Neskaidru punktu neizdomā: tā telpa paliek sarakstā «nav izveidota».

5. **Izveide pa partijām.** Vispirms viena telpa kā mēģinājums, tad ne vairāk kā 5 telpas vienā create_room izsaukumā (data masīvs: name, number, location, levelId, phase). Pēc katras partijas app_read «revit.rooms» un pārbaudi: telpa ir sarakstā ar pareizu numuru, nosaukumu un līmeni, areaM2 > 0 (neaizvērta telpa revit.rooms sarakstā neparādās vispār). Create_room dod platību kvadrātpēdās un var mainīt numuru, lai tas paliktu unikāls (RequestedNumber ≠ Number): salīdzini ar prasīto. Trūkstošo, ar areaM2 = 0 vai pārsaukto telpu izlabo uzreiz (pati kļūdaini izveidoto drīksti dzēst ar delete_element) un tikai tad turpini.

6. **Birkas.** revit_list_views (kind «plan») un revit_open_view stāva plānam; tag_all_rooms ar roomIds tikai jaunajām telpām (tas darbojas aktīvajā skatā). Ja birkas neparādās, revit_get_view_settings: bieži Rooms vai RoomTags kategorija ir paslēpta.

7. **Inventarizācijas platība.** app_read «rooms.invAreaPlan» dod, kuras telpas un kādas platības ierakstīt Revit parametrā «INV Area» (tikai telpām, kuru numurs ir inventarizācijā); parādi lietotājam. Tad app_confirm «rooms.writeInvArea» ar šo sarakstu: tas gaida lietotāja klikšķi un raksta tikai darba kopijā. Ja app_confirm tev nav (AR to nesaņem), parādi sarakstu un ierakstīšanu nodod BPV ar send_message. Rezultātā «noParam» ir telpas bez šī parametra: pasaki, ka modelim parametrs jāpievieno, un pats to neveido.

8. **Salīdzini.** app_read «rooms.compare» vēlreiz un open_panel «telpas». Atbildē: kas izveidots (skaits pa stāviem), kas ne un kāpēc, atlikušās atšķirības pa veidiem.

## Gatavs, kad

- Katra apstiprinātā telpa ir modelī ar pareizo numuru, nosaukumu, līmeni un stadiju, un areaM2 > 0.
- Jaunās telpas ir iezīmētas stāva plānā, vai ir pateikts, kāpēc nav.
- Salīdzinājums ir atkārtots, un platības atšķirības ir nosauktas.

## Nedari

- Nemaini un nedzēs telpas, ko lietotājs izveidojis vai izlabojis, un nemaini sienas, lai platība sakristu.
- Nesaglabā un nesinhronizē modeli, ja lietotājs to nelūdz; neraksti oriģinālajā failā (tikai _WORK kopijā).
- Neveido telpas bez slēgta nodalījuma ar «piespiedu» robežlīnijām.

**Tālāk:** /rooms-check, ja palikušas atšķirības; /rooms-export tabulai.
