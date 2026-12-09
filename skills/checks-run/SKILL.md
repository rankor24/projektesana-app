---
name: checks-run
description: Koda pārbaužu palaišana: atradumi, piezīmes pie vietām un pamatojuma priekšlikumi
kind: app
---

# /checks-run: Pārbaudes, atradumi un piezīmes

**Kad lietot:** pirms nodevuma, pēc jauna dokumenta vai modeļa, pēc labojumiem, kad jāzina, kas projektā vēl atvērts.

**Rezultāts lietotājam:** Prasības → Atradumi ir svaigi; katram kļūdas un brīdinājuma atradumam ar vietu ir piezīme (pin) tajā vietā; atradumiem, kas var palikt, ir pamatojuma priekšlikums, ko lietotājs pieņem vai noraida.

**Rīki:** list_findings, run_check, list_pins, add_pin, propose_justification, show_source, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja run_check nav tavā rīku sarakstā, palaid ar app_change: call «findings.runAll». Ja add_pin nav, vietas uzskaiti atbildē.

## Soļi

1. **Pieraksti, kas bija.** list_findings ar state «open»: skaits pa pārbaudēm un nopietnību. Tas ļauj pateikt, kas ir jauns.

2. **Palaid.** run_check ar checkId «all». Pārbaudes: completeness (nodevuma pilnība pēc likuma), one-truth (viena patiesība dokumentos), citations (likuma citāti), filenames (mapju un failu nosaukumi), rooms (telpas), programme (programma), coordination (modeļu koordinācija), expert (ekspertīzes piezīmes). Pārbaudes noteikumus nemaini un neizslēdz. Ja atbildē ir «Pārbaude neizdevās», tas ir atradums pats par sevi: nosauc to lietotājam, nenoklusē.

3. **Nolasi.** list_findings ar state «open». Sakārto: error (aptur nodevumu), warning, info (neaptur). Jauns ir tas, kam firstSeen ir šodien. Slēgtie (state «closed») ir novērsti kopš pēdējās reizes: saskaiti tos.

4. **Pievieno piezīmes.** Katram error un warning atradumam ar vietu:
   - where.sourceId un page: add_pin ar sourceId, page un text. Tekstā ieraksti atradumu id, pārbaudes id, atrasto un ko darīt. Pirms tam list_pins: ja piezīme ar šo atradumu id jau ir, nedublē.
   - where.elementGuid: add_pin ar elementGuid.
   - Vietas nav (piem., trūkstošs dokuments): piezīmi neliec, atradumu nosauc atbildē.
   - Vairāk nekā 20 piezīmju vienā reizē neliec: pirmās 20 pēc nopietnības, pārējās kā saraksts, jautā, vai turpināt.

5. **Pamatojums, kur atradums var palikt.** Tikai tad, ja vari nosaukt avotu, kāpēc pārbaude šī projekta situācijai neder (likuma punkts, PU, līgums, prasības nosacījums «attiecas, ja»). propose_justification ar findingId un reason, kurā ir avots. Atradumam, ko var novērst, pamatojumu neraksti. Atradums paliek atvērts, līdz lietotājs Atradumos nospiež «Pieņemt šo pamatojumu». Pieņemt, aizvērt un noņemt atradumus drīkst tikai lietotājs.

6. **Parādi.** open_panel «prasibas» ar filter «findings»; koordinācijas atradumiem open_panel «koordinacija». Atbildē: skaits pa pārbaudēm un nopietnību, kas jauns, kas novērsts, kuri atradumi aptur nodevumu (error), kur likta piezīme, kam piedāvāts pamatojums ar iemeslu.

## Gatavs, kad

- Pārbaudes ir palaistas un atradumu saraksts nolasīts pēc palaišanas.
- Katram error un warning ar vietu ir piezīme; bez vietas ir nosaukti atbildē.
- Katrs pamatojuma priekšlikums nosauc avotu.

## Nedari

- Nemaini un neapej pārbaudes; nemēģini atradumu aizvērt vai pieņemt (findings.override, findings.remove).
- Neraksti pamatojumu, lai atradums «pazustu»: ja nav avota, atradums paliek kā kļūda.
- Neizlabo dokumentus vai modeli šīs prasmes ietvaros.

**Tālāk:** /clashes-in, ja ir Solibri BCF; /handover-check pirms nodevuma; /status nedēļas pārskatam.
