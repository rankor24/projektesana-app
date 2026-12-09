---
name: handover-check
description: Pārbaude pirms nodevuma: kontrolsaraksts, komplekts, atradumi, termiņi, nodot vai nenodot
kind: app
---

# /handover-check: Nodot vai nenodot

**Kad lietot:** kad nodevuma mape ir sagatavota un lietotājs grasās to nodot; pēc katra lielā labojuma kārtas.

**Rezultāts lietotājam:** viens secinājums NODOT vai NENODOT ar numurētiem iemesliem; katram iemeslam ir vieta (rinda, atradums, dokuments) un kas to labo; atsevišķi saraksts «nav pārbaudīts».

**Rīki:** list_deliveries, delivery_checklist, run_check, list_findings, list_requirements, get_profile, process_status, read_notes, open_panel; process_request_gate tikai 7. solī.
**Ja rīka nav sarakstā:** vispirms ielādē tā grupu ar load_tools (deliveries, viewer, expert, revit_read, revit_edit, docs, asana): daudzi rīki ir paslēpti, līdz grupu ielādē. Tikai ja rīka nav arī pēc tam, rīkojies, kā teikts zemāk.
Ja delivery_checklist nav tavā rīku sarakstā: app_read, call «deliveries.checklist». Nodevumu kā nosūtītu atzīmē tikai lietotājs.

## Soļi

1. **Kuru nodevumu.** list_deliveries: ņem to, kam draft ir norādīts un sent nav. Ja tādu ir vairāki, pajautā, kuru. Ja nav neviena, secinājums ir NENODOT: «nodevums nav sākts», un beidz.

2. **Kontrolsaraksts.** delivery_checklist ar deliveryId. Jāizlasa kopsavilkums un katra rinda ar statusu «trūkst» vai «pārbaudi»: katra ir iemesls vai jautājums. «pamatots» un «neobligāts» nebloķē. Ja ierakstā revit ir kļūdas teksts, lapas nav salīdzinātas ar modeli: ieraksti to sarakstā «nav pārbaudīts».

3. **Komplekta pilnība pa daļām.** Daļu sarakstu ņem no get_profile (sections) un no list_requirements (origin «law», «pu», «bip» ar appliesTo šim nodevumam). Katrai daļai salīdzini ar nodevuma failiem (delivery_checklist, staged): rasējumi, skaidrojošais apraksts, aprēķini, specifikācijas. Ja daļu saraksta nav, rezultāts ir «no data», nevis «kārtībā».

4. **Atradumi.** run_check ar «all», tad list_findings ar state «open». Nodevumu aptur atradums ar severity «error», kam where.deliveryId ir šis nodevums vai nav norādīts nekāds nodevums (tāds pats noteikums, pēc kura strādā poga «Atzīmēt kā nosūtītu»). Brīdinājumus (warning) nosauc, bet tie neaptur. Atsevišķi parādi atvērtos atradumus no «coordination», «bcf» un «expert». list_deliveries rindā lastCheck: ja tā ir tukša, nodevuma pilnību pēc likuma vēl nav pārbaudījusi poga «Sagatavot (pārbaudīt)» Nodevumu panelī; to spiež lietotājs, un līdz tam NODOT nevar teikt.

5. **Termiņi un process.** Kontrolsarakstā grupa «Saskaņojumi»: nesaņemts vai kavēts termiņš ir iemesls. process_status: ja procesa režīms nav ieslēgts, izlaid. Ja ir, nosauc stadiju un vārtus; stadijā S6 reviewed «false» nozīmē, ka ekspertīzes atkārtotā pārbaude nav atzīmēta (to atzīmē eks), un vārtus pieprasīt nevar.

6. **Secinājums.** NODOT tikai tad, ja vienlaikus: nav rindu «trūkst»; katra «pārbaudi» ir izskaidrota vai atrisināta; nav atradumu, kas aptur nodevumu; lastCheck ir; daļu komplekts ir pilns; termiņi nav kavēti. Citādi NENODOT. Formāts:
   «NODEVUMA PĀRBAUDE, projekts, nodevums, datums. Secinājums. Iemesli (numurēti). Nav pārbaudīts. Ieteikums cilvēkam: NODOT / NENODOT.»
   Iekšējā pārbaude neaizstāj ekspertīzi. Konsekvenci starp daļām, noformējumu pēc LBN 202, tāmi un parakstāmo daļu sarakstu lietotne nepārbauda: ieraksti tos sarakstā «nav pārbaudīts», ja nav citas pārbaudes.

7. **Parādi.** open_panel «nodevumi» ar filter = nodevuma id. Ja secinājums NODOT, process ir ieslēgts un tu esi stadijas vadītājs (bpv; S5 vadītājs ir eks), pajautā, vai pieprasīt vārtu lēmumu; tikai pēc «jā» process_request_gate ar kopsavilkumu. Ja lietotājs izlemj nodot, write_note type «decision» ar iemesliem.

## Gatavs, kad

- Secinājums ir nosaukts un katrs iemesls ir saistīts ar rindu, atradumu vai dokumentu.
- Saraksts «nav pārbaudīts» ir atsevišķi, nevis iekļauts «kārtībā».

## Nedari

- Nekopē uz 1.4_Nodevumi, neatzīmē kā nosūtītu un neaizver atradumus.
- Neteic NODOT, ja kaut viena pārbaude ir «no data».
- Nepieņem pamatojumus lietotāja vietā.

**Tālāk:** lietotājs Nodevumu panelī spiež «Sagatavot (pārbaudīt)», tad «Kopēt uz 1.4_Nodevumi…» un «Atzīmēt kā nosūtītu»; /status nedēļas pārskatam.
