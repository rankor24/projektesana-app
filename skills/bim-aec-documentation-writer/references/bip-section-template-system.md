# BIP Section Template System

Lietot šo failu, ja jāizstrādā, jāpapildina vai jāpārstrukturē `BIP`.

Mērķis:
- neveidot `BIP` no nulles katru reizi
- saglabāt VNĪ kodolu
- pieslēgt projekta specifiskos blokus tikai tad, ja tiem ir pamats datos

## Režīma izvēle

Pirms rakstīšanas izvēlēties vienu no 3 režīmiem:

### 1. Pirms kontrakta

Lietot, ja dokuments ir piedāvājuma, konkursa vai pirmslīguma stadijai.

Raksturīgi:
- vairāk metodikas
- vairāk plānotās pieejas
- mazāk konkrētu personu un platformu
- mazāk gala nodevumu specifikas

### 2. Pēc kontrakta

Lietot, ja komanda jau strādā projektā un jāfiksē konkrēta izpildes kārtība.

Raksturīgi:
- konkrētas lomas
- konkrēta VDV platforma
- konkrēti termiņi
- konkrēti nodevumi
- konkrēta kvalitātes un koordinācijas kārtība

### 3. Būvniecības posms / izpildmodelis

Lietot, ja dokuments aptver autoruzraudzību, būvniecības procesu, izmaiņas būvdarbu laikā, as-built vai nodošanu.

Raksturīgi:
- būvlaukuma informācijas aprite
- izmaiņu pārvaldība
- izpilddokumentācija
- izpildmodelis
- nodošanas process

## Kodola sadaļas

Šīs sadaļas ir pamata karkass gandrīz jebkuram `BIP`.

### K1. Ievads

Saturs:
- dokumenta mērķis
- projekta BIM pieejas īss raksturojums
- atsauce uz BIM prasībām, ja piemērojams

Vietturi:
- `[projekta nosaukums]`
- `[pasūtītājs]`
- `[BIM prasību dokumenta nosaukums]`

### K2. Projekta informācija

Saturs:
- projekta nosaukums
- adrese
- pasūtītājs
- projekta stadija
- īss projekta raksturojums

Vietturi:
- `[projekta stadija]`
- `[objekta adrese]`

### K3. Projekta dalībnieki un lomas

Saturs:
- BIM projekta vadītājs
- BIM koordinators
- VDV pārvaldnieks
- disciplīnu vadītāji
- BIM autori

Ja konkrētas personas nav zināmas:
- lietot amata nosaukumu
- nelikt izdomātus vārdus

### K4. BIM posmi un kontroles punkti

Saturs:
- projekta posmi
- kontroles punkti
- katrā punktā sagaidāmais rezultāts

Pirms kontrakta versijā:
- var palikt augstākā līmeņa apraksts

Pēc kontrakta versijā:
- dot konkrētākus termiņus, biežumus, nodevumus

### K5. Sadarbības process

Saturs:
- informācijas apmaiņa
- sapulču kārtība
- saziņas kanāli
- protokolu un komentāru aprite

### K6. Vienotā datu vide

Saturs:
- VDV platforma
- vides struktūra
- atbildīgie
- piekļuves kārtība
- publicēšanas loģika

Ja platforma nav zināma:
- rakstīt vietturi, nevis minēt `Trimble Connect` bez pamata

### K7. Koordinēšana un kvalitātes kontrole

Saturs:
- pārbaudes veidi
- sadursmju pārbaudes
- kvalitātes kontroles process
- atskaišu loģika

### K8. Programmnodrošinājums

Saturs:
- autorprogrammas
- apmaiņas formāti
- koordinēšanas rīki

### K9. Failu nosaukumu veidošana

Saturs:
- failu nosaukumu loģika
- statusi
- revīzijas
- zonu vai daļu kodi

### K10. Koordinātas un mērvienības

Saturs:
- koordinātu sistēma
- augstumu sistēma
- nulles punkts
- mērvienības
- precizitātes prasības

### K11. Pielikumi

Saturs:
- GIPP
- Uzdevuma informācijas piegādes plāni
- LOD matricas
- modeļu saraksti
- atbildības matricas

## Izvēles bloki

Lietot tikai tad, ja blokam ir pamats projekta datos vai prasībās.

### B1. BIM mērķi

Lietot, ja projektā skaidri formulēti BIM mērķi.

Tipiski:
- koordinācija
- apjomu iegūšana
- kvalitātes kontrole
- pārvaldības dati

