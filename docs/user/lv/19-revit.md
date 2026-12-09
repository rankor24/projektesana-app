# Revit

## Kam tā domāta
Lietotne ar Revit runā tikai caur Revit MCP: neliels serveris, kas iet līdzi lietotnei, un spraudnis pašā Revit. Pa šo ceļu aģenti lasa modeli, veido tajā elementus, eksportē PDF un IFC. Cita ceļa uz Revit viņiem nav.

## Ko tu dari šeit
1. **Iestatījumi → Lietotne → Komponentes**: rindā *Revit MCP* redzams stāvoklis (*savienots* vai *nav konfigurēts*), atvērtais dokuments un Revit versija; ja Revit logu ir vairāki, saraksts ar pid. Blokā **Revit spraudnis** katram gadam (2024, 2025, 2026) ir *ielikts* vai *nav ielikts* un poga **ielikt** / **atjaunot**. Aizver Revit pirms ielikšanas un palaid to no jauna pēc tam; esošā spraudņa mape vispirms tiek nokopēta rezervē.
2. **Versijas → Revit**: **Darba kopija** saglabā atvērto modeli kā `<nosaukums>_WORK.rvt` projekta datu mapē; **IFC eksports**; **Fiksēt revīziju**; **Nolasīt skatus** un **PDF**. Sarakstā *Revit faili projekta mapē* atvērtais fails ir atzīmēts (*atvērts Revit*), **Atvērt** to atver Revit.
3. **Iestatījumi → Projekts → Ceļi un standarts**: **Cits index.js** un **Cits node.exe** vajag tikai, ja Revit MCP nav standarta vietā. **Revit logus atbild ekrāna palīgs**: ieslēgta ir pēc noklusējuma.
4. Ja aģentam jāstrādā tieši tavā atvērtajā modelī (nevis darba kopijā), kartīte prasa atļauju. Atļauja attiecas uz šo dokumentu šajā Revit sesijā; virs paneļiem parādās josla *Revit: atvērtais modelis … nesaglabā, nesinhronizē*, un ✕ to beidz.

## Ko dara aģents
- Lasa: `list_revit_instances`, `get_current_view_info`, `revit_list_models`, `revit_list_views`, `revit_read_parameters`, `revit_get_schedule` u.c.
- Modelē (tikai modelētāju aģenti): `operate_element`, `create_room`, `revit_create_sheet`, `revit_set_parameter`, `send_code_to_revit` u.c.; eksportē ar `revit_export_pdf`, `revit_export_ifc`, `revit_save_copy`. Katra partija prasa tavu klikšķi, ja nav ieslēgts Auto režīms.
- **Punktu mākoņi** (BD Point Cloud): `pointcloud_list` un lasīšanas rīki (`pointcloud_plane_fit`, `pointcloud_fit_wall`, `pointcloud_find_openings`, `pointcloud_fit_pipe`, `pointcloud_clash_check` u.c.); ar tavu klikšķi `pointcloud_link`, `pointcloud_align`, `pointcloud_deviation`, `pointcloud_clips`. Piesaista .rcp, .rcs, .bdpc. Mākoņa savietošana notiek divos soļos: vispirms tikai aprēķins, tad piemērošana.
- Prasmes: `revit-setup` (tikai pārbaude, modelī nekas nemainās), `revit-modeling`, `revit-drafting`, `revit-dimensioning`, `revit-door-height-point-cloud` u.c.

## Zini, ka
- **Oriģinālais modelis netiek aiztikts.** Aģents maina tikai projekta darba kopiju (`_WORK.rvt`) vai modeli, ko tu atļāvi. Viņš nekad nesaglabā, nesinhronizē un neaizver tavu modeli, un darba kopiju koplietojamam (workshared) modelim izveido tikai tu ar pogu **Darba kopija**.
- Spraudnis sāk klausīties pats; nekas Revit lentē nav jāspiež.
- **Uznirstošie logi.** Spraudnis un ekrāna palīgs atbild ar drošāko variantu: *Atcelt*, *Aizvērt* vai *Nē*. Revit kļūdas logā (*cannot be ignored*) spiež *Cancel* un izmaiņa nenotiek. Atverot darba kopiju ar trūkstošām saitēm, izvēlas *Ignore and continue opening*. Nekad nespiež *Dzēst*, *Pārrakstīt*, *Saglabāt* vai *Sinhronizēt*. Pieteikšanās, licences, avāriju un Revit brīdinājumu logus atstāj tev. Katra darbība ir čatā un failā `revit-dialogs.jsonl` datu mapē.
