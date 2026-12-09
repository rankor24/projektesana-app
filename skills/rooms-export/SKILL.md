---
name: rooms-export
description: Telpu tabula un platību kopsavilkums Excel failā kā jauna versija esošajā sērijā
kind: app
---

# /rooms-export: telpu tabula un platību kopsavilkums Excelī

**Kad lietot:** kad jāiedod telpu tabula (inventarizācijas vai Revit modeļa) ar platību kopsummām pa stāviem; kad iepriekšējā faila vietā vajag jaunu versiju.

**Rezultāts lietotājam:** Excel fails ar telpu tabulu un kopsavilkumu, saglabāts lietotnes izvadu mapē kā nākamā versija tai pašai sērijai; atbildē ir ceļš, versijas numurs un kopsummu pārbaude.

**Rīki:** list_outputs, list_rooms, app_read (rooms.table, revit.rooms), export_room_table, app_change (rooms.exportXlsx), write_spreadsheet, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja export_room_table vai write_spreadsheet nav tavā sarakstā, ielādē grupu ar load_tools (revit_read, docs). Ja nav neviena no tiem, pasaki, ka eksportu lietotājs veic ar pogu «Eksportēt Excel» Telpas panelī.

## Soļi

1. **Sērija.** list_outputs ar query «telpas»: kādas telpu failu sērijas jau ir un kāda ir jaunākā versija. Eksportē tajā pašā sērijā, nevis sāc jaunu «v1». Sērijas atslēga ir faila nosaukums, tāpēc divi ceļi (3. solis) veido divas dažādas sērijas: turi to ceļu, ko lietotājs izmantoja iepriekš.

2. **Pārbaudi tabulu.** app_read «rooms.table»: katram dokumentam stāvoklis un kopsummu pārbaude (totals: dokumenta kopā pret rindu summu). Ja stāvoklis ir «skenēts» vai kopsumma nesakrīt, pasaki to pirms eksporta un iesaki /rooms-start; fails to neizlabos.

3. **Eksportē** (izvēlies vienu):
   - **Inventarizācijas tabula ar kopsavilkumu:** app_change «rooms.exportXlsx» ar vienu sourceId (no rooms.table). Fails ir divās lapās: «Telpas» (stāvs, numurs, nosaukums, platība, augstums, lapa) un «Summas» (dokumenta kopsumma pret rindu summu pa stāviem, ar jā/NĒ). Lietotne failu atver Excel uz lietotāja ekrāna.
   - **Visas inventarizācijas tabulas un piezīme:** export_room_table ar stage (ja zināms) un note (kāpēc šī versija). Viena lapa katram dokumentam, bez kopsavilkuma lapas; Excel netiek atvērts.
   - **Revit modeļa telpas:** app_read «revit.rooms»; write_spreadsheet ar lapu «Revit telpas» (stāvs, numurs, nosaukums, platība m², stadija; rindas sakārtotas pa līmeņiem) un lapu «Kopsavilkums», kur katra stāva summa ir formula, piem. =SUM(D2:D9). Nosaukumā bez datuma un versijas; ja ir atvērts nodevuma melnraksts, fails nonāk tā staging mapē. Rezultātā pārbaudi formulu vērtības un salīdzini ar rooms.compare kopsummām.

4. **Pārbaudi izvadi.** export_room_table rezultātā ir ceļš un versijas rinda (piem. «v3, iepriekšējā v2»); ja norādīts «tie paši baiti», jaunas versijas nav: dati nav mainījušies. «rooms.exportXlsx» dod tikai ceļu: versiju nolasi ar list_outputs.

5. **Parādi.** open_panel «telpas»; atbildē: kurš fails, versija, lapas, rindu skaits, kopsummas pa stāviem ar atzīmi, vai tās sakrīt ar dokumentu.

## Gatavs, kad

- Fails ir izvadu sērijā ar nākamās versijas numuru un ceļu atbildē.
- Kopsummu pārbaudes rezultāts ir pateikts, arī ja tas ir «nesakrīt».
- Nav izveidota otra paralēla sērija bez iemesla.

## Nedari

- Nelabo tabulu eksporta laikā: labojumi ir /rooms-start.
- Nenosūti failu pa e-pastu un nekopē uz 1.4_Nodevumi: nodevumā fails nonāk ar lietotāja klikšķi Nodevumi panelī.
- Nepārraksti iepriekšējo versiju un neraksti datumu vai v1/v2 faila nosaukumā.

**Tālāk:** /rooms-check, ja kopsummas nesakrīt ar modeli; fails nodevumam: Nodevumi panelī.