### B2. BIM pielietojums

Lietot, ja jāapraksta konkrēti BIM izmantošanas scenāriji.

### B3. Saziņas matrica

Lietot, ja projektam jāfiksē, kas ar ko un kā sazinās.

### B4. Dokumentu struktūra

Lietot, ja projektam ir noteikta mapju, nodevumu vai dokumentu hierarhija.

### B5. Datu drošība un piekļuves tiesības

Lietot, ja tas nav pietiekami nosegts VDV sadaļā vai prasības ir pastiprinātas.

### B6. LOD/LOI prasības

Lietot, ja prasības ir detalizētas vai piesaistītas pielikumam.

Saglabāt formu:
- `LOD (Level of Detail)`
- `LOI (Level of Information)`

### B7. Modeļu dalīšana

Lietot, ja jāapraksta dalījums pa korpusiem, zonām, disciplīnām, failiem vai ēkām.

### B8. Līmeņu un objektu piesaiste

Lietot, ja projektā svarīga vienota stāvu, līmeņu un elementu piesaistes loģika.

### B9. Modelēšanas principi

Lietot, ja jāfiksē, kā modelēt elementus praktiskā līmenī.

Tipiski:
- 1:1 mērogs
- milimetri
- korekti IFC tipi
- modelēšana pēc izbūves loģikas

### B10. Sadursmju pielaides

Lietot, ja projektā vajag konkrētu pieļaujamo sadursmju sarakstu.

### B11. Klasifikācija

Lietot, ja jāfiksē klasifikācijas sistēma, piemēram `Uniclass`.

### B12. Phasing pārbūvei

Lietot pārbūves, nojaukšanas un jaunbūves kombinētajos projektos.

Tipiski statusi:
- esošais
- nojaukšana
- jaunbūve / pārbūve

### B13. Būvniecības posma informācijas aprite

Lietot, ja `BIP` aptver būvdarbus.

### B14. Izmaiņu veikšana būvdarbu laikā

Lietot, ja jāapraksta, kā tiek pārvaldītas izmaiņas pēc projektēšanas.

### B15. Izpildmodelis

Lietot, ja jāapraksta as-built vai izpildmodeļa saturs, atbildība un nodošana.

### B16. Nodošanas process

Lietot, ja jāfiksē gala nodevumu, publicēšanas vai release kārtība.

## Montāžas loģika

## Pirms kontrakta minimālā konfigurācija

Ieteicamā secība:
1. `K1` Ievads
2. `K2` Projekta informācija
3. `K3` Projekta dalībnieki un lomas
4. `K5` Sadarbības process
5. `K7` Koordinēšana un kvalitātes kontrole
6. `K8` Programmnodrošinājums
7. `K11` Pielikumi

Parasti pieslēgt:
- `B1`
- `B2`
- `B6`

## Pēc kontrakta minimālā konfigurācija

Ieteicamā secība:
1. `K1`
2. `K2`
3. `K3`
4. `K4`
5. `K5`
6. `K6`
7. `K7`
8. `K8`
9. `K9`
10. `K10`
11. `K11`

Bieži pieslēgt:
- `B3`
- `B4`
- `B5`
- `B6`
- `B7`
- `B8`
- `B9`
- `B10`
- `B11`

## Būvniecības posma minimālā konfigurācija

Ieteicamā secība:
1. `K1`
2. `K2`
3. `K3`
4. `K5`
5. `K6`
6. `K7`
7. `K9`
8. `K10`
9. `K11`

Papildus pieslēgt:
- `B13`
- `B14`
- `B15`
- `B16`

## Vietturu noteikumi

Ja informācija nav atrasta, lietot skaidrus vietturus:
- `[projekta nosaukums]`
- `[objekta adrese]`
- `[pasūtītājs]`
- `[VDV platforma]`
- `[koordinātu sistēma]`
- `[atbildīgā persona / loma]`
- `[pielikuma numurs vai nosaukums]`

Neizmantot:
- izdomātus personvārdus
- izdomātus termiņus
- izdomātas platformas
- izdomātas koordinātu sistēmas

## Redakcionālie noteikumi

Sadaļas veidot:
- īsas
- skaidras
- bez atkārtošanās
- ar normatīvu loģiku

Ja etalonos ir vairākas labas versijas:
- priekšroku dot jaunākam un tīrākam dokumentam
- nepārnest projekta specifiku uz citu projektu bez pamata
