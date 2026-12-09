---
name: process-start
description: Būves veids, grupa, procedūra, projekta daļas un procesa profils no dokumentiem un likuma
kind: app
---

# /process-start: būvniecības process un projekta daļas

**Kad lietot:** pēc /project-start, kad profilā nav būvniecības veida, ēkas grupas, procedūras vai daļu saraksta; kad mainījušies būves parametri (stāvi, platība, lietošanas veids).

**Rezultāts lietotājam:** Projekts panelī ir būvniecības veids, lietošanas veids, ēkas grupa, procedūra un daļas, katrs ar avotu vai likuma punktu; procesa režīmā procesa profils (dokumenta veids un aģenti) atbilst tiem.

**Rīki:** get_profile, process_status, list_sources, extract_candidates, read_source, search_sources, search_law, set_fact, show_source, open_panel, process_set_profile, app_read, app_confirm.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
process_set_profile ir tikai BPV aģentam. Ja tā nav tavā sarakstā, izpildi 1.–6. soli un profila maiņu nodod BPV ar send_message (uzraksti dokumenta veidu, aģentus un pamatojumu).

## Soļi

1. **Nolasi, kas jau zināms.** get_profile un process_status (režīms, stadija, profils). Atrodi jaunāko PU vai Iepirkuma dokumentu ar list_sources un izsauc extract_candidates. Ja ievaddokumentu nav, sāc ar /project-start.

2. **Būves veids un lietošanas veids.** Ja dokuments to saka, set_fact ar lapu un burtisku citātu.
   - profile.workType: new_build, reconstruction, simple_reconstruction, renovation, simplified_renovation, use_change, demolition.
   - profile.use: residential_1_2, residential_other, public, production, warehouse, auxiliary, agricultural, other.
   - Šīs vērtības lieto lietotne, lai izlemtu, kuri normatīvi attiecas (/norms-start). Ja būve nav ēka, MK 529 neattiecas: pasaki lietotājam un apstājies.

3. **Ēkas grupa.** profile.group (1, 2 vai 3). Ja dokuments (PU, inventarizācijas lieta) grupu raksta, set_fact ar citātu. Ja nē, ar search_law atrodi MK 500 grupas kritērijus, katram pieraksti kritēriju, punktu un būves vērtību. Rezultātu parādi lietotājam un ieraksti ar app_confirm facts.setByUser (atslēga profile.group): klikšķis ir viņa lēmums. Robežgadījumā (platība vai stāvi tuvu robežai, īpašās 3. grupas būves) neieraksti, bet uzdod jautājumu ar write_note (/inputs-check formāts).

4. **Procedūra.** profile.procedure vārdiem, kā dokumenti to sauc («Paskaidrojuma raksts», «Paziņojums par būvniecību», «Būvprojekts minimālā sastāvā», «Būvprojekts»): lietotne pēc šī vārda izvēlas procesa dokumenta veidu. Ja PU to nenosauc, izlasi MK 529 7. punktu ar search_law, pieraksti, kuri apakšpunkti piemēro, un ieraksti ar app_confirm facts.setByUser. Vai vajadzīga ekspertīze, pasaki atbildē ar punktu; atsevišķa lauka tai nav.

5. **Daļas.** profile.sections: viens set_fact katrai daļai (AR, BK, ŪK…), ar PU lapu un citātu, kur daļa nosaukta. Daļu, ko PU nenosauc, bet kas izriet no ēkas veida vai LBN 202-18, nepiedāvā kā faktu: parādi ar punktu un jautā lietotājam. Kuram aģentam daļa pieder, skaties app_read agents.list (markas).

6. **Procesa profils.** process_status.
   - «Procesa režīms nav ieslēgts»: tikai fakti. Pasaki, ka režīmu ieslēdz Pārskats → Darba režīms (vai app_confirm process.setMode ar «process»); pirmā ieslēgšana profilu uzbūvē no procedūras fakta un visiem aģentiem.
   - Režīms ieslēgts, bet docType neatbilst apstiprinātajai procedūrai vai aģentu saraksts neatbilst daļām: process_set_profile ar why (obligāts), docType un agents (bpv paliek; id jābūt esošiem). Jauns docType atjauno dziļumu pa stadijām. Ja gaida kāds vārti, aģents profilu nemaina.

7. **Parādi.** show_source faktiem ar citātu; open_panel «projekts» un «parskats». Atbildē: tabula parametrs, vērtība, avots vai likuma punkts; kas gaida apstiprinājumu; kas neskaidrs.

## Gatavs, kad

- Būves veids, lietošanas veids, grupa, procedūra un daļas ir piedāvātas vai ierakstītas ar avotu.
- Procesa profils atbilst procedūrai vai ir pateikts, kāpēc nav (režīms izslēgts, vārti gaida).

## Nedari

- Neapstiprini faktus un neieslēdz procesa režīmu pats: to dara lietotājs.
- Neraksti grupu vai procedūru bez avota vai likuma punkta; nepārfrāzē likumu kā pats likumu.
- Neizlaid stadijas S4 un S5: to var tikai lietotājs.

**Tālāk:** /norms-start, /inputs-check.
