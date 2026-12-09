# Faili

## Kam tā domāta
Projekta mapju koks kā Explorerī, ar lietotnes zināšanām virsū: kuram failam ir loma un vai aģents to lasa. Šeit failus atver, meklē un salīdzina; mainīt tos nevar.

## Ko tu dari šeit
1. Augšā izvēlies sakni: **Projekta mape (birojs, tikai lasāms)**, **Nodevumu uzmetumi** vai **Lietotnes dati šim projektam**. Saknes, kuras vēl nav, ir neaktīvas.
2. Mapes atver ar ▸; saturs tiek ielādēts pa vienam līmenim. Arī arhīvi un citi konteineri atveras kā mapes.
3. Lauks meklēšanai filtrē jau ielādēto; **Meklēt** (vai Enter, vismaz 2 burti) meklē visos nosaukumos zem saknes. **Atpakaļ uz koku** atgriež parasto skatu.
4. Failam ir pogas **Atvērt**, **⇄** (salīdzināt ar citu failu, A | B), **+ Fokuss** (nodot aģentam kopā ar nākamo ziņu) un **Explorerī** (atver mapi datorā).
5. Ja mapē vai meklēšanā ir pārāk daudz ierakstu, lietotne rāda pirmos un paziņo, cik nav parādīti; tad meklē precīzāk.

### Kā atveras faili
- **PDF** lietotnes skatā, ar lappusēm, tuvināšanu, teksta un apgabala iezīmēšanu.
- **IFC** 3D skatā; modeļa izmaiņas lietotne nekur nesaglabā, tās ejot caur Revit.
- **DWG** lietotnes zīmējuma skatā; ar kursoru velc, ar riteni tuvini.
- **Word** (.docx, .docm, .dotx) un **Markdown** kā dokuments; **Excel** (.xlsx, .xlsm, .xls) kā tabula ar lapu cilnēm; **Outlook vēstule** (.msg) kā e-pasts. Pie tiem ir **Teksts** (ko lasa aģents) un **Atvērt oriģinālu**.
- **.doc un .rtf** atveras kā PDF, ko sagatavo Word (pirmo reizi līdz pusminūtei); bez Word paliek teksts.
- Pārējo atver datora programma.

## Ko dara aģents
- `list_dir`, `find_files` un `read_file` lasa failus (arī PDF, DOCX, XLSX tekstu). `show_source` un `open_panel` atver failu vai lapu tavā skatā; `view_page` apskata PDF lapu kā attēlu.
- Skatam: `viewer_select`, `viewer_isolate`, `viewer_colour`, `viewer_fly_to`, `viewer_split`, `highlight`.
- Savus failus aģents raksta savā darba mapē lietotnē; ceļš biroja projekta mapē tiek atteikts.

## Zini, ka
- Birojs ir tikai lasāms: arī tavs klikšķis neļauj aģentam tur rakstīt. Uz `1.4_Nodevumi` kopē tu pats.
- Marķējums **nav avots** nozīmē, ka nolasīšana failu nav reģistrējusi un aģents to neredz.
