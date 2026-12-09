# Normatīvi

## Kam tā domāta
Likumu un noteikumu bibliotēka, kas kopīga visiem projektiem, un atvērtā projekta piemērojamo normatīvu saraksts. Bibliotēka dod aģentam un tev vienu vietu, kur normatīvā teksts ir saglabāts ar nolasīšanas datumu. Lapa ir arī bloks sarakstā Avoti.

## Ko tu dari šeit
1. **Normatīvi (bibliotēka):** rindā redzi nosaukumu, kategoriju (likums, MK / LBN, LVS, ES), nolasīšanas datumu un rindkopu skaitu. Klikšķis atver tekstu skatā. Iebūvētie akti ir atzīmēti kā **iebūvēts**.
2. **Pievienot no likumi.lv:** ielīmē adresi `https://likumi.lv/ta/id/…`, izvēlies kategoriju un spied pogu. **Pievienot savu failu** pievieno maksas LVS / EN / ISO standartu vai citu aktu, kas tev ir PDF, DOCX vai TXT failā.
3. **↻** pārlasa aktu no likumi.lv; ja teksts mainījies, saglabājas jaunā versija, vecā paliek blakus, un rindā parādās **mainīts**. **✕** noņem aktu no bibliotēkas (faili paliek bibliotēkas mapē).
4. **Piemērojamie normatīvi:** katra rinda ir **attiecas**, **nav zināms** vai **neattiecas**, ar iemeslu un atsauci uz paša akta punktu. Sarakstu aprēķina pēc *apstiprinātiem* profila faktiem: Būvniecības veids, Lietošanas veids, Ēkas grupa, Stadijas līgumā. Piedāvāts, bet neapstiprināts fakts dod «nav zināms».
5. Pie likumiem bez teksta bibliotēkā spied **Ielādēt no likumi.lv**. Maksas standartam lietotne dod saiti uz **LVS katalogu**, bet failu neielādē: **Pievienot PDF** pievieno to, kas tev jau ir.
6. **Rādīt neattiecīgos (N)** parāda arī aktus, kas šim projektam neattiecas.

## Ko dara aģents
- `search_law` meklē bibliotēkā un atdod rindkopas burtiski ar adresi un nolasīšanas datumu; aģentam tās jācitē, nevis jāpārstāsta kā likums.
- Prasme `/norms-start` pārbauda profila faktus, saraksta rindas un bibliotēku; akta pievienošana bibliotēkai gaida tavu klikšķi, bet jau pievienota akta pārlasīšanu aģents drīkst darīt pats.
- Aģents lasa sarakstu «Piemērojamie normatīvi» un redz, kuru faktu trūkst.

## Zini, ka
- Sarakstu sastādījis birojs ar roku, nevis modelis; katrai rindai ir akta paša citāts, ko lietotne pārbauda pret bibliotēkā saglabāto tekstu (**citāts pārbaudīts** / **citāts nav atrasts**; pēdējais nozīmē, ka akts, iespējams, grozīts).
- Lapas apakšā ir teikts, kuri normatīvi vēl nav izvērtēti, un virs saraksta redzams tā sastādīšanas datums.
- Maksas LVS, EN un ISO standartus lietotne nekad neielādē.
