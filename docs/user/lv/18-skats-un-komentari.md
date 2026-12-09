# Skats un komentāri

## Kam tā domāta
Skatā atver PDF lapas, Word, Excel un Markdown failus, DWG zīmējumus, likumu aktus, IFC modeļus (3D) un salīdzinājumus. Pie tiem raksti komentārus (piezīmes), ko aģents izlasa savā nākamajā ziņā.

## Ko tu dari šeit
1. **Atver failu** sarakstā Avoti, Faili vai Versijas: tas kļūst par cilni. Rindā **Skats** poga ◫ liek divus skatus blakus, ⬒ vienu virs otra, ▭ atgriež uz vienu. Ar diviem skatiem var ieslēgt **kamera** (abu modeļu kamera kustas kopā) un **lapa** (abu dokumentu lapa mainās kopā).
2. **Sānu logi** atveras ar pogām tajā pašā rindā; tos var vilkt un piespraust malās:
   - **Īpašības**: izvēlētā elementa klase, nosaukums, GlobalId, tips, īpašību kopas; poga **→ aģentam**.
   - **Elementu koks**: projekts, ēka, stāvs, elementi; klikšķis uz elementa to iezīmē un aizlido kameru.
   - **IFC metadati**: shēma, projekts, programma, autors, datums, stāvu un elementu skaits.
   - **Faila metadati**: nosaukums, loma, veids, mape.
   - **Komentāri / BCF**: atvērtā faila piezīmes ar stāvokli *atvērta*, *gaida tevi* vai *aizvērta*; pogas **Aizvērt**, **Atvērt vēlreiz**, **Nav labi**. Klikšķis uz piezīmes aizved uz elementu vai lapu.
3. **Komentāru rīki** ir viens logs ar ikonu kolonnu; nosaukumi ir padomos. **Ekrāna apgabals** darbojas jebkurā lapā. Skatā ir arī **Piezīme**, **Līnija**, **Aplis**, **Taisnstūris**, **Zīmēt**, **Skice**; modelim vēl **Izolēt**, **Rādīt visu**, **Krāsot pēc**. Izvēlētā krāsa iet līdzi nākamajam komentāram. Rīks, kam vajag vārdus, atver lodziņu: Enter saglabā, Esc atceļ.
   - PDF lapā: spied **Piezīme**, ieraksti tekstu, tad klikšķini lapā.
   - IFC modelī: vispirms iezīmē elementu; piezīme tiek pie tā ar kameras skatu.
   - Ikona 💬 rāda lapas atvērtos komentārus ar **→ aģentam**, **→ uzdevums**, **aizvērt**.
4. **Novietojums**: rīki sākumā stāv kolonnā blakus čatam. Velc tos, lai tie peldētu, piespraustos jebkurā pusē vai pievienotos cilņu grupai; nomesti uz cita loga malas, tie pielīp kā uzlīme. **Uz kolonnu blakus čatam** tos atgriež. **Logi** → **Atjaunot izkārtojumu** atjauno visu.
5. **BCF**: logā **Komentāri / BCF** poga **Piezīmes → BCF** saglabā piezīmes uz elementiem kā BCF failu projekta eksporta mapē un atver to (Solibri, Navisworks, BimCraft).

## Ko dara aģents
Aģents redz piezīmes (`list_pins`), atbild (`add_comment`), pats liek piezīmi uz lapas vai elementa (`add_pin`) un atzīmē piezīmi kā izpildītu (`resolve_pin`): tad tā gaida tevi. Skatā tas rāda avotu ar citātu (`show_source`), iezīmē, izolē un krāso elementus (`highlight`, `viewer_isolate`, `viewer_colour`), aizlido kameru (`viewer_fly_to`), sadala skatu (`viewer_split`) un zīmē skici (`draw_sketch`).

## Zini, ka
- Piezīmi aizver tikai tu; aģents to var tikai atzīmēt kā izpildītu.
- **Piezīme** un **Skice** modelī prasa iezīmētu elementu ar GlobalId.
- Sānu logi ir tukši, kamēr nav atvērts IFC un iezīmēts elements.
- Katrai lapai (Versijas, Prasības u.c.) ir arī savi komentāru rīki, piemēram, **Pamatojums**.
