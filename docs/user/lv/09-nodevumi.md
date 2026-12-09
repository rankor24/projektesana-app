# Nodevumi

## Kam tā domāta

Vieta, kur projektu nodod: sagatavo nodevuma failus pagaidu mapē, pārbauda tos, nokopē uz biroja mapi 1.4_Nodevumi un atzīmē kā nosūtītu. Zemāk ir iepriekšējie un plānotie nodevumi un TN un saskaņojumu termiņi.

## Ko tu dari šeit

1. Spied *Nodot projektu*, izvēlies veidu (MBP, BP, SKICE, DT, STARP) un datumu (tāds būs mapes YYMMDD). Rodas melnraksts ar kontrolsarakstu un pagaidu mapi; *Atvērt mapi* to parāda.
2. Kontrolsaraksts ir grupās Lapas, Modelis, Likums, Saskaņojumi; rindas statuss: gatavs, pamatots, pārbaudi, trūkst, neobligāts. Pie rindām ir pogas: *Salīdzināt ar Revit*, *Eksportēt lapas* (katra lapa savā PDF; *no jauna* aizstāj esošos), *Eksportēt IFC* (ar daļu, piem. AR), *Pievienot failu*, *Koordinācija*, *Prasības*, *→ aģentam*.
3. Sadaļā “Faili nodevumā” vari pievienot (+ fails) vai izņemt failu. *Pārdēvēt* piedāvā nosaukumus pēc biroja kārtas (LAPAS-NR_nosaukums) vai BIS (NUMURS_MARKA_REVĪZIJA_LAPAS); *Piemērot* pārdēvē tikai pagaidu mapē, un *Atsaukt pēdējo pārdēvēšanu* to atceļ.
4. Četri soļi: Gatavo, *Sagatavot (pārbaudīt)*, *Kopēt uz 1.4_Nodevumi…* (vispirms parāda precīzu mērķa mapi un failu skaitu, tad *Kopēt*), *Atzīmēt kā nosūtītu*.
5. “Iepriekšējie un plānotie nodevumi”: atver rindu, lai redzētu failus un to markas pēc LBN 202-18; pie plānotā vari mainīt datumu vai spiest *Nodot šo*.
6. “Tehnisko noteikumu un saskaņojumu termiņi”: pievieno TN pieprasījumu vai saskaņojumu; termiņi ir darbdienās; *saņemts šodien* atzīmē saņemšanu, *pagarināts* pagarina termiņu līdz 20 darbdienām.

## Ko dara aģents

- Rīki: start_delivery, delivery_checklist, stage_revit_sheets, stage_ifc, stage_source_file, rename_staged, unstage_file, list_deliveries; izvadu vēsturei list_outputs un file_output.
- Prasmes: /deliveries-plan, /sheets-out, /ifc-out, /handover-check (secinājums NODOT vai NENODOT ar iemesliem).
- Kopēšanu uz 1.4_Nodevumi un atzīmi “nosūtīts” aģents pats nepabeidz: vienmēr vajag tavu apstiprinājumu, arī Auto režīmā.

## Zini, ka

- Mapes 1.4_Nodevumi aģentiem ir tikai lasāmas. Kopēšana neko nepārraksta: ja mērķa mape jau ir, kopēt nevar.
- Kopēt var tikai pēc pārbaudes; ja faili mainīti pēc tās, jāspiež *Sagatavot* vēlreiz.
- Nosūtīt nevar, kamēr ir atvērts atradums ar smagumu “error”.
- Katrs eksports (lapas, IFC, tabulas, BCF, atskaites) tiek saglabāts kā versija projekta datu mapē exports\<stadija>\<datums_laiks>\<komplekts>, viena PDF uz lapu. Versiju vēsture ir Versijās, un jauna versija rodas tikai tad, ja fails mainījies.
