---
name: asana-in
description: Šī projekta Asana uzdevumi kā piedāvāti lietotnes uzdevumi; jautājumi atpakaļ uz Asana
kind: app
---

# /asana-in: Asana uzdevumi projekta uzdevumu sarakstā

**Kad lietot:** kad lietotājs saka, ka Asana ir jauni uzdevumi šim projektam; darba dienas sākumā; kad aģentam par Asana uzdevumu jāuzdod jautājums pasūtītājam.

**Rezultāts lietotājam:** Asana uzdevumi, kas piesaistīti šim projektam un vēl nav lietotnē, ir piedāvāti kā uzdevumi ar termiņu un saiti uz Asana; viņš tos pieņem vai noraida. Neskaidrie jautājumi ir aizsūtīti uz Asana.

**Rīki:** app_calls, app_read (asana.status, asana.personalTasks, asana.queue), list_tasks, create_task, asana_get_task, asana_ask_human, asana_post_comment, asana_list_tasks, open_panel.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja asana_* rīku nav sarakstā, ielādē grupu ar load_tools (groups: «asana»). Pirms 2. soļa app_read «asana.status»: ja humanToken ir false, lietotāja personīgais Asana konts nav pieslēgts un personalTasks būs tukšs; ja blocked nav tukšs, pasaki to. Pieslēgšana ir Iestatījumi → Asana (to dara lietotājs); tad beidz.

## Soļi

1. **Kurš projekts.** app_calls ar find «asana»: atbildē ir project, atvērtā projekta numurs. Ar to atlasi tikai šī projekta uzdevumus; citu projektu uzdevumus neaiztiec.

2. **Kas ir Asana.** app_read «asana.personalTasks» ar argumentu [true] (jauns lasījums): lietotāja paša atvērtie uzdevumi ar project, projectId, due, url un section. Paturi tos, kuru projectId ir šī projekta numurs. Rindas ar projectId = null nepieder nevienam lietotnes projektam: nosauc tās un neiekļauj. Aģenta rinda (asana_list_tasks vai app_read «asana.queue») ir uzdevumi, ko aģents jau izpilda atsevišķās sarunās; tos nekopē, tikai pieminē.

3. **Kas jau ir lietotnē.** list_tasks (visi stāvokļi). Uzdevums jau ir, ja tā piezīmē (note) ir tā paša Asana uzdevuma saite. Dublikātu neveido.

4. **Piedāvā.** Katram jaunajam: create_task ar title (Asana nosaukums bez izmaiņām), due (GGGG-MM-DD, ja Asana ir termiņš; citādi bez), note: «Asana: <saite>; sadaļa: <section>». Uzdevums paliek «piedāvāts», kamēr lietotājs to pieņem. Nelīmē Asana apraksta tekstu un neizdomā termiņus un prioritātes.

5. **Neskaidrais atpakaļ uz Asana.** Ja uzdevums ir neskaidrs (nav termiņa, nav skaidrs, kas jādara), izlasi to ar asana_get_task (apraksts un pēdējie komentāri) un vispirms mēģini atbildi atrast projekta datos.
   - Jautājums par uzdevumu, ko šī saruna pati izpilda: asana_ask_human ar vienu precīzu jautājumu latviski; pēc tā beidz darbu, atbilde atmodinās sarunu.
   - Jautājums par citu uzdevumu: asana_post_comment ar taskGid; komentāru vispirms parādi lietotājam, un tas izies tikai pēc viņa klikšķa.

6. **Parādi.** open_panel «grafiks». Atbildē: cik Asana uzdevumu šim projektam, cik piedāvāti, cik jau bija, cik palika bez projekta; kuri jautājumi aizgājuši uz Asana.

## Gatavs, kad

- Katrs šī projekta Asana uzdevums ir vai nu lietotnē (agrāk vai tagad), vai nosaukts ar iemeslu, kāpēc nav.
- Nav dublikātu un nav citu projektu uzdevumu.
- Katrs jautājums uz Asana ir pateikts lietotājam ar tekstu.

## Nedari

- Neaizver, nepieņem un neizpildi uzdevumus lietotnē: tos dara lietotājs.
- Neuzdod Asana uzdevumu aģentam un neatļauj svešu pasūtītāju: tās ir lietotāja pogas (assignToAgent, approve).
- Nepievieno Asana failus un nemaini tās laukus, ja lietotājs to nelūdz.

**Tālāk:** pieņemtos uzdevumus lietotājs plāno Grafiks panelī; uzdevumu, kas jāizpilda aģentam, lietotājs Asana uzdod aģenta botam.
