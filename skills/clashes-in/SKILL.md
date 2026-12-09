---
name: clashes-in
description: Solibri BCF kolīzijas atradumos pa disciplīnu pāriem, ar piezīmēm un biroja kārtību
kind: app
---

# /clashes-in: Solibri BCF atradumos un piezīmēs

**Kad lietot:** kad Solibri pārbaude pabeigta un eksportēts .bcf vai .bcfzip; kad nāk jauna kolīziju kārta.

**Rezultāts lietotājam:** Prasības → Atradumi satur BCF tēmas kā atradumus, sagrupētas pa disciplīnu pāriem; atvērtajiem ir piezīme pie elementa; atradumiem, ko birojs pieņem, ir pamatojuma priekšlikums.

**Rīki:** find_files, list_findings, app_confirm (call «bcf.import»), list_pins, add_pin, propose_justification, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja app_confirm nav tavā rīku sarakstā, pasaki lietotājam: Prasības → Atradumi → «BCF imports»; pēc tam turpini no 3. soļa.

## Soļi

1. **Atrodi failu.** Lietotājs to norāda, vai find_files ar name «*.bcf» un «*.bcfzip» projekta mapē. Ja ir vairāki, parādi nosaukumus un datumus un jautā, kuru (viens jautājums). Citi paplašinājumi netiek pieņemti.

2. **Pasaki, ko imports darīs.** list_findings ar checkId «bcf». Tēma, kas jau ir atradumos, tiek aizstāta ar jaunu; lietotāja lēmums (pieņemts ar pamatojumu) pie tās atkārtotā importā pazūd. Ja ir atradumi ar state «overridden», nosauc to skaitu un pajautā, vai importēt.

3. **Importē.** app_confirm: call «bcf.import», args [pilns ceļš uz failu]. Lietotājs apstiprina ar klikšķi. Atbildē ir topics, byDiscipline un notes; notes parādi lietotājam.

4. **Sagrupē.** list_findings ar checkId «bcf». Disciplīnu pāris ir ziņas sākumā («AR vs BK: …»); «AR vs BK» un «BK vs AR» ir viens pāris. Bez priekšvārda disciplīna nav atpazīta: neuzmini, saskaiti kā «nav atpazīts». BCF tēmas ar statusu Closed, Resolved, Done ir state «closed». Tēmas ar tipu error, critical, high ir kļūdas un aptur nodevumu.

5. **Sakārto pēc biroja kārtības** (lietotāja lēmumi no Solibri darba, nevis likums; nosaki tikai pēc tēmas nosaukuma, ko tu redzi, un neuzmini):
   - izolācija pret izolāciju vai caurulēm, abas puses inženiertīkli (AVK, UK, EL, ESS, MEP): pieņem; propose_justification ar reason «izolācija uz inženiertīkliem, abas puses inženiertīkli; biroja kārtība»;
   - izolācija pret BK sijām vai kolonnām: nepieņem, atradums paliek atvērts (jālabo modelī);
   - izolācija pret AR/BK sienām un pārsegumiem: vispārīga noteikuma nav; nosauc lietotājam un nelemj;
   - datu pārbaudes (ITO parametri, unikālais ID, BIM struktūra: elementu saraksts, stāvi, GUID; telpu pārbaudes): nepieņem, paliek atvērtas;
   - attālumi līdz durvīm, logiem, aizkarsienām un Vides pieejamība: nepieņem, paliek atvērti;
   - kanālu un kabeļu trašu attālumi: atlikti, nelemj, nosauc lietotājam.

6. **Piezīmes.** Atvērtajiem atradumiem ar where.elementGuid: add_pin ar elementGuid; text: disciplīnu pāris, īss nosaukums, atradumu id. Pirms tam list_pins, lai nedublētu. Ne vairāk par 20 vienā reizē, kļūdas pirmās; pārējās kā saraksts.

7. **Parādi.** open_panel «prasibas» ar filter «findings». Atbildē tabula: disciplīnu pāris | kopā | atvērti | slēgti | pieņemšanai piedāvāti | jālabo modelī | lietotājam jālemj; ja aizstāti iepriekšējie lēmumi, cik.

## Gatavs, kad

- Imports izpildīts vai lietotājs to atteicis, un atbildē ir byDiscipline skaitļi.
- Katrs atradums ir vienā no grupām: pieņemšanai, jālabo, jālemj lietotājam.
- Atvērtajiem ar elementu ir piezīmes; pārējie nosaukti sarakstā.

## Nedari

- Neimportē bez lietotāja klikšķa un neatkārto importu tam pašam failam.
- Nepieņem, neaizver un nenoņem atradumus (findings.override, findings.remove): to dara lietotājs.
- Nemaini Solibri vai modeļa failus. Atradumus atpakaļ uz Solibri nodod lietotājs ar «BCF eksports».

**Tālāk:** /checks-run, lai redzētu visu atradumu kopainu; /handover-check pirms nodevuma.
