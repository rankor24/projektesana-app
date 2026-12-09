# Asana

## Kam tā domāta
Katram kolēģim Asana ir savs bots «AI · Vārds». Uzdevumu, kas uzdots botam, izpilda aģents tā kolēģa datorā. Tavi paša Asana uzdevumi netiek aiztikti un nekad netiek palaisti paši.

## Ko tu dari šeit
1. **Iestatījumi → Asana → Pamācība** soli pa solim izved cauri: bota e-pasts (Gmail ar «+» adresi, AgentMail vai cits domēns, bet ne biroja @buvdizains.lv adrese), bota Asana konts, ielūgums kā viesim (Guest), atslēga.
2. **Iestatījumi → Asana → Savienojums → Aģenta bota konts**: ielīmē *Bota Personal Access Token* un spied **Pārbaudīt** (ja darbvietu ir vairākas, izvēlies *Darbvietu*), tad atķeksē **Izpildīt botam uzdotos uzdevumus šajā datorā**. Blokā *Mana Asana* ieraksti savu e-pastu un spied **Atrast**: bez tā bots nestrādā. Pēc izvēles pieslēdz savu Asana, lai redzētu *Mani uzdevumi*.
3. **Kad lietotne skatās Asana**: *Regulāri* (pēc noklusējuma katru stundu), *Fiksēti laiki* (piemēram, «darba dienās 8:30»), pogas **Pārbaudīt Asana tagad** un **Pauzēt** / **Turpināt**.
4. **Drošība un patstāvība**: *Asana darbi* ir *gaida manu apstiprinājumu (Gaida tevi)* vai *Auto*; *Bez klikšķa pieņem* (tikai tavus, saraksta kolēģu vai visus ar biroja e-pastu); *Darbu dienā* (sākumā 15).
5. **Projektu sasaiste**: Asana projekts ar BD kodu nosaukumā (piemēram, «BD427 …») tiek atrasts pats; citus piesaisti tabulā.
6. **Grafiks → Asana**: *Aģenta rinda* rāda katru uzdevumu ar stāvokli (*rindā*, *gaida atļauju*, *strādā*, *gaida uzdevēju*, *izpildīts*, *neizdevās*, *projekts nav piesaistīts*, *ignorēts*) un pogām **Atļaut**, **Ignorēt**, **Sākt no jauna**, **sarunā**. *Mani uzdevumi* ir tikai apskatei; **Uzdot aģentam** piešķir tavu uzdevumu botam.

**Kā kolēģis uzdod darbu:** Asana uzdevumā *Assignee* = «AI · Vārds»; virsraksta sākums izvēlas aģentu ([AR], [BK], [EKS] …), bez tā darbu sadala BPV. Beigās aģents ieraksta komentāru un atdod uzdevumu atpakaļ.

## Ko dara aģents
Katrs Asana uzdevums iet savā sarunā. Aģents lasa uzdevumu (`asana_get_task`, `asana_list_tasks`), raksta komentāru (`asana_post_comment`), pievieno gatavu failu (`asana_attach_file`) un, ja kaut kas nav skaidrs, jautā uzdevēja komentārā (`asana_ask_human`): atbilde Asana turpina to pašu sarunu.

## Zini, ka
- Lietotne skatās Asana tikai, kamēr tā ir atvērta; uzdevumus, kas doti, kamēr dators bija izslēgts, paņem 15 sekundes pēc palaišanas. Vienlaikus darbojas viens Asana darbs.
- Bota atslēga nedrīkst būt tava personīgā: lietotne to atpazīst un atsaka.
- Cita cilvēka uzdevums, ko noteikums neatļauj, gaida tavu **Atļaut**.
- Arī ar *Auto* aģents neraksta biroja mapēs, nemaina Revit modeli, kas nav darba kopija, nekopē uz 1.4_Nodevumi, nemaina aģentus. Tie gaida tevi, un uzdevumā to ieraksta.
- Ievadītā atslēga vairs netiek rādīta.
