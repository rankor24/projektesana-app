# Koordinācija

## Kam tā domāta

Pārbauda, vai visi projekta daļu IFC modeļi vienojas par koplietotajām koordinātēm: kubs uz pamatpunkta, projekta, zemes un ēkas nosaukumi, IFC shēma, stāvu nosaukumi un augstumi. Modeļus lapa ņem no mapēm 1.2_Projekta dalas.

## Ko tu dari šeit

1. Augšējā joslā pie “Modeļi 3D skatā” atzīmē modeļus, ko rādīt vienā kopīgā 3D ainā. Nekas neatveras pats, jo modelis var būt simtiem megabaitu.
2. Spied *Matrica*. Rindas ir modeļi, kolonnas Novietne, Hierarhija, Stāvi un Vēl jāizlemj. Šūnā ir ķeksis vai labojumu skaits; svītra nozīmē, ka nav ko mērīt (nav IFC).
3. Klikšķini šūnu: logā *Šūnas labojumi* redzi rindas “tagad → kam jābūt”, un ainā paliek tikai šis modelis. Klikšķis uz modeļa nosaukuma tikai izolē modeli. *→ aģentam* nodod šūnas labojumus aģentam.
4. Spied *Atsauce*. Ja atsauces vēl nav, ieraksti BIP vērtības (pamatpunkta X, Y, Z mm, IFC shēma), ja tās zini, un spied *Izveidot atsauci no modeļiem*.
5. Atsaucē vari labot pamatpunktu, pielaidi, kuba nosaukumus, IFC hierarhiju, faila prefiksu un stāvu shēmas (viens stāvs rindā: nosaukums vai nosaukums | augstums mm). Spied *Saglabāt atsauci*. *Pārbūvēt no modeļiem* atsauci pārraksta, un tavi labojumi pazūd.
6. Tur pat: *Instrukcija Revit* dod soļus koplietotajām koordinātēm ar šī projekta vērtībām un saglabā tos Atmiņā; *HTML atskaite* saglabā pārskatu; ja ir nodevuma melnraksts, izvēlies to pie “uz nodevumu…” un spied *Ielikt*.
7. Ķeksis “ar atvērtā Revit dokumenta līmeņiem” mēra arī atvērto Revit modeli, bet tikai stāvus.

## Ko dara aģents

- Rīks coordinates_guide dod projekta koplietoto koordinātu instrukciju; kopā ar to strādā prasme revit-shared-coordinates-z.
- Koordinācijas atradumus aģents lasa ar list_findings un atjauno ar run_check; atsauces saglabāšana vai pārbūve prasa tavu apstiprinājumu.
- Aģents modeļus nelabo.

## Zini, ka

- Šeit nekas netiek rakstīts modeļos: labojumus izdari Revit pats.
- Atsauci lapa uzbūvē no tā, par ko modeļi vienojas. Tava ievadītā BIP vērtība ir svarīgāka, ja vien visi modeļi ar kubu nepiekrīt citai; BIP tabulu lietotne vēl nelasa.
- Pirmā modeļu nolasīšana var aizņemt laiku.
- Piezīmes ir arī atradumi cilnē Atradumi (Prasības), un nodevuma kontrolsarakstā rinda par koplietotajām koordinātēm parāda, ja modelim tādas ir.
