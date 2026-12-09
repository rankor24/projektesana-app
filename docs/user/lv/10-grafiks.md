# Grafiks

## Kam tā domāta

Projekta datumi un tavi uzdevumi uz vienas laika ass: BIM stadijas, plānotie un nosūtītie nodevumi, TN un saskaņojumu termiņi, uzdevumi un rutīnas. Viss, izņemot uzdevumus un stadiju datumus, tiek lasīts no projekta datiem, tāpēc nevar atšķirties no Nodevumiem.

## Ko tu dari šeit

Cilnes: Grafiks, Mēnesis, Nedēļa, Uzdevumi, Rutīnas (aģenta darbi pēc grafika) un Asana (botam uzdotie un tavi uzdevumi). Pārslēgs augšā: tavs projekts vai *Visi projekti*.

**Grafiks (Ganta diagramma)**
1. Sešas BIM stadijas kā joslas; stadija, kurā projekts atrodas, ir apvilkta (“tagad”), stadija ārpus līguma ir blāva. Nodevumi uz joslas: ◇ plānots, ◆ nosūtīts, sarkans kavējas. TN un saskaņojumi ir plāni stabiņi (klikšķis atver Nodevumus); sarkana līnija ir šodien.
2. Velc tukšu vietu vai spied vidējo peles pogu, lai pārbīdītu skatu. Ctrl + ritenis (vai ritenis virs datumu joslas) tuvina pie kursora. Parastais ritenis ritina rindas, bet, ja ritināt nav ko, bīda uz sāniem; Shift + ritenis bīda uz sāniem.
3. Pogas: *Viss projekts*, *Gads*, *Ceturksnis*, *Mēnesis*, *Nedēļa*, tuvināt un tālināt, *Šodien*. Izvēlēto mērogu lapa atceras.
4. Klikšķis uz tukšas vietas uzdevumu rindā pievieno uzdevumu tajā dienā; klikšķis uz joslas to atver labošanai (Nosaukums, Datums, Līdz (ja ilgst), Prioritāte, Izpildītājs, Stāvoklis, Piezīmes, Kontrolsaraksts). Joslu velc, lai pārceltu, vai velc tās malu, lai mainītu sākumu vai beigas; datumi parādās pie kursora.
5. Stadijas joslu bez datiem spied, lai ievadītu Sākumu un Beigas; *Noņemt datumus* atgriež joslu pēc nodevumiem. Ķeksis “pabeigti” rāda arī pabeigtos uzdevumus.

**Mēnesis un Nedēļa**: ‹ › lapo, klikšķis uz dienas veido jaunu uzdevumu, klikšķis uz nodevuma vai termiņa atver tā lapu.

**Uzdevumi**: pievieno ar datumu, atķeksē pabeigtos. Aģenta piedāvātie uzdevumi gaida *Pieņemt* vai *Noraidīt*.

## Ko dara aģents

- Rīki: list_tasks, create_task (tikai piedāvā), update_task, get_schedule, set_stage_dates, plan_delivery, routine_list, routine_create, routine_change.
- Prasmes: /schedule-start (stadiju joslas no līguma, PU un iepirkuma datumiem) un /deliveries-plan.
- Aģents uzdevumu nevar ne pieņemt, ne pabeigt: to dari tu.

## Zini, ka

- Uzdevumi bez datuma nav uz laika ass; tos redzi cilnē Uzdevumi.
- Rutīnas darbojas tikai, kamēr lietotne ir atvērta; nokavētā rutīna startā tiek palaista vienreiz.
- Nodevumu datumi nāk no BIP grafika vai no tevis, bet līgumu mapi lietotne nelasa.
- Rīki set_stage_dates un plan_delivery ir tikai noteiktu lomu aģentiem.
