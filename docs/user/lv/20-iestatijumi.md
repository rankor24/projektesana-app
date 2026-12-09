# Iestatījumi

## Kam tā domāta
Šeit tu izvēlies AI pakalpojumu un modeli, ceļus, aģentu ierobežojumus, Asana savienojumu, valodu un izskatu. Viss ir vienā logā, vienā režīmā.

## Ko tu dari šeit
Kreisajā kolonnā ir pieci grupu virsraksti ar lapām:

| Grupa | Lapas |
|---|---|
| Projekts | Ceļi un standarts: biroja standarta PDF, Revit MCP faili, Revit logi, datu mape |
| AI | Pakalpojums un modelis; Rezerve un atkopšana; Izmantojums |
| Aģenti | Komanda un prasmes; Aģentu ierobežojumi |
| Asana | Savienojums; Pamācība (skat. atsevišķo Asana sadaļu) |
| Lietotne | Vispārīgi; Komponentes (skat. sadaļu Revit); Kas jauns; Palīdzība |

1. **Meklē iestatījumu**: ieraksti vārdu latviski vai angliski (piemēram, „tumšs“, „api key“); Enter vai klikšķis atver lapu, ritina līdz iestatījumam un to īsi izgaismo. Taustiņš **/** ievieto kursoru meklēšanas laukā.
2. **Pakalpojums un modelis**: izvēlies *Pakalpojumu*, *Modeli*, *Piepūli*. Tabulā *Pakalpojumi* spied **Pieslēgties ar abonementu** vai ievadi **API atslēgu** un spied **Saglabāt**; **Atslēgties** un **Dzēst atslēgu** to atsauc. Atslēgas glabājas šifrētas.
3. **Rezerve un atkopšana**: *Rezerves pakalpojums*, ko izmanto, kad pakalpojumam ir limits vai beigusies pieteikšanās; **Automātiskā atkopšana**; tabula *Aizturētie pakalpojumi* ar **Atbrīvot**.
4. **Izmantojums**: tabula pa projektiem: *Palaišanas*, *Izmantojums* (tokeni un cena, ja pakalpojums to deva), *Pēdējo reizi*, *Kopā*.
5. **Aģentu ierobežojumi**: palīgi reizē, soļu limiti, viļņa izmaksu robeža.
6. **Vispārīgi**: *Vārds, uzvārds* (tiek rakstīts pie taviem lēmumiem un BCF komentāriem), *Valoda*, *Izskats* (kā sistēmā, tumšs, gaišs).
7. **Kas jauns**: lapa grupā Lietotne.
8. **Palīdzība**: lapa grupā Lietotne.

## Ko dara aģents
Ar rīku `app_settings` aģents meklē iestatījumu, nolasa un maina to. Pats var mainīt: pakalpojumu, modeli, piepūli, rezerves AI, automātisko atkopšanu, palīgu skaitu, soļu limitus, ierobežojumus, izskatu un valodu. Ne vairāk par 10 izmaiņām vienā darbā.

## Zini, ka
- **Atsaukt.** Kad aģents kaut ko nomaina, jebkurā lapā uz 40 sekundēm parādās paziņojums ar **Atsaukt** un **Atvērt**. Izmaiņas paliek arī virs lapas sarakstā *Aģenta izmaiņas iestatījumos*. Ja tu pa to laiku pats esi mainījis to pašu iestatījumu, atsaukšana to nepārraksta un pasaka iemeslu.
- API atslēgas, Asana atslēgas, pieteikšanos, ceļus, savu vārdu un Revit logu atbildēšanu aģents nemaina: viņš parāda **Atvērt iestatījumu**, un tu ievadi pats.
- Valodas maiņa pārlādē logu. Aģenta teksti un dokumenti paliek latviski.
- *Lietotnes datu mape* ir tikai redzama, nevis maināma.
