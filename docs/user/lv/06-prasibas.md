# Prasības

## Kam tā domāta

Vienots saraksts ar visu, kas projektam jāizpilda: likums pēc projekta profila, PU, BIP, TN, būvatļauja un biroja standarts. Šeit redzi arī pārbaužu atradumus un ekspertīzes atzinuma piezīmes. Lapai ir trīs cilnes: Prasības, Atradumi, Ekspertīze.

## Ko tu dari šeit

**Prasības**
1. Spied *Atjaunot no profila un dokumentiem*, lai saraksts tiktu pārbūvēts. Vispirms apstiprini profilu panelī Projekti.
2. Sašaurini sarakstu ar filtriem (avots, stadija, sadaļa, statuss) vai meklē tekstā.
3. Klikšķis uz rindas rāda citātu: likuma punktu ar saiti uz likumi.lv un redakcijas datumu vai dokumenta lappusi, ko atver priekšskatījumā.
4. Priekšlikumiem spied *Apstiprināt* vai *Noraidīt*. Noraidīto vari *Atjaunot*.

**Atradumi**
1. *Palaist visas pārbaudes*, tad skaties atvērtos, pieņemtos un novērstos atradumus.
2. Atradumu, kas var palikt, *Pieņemt ar pamatojumu* (pamatojums obligāts). Ja aģents ir piedāvājis pamatojumu, spied *Pieņemt šo pamatojumu*. Pieņemto vari *Atvērt atkal*.
3. *→ aģentam* pievieno atradumu Fokusam; *atvērt* parāda vietu dokumentā.
4. *BCF eksports* saglabā atvērtos un pieņemtos atradumus kā BCF 2.1 (Solibri, Navisworks, BimCraft); mape atveras pati. *BCF imports* ielasa .bcf vai .bcfzip tēmas kā atradumus, sakārtotus pa disciplīnām.

**Ekspertīze**
1. Izvēlies dokumentu, kas ir ekspertīzes atzinums, un spied *Nolasīt atzinumu*. Dokuments Avotos iegūst lomu “Ekspertīzes atzinums”.
2. Piezīmes ir sagrupētas pa daļām, kritiskās pirmās. Katrai spied *Izpildīts* vai *Nav aktuāls* (ar pamatojumu); daļu un atbildīgo vari labot.
3. Pie katras daļas poga *saraksts* dod labojumu sarakstu, ko vari *Kopēt*.

## Ko dara aģents

- Rīki: list_requirements, add_requirement (tikai priekšlikums ar pārbaudītu citātu), list_findings, run_check, propose_justification; ekspertīzei expert_import, expert_add, expert_remarks, expert_fix_list.
- Prasmes: /checks-run (pārbaudes, atradumi, piezīmes pie vietām) un /expert-start (atbildes uz atzinumu).
- Aģents atradumu vai piezīmi nevar ne pieņemt, ne aizvērt: to dari tikai tu.

## Zini, ka

- Atradums ar smagumu “error” aptur nodevumu, “info” neaptur.
- Pārbaude pati netiek mainīta: ja situācija ir pieļaujama, to pieņem ar pamatojumu, un lēmums ar tavu vārdu, datumu un pamatojumu paliek ierakstīts atradumā.
- Ja kods atzinumā neatrod nevienu piezīmi (izkārtojums nav no zināmajiem), palūdz aģentam tās izlasīt un pievienot. Atvērtās ekspertīzes piezīmes ir arī atradumi, tāpēc nonāk BCF eksportā.
- Šeit nekas nemaina ne modeli, ne dokumentu.
