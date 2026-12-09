---
name: ifc-out
description: IFC eksports no Revit nodevuma mapē; elementi bez obligātajiem datiem atzīmēti skatītājā
kind: app
---

# /ifc-out: IFC modelis nodevumam un datu pārbaude

**Kad lietot:** kad nodevumam jāsagatavo IFC no atvērtā Revit modeļa; kad jāredz, kuriem elementiem trūkst BIP prasītie dati.

**Rezultāts lietotājam:** IFC datne ir nodevuma sagatavošanas mapē ar nosaukumu «BD kods_daļa_GGMMDD.ifc»; ir saraksts, kurām elementu grupām trūkst kādi parametri (ar skaitu un piemēru id); skatītājā tie ir izcelti vai nokrāsoti, ja IFC ir atvērts.

**Rīki:** list_requirements, read_skill, revit_read_parameters, list_deliveries, start_delivery, stage_ifc, delivery_checklist, open_panel, viewer_colour, viewer_isolate, viewer_select.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja stage_ifc nav tavā sarakstā (AR, BK un inženieru lomām tas ir), nodod eksportu tai lomai ar send_message.

## Soļi

1. **Kas jāiekļauj.** list_requirements ar origin «bip» (vai read_source BIP dokumentam): IFC versija, klases, īpašību kopas un obligātie parametri, katrs ar avotu. Ja BIP prasa IFC2x3, pasaki uzreiz: lietotnes rīks stage_ifc eksportē tikai IFC4, un šī atšķirība jāatrisina lietotājam.

2. **Pirms eksporta.** Izlasi prasmi revit-ifc-export-classes (modelī nedrīkst būt liekas IfcBuildingElementProxy klases) un ifc-property-set-txt (īpašību kopas fails un kartējums). Pārbaudi ar revit_read_parameters pa kategorijām (piem. Walls, Doors, Windows, Floors, Rooms) ar BIP parametru nosaukumiem: «null» = parametra modelī nav, «» = tukšs. Tukšos vai trūkstošos saskaiti pa kategorijām un parametriem, saglabā to elementu id. Vienā izsaukumā ir līdz 500 rindu (limit): pasaki, cik rindu pārbaudīts.

3. **Nodevums.** list_deliveries: vai ir melnraksts. Ja nav, piedāvā start_delivery (veids un datums, kā /sheets-out 1. solī); lietotājs apstiprina.

4. **Eksports.** stage_ifc (part no BIP vai lietotāja; bez replace). Otrs IFC tajā pašā nodevumā prasa replace, un to drīkst tikai ar lietotāja piekrišanu. Lietotne atver Nodevumi paneli. Pēc eksporta delivery_checklist grupa «Modelis».

5. **Atver skatītājā.** Aģentam nav rīka IFC atvēršanai skatītājā. open_panel «faili» (filtru panelis neņem) un pasaki lietotājam: augšā jāpārslēdz sakne uz «Nodevumu uzmetumi», jāatrod IFC datne (nosauc tās vārdu un mapi) un vienreiz jāuzklikšķina: Faili panelis IFC atver 3D skatītājā. Kamēr tas nav izdarīts, 6. soli neizpildi un tā arī pasaki.

6. **Iezīmē trūkstošos datus.**
   - Pēc eksporta izlasi «IfcGUID» tiem elementiem, kuriem trūkst dati (revit_read_parameters ar elementIds). Ja vērtības ir: viewer_isolate ar šo GlobalId sarakstu un ghost = true (pārējais pelēks) vai viewer_select.
   - Ja IfcGUID rindās nav vērtību (parametra nav vai tas tukšs; vai šajā modelī tas ir, nav pārbaudīts): viewer_colour ar property, kas ir BIP īpašība, piem. «Pset_WallCommon.FireRating»; rīks krāso pēc īpašības un rāda leģendu (tā teikts rīka aprakstā), bet kā tukša vērtība leģendā parādās, nav pārbaudīts: pasaki to.
   - Ja skatītājā IFC nav atvērts, atbildē dod tikai Revit id sarakstu.

7. **Atbilde.** IFC datnes nosaukums un vieta; BIP prasības ar avotu; tabula «kategorija, parametrs, trūkst, no»; ko skatītājā redz; kas nav pārbaudīts (IFC saturs pats netika nolasīts, tikai Revit parametri).

## Gatavs, kad

- IFC datne ir sagatavošanas mapē un delivery_checklist rāda, vai prasība «Modelis» ir izpildīta.
- Katrs trūkstošais parametrs ir nosaukts ar skaitu; nekas nav pieņemts bez nolasījuma.
- Ir pateikts, vai skatītājā atzīmes ir izdarītas vai kāpēc ne.

## Nedari

- Neraksti trūkstošās vērtības modelī (revit_set_parameter) bez lietotāja piekrišanas: vispirms saraksts.
- Nemaini IFC eksporta iestatījumus un īpašību kopas failu pats; ierosini labojumu.
- Nekopē uz 1.4_Nodevumi un nenosūti: tos dara lietotājs ar klikšķi.

**Tālāk:** pēc labojumiem modelī /ifc-out vēlreiz (ar replace, ja lietotājs piekrīt); /sheets-out lapām.
