---
name: revit-setup
description: Atvērtā Revit modeļa pārbaude: BIP parametri, darba kopas, saites; tikai ziņojums
kind: app
---

# /revit-setup: Revit modeļa iestatījumu pārbaude

**Kad lietot:** pirms darba sākuma jaunā vai pārņemtā modelī; pirms modelēšanas partijas, ko darīs aģenti; kad nav skaidrs, vai modelis atbilst biroja kārtībai un projekta BIP.

**Rezultāts lietotājam:** tabula «ko pārbaudīju, ko atradu, ko vajadzētu»: katrai rindai vērtība modelī, vērtība no avota (biroja kārtība vai BIP) un secinājums «sakrīt», «neatbilst», «nav datu» vai «nav pārbaudīts». Modelī nekas nav mainīts.

**Rīki:** app_read (revit.status), list_revit_instances, revit_list_models, revit_list_worksets, revit_list_grids_levels, list_phases, revit_read_parameters, analyze_model_statistics, read_skill, list_requirements, list_sources, read_source, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Šī prasme tikai lasa: tai nevajag nevienu rakstīšanas rīku.

## Soļi

1. **Kāds modelis.** app_read «revit.status» un list_revit_instances: dokuments, Revit versija, vai tā ir projekta _WORK kopija. Ja Revit neatbild, beidz ar iemeslu. Ja atvērti vairāki modeļi, nosauc, kuru pārbaudi (revit_list_models).

2. **Biroja kārtība.** read_skill «revit-darbs». Ja atbilde ir «Prasme revit-darbs nav gatava (vietturi: N)» vai «nav atrasta» (šajā datorā tās nav), biroja vērtības (šablons, saimju bibliotēka, kopīgo parametru fails, bāzes punkts, failu nosaukumu kārtība, darba kopas, centrālā modeļa vieta) vēl nav aizpildītas: ieraksti tās rindas kā «nav datu» un pasaki lietotājam, ka prasme jāaizpilda Prasmes lapā. Neizdomā biroja vērtības un nelasi tās no cita projekta.

3. **BIP prasības.** list_requirements ar origin «bip»; ja tukšs, list_sources un read_source projekta BIP dokumentam. Izraksti, kas ir prasīts par parametriem, stadijām (LOD/LOIN), koordinātām un nosaukumiem, katru ar avotu un lappusi. Ja BIP nav, pasaki to; tad pārbaudāms paliek tikai tas, kas nav atkarīgs no tā.

4. **Pārbaudi modeli** (katrs lasījums ir viens izsaukums):
   - Darba kopas (worksets): revit_list_worksets. «workshared: false» nozīmē, ka tā nav koplietojama modeļa; salīdzini nosaukumus ar kārtības sarakstu, ja tas ir zināms.
   - Saites: revit_list_models rāda aktīvā modeļa saites; katrai pasaki nosaukumu un vai tā ir ielādēta.
   - Līmeņi, stadijas: revit_list_grids_levels, list_phases; salīdzini ar BIP vai ar AR modeli.
   - Projekta informācija: revit_read_parameters ar category «ProjectInformation» un parametriem, ko prasa BIP.
   - Obligātie parametri: revit_read_parameters pa kategorijām (piem. Walls, Doors, Rooms) ar BIP parametru nosaukumiem. «null» nozīmē, ka modelī tāda parametra nav; «» nozīmē, ka tas ir tukšs. Skaiti elementus katrai kategorijai; rādi tikai pirmos desmit ar id.
   - Bāzes punkts un koordinātas: revit_read_parameters ar category «ProjectBasePoint» un «SharedBasePoint» (mēģinājums; ja Revit atsaka, raksti «nav pārbaudīts»). Dziļāk skaties prasmi revit-shared-coordinates-z.
   - Elementu skaits pa kategorijām: analyze_model_statistics, ja jāparāda modeļa lielums.

5. **Ko ar rīkiem nevar pārbaudīt**, to nosauc «nav pārbaudīts»: vai modelis veidots no biroja šablona; mērvienības; brīdinājumu skaits; saimju izcelsme.

6. **Atbilde.** Tabula pēc rezultāta formāta; zem tās atsevišķi «nav datu» un «nav pārbaudīts» ar iemeslu. open_panel «prasibas», ja atbilde balstīta uz prasībām.

## Gatavs, kad

- Katrai biroja kārtības un BIP rindai ir secinājums ar avotu, vai «nav datu» / «nav pārbaudīts» ar iemeslu.
- Skaitļi (elementi, saites, darba kopas) ir no šodienas modeļa, nevis no atmiņas.
- Neviena izmaiņa modelī nav veikta.

## Nedari

- Nelabo, nesaglabā, nesinhronizē un neatver citu modeli; pat acīmredzamu kļūdu tikai nosauc.
- Nemaini biroja šablonu un neveido darba kopas vai parametrus.
- Neuzskati vietturi {{AIZPILDĪT}} par vērtību.

**Tālāk:** labojumu sarakstu lietotājs dod attiecīgajam modelētājam; koordinātu kļūdai prasme revit-shared-coordinates-z.
