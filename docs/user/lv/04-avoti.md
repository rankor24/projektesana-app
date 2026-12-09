# Avoti

## Kam tā domāta
Avots ir projekta ievaddokuments no mapes `1.1_Izejas dati`: PU, tehniskie noteikumi, topogrāfija, īpašuma dokumenti un citi. Šis ir vienīgais dokumentu saraksts lietotnē, sagrupēts pa biroja mapēm. No šejienes aģenti ņem faktus un citātus.

## Ko tu dari šeit
1. **Nolasīt vēlreiz** pārskata mapi no jauna. Lauks augšā meklē pēc nosaukuma, lomas, ceļa vai parakstītāja.
2. Tabulā ir kolonnas **Nosaukums**, **Loma**, **Teksts**, **Lapas**, **Versijas**. Klikšķis uz rindas atver dokumentu skatā un pievieno to Fokusam (to, ko aģents saņem ar tavu nākamo ziņu). Fotofiksācija ir viena rinda (datums, foto skaits).
3. **▸** atver detaļas: visus ceļus, parakstītājus, versijas, pogas **Atvērt oriģinālu** un **Salīdzināt ar…**.
4. **Loma** nāk no mapes un ir minējums. Ja dokuments ir kas cits (piemēram, kadastra lieta PU mapē), izvēlies citu lomu; **↺** atgriež mapes lomu. Atzīme **jāapstiprina** nozīmē, ka brīvās mapes lomu vēl neesi apstiprinājis.
5. **Teksts** rāda, vai dokumentu var lasīt: teksts, OCR, bez teksta, netiek lasīts, kļūda, gaida. IFC rindai ir zīme **3D**.
6. **Meklēšanas indekss** (zem saraksta) ļauj pārbaudīt to pašu meklēšanu, ko izmanto aģenti: vārdi un jēga kopā, jautājums latviski; ar filtru Viss / Avoti / Sarunas / Atmiņa / Žurnāli. Pirmajā reizē jālejupielādē lokāls modelis (**Lejupielādēt modeli un veidot indeksu**); vēlāk indekss atjaunojas pats. **Pārindeksēt** būvē no jauna.
7. Bloks **Normatīvi** ir arī šeit; tas aprakstīts savā lapā.

## Ko dara aģents
- `list_sources` un `read_source` (pa lapām) nolasa dokumentus; `search_sources` atrod rindas ar vārdiem, `search_project` meklē pēc jēgas arī sarunās, Atmiņā un žurnālos.
- `view_page` apskata skenētu lapu kā attēlu; `set_source_role` maina lomu.
- `set_fact` piedāvā faktu ar lapu un burtisku citātu; ja citāta tajā lapā nav, lietotne to atsaka. `show_source` atver dokumentu pie lapas ar iezīmētu citātu.

## Zini, ka
- **Citāts atver savu pierādījumu.** Klikšķis uz atsauces (Prasībās, Ekspertīzē, profilā, faktu kartē, meklēšanas rezultātos, aģenta darbībās) atver dokumentu pie lapas un iezīmē citētos vārdus. Skenētai lapai citātu meklē ar OCR; ja neatrod, to saka.
- Arhīva mapju faili netiek lasīti; virs saraksta redzi, cik to ir.
- Katrai versijai redzi datumu, izmēru un kontrolsummas sākumu; pie dokumenta ar vairākām vietām redzi, cik vietās tas ir mapēs.
