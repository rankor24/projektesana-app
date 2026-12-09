# Datu drošība

## Kam tā domāta
Kur lietotne glabā datus, ko aģenti drīkst un nedrīkst aiztikt un ko nosūtīt, ja kaut kas nestrādā.

## Ko tu dari šeit
1. **Atrodi datu mapi**: Iestatījumi → Projekts → Ceļi un standarts → *Lietotnes datu mape* rāda ceļu (parasti `%APPDATA%\Projektesana`). Tā ir tikai redzama. Datu mape paliek arī pēc lietotnes pārinstalēšanas vai noņemšanas.
2. **Atsauc aģenta izmaiņu**: aģenta darba kartītē zem *Izmaiņas, ko var atsaukt* katrai izmaiņai ir poga **Atsaukt**: tā atgriež, kā bija, un nekas netiek dzēsts.
3. **Ziņo par problēmu**: Atmiņa → *Aģentu atmiņa* → *Lietotnes problēmas*. Aģenta ziņojumus var kopēt ar **Kopēt visas atvērtās**.
4. **Avārija vai dīvaina uzvedība**: nosūti failu `%APPDATA%\Projektesana\logs\app.log`, tuvāko laiku, ko tu spiedi, un projekta kodu. Ja runa par Revit uznirstošajiem logiem, pievieno arī `revit-dialogs.jsonl` no datu mapes.

## Ko dara aģents
- Ja aģents pamana lietotnes kļūdu (trūkst rīka, nepareizs nolasījums, avārija), viņš to ieraksta ar `report_app_issue`. Ziņojums nonāk lietotnes problēmu sarakstā un pats aiziet uz biroja serveri; ja serveris nav sasniedzams, tas aiziet, kad dators ir biroja tīklā. Katrs kolēģis savā Atmiņā redz sava ziņojuma stāvokli.
- Aģenta rīki raksta tikai lietotnes datu mapē. Darbs, kam vajag tavu piekrišanu, parādās kā kartīte ar pogām **Atļaut** un **Noraidīt**. Poga **Auto** čatā atbild uz tām bez klikšķa, bet aizliegumus (biroja mapes, darba kopijas pārbaude) neskar.

## Zini, ka
- **Biroja mapes ir tikai lasāmas.** Lietotne tajās neraksta nekad. Vienīgais izņēmums ir tavs klikšķis, kas nokopē nodevumu uz `1.4_Nodevumi\<veids>\<YYMMDD>`; Auto režīms uz to neatbild.
- **Revit oriģināls netiek mainīts**: aģents strādā darba kopijā (`_WORK.rvt`) projekta datu mapē (skat. Revit sadaļu).
- Katram projektam ir sava mape `projects\<BD kods>`: tur ir darba kopijas, eksporti un tikko aizstāto failu kopijas (`checkpoints`). Pirms katras izmaiņas iepriekšējā faila versija tiek saglabāta.
- **Rezerves kopijas** (mapē `backups`): katrā startā datētas mazo failu kopijas (iestatījumi, projektu saraksts, izkārtojums; pēdējās 15) un reizi dienā darba ierakstu arhīvs (atradumi, uzdevumi, piezīmes, čats; pēdējās 5). Modeļi un zīmējumi netiek dublēti: to oriģināli ir biroja mapēs. No katra Revit modeļa darba kopijas numurētajām rezerves kopijām (`.0001.rvt`) paliek tikai jaunākā.
- API atslēgas un Asana atslēgas glabājas šifrētas; vairs netiek rādītas.
- Vienlaikus darbojas viena lietotnes kopija.
