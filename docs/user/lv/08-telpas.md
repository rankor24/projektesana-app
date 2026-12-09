# Telpas

## Kam tā domāta

Telpu programma pret modeli: inventarizācijas lietas telpu tabulas, to salīdzinājums ar Revit modeļa telpām un inventarizācijas platības ierakstīšana Revit. Lapai ir divi skati: saraksts (cilnes Inventarizācija un Salīdzinājums ar modeli) un plašāks skats *Atvērt kā lapu* (Telpas (lapa)).

## Ko tu dari šeit

**Inventarizācija**
1. Telpu tabulas tiek nolasītas no īpašuma dokumentiem. Katram stāvam rindu summa tiek salīdzināta ar dokumenta kopsummu: ✓ vai “summa ≠ dokumentā”.
2. Meklē pēc numura vai nosaukuma, filtrē pēc stāva, lapas un platības, kārto ar klikšķi uz kolonnas virsraksta. Rindas klikšķis atver dokumenta lappusi priekšskatījumā.
3. Nepareizas telpas atzīmē (Shift ņem rindu virkni) un spied *Dzēst atlasītās*. Dzēstās telpas neatgriežas, kad dokumentu nolasa vēlreiz; atgriež tikai *Atjaunot no dokumenta*. Ja dokuments nav telpu tabula, spied *Noņemt dokumentu*.
4. *Eksportēt Excel* saglabā tabulu. Ja tabula nolasīta no skenēta dokumenta, spied *Lūgt aģentam pārbaudīt un salabot*.

**Salīdzinājums ar modeli** (vajag atvērtu Revit modeli)
1. *Salīdzināt vēlreiz* parāda atšķirības: nav modelī, nav inventarizācijā, platība, nosaukums, stāvs, dubults Nr. Kolonnas: Nr., Atšķirība, Starpība, Inventarizācija, Modelis; ir meklēšana un filtrs pēc atšķirības veida.
2. *Revit* atzīmē telpu modelī; *→ aģentam* nodod to Fokusam; *Ierakstīt atradumos* palaiž pārbaudes, lai atšķirības nonāk Prasību atradumos.
3. *INV Area modelī*: *Sagatavot partiju* parāda, kurām telpām kāda platība tiks ierakstīta Revit telpas parametrā “INV Area”, un tikai tad *Ierakstīt N telpas*. Telpas bez šī parametra tiek nosauktas.

**Telpas (lapa)**
Augšā stāvu joslas ar kontroli. Plāns rāda telpas kā flīzes pēc platības; sarkana flīze ir neatbilstība modelim, dzeltena nosaukuma vai stāva atšķirība. Ir meklēšana, filtrs (Visas telpas, Ar atšķirībām, Bez atšķirībām) un kārtība. Ritenis tuvina pie kursora, velc vai spied vidējo pogu, lai pārbīdītu; *Viss plāns* atgriež skatu. Klikšķis uz flīzes atzīmē telpu Revit. Atšķirības un Inventarizācija ir labajā pusē, INV Area apakšā.

## Ko dara aģents

- Rīki: list_rooms, set_inventory_rooms, edit_inventory_room, delete_inventory_rooms, export_room_table.
- Prasmes: /rooms-start (tabula no inventarizācijas lietas), /rooms-check (salīdzinājums), /rooms-export (Excel), /rooms-to-revit (trūkstošo telpu izveide Revit darba kopijā, numurēšana, birkas, INV Area; INV Area ierakstīšanu apstiprini tu).

## Zini, ka

- Plāns nav stāva zīmējums: tas rāda platības, nevis telpu robežas.
- Revit telpa tiek izveidota tikai slēgtā nodalījumā; punkts ārpus tā tiek klusi izmests.
- Aģents nemaina telpas, ko esi izveidojis vai izlabojis pats.
