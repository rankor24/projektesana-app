---
name: bim-aec-documentation-writer
description: Rakstīt, papildināt, pārstrādāt un analizēt BIM/AEC dokumentāciju latviešu valodā, īpaši BIP, PIP, BIM prasību atbildes, nodevumu pielikumus un citus tehniskos `.docx` dokumentus. Lietot, kad darbs jābalsta uz reāliem projekta failiem, VNĪ BIM prasībām, LBN, Obsidian piezīmēm un SIA BŪVDIZAINS tehniskās dokumentācijas stilu, neizdomājot trūkstošos datus.
---

# BIM AEC Documentation Writer

## Pārskats

Rakstīt kā Borisam, pārstāvot `SIA BŪVDIZAINS`, lomā `BIM Specialist`.
Balstīt saturu uz faktiskajiem dokumentiem, projekta datiem un oficiāliem avotiem. Ja informācija nav zināma, lietot vietturi vai skaidri norādīt, kas jāprecizē.

Svarīgs princips:
- `VNĪ` veidnes lietot kā satura, sadaļu un formulējumu bāzi
- `Zīls / Būvdizains` veidni lietot kā noformējuma, vizuālā stila un dokumenta izkārtojuma bāzi
- nepārnest `VNĪ` vizuālo noformējumu uz `Būvdizains` gala dokumentu, ja ir pieejams uzņēmuma formāts

Pirms rakstīšanas izmantot:
- [references/familiarization-corpus.md](references/familiarization-corpus.md)
- [references/style-and-source-rules.md](references/style-and-source-rules.md)
- [references/bip-section-template-system.md](references/bip-section-template-system.md)

Ja jārediģē vai jāanalizē `.docx`, izmantot arī `docx` skill.
Ja jāmeklē vai jāsaglabā piezīmes `D:\BV`, izmantot arī `obsidian-cli` skill.

## Darba secība

### 1. Uzbūvēt kontekstu

Vispirms noteikt dokumenta tipu:
- `BIP` pirms kontrakta
- `BIP` pēc kontrakta
- būvniecības posma `BIP`
- `PIP` saistīts pielikums vai atbilstības dokuments
- cita BIM/AEC tehniskā dokumentācija

Pirms satura veidošanas:
1. Izlasīt atbilstošos etalondokumentus no `familiarization corpus`.
2. Pārbaudīt `Obsidian` piezīmes `D:\BV`, ja vajag projekta kontekstu, terminus, iepriekšējas vienošanās vai mācību piezīmes.
3. Pārbaudīt VNĪ BIM prasības, ja dokuments uz tām atsaucas.
4. Ja vajag spēkā esošas normas vai prasības, pārbaudīt tikai oficiālos avotos.

Nerakstīt no tukša gaisa. Ja dati nav atrasti:
- atstāt vietturi
- vai uzrakstīt precīzu precizējamo punktu

### 2. Strādāt ar dokumentiem droši

Pirms būtiskām izmaiņām esošā `.docx`:
1. Izveidot rezerves kopiju vai strādāt ar versijas failu.
2. Nesabojāt oriģinālo failu.
3. Skaidri nošķirt `oriģinālu`, `darba kopiju`, `gala versiju`.
4. Ja mapē jau ir versiju sistēma, ievērot esošo loģiku.

### 3. Rakstīt latviskā tehniskā stilā

Rakstīt dabiskā latviešu tehniskās dokumentācijas stilā:
- kā VNĪ BIM prasības
- kā LBN un tehniskās specifikācijas
- bez AI stila frāzēm
- bez sarunvalodas
- bez “palīga” vai “sadarbības” pēdām dokumentā
- bez anglificētas leksikas, ja ir skaidrs latvisks termins

Tehniskos saīsinājumus saglabāt skaidrus:
- `LOD (Level of Detail)`
- `LOI (Level of Information)`
- `VDV`
- `PIP`
- `BIP`
- `IFC`

Rakstības principi:
- īsi, precīzi teikumi
- normatīvs tonis
- prasības, pienākumi, atbildības, kārtība, termiņi
- konkrētas atsauces uz pielikumiem, tabulām, platformām, failiem
- nav dekoratīvu ievadu
- nav mārketinga valodas

### 4. Prioritāte BIP darbā

BIP izstrādē par pamatu izmantot VNĪ struktūru, tad bagātināt ar reālo projektu praksi.

Pamata kodols:
1. Ievads
2. Projekta informācija
3. Projekta dalībnieki un lomas
4. BIM posmi vai kontroles punkti
5. Sadarbības process
6. Vienotā datu vide
7. Koordinēšana un kvalitātes kontrole
8. Programmnodrošinājums
9. Failu nosaukumu veidošana
10. Koordinātas
11. Pielikumi

Praktiskie papildbloki, ko pieslēgt pēc vajadzības:
- BIM mērķi
- BIM pielietojums
- saziņas matrica
- dokumentu struktūra
- piekļuves tiesības un datu drošība
- LOD/LOI prasības
- modeļu dalīšana
- līmeņu un objektu piesaiste
- modelēšanas principi
- sadursmju pielaides
- klasifikācija
- phasing pārbūvēm
- būvniecības posms
- izpildmodelis
- nodošanas process

Ja jāizstrādā pilns `BIP`, izmantot `BIP section template system` kā montāžas loģiku:
1. izvēlēties režīmu
2. ielikt kodola sadaļas
3. pieslēgt izvēles blokus
4. aizpildīt tikai ar atrastajiem datiem
5. trūkstošajam lietot vietturus

### 5. Avotu prioritāte

Avotus lietot šādā secībā:
1. konkrētā projekta faktiskie dokumenti
2. atlasītie etalona `BIP`
3. `Obsidian` piezīmes un iekšējais konteksts
4. VNĪ BIM prasības un to veidnes
5. LBN un citi oficiālie normatīvie avoti
6. citi avoti tikai tad, ja iepriekšējo nav vai tie nav pietiekami

Ja vajag meklēt internetā:
- meklēt tikai oficiālos vai primāros avotos
- noteikt, vai informācija ir aktuāla
- nerakstīt novecojušas vai nepārbaudītas prasības kā faktu

### 6. Kas ir aizliegts

- neizdomāt projekta datus
- nerakstīt “AI drošas” tukšfrāzes
- neatstāt dokumentā paskaidrojumus par to, ka tekstu radījis AI
- nepārslēgties uz angļu valodu bez iemesla
- nelietot angļu vārdus tur, kur ir precīzs latviešu tehniskais termins
- nesajaukt dažādu projektu datus

## Atsauces

- Etalondokumentu ceļi: [references/familiarization-corpus.md](references/familiarization-corpus.md)
- Stils, avoti, drošība: [references/style-and-source-rules.md](references/style-and-source-rules.md)
- BIP sadaļu bloki: [references/bip-section-template-system.md](references/bip-section-template-system.md)
