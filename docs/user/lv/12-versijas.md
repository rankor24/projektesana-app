# Versijas

## Kam tā domāta
Lai redzētu, kas projektā mainījies starp diviem datumiem, un salīdzinātu divas faila versijas: PDF ar PDF, DWG ar DWG, IFC modeli ar IFC modeli. Lapa atrodas grupā Nodošana. Salīdzinājums atveras skatītājā galvenajā laukā, bet saraksti ir četros logos: **Izmaiņas**, **Modeļi**, **Lapu izmaiņas** un **Revit** (pēdējie trīs ir kā cilnes vienā logā apakšā).

## Ko tu dari šeit
1. **Izmaiņas.** Norādi datumus no un līdz (sākumā pēdējās 90 dienas). Sarakstā ir avoti, nodevumi, revīzijas un lietotnes pašas izvades. Filtrē ar pogām *avots*, *nodevums*, *revīzija*, *izvade*, *dati*. Klikšķis uz rindas atver salīdzinājumu; ja tas ir iespējams, izvēlies **Skats**: *blakus*, *pārklāt* vai *tikai izmaiņas*. Pogu **⇄ Salīdzināt divus failus…** izmanto jebkuriem diviem failiem (PDF, DWG, IFC, DOCX, XLSX).
2. **Modeļi.** Visi projekta IFC faili (izejas dati, daļas, nodevumi, uzmetumi, revīzijas) ar izcelsmi, izmēru un datumu; vecākie ir atzīmēti *arhīvs*. **3D** atver modeli. Atzīmē divus un spied **Pārklāt** vai **Blakus, kamera kopā**.
3. **Lapu izmaiņas.** Augšā: lapu pāri izvēlētajai izmaiņai (cik jaunu, noņemtu un pārvietotu tekstu, līniju, mainītu izmēru), poga **Tikai izmaiņas**. Zemāk: visi projekta PDF un DWG, pa rasējumiem. Katram rasējumam ir PDF un DWG versiju ķēde; atzīmē divas viena veida versijas un spied **Salīdzināt**, vai spied **PDF ⇄** / **DWG ⇄** pēdējām divām. Filtri: *visi*, *ar vairākām versijām*, *PDF ≠ DWG*. Stāvoklis: *sakrīt*, *versijas nesakrīt*, *DWG jaunāks*, *tikai PDF*, *tikai DWG*.
4. **Revit.** Rāda, vai Revit ir savienots un kurš modelis atvērts. Ja ir savienots: **Darba kopija**, **IFC eksports**, **Fiksēt revīziju**, **Nolasīt skatus** un izvēlētā skata **PDF**. Zemāk ir projekta mapes .rvt faili ar pogu **Atvērt** (atver Revit programmā); atvērtais ir atzīmēts *atvērts Revit*.

## Ko dara aģents
- `viewer_split` sadala skatītāju divās daļās; ar `compare: true` rāda, kas mainījies (PDF, DWG, DOCX).
- `list_outputs` parāda visas izvadītās versijas pa sērijām (lapu komplekti, IFC, tabulas, dokumenti).
- `revit_export_ifc`, `revit_export_pdf` un `revit_save_copy` veido IFC, PDF un darba kopiju; IFC eksports tiek ierakstīts kā nākamā versija.
- Aģents var arī nolasīt šīs lapas datus ar `app_read`.

## Zini, ka
- **Darba kopija** saglabā atvērto modeli kā `<nosaukums>_WORK.rvt` projekta datu mapē. Aģents Revit modeli maina tikai šajā kopijā, nekad biroja oriģinālā.
- Pārbaude *PDF = DWG* salīdzina versiju nosaukumā un saglabāšanas laiku, nevis rasējuma saturu. «DWG jaunāks» nozīmē, ka DWG saglabāts vairāk nekā stundu pēc PDF.
- Revit rezerves kopijas (`.0001.rvt`) sarakstā netiek rādītas, tikai saskaitītas.
- Ja Revit atvērtais fails ir tikai vārda ziņā tāds pats (vietējā kopija), lapa to norāda kā «sakrīt tikai nosaukums». Fails no citas mapes ir atzīmēts «nav no šī projekta mapes».
- Bez atvērta projekta visi logi ir tukši.
