---
name: rooms-check
description: Telpas pret Revit telpām: trūkstošās, liekās, platību un nosaukumu atšķirības
kind: app
---

# /rooms-check: Telpu inventarizācijas salīdzināšana ar Revit modeli

**Kad lietot:** kad Telpas panelī ir pārbaudīta inventarizācija un Revit modelī ir telpas; pēc katras modelēšanas partijas; pirms nodevuma.

**Rezultāts lietotājam:** katra atšķirība ir nosaukta ar telpas numuru, abām vērtībām un vietu, kur to redzēt (dokumenta lapa vai telpa Revit), un ierakstīta Atradumos.

**Rīki:** app_read (izsaukumi rooms.compare, revit.rooms), app_change (revit.select, findings.runAll), list_rooms, revit_read_parameters, show_source, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja rīka nav tavā sarakstā, ielādē tā grupu ar load_tools (revit_read, viewer). Ja neviens Revit rīks nav pieejams, izpildi 1. soli un pasaki, ka salīdzinājumam vajag Revit.

## Soļi

1. **Salīdzini.** app_read ar call «rooms.compare» (projekta numuru lietotne pieliek pati). Stāvoklis nosaka tālāko:
   - «nav inventarizācijas»: telpu tabulas nav; beidz un nosauc /rooms-start;
   - «nav savienojuma»: Revit neatbild; pasaki, kāpēc (message), un beidz. Neizdomā modeļa telpas;
   - «ok»: ir inventarizācijas telpu skaits, modeļa telpu skaits, sakritušo skaits un atšķirību saraksts.

2. **Pārbaudi inventarizāciju, pirms vaino modeli.** list_rooms: ja tabulai stāvoklis «skenēts», atšķirības var būt nolasīšanas kļūdas. Tad iesaki /rooms-start un salīdzini vēlreiz.

3. **Sakārto atšķirības pēc veida** (lietotne tās dala šādi):
   (rooms.compare dod kodu kind: missing-in-model, missing-in-inventory, area, name, floor, duplicate un latvisku message; vārdi zemāk ir Telpas paneļa nosaukumi tiem pašiem kodiem)
   - «nav modelī» un «nav inventarizācijā»: telpa ir tikai vienā pusē;
   - «platība»: starpība pārsniedz pielaidi (līdz 5 m² ±0,2 m²; parastai telpai lielākais no 0,2 m² un 1 %; zālei, vestibilam, noliktavai un telpai no 50 m² 1,5 %);
   - «nosaukums» (ir brīdinājums, nevis kļūda) un «stāvs»;
   - «dubults Nr.»: viens numurs atkārtojas inventarizācijā vai modelī.
   Modeļa platība ir m²; Revit rīki export_room_data un create_room to dod kvadrātpēdās, tāpēc salīdzināšanai lieto tikai app_read «revit.rooms» (laukā areaM2).

4. **Katrai «nav modelī» telpai noskaidro iemeslu.** revit.rooms neuzrāda neizvietotas un neaizvērtas telpas, tāpēc tāda telpa te izskatās kā trūkstoša. Izsauc revit_read_parameters ar category «Rooms» un vienu jebkuru parametru, piem. [«Name»] (id, number, level, placed un areaM2 rindās ir tik un tā): rindas ar placed = false vai areaM2 = 0 ir telpas, kurām trūkst norobežojuma. Tās nosauc atsevišķi no tām, kuru modelī tiešām nav.

5. **Parādi katru atšķirību.**
   - Inventarizācijas puse: show_source ar sourceId, page no list_rooms rindas un quote ar telpas numuru un nosaukumu tieši kā lapā.
   - Modeļa puse: app_change ar call «revit.select» un telpu id sarakstu (modeļa id no atšķirības), lai telpas iezīmējas Revit. Ja app_change tev nav (AR to nesaņem), uzskaiti telpu numurus un Revit id atbildē.
   - Visas atšķirības uz reizi: app_change ar call «findings.runAll» palaiž visas pārbaudes, arī telpu pārbaudi; tās parādās Atradumos kā kļūdas un brīdinājumi. Ja app_change nav, lieto run_check; ja arī tā nav, atšķirības paliek tikai tavā atbildē.

6. **Parādi.** open_panel «telpas» (cilne «Salīdzinājums ar modeli»). Atbildē: skaitļi no 1. soļa; atšķirības pa veidiem; lielākās platības starpības ar parakstu (+ ir modelī vairāk); telpas bez norobežojuma atsevišķi; kas vēl nav pārbaudīts.

## Gatavs, kad

- Salīdzinājums ir izpildīts pret šodienas modeli un šodienas tabulu, nevis pārrakstīts no vecas atbildes.
- Katra atšķirība ir pateikta lietotājam ar numuru un abām vērtībām; neviena nav izlaista kā «sīkums».
- Atradumos ir ieraksti, un atbildē ir minēts, cik to ir.

## Nedari

- Nemaini ne inventarizāciju, ne Revit telpas: labošana ir /rooms-start vai /rooms-to-revit.
- Nevelc sienas, lai platība sakristu; atšķirību pasaki lietotājam.
- Nedzēs un neapstiprini atradumus.

**Tālāk:** /rooms-to-revit trūkstošajām telpām; /rooms-export tabulai ar kopsavilkumu.
