# Kā lietotne ir uzbūvēta

## Kam tā domāta
Visas lietotnes karte vienā lapā: kur kas atrodas, kā pārvietot logus un kur lietotne glabā datus. Pārējās Palīdzības lapas apraksta katru lapu atsevišķi.

## Ko tu dari šeit
1. **Kreisā josla** ved uz lapām trīs grupās: *Projekts* (Pārskats, Grafiks, Telpas, Prasības), *Dati* (Avoti, Faili, Normatīvi, Atmiņa), *Nodošana* (Nodevumi, Versijas, Koordinācija). Apakšā ir Sarunas, Prasmes, Aģenti, Žurnāls, Iestatījumi un **Sakļaut**.
2. **Lapas un saraksti.** Pārskats, Grafiks, Nodevumi, Versijas un Koordinācija aizņem darba laukumu. Telpas, Prasības, Avoti, Faili, Normatīvi, Atmiņa un Žurnāls atveras kā cilne labajā panelī; otrs klikšķis uz joslas ikonas to aizver. Sarunas atveras kā sānpanelis.
3. **Skats vidū** rāda atvērtos failus (PDF, IFC modeli, DWG, Word, Excel), katru savā cilnē. Pogas ◫ un ⬒ skata augšā liek divus skatus blakus vai vienu virs otra.
4. **Aģenta čats** ir pa kreisi no darba laukuma un vienmēr ieslēgts: to var sakļaut, ne aizvērt. Ar **@** izvēlies speciālistu, failu pievieno ar Ctrl+V vai ievelkot. Aģenta jautājumus apstiprini ar **Atļaut** vai **Noraidīt**.
5. **Logi.** Katrs logs ir cilne joslā. Velc cilni laukā, lai tā kļūst peldoša; velc pie malas, kur iedegas zona «Piespraust pa kreisi / pa labi / augšā / apakšā»; nometot uz citas joslas, tā kļūst par cilni. Peldošu logu vari vilkt ar Alt, mainīt tā izmēru no malām, minimizēt (apakšā parādās poga) un ar dubultklikšķi uz joslas palielināt.
6. **Logi ▾** augšā rāda šīs lapas logus ar atzīmi; **Atjaunot izkārtojumu** liek visu atpakaļ. Izkārtojums tiek atcerēts.
7. **Ctrl+K** atver ātro meklēšanu: lapas, projekti, projekta avoti, aģenta uzdevumi, nesen atvērti faili un «Salīdzināt divus failus…».
8. **Iestatījumi → Lietotne:** *Vispārīgi* maina valodu (English / Latviešu) un izskatu; *Kas jauns* stāsta, ko katra versija mainījusi tavā darbā; *Palīdzība* ir šīs lapas.

## Ko dara aģents
Aģents strādā tikai ar rīkiem: ar `open_panel` atver lapu, ar `show_source` parāda dokumenta lapu ar iezīmētu citātu. Tavus lēmumus (pieņemt faktu, kopēt uz 1.4_Nodevumi) viņš tikai piedāvā, un tie gaida tavu klikšķi. Logu izkārtojumu viņš nemaina.

## Zini, ka
- Lietotnes dati (iestatījumi, projektu dati, žurnāli, `layout.json`) ir mapē `%APPDATA%\Projektesana`; precīzu ceļu rāda *Iestatījumi → Ceļi un standarts → Lietotnes datu mape*.
- Biroja projektu mapes lietotnei un aģentiem ir tikai lasāmas.
- Valodas maiņa skar tikai saskarni: aģenta teksti un dokumenti paliek latviski.
