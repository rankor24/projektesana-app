# Prasmes

## Kam tā domāta
Prasme ir biroja uzrakstīta instrukcija aģentam konkrētam darbam: kad to lietot, kādi soļi, kas jāpārbauda, no kā jāizvairās. Šeit tu redzi prasmju bibliotēku un nosaki, kuras prasmes zina kurš aģents.

## Ko tu dari šeit
1. Pogu **Importēt mapi…** izmanto, lai ielasītu biroja prasmes no mapes ar struktūru `<grupa>\<prasme>\SKILL.md`. Lietotne ziņo, cik importēts un kuras atteiktas un kāpēc.
2. Prasmes ir sakārtotas pa grupām; pirmā ir *Revit prasmes (iebūvētās)*. Katrai redzi nosaukumu, aprakstu un stāvokli: **gatavs** vai **melnraksts**, un cik vietturu (`{{AIZPILDĪT}}`) vēl ir tekstā.
3. **Atvērt** parāda prasmes tekstu tikai lasīšanai; **Aizvērt** to noslēpj. Tekstu labo savā redaktorā, mapē `skills` lietotnes datu mapē, un tad spied **Atjaunot**.
4. Biroja prasmei atzīmē **Pārbaudīts**, kad aprēķina testa piemērs ir pārbaudīts. Kamēr tekstā ir vietturi, atzīmi likt nevar.
5. Sadaļā **Aģentam** izvēlies aģentu, atzīmē tam derīgās prasmes un spied **Saglabāt prasmes**. Aģents jaunās prasmes redz nākamajā uzdevumā.
6. Prasmi izsauc sarunā: raksti `/` un izvēlies no saraksta, piemēram `/status`. Aģents tad izpilda tavu ziņu pēc šīs prasmes.

## Lietotnes prasmes
Tās ir prasmes darbam lietotnes paneļos; tās izsauc ar `/nosaukums`.

| Prasme | Ko dara |
|---|---|
| `project-start` | ievaddokumenti pa lomām un projekta fakti ar lapu un citātu |
| `process-start` | būves veids, grupa, procedūra, daļas un procesa profils |
| `inputs-check` | trūkstošie ievaddati pret stadiju, katrs kā jautājums tev |
| `rooms-start` | Telpas no inventarizācijas lietas, skenētā labošana |
| `rooms-check` | telpas pret Revit telpām: trūkstošās, liekās, atšķirības |
| `rooms-to-revit` | Revit telpu izveide un numurēšana no Telpām |
| `rooms-export` | telpu tabula un platību kopsavilkums Excelī |
| `pu-start` | prasības no projektēšanas uzdevuma |
| `tn-start` | prasības no tehniskajiem noteikumiem un to termiņi |
| `norms-start` | piemērojamo normatīvu saraksts, trūkstošie akti |
| `schedule-start` | Grafika joslas no līguma, PU un iepirkuma datumiem |
| `deliveries-plan` | plānotie nodevumi pa stadijām |
| `asana-in` | Asana uzdevumi kā piedāvāti lietotnes uzdevumi |
| `revit-setup` | atvērtā Revit modeļa pārbaude, tikai ziņojums |
| `sheets-out` | Revit lapas PDF nodevuma mapē ar LBN 202 markām |
| `ifc-out` | IFC eksports nodevumam, trūkstošie dati atzīmēti |
| `checks-run` | pārbaužu palaišana: atradumi un piezīmes |
| `clashes-in` | Solibri BCF kolīzijas atradumos |
| `expert-start` | atbildes uz ekspertīzes atzinumu |
| `handover-check` | pārbaude pirms nodevuma: nodot vai nenodot |
| `status` | nedēļas projekta pārskats |

## Ko dara aģents
`list_skills` parāda prasmes (ar `kind: app` tikai lietotnes prasmes), `read_skill` nolasa prasmes tekstu. `draft_skill` ieraksta jaunu prasmi kā melnrakstu; tā nav aktīva, kamēr neesi atzīmējis **Pārbaudīts**. Ar `/learn` aģents melnrakstu uzraksta no sarunas.

## Zini, ka
- Aģents saņem tikai **gatavās** prasmes: bez vietturiem un ar tavu atzīmi.
- Lietotnes prasmes netiek ierakstītas aģenta pastāvīgajā tekstā; tās atrod pēc pieprasījuma vai ar tavu `/`.
