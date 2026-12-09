---
name: sheets-out
description: Revit lapas PDF formātā ar LBN 202 marku nosaukumos, sagatavotas nodevumam
kind: app
---

# /sheets-out: Revit lapas PDF nodevuma mapē

**Kad lietot:** kad nodevumam jāsagatavo rasējumu lapas no atvērtā Revit modeļa; kad lapas jāpārsauc pēc LBN 202-18 marku kārtības; kad pārbaudei vai BIS augšupielādei vajag lapu PDF komplektu.

**Rezultāts lietotājam:** nodevuma sagatavošanas mapē (staging) ir viena PDF datne katrai lapai ar nosaukumu «lapas numurs_nosaukums» bez diakritiskajām zīmēm; saraksts, kuras lapas modelī ir un kuru nav; nosaukumu plāns, kur vajag viņa lēmumu.

**Rīki:** list_deliveries, start_delivery, delivery_checklist, revit_list_views, stage_revit_sheets, rename_staged, run_check, read_skill, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja stage_revit_sheets nav tavā sarakstā (tas ir AR un BPV lomai), izpildi 1.–2. soli un izvadi nodod ar send_message.

## Soļi

1. **Nodevums.** list_deliveries: vai ir melnraksts (draft: true). Ja nav, piedāvā start_delivery: veids (SKICE, MBP, BP, DT vai STARP) un datums GGGG-MM-DD, abus ņemot no projekta posma un lietotāja teiktā; lietotājs tos apstiprina. Veidu un datumu neizdomā.

2. **Lapas modelī.** revit_list_views ar kind «sheet»: numurs un nosaukums katrai lapai. Pārbaudi numuru pret LBN 202-18 daļu marku sarakstu (read_skill bis-project-upload, path «references/lbn-202-18-markas.md»): numuram jāsākas ar marku, piem. AR-3, BK-12. Nosauc lapas, kuru numurs neatbilst nevienai markai; Revit lapu numurus tu nemaini.

3. **Eksports.** stage_revit_sheets: visas lapas vai tikai norādītie numuri (numbers). Jau nodotās datnes paliek, ja nav replace. Ja Revit rīks atsaka, pasaki iemeslu un neatkārto to pašu izsaukumu. Pēc eksporta lietotne pati atver Nodevumi paneli.

4. **Nosaukumu plāns.** rename_staged bez apply: plāns «vecais → jaunais», kuras datnēm vajag lietotāja lēmumu (status input), un nosaukumu sadursmes. Parādi to lietotājam.
   - Biroja kārtība (noklusējums): «lapas numurs_nosaukums», bez diakritikas.
   - Režīms «bis» tikai tad, ja lietotājs saka, ka komplekts ir BIS augšupielādei: NUMURS_MARKA_REVĪZIJA_LAPAS NOSAUKUMS. Revīziju (revision) dod lietotājs; neizdomā to un neliec «0» pēc noklusējuma. BIS kodifikāciju skaidro prasme bis-project-upload.

5. **Pārdēvē.** Pēc lietotāja apstiprinājuma rename_staged ar apply = true: pārdēvē tikai to, ko plāns var izlemt; pārējās datnes atstāj un nosauc. Lietotājs var pārdēvēšanu atcelt.

6. **Pārbaudi.** delivery_checklist (grupa «Lapas»: trūkst / gatavs) un run_check ar checkId «filenames». Atbildē: cik lapu modelī, cik eksportētas, kuru trūkst, kuru nosaukums neatbilst.

## Gatavs, kad

- Katra lapa, ko lietotājs prasīja, ir sagatavošanas mapē kā PDF ar pareizu nosaukumu, vai ir nosaukts, kāpēc nav.
- Nosaukumu plāns ir izpildīts vai ir saraksts ar lēmumiem, ko gaida lietotājs.
- Pārbaudes rezultāts (checklist, filenames) ir pateikts lietotājam.

## Nedari

- Nekopē uz 1.4_Nodevumi un nemarķē kā nosūtītu: tos dara tikai lietotājs ar klikšķi.
- Nepiesakies BIS un neaugšupielādē: to dara lietotājs (prasme bis-project-upload).
- Nemaini lapu numurus, nosaukumus un zīmogus Revit modelī; neparaksti kā atbildīgais būvspeciālists.
- Nepārraksti jau sagatavoto datni bez replace un lietotāja piekrišanas.

**Tālāk:** /ifc-out modelim; kopēšana uz 1.4 Nodevumi panelī.
