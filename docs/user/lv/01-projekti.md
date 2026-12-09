# Projekti

## Kam tā domāta
Projektu saraksts: šeit pievieno biroja projekta mapi, redzi visu projektu stāvokli vienuviet un atver to, ar kuru strādāsi. Logu atver, spiežot uz projekta nosaukuma augšējā joslā vai caur Ctrl+K.

## Ko tu dari šeit
1. **Pievienot projektu…** Izvēlies biroja projekta mapi, kuras nosaukums sākas ar BD kodu. Lietotne to atver un uzreiz nolasa; progresu rāda josla (mapes, kontrolsummas, teksts).
2. Augšā **Šodien jāpievērš uzmanība** rāda, kas steidzams visos projektos; klikšķis ved uz attiecīgo lapu.
3. Katrai projekta kartītei redzi BD kodu, stadiju, ceļu, atradumus, **Izmaiņas 30 d.**, **Nākamo nodevumu** un **Termiņu**. Rinda **Gaida tevi** parāda, ko no tevis gaida aģenti: apstiprināt, jautājumi, neizdevušies darbi, vārti. Kartītes, kurās kaut kas gaida tevi, ir pirmās.
4. Ja projektā strādā aģents, kartītē ir viņa darbs ar pogu ■ (apturēt); rindā gaidošie ir atzīmēti kā «rindā».
5. Pogas: **Atvērt** (atver projektu un pārslēdz uz Pārskatu), **Nolasīt** (nolasa mapi no jauna), **Noņemt** (izņem no saraksta; biroja mape un lietotnes dati paliek).
6. Brīvajām mapēm (no 1.1.8) lietotne reizi jautā to lomu: izvēlies no saraksta un spied **Apstiprināt**. Atbilde tiek atcerēta šim projektam.

## Ko dara aģents
- Prasme `/project-start` pārbauda dokumentu lomas un piedāvā projekta faktus (adrese, kadastra apzīmējums, pasūtītājs, platība, stāvi) ar lapu un burtisku citātu; tev tikai jāapstiprina.
- Rīki `list_sources`, `read_source`, `extract_candidates`, `set_fact`, `set_source_role` un `get_profile` strādā ar nolasītajiem dokumentiem.
- Nolasīt projektu aģents drīkst pats. Projekta pievienošana, noņemšana un mapes lomas apstiprināšana gaida tavu klikšķi.

## Zini, ka
- Lietotne lasa tikai mapi `01_Projektesana\1.1_Izejas dati` (der arī `01_Projektēšana`; ja projektā 1.x mapes ir tieši saknē, lasa tās). Biroja mapē nekas netiek rakstīts.
- Mapes lomu nosaka tās numurs: 1.1.1 Iepirkums, 1.1.2 Īpašuma dokumenti, 1.1.3 Fotofiksācija, 1.1.4 PU, 1.1.5 Tehniskie noteikumi, 1.1.6 Topogrāfija, 1.1.7 Ģeoloģija.
- Arhīva mapju faili tiek skaitīti, bet netiek lasīti. Pēc nolasīšanas redzi, cik failu jauni, mainīti un pazuduši.
- Ja projekta mape nav sasniedzama, kartītē parādās **mape nav pieejama**.
