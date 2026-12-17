# Aģenti

## Kam tā domāta
Šeit tu redzi savu aģentu komandu, maini katra aģenta lomu un tiesības un nosaki, kā viņi sadarbojas. Komanda ir sadalīta nodaļās; vadošais aģents ir tavs galvenais sarunu biedrs, pārējie ir speciālisti.

## Ko tu dari šeit
Lapai ir četras cilnes.

1. **Aģenti.** Kreisajā pusē saraksts ar meklēšanu, labajā izvēlētā aģenta iestatījumi. Pogas **+ Jauns aģents** un **Importēt BD komandu…**. Iestatījumi ir sadalīti: **Loma** (teksts, ko aģents lasa par sevi; var ielasīt no .md faila), **Vispārīgi** (nosaukums, identifikators, kam paredzēts, nodaļa, markas, nodaļas vadītājs), **Modelis un rezerve** (pakalpojums, modelis, *Domāšana*, rezerves modelis, ja pamatam ir limits), **Rīki**, **Sazināšanās**, **Prasmes**, **MCP serveri** (šeit var pievienot arī lietotnē iekļauto Solibri serveri ar vienu pogu; Solibri jāstartē ar REST API) un **Pārbaude pirms nodošanas**. Saglabā ar **Saglabāt**; ja pamet cilni ar nesaglabātām izmaiņām, lietotne pajautā.
2. **Nodaļas.** Komanda pa nodaļām. Velc aģentu uz citu nodaļu, velc nodaļu augstāk vai zemāk, pievieno **+ nodaļa**, pārdēvē vai izņem tukšu nodaļu. Nodaļas vadītājs uzdod darbus savā nodaļā un uztur tās atmiņu; ja vadītāja nav, to dara BPV. Pogu **Importēt BD komandu…** izmanto, lai no mapes ielasītu 16 lomu failus un to prasmes; atskaite rāda, cik izveidots, atjaunots un izlaists.
3. **Karte.** Komandas karte: līnija ir ziņas starp diviem aģentiem šajā projektā, biezāka līnija ir vairāk ziņu. Klikšķis uz aģenta atver viņu.
4. **Noteikumi.** *Kopējie noteikumi*, ko saņem katrs speciālists pirms savas lomas; *Cik palīgi drīkst strādāt reizē* (1–6); un *Aģentu ierobežojumi*: ziņu skaits par vienu tematu, ķēdes dziļums, darbu skaits vienā kārtā, kārtas izmaksu robeža ($) un uzdevuma iterācijas.

## Ko dara aģents
`agent_create`, `agent_configure` un `agent_delete` ļauj aģentam (parasti BPV) veidot un labot citus aģentus. Katru šādu izmaiņu apstiprini tu, arī Auto režīmā. `list_skills` un `read_skill` parāda viņam prasmes. Savu lomu aģents papildina ar `edit_own_role`; tas redzams Atmiņā.

## Zini, ka
- **Līmenis** pie aģenta rīkiem ir *palaiž* vai *apstiprina lietotājs*. Lasīšanas rīki ir atļauti vienmēr, izņemot Revit rīkus: tie jāatzīmē katram aģentam atsevišķi.
- **Drīkst rakstīt** un **Pieņem no** ierobežo, kam aģents drīkst sūtīt ziņas. Pēc noklusējuma raksta visu projektēšanas nodaļu aģenti un BPV; ekspertīzes aģents (EKS) neraksta BPV, viņš ziņo tev.
- **Darba kopijas.** Aģents Revit modeli nekad nemaina oriģinālā. Katra loma, kas maina modeli, var uztaisīt savu darba kopiju (`<nosaukums>_WORK.rvt` projekta datu mapē) ar `revit_save_copy`; izmaiņas notiek tikai tajā, un biroja mapes netiek rakstītas.
- Aģents zina tikai *gatavās* prasmes. Melnraksta prasme tiek piešķirta, bet kļūst aktīva pēc tavas atzīmes «pārbaudīta» lapā Prasmes.
- Identifikatoru esošam aģentam nemaina: pie tā ir sarunas un lomas fails. Aģenta izņemšana sarunas atstāj.
