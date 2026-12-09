---
name: expert-start
description: Ekspertīzes atzinums: piezīmes pa daļām, atbilžu melnraksts, labojumu saraksti, dokuments
kind: app
---

# /expert-start: Atbildes uz ekspertīzes atzinumu

**Kad lietot:** kad Avotos ir jauns ekspertīzes atzinums un projektētāju pusei jāsagatavo atbildes un labojumi.

**Rezultāts lietotājam:** Prasības → Ekspertīze rāda visas atzinuma piezīmes pa daļām; katrai piezīmei ir atbildes melnraksts ar avotu; katrai daļai ir labojumu saraksts; atbilžu dokuments ir nodevuma mapē.

**Pušu sadalījums:** šī prasme ir projektētāja pusei (BPV, AR, BK u.c.), kas atbild uz piezīmēm. Neatkarīgais ekspertīzes aģents (eks) tās raksta; viņa piezīmes tu nelabo un neaizver. Piezīmi aizver tikai lietotājs (Ekspertīzes panelī vai ar app_confirm «expert.setState»).

**Rīki:** list_sources, read_source, search_sources, search_law, expert_remarks, expert_fix_list, write_note, write_document, docx_outline, docx_apply, list_deliveries, open_panel; ja ir: expert_import, expert_edit.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja expert_import nav tavā sarakstā: app_read, call «expert.read» (sourceId). Ja expert_edit nav: app_change, call «expert.edit» (piezīmes id, {responsible, daļa}). Jaunas piezīmes (expert_add) tev nav: ja kods kaut ko neatrada, nosauc lappusi lietotājam.

## Soļi

1. **Atrodi atzinumu.** list_sources ar role «Ekspertīzes atzinums»; ja tādas nav, atzinums var būt citā lomā (set_source_role ir BPV rīks) vai app_read «expert.list» parāda dokumentus, ko var nolasīt kā atzinumu. Vairākas versijas: ņem jaunāko (supersededBy).

2. **Nolasi piezīmes.** expert_import ar sourceId, tad expert_remarks: kopā, atvērtas, kritiskas, pa daļām un atbildīgajiem. Ja found ir 0 vai skaits krasi atšķiras no atzinuma teksta (read_source), pasaki lietotājam, kuras lappuses kods nenolasīja.

3. **Daļa un atbildīgais.** Tikai ja avots to saka: expert_edit ar remarkId, dala vai responsible. Neuzmini; piezīmes bez daļas paliek grupā «nenoteikta» un tās jāpasaka lietotājam.

4. **Atbildes melnraksts katrai atvērtai piezīmei** (kritiskās pirmās). Atrodi pierādījumu ar search_sources, read_source, search_law un, ja Revit pieejams, modeļa lasīšanas rīkiem. Atbildes veids:
   - «Labots» tikai tad, ja esi pārbaudījis, ka labojums ir izdarīts;
   - «Labosim»: ko, kur, kurā daļā, līdz kuram datumam, ja zināms;
   - «Nepiekrītam»: ar likuma punktu vai PU citātu (lappuse, burtisks citāts);
   - «Jāprecizē»: ko trūkst, un kam jautāt.
   Ieraksti write_note: type «answer», title «Atbildes ekspertīzei: <daļa>», refs = piezīmju id, body = tabula «piezīme (lpp.) | atbilde | avots». Viena piezīme bez avota ir «Jāprecizē», ne atbilde.

5. **Labojumu saraksti.** Katrai daļai ar atvērtām piezīmēm expert_fix_list ar dala; «nenoteikta» arī. Sarakstus atdod atbildīgajam aģentam vai lietotājam; uz Revit neko nemaini.

6. **Atbilžu dokuments.** Vajag sāktu nodevumu (list_deliveries, draft: true); ja tāda nav, pajautā lietotājam, kuram nodevumam atbilde pieder, un nesāc to pats.
   - Atzinums ir .docx ar atbilžu kolonnu: docx_outline, tad docx_apply ar sourceId, out (jaunais nosaukums) un set_cell darbībām; oriģināls netiek mainīts; vispirms dryRun.
   - Citādi write_document: virsraksts, projekts, atzinuma nosaukums un datums, tabula pa daļām «Nr. | Piezīme (lpp.) | Atbilde | Labojums | Statuss». Latviski, bez neizpildāmiem solījumiem.

7. **Parādi.** open_panel «prasibas» ar filter «expert». Atbildē: piezīmju skaits pa daļām, cik atbilžu ir gatavas, cik «Jāprecizē», faila nosaukums.

## Gatavs, kad

- Visas atzinuma piezīmes ir panelī, katrai daļai ir labojumu saraksts.
- Katrai atvērtai piezīmei ir atbilde ar avotu vai atzīme «Jāprecizē» ar jautājumu.
- Atbilžu dokuments ir nodevumā, un nav nevienas «Labots» atbildes bez pārbaudes.

## Nedari

- Neaizver piezīmes (expert.setState) un nemaini to citātu.
- Neraksti atbildi no atmiņas: katrai ir avots vai tā ir «Jāprecizē».
- Nemaini atzinuma faila oriģinālu.

**Tālāk:** pēc labojumiem lietotājs aizver piezīmes panelī; /handover-check pirms nodevuma.
