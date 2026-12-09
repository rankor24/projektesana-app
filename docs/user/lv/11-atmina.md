# Atmiņa

## Kam tā domāta
Šeit glabājas tas, ko lietotne atceras: projekta lēmumi, atbildes, mācības un atvērti jautājumi, biroja kopīgie noteikumi, aģentu pašu atmiņa un ziņojumi par lietotnes kļūdām. Atmiņa ir lai aģents nākamajā sarunā neprasa to pašu vēlreiz.

## Ko tu dari šeit
Augšā ir trīs cilnes: **Projekts**, **Birojs**, **Aģentu atmiņa**.

1. **Projekts** rāda tikai atvērtā projekta ierakstus. Filtrē pēc veida: *visi*, *lēmums*, *atbilde*, *mācība*, *jautājums*, *gate*. Jaunu ierakstu raksti formā augšā (veids, virsraksts, teksts Markdown) un spied **Saglabāt**.
2. Pie ieraksta **→ birojam** nokopē to uz biroja atmiņu (projekta ieraksts paliek); **→ aģentam** pievieno to aģenta sarunai kā atsauci.
3. Aģenta lēmumam, ko neesi redzējis, ir zīme *nepārskatīts*: spied **Pārskatīts** vai **Atcelt…** (jāieraksta iemesls; lēmums netiek dzēsts, tiek uzrakstīts jauns «Atcelts: …»). Jautājumam, kas adresēts tev, ir poga **Slēgt**.
4. **Birojs** ir mācības, kas der visiem projektiem; aģents tās lasa katrā projektā. Ko aģents piedāvā, parādās kā *aģenta priekšlikums*: spied **Pieņemt** vai **Noraidīt** (fails tiek pārvietots malā, nevis dzēsts). Raksti tur bez klientu vārdiem un adresēm.
5. **Aģentu atmiņa** satur trīs daļas. *Markdown atmiņa*: biroja, nodaļu un aģentu faili, ko vari atvērt un rediģēt. *Aģentu izmaiņas sevī*: ko aģenti mainījuši savā atmiņā, lomā un prasmju melnrakstos, ar tekstu pirms un pēc un pogu **Atsaukt**. *Lietotnes problēmas*: ko aģenti ziņojuši par pašu lietotni, ar pogām **Kopēt** un **Atzīmēt kā izlabotu**.

## Ko dara aģents
- `read_notes` nolasa projekta un biroja ierakstus; `write_note` raksta lēmumu, atbildi, mācību vai jautājumu tev. Biroja ieraksts ir tikai priekšlikums, līdz tu to pieņem.
- `memory_read` un `memory_write` strādā ar viņa paša un savas nodaļas Markdown atmiņu; biroja atmiņā viņš raksta tikai ar tavu apstiprinājumu.
- `edit_own_role` un `draft_skill` maina viņa lomu un prasmju melnrakstus; katra izmaiņa nonāk sarakstā «Aģentu izmaiņas sevī».
- `report_app_issue` ieraksta kļūdu lietotnes problēmu sarakstā.

## Zini, ka
- Aģents starta brīdī saņem biroja, savas nodaļas un savu atmiņu; ja fails ir garš, rindā «ielādē X no Y zīmēm» redzi, cik viņš saņem, pārējo viņš lasa pēc vajadzības.
- Katru Markdown failu raksta tikai viens aģents (turētājs), bet tu vari rediģēt jebkuru. Ja aģents tikmēr ierakstījis jaunu tekstu, tavs saglabājums tiek atteikts, nevis pārraksta viņa darbu. Faili ir vienkārši Markdown mapē `memory` lietotnes datu mapē.
- Lietotnes problēmas pašas aiziet lietotnes autoram caur biroja serveri. Ja serveris nav sasniedzams, ziņojums gaida un aiziet, kad dators ir biroja tīklā. Pie katra ziņojuma redzi, ko autors ar to darījis (piemēram, izlabota noteiktā versijā).
- Dublēšana: katru dienu pirmajā startā lietotne ieraksta mapē `backups` (lietotnes datu mapē) saspiestu arhīvu ar projektu, saraksta, sarunu un čata ierakstiem; paliek pēdējās piecas dienas. Papildus katrā startā tiek saglabāta svarīgāko iestatījumu failu kopija (pēdējās 15). Modeļi un rasējumi netiek dublēti: oriģināli ir biroja mapēs.
