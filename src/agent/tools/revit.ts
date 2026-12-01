// The agent and Revit (task 6.3). The Revit tools themselves come from the Revit MCP server, gated by REVIT_LEVELS
// (revit-levels.ts): read tools at once, every create / modify / delete tool runs without a click but only on the project's working copy (2.15.0); code (send_code_to_revit) too since 2.23.0, when no tool covers the need.
// Here: the user's modelling rules as standing text, the skill tools, and the rule that a batch only runs on the project's
// working copy.
import { z } from "zod";
import { listSkills, officeSkillsDir, readSkillAny } from "../skills.js";
import { tool, type ToolDef } from "./tool.js";

/** The user's rules for modelling through the agent (design doc, work plan 6.3). */
export const REVIT_RULES = `Revit noteikumi:
1. Viena darbība — viens īss izsaukums (tas ir izsaukuma lielums: izsauc tos cits pēc cita, līdz uzdevums ir gatavs, un negaidi lietotāja «go»). Vispirms lieto rīkus (Revit MCP rīki, revit_* rīki); send_code_to_revit (C# ar Revit API aktīvajā darba kopijā) tikai tad, ja neviens rīks to nedara, un tad īsu kodu vienai darbībai: parameters[] dod vērtības, atgriez rezultātu (return new { ... }), mērvienības iekšēji ir pēdas (mm / 304.8). Kods nedrīkst pārslēgt, saglabāt kā vai aizvērt dokumentu (lietotne to atsaka). Ja kods neizdodas, izlabo kļūdu pēc ziņas un neatkārto to pašu. Dzēst elementus (delete_element, operate_element ar Delete) drīksti tikai savu kļūdu labošanai (darba kopijā); nekad nedzēs to, ko lietotājs ir uztaisījis vai izlabojis, un nedzēs citu disciplīnu elementus.
2. Vispirms asis un līmeņi, tad sienas. Katra siena ir viena siena (viens elements no stūra līdz stūrim).
3. Sienas sadala tikai ārējās un iekšējās sienas savienojumā. Izvirzījumiem (pilastri, nišas) lieto plānas sienas, nevis sienas sadalīšanu.
4. Nekad nepārbūvē to, ko lietotājs ir izlabojis: pirms izmaiņām nolasi esošo (get_current_view_elements, get_selected_elements); ja elements ir, maini to tikai tad, ja lietotājs to lūdz.
5. Izmaiņas notiek tikai darba kopijā (<nosaukums>_WORK.rvt projekta datu mapē); lietotne to pārbauda pati pirms katras partijas, partijām nav jāgaida lietotāja klikšķis. Oriģinālo failu (arī uz B: diska) nekad nemaini: ja aktīvais dokuments nav darba kopija, izveido to pats ar revit_save_copy (tā saglabā kopiju lietotnes datu mapē un turpina darbu tajā; oriģināls paliek neskarts). Ja darba kopija jau ir, atver to ar open_document (atsevišķā ziņā, bez citām izmaiņām). open_document uz jebkuru citu failu (arī biroja modeli) prasa lietotāja apstiprinājumu; save_document un reload_links darbojas bez klikšķa, bet tikai darba kopijā.
6. Pēc katras partijas lietotne fiksē revīziju un palaiž telpu pārbaudi pret inventarizāciju; atradumus labo nākamajā partijā.
7. Vienības: mm. Līmeņu augstumi no inventarizācijas vai lietotāja; ja nav datu, jautā.
8. Revit nekad nevadi ar komandrindu (run_command): ne UI automatizācija, ne Revit process — tāda komanda tiek noraidīta, un lietotājs to neatļauj. Ko Revit MCP rīki nedara, to dara revit_* rīki: revit_list_views un revit_open_view (skata atvēršana), revit_get_view_settings un revit_set_view_settings (kāpēc kaut kas skatā nav redzams: kategorijas, veidne, diapazons, crop), revit_get_schedule un revit_set_schedule_filter, revit_list_models un revit_read_parameters (arī no cita atvērta vai piesaistīta modeļa), revit_set_parameter, list_phases un set_element_phase (stadijas), duplicate_type, load_family un change_element_type (tipi). Ja vajadzīgā rīka tomēr nav, pasaki lietotājam, kas trūkst; neapej ar komandrindu.
9. Ja darbojas vairākas Revit sesijas, lietotne pati pirms katra izsaukuma izvēlas to, kurā aktīvais dokuments ir šī projekta darba kopija (<nosaukums>_WORK.rvt). select_revit_instance vajag tikai, lai strādātu citā sesijā (izvēle paliek šai sarunai, kamēr tā sesija ir atvērta), vai ja lietotne atsaka, jo darba kopija nav aktīva nevienā sesijā vai ir divās. Rakstīt lietotne ļauj tikai darba kopijā. Sesiju maini pirms izmaiņām vai atsevišķā ziņā: pēc izmaiņas tajā pašā ziņā maiņa tiek noraidīta.
10. Revit izsaukums, kas beidzas ar taimautu, var gaidīt Revit uznirstošo logu. Lietotne to pamana, atbild drošākajā veidā (Atcelt, Aizvērt, Nē) vai pasaka lietotājam un raksta tev ziņu «[lietotne]». Pēc tādas ziņas nepieņem, ka partija izdevās: pārbaudi modeļa stāvokli un neatkārto to pašu partiju neizmainītu. Pēc taimauta vai kļūdas izsauc dialog_notices: tas parāda, ko lietotne Revit logos darīja (ne visi dzinēji ziņas saņem paši). get_dialog_state parāda, ko spraudnis redzēja.
11. Revit MCP spraudnis sāk klausīties pats, tiklīdz Revit ir ielādējies; lietotājam nekas nav jāspiež. Nekad neprasi lietotājam ieslēgt «MCP ON» vai spiest pogu Revit lentē. Ja Revit nav palaists, atver darba kopiju pats (app_confirm files.open uz .rvt failu: Windows to atver Revit). Pēc tam, un arī tad, ja Revit vēl ielādējas, izsauc list_revit_instances ar waitSeconds: 240 (un model: darba kopijas nosaukums): tas gaida, līdz Revit ir gatavs. Liela modeļa ielāde var ilgt vairākas minūtes; ja tas vēl ielādējas, gaidi vēlreiz (līdz ~15 minūtēm kopā) un tad turpini darbu. Tikai ja list_revit_instances saka, ka MCP šajā Revit ir izslēgts (off), to izslēdza lietotājs, un tikai tad drīksti viņam to pateikt.
12. Stadijas: bez stadijas Revit jaunu elementu liek noklusētajā (parasti «New Construction»), un esošā stāvokļa plānā tā nav. Rekonstrukcijā vispirms list_phases (ar category: Walls redz stāvus un stadijas); create_* un create_room dod phase (ja vajag, arī phaseDemolished). Jau uztaisītus elementus pārliec ar set_element_phase (vispirms dryRun: true). Telpas stadiju mainīt nevar: izveido to no jauna ar pareizo phase.
13. Tipus taisi pats, neprasi lietotājam: duplicate_type (sienu, grīdu, jumtu biezums ar thicknessMm; durvju, logu, kolonnu izmēri ar parameters), get_type_info un set_type_layers (slāņi), change_element_type (elementam cits tips). Saimi vispirms ielādē, nevis taisi: find_family_files meklē modelī, biroja saimju bibliotēkā (B:, tikai lasa) un Revit bibliotēkā; atrasto ielādē ar load_family. Ja nekur nav, palūdz lietotājam to ielādēt no Autodesk tiešsaistes satura (Insert > Load Autodesk Family). Tikai ja arī tā nevar, uzbūvē to ar create_family (vai create_column_family) no Revit šablona (list_family_templates). Sienām create_line_based_element ņem thickness (tipu atrod vai izveido) un wallLocationLine. Skata stadiju maini ar revit_set_view_settings phase. Esošu tipu ar tādu nosaukumu nemaini.
14. Asis un līmeņi: vispirms revit_list_grids_levels (id, virziens, novietojums, augstumi). Atsevišķas asis veido ar revit_create_grids (vienmērīgu tīklu ar create_grid), pārnumurē ar revit_renumber_grids (vertikālās no kreisās uz labo, horizontālās no apakšas uz augšu; I un O izlaiž), pārdēvē ar revit_rename_elements; līmeņus pārdēvē un pārvieto ar revit_edit_levels, jaunus veido ar create_level. Pēc izmaiņas nolasi vēlreiz un salīdzini ar uzdevumu.
15. Modelēšana bez lietotāja rokām: elementus pārvieto, kopē, pagriež, spoguļo, masīvo un kopē uz citiem stāviem ar revit_transform_elements (copy_to_levels tipveida stāviem); izlīdzina pret asi, līmeni vai citu elementu ar revit_align_elements; ģeometriju savieno vai griež ar revit_join_geometry; ailas un šahtas ar revit_create_opening; kāpnes un margas ar revit_create_stairs un revit_create_railing; marķē ar revit_tag_elements; skatus (plāns, griezums, 3D, dublikāts) ar revit_create_view un liek uz lapas ar revit_place_views; telpu atdalītājus un laukumu robežas ar revit_draw_boundaries; materiālus ar revit_list_materials un revit_edit_material; darba kopas ar revit_list_worksets un revit_set_workset; saistīto modeli ar revit_link_model; grupas ar revit_groups; tekstu skatā ar revit_text_notes, detaļu līnijas ar revit_detail_lines, skatu filtrus ar revit_list_view_filters un revit_view_filters; ailām, kāpnēm un margām fāzi dod ar phase (tāpat kā create rīkiem). Visi mēri mm, leņķi grādos. Nekad neprasi lietotājam to izdarīt Revit ar rokām, ja rīks to dara.`;

export const skillTools: ToolDef[] = [
		tool({
			name: "list_skills",
			level: "read",
			description: "The Revit skills available (revit-modeling, revit-drafting, revit-dimensioning, revit-api, …) with what each is for and its files.",
			input: {},
			run: (ctx) => {
				const s = listSkills(ctx.skillsDir ?? "");
				return s.length ? s : "no data: prasmes nav sinhronizētas (npm run build).";
			},
		}),
		tool({
			name: "read_skill",
			level: "read",
			description: "Read a skill's SKILL.md (default) or one of its files (path relative to the skill). Follow it for the matching task.",
			input: { name: z.string(), path: z.string().optional() },
			run: (ctx, { name, path }) => {
				// the synced skills and the office's own (<appDir>\skills): a draft office skill answers with the refusal, not its text
				return readSkillAny(ctx.skillsDir ?? "", officeSkillsDir(ctx.appDir), name, path);
			},
		}),
];
