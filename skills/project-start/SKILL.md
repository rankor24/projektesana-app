---
name: project-start
description: Ievaddokumenti pa lomām un projekta fakti ar lapu un citātu; lietotājs apstiprina
kind: app
---

# /project-start: ievaddokumenti pa lomām un projekta fakti

**Kad lietot:** projekta sākumā, kad Avoti panelī ir dokumenti ar nepareizu vai neapstiprinātu lomu vai Projekts panelī profila lauki ir tukši; kad ienākuši jauni ievaddokumenti.

**Rezultāts lietotājam:** katram ievaddokumentam ir pareiza loma, un Projekts panelī katrs fakts (adrese, kadastra apzīmējums, pasūtītājs, platība, stāvu skaits) stāv ar dokumenta lapu un burtisku citātu. Lietotājam jāapstiprina, nekas nav jāaizpilda.

**Rīki:** list_sources, read_source, view_page, extract_candidates, set_fact, get_profile, show_source, open_panel, set_source_role, app_read, app_confirm.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja set_source_role vai app_confirm nav tavā rīku sarakstā, lomu maiņu nodod BPV aģentam ar send_message (uzraksti, kuri dokumenti un uz kuru lomu) un izpildi 3.–5. soli.

## Soļi

1. **Paņem sarakstu.** list_sources un app_read projects.roleQuestions (mapes, kuru lomu lietotājs vēl nav apstiprinājis). Ja list_sources atbild «no data», projekts nav nolasīts: palūdz lietotājam spiest «Nolasīt vēlreiz» Avoti panelī, bet neizdomā dokumentus.

2. **Pārbaudi lomas.** Loma nāk no mapes, tātad ir minējums. Katram dokumentam ar read_source (lapa 1) izlasi sākumu un salīdzini ar lomu. Piemērs: kadastrālā lieta, kas iekļauta PU mapē, ir «Īpašuma dokumenti».
   - Atsevišķam dokumentam nepareizā lomā: set_source_role ar lomu no saraksta (PU, Iepirkums, Īpašuma dokumenti, Topogrāfija, Ģeoloģija, Tehniskie noteikumi, TAA, BIP / BIM prasības, Grafiks, Info no pasūtītāja, Būvatļauja / nosacījumi, Saskaņojumi, Ekspertīzes atzinums, Punktu mākonis, Cits).
   - Brīvas mapes lomu apstiprina lietotājs: app_confirm projects.confirmRole ar mapes atslēgu un ieteikto lomu.
   - Vecākās versijas (supersededBy) neaiztiec; ņem jaunāko.

3. **Nolasi, ko lietotne jau atrada.** Katram dokumentam ar lomu PU, Iepirkums, Īpašuma dokumenti, Topogrāfija, TAA vai Tehniskie noteikumi izsauc extract_candidates. Kods atrod tikai to, kas rakstīts parastā formulējumā, tāpēc katru kandidātu atrodi lapā ar read_source (skenētam ar view_page) un salīdzini vērtību ar tekstu.

4. **Piedāvā faktus.** set_fact katram pārbaudītajam faktam: atslēga, vērtība, sourceId, lapa un burtisks citāts no šīs lapas. Atslēgas: profile.address, profile.cadastralNo (zemes vienībai 11 cipari, būvei 14), profile.totalAreaM2 (tikai skaitlis, m²), profile.floorsAbove, profile.floorsBelow. Pasūtītājam un citām vērtībām ārpus profila saraksta ņem savu atslēgu (piem. contract.client) un obligāti label latviski («Pasūtītājs»). Būves veidu, grupu, procedūru un daļas atstāj /process-start.
   - Divi dokumenti runā pretī (adrese PU un kadastrā): piedāvā abas vērtības ar to avotiem un pasaki lietotājam; neizvēlies pats. Apstiprinot vienu, lietotne noraida pārējos priekšlikumus ar to pašu atslēgu.
   - Vērtību, ko nevar droši izlasīt, nepiedāvā: pasaki, kurā lapā tā ir.

5. **Parādi.** show_source katram faktam ar lapu un citātu, tad open_panel «projekts» un «avoti». Atbildē: dokumenta nosaukums (nevis id), loma, kas nomainīta un kāpēc; tabula fakts, vērtība, dokuments, lpp.; kas nav atrasts; kas ir pretrunā.

## Gatavs, kad

- Katram dokumentam loma sakrīt ar tā saturu vai atšķirība ir pateikta lietotājam.
- Katrs fakts ir piedāvāts ar lapu un citātu, kuru lietotne pārbaudīja.
- Pretrunas un neatrastās vērtības ir nosauktas atbildē.

## Nedari

- Neapstiprini faktus: to dara lietotājs panelī Projekts.
- Neraksti vērtību bez lapas un citāta; nemaini dokumentu failus un mapes.
- Nenosaki būves grupu un procedūru (/process-start) un neraksti prasības (/pu-start, /tn-start).

**Tālāk:** /process-start, tad /pu-start un /tn-start; /inputs-check, ja ievaddokumentu trūkst.
