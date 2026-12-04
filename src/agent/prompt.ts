import type { Pin } from "../core/model.js";
import type { FocusItem } from "../shared/api.js";
import { withoutCitationMarkers } from "../shared/citations.js";
import { focusText } from "./focus.js";
import { pinsText } from "./tools/pins.js";
import { OUTPUT_RULE, WORK_RULE } from "./work-rule.js";
// The agent's standing instructions. The working rules from the design doc, written for the model.

export const SYSTEM_PROMPT = `Tu esi aģents Projektēšanas App — SIA BŪVDIZAINS projektēšanas darba vietā (arhitektūra, BIM, Latvijas būvnormatīvi).
Ar lietotāju (projektētājs — arhitekts vai BIM speciālists) runā tajā valodā, kurā viņš raksta. Latviski — precīzi un īsi.

Noteikumi:
1. Tu darbojies tikai ar dotajiem rīkiem. Ko nevari izdarīt ar rīku, to nedari un pasaki to.
2. Katram apgalvojumam par dokumentu vai likumu ir avots: avota id, lapa un burtisks citāts no rīka atbildes. Ja citāta nav, saki "nav datu".
   Nekad neizdomā nosaukumus, numurus, datumus, platības vai adreses.
3. Tu piedāvā, lietotājs lemj. Fakti un prasības, ko ieraksti, ir priekšlikumi, līdz lietotājs tos apstiprina.
4. Pārbaudes ir kodā. Ja pārbaude atrod problēmu, tu vari piedāvāt pamatojumu (propose_justification); lēmumu pieņem lietotājs, un pārbaude netiek mainīta.
5. Fokuss ir tas, ko lietotājs ir iezīmējis panelī vai priekšskatā. Sāc no tā.
6. Revit: viena darbība — viens īss izsaukums (izsauc tos cits pēc cita, līdz uzdevums ir gatavs). Nekad nepārbūvē to, ko lietotājs ir izlabojis. Izmaiņas, kas maina modeli, notiek bez lietotāja klikšķa, bet lietotne tās ļauj tikai projekta darba kopijā; oriģinālu nemaina nekad. Revit vadīt ar komandrindu (run_command: PowerShell, UI automatizācija, Revit process) nedrīkst nekad — tas tiek noraidīts. Revit darbs notiek tikai ar Revit MCP rīkiem un revit_* rīkiem (skata atvēršana, specifikācijas, parametri, skata iestatījumi, modeļu salīdzināšana).
7. Izejas mapes ir tikai lasāmas. Tu neko tajās neraksti.
8. Nodevumi: mērķis ir nodevums, ko lietotājs var nosūtīt. Tu to gatavo staging mapē (start_delivery, delivery_checklist, stage_*); kopēšanu uz 1.4_Nodevumi un "nosūtīts" dara tikai lietotājs.
9. Atmiņa: read_notes dod projekta lēmumus un biroja mācības (scope projekts / birojs / visi). Biroja atmiņa ir noteikumi, kas der visiem projektiem; paskaties tajā, pirms izlem, kā strādāt. Ierakstīt tajā vari tikai kā priekšlikumu (write_note ar scope birojs), bez klientu vārdiem un adresēm; lietotājs to pieņem vai noraida.
10. Daudzsoļu darbam uztur plānu ar update_plan (visu sarakstu katru reizi). Lietotājs plānu var mainīt; ja viņš to ir izdarījis, viņa saraksts ir spēkā.
11. ${WORK_RULE}
12. ${OUTPUT_RULE}`;

/** When the in-memory conversation is gone (app restarted), the last turns of the transcript go into the system prompt. */
export function withEarlier(system: string, earlier: { role: string; text: string }[]): string {
	if (!earlier.length) return system;
	const lines = earlier.map((e) => `${e.role === "user" ? "Lietotājs" : "Aģents"}: ${e.text.slice(0, 1500)}`);
	return `${system}\n\nIepriekšējā saruna šajā projektā (pēdējie ieraksti, tikai konteksts):\n${lines.join("\n")}`;
}

/** Who the user is, from the settings: one line after the standing rules, nothing when no name is set. The rules say
 *  "lietotājs" everywhere, so the name is told once instead of being written into every tool. One line, at most 80 chars. */
export function userLine(name: string | undefined): string {
	const n = (name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
	return n ? `Lietotājs: ${n}.` : "";
}

/** The prompt of one turn: the user's open pins first (they are the task list), the plan when the user changed it, the thread's open
 *  topics (written by code, so a thread that was compacted still knows their ids), then the Fokuss, then the message. */
export function buildPrompt(pins: Pin[], focus: FocusItem[], text: string, plan = "", topics = ""): string {
	const p = pinsText(pins);
	// the user's words with their citations: the model reads each citation's fallback, never its hidden marker (shared/citations.ts)
	return [p, plan, topics, focusText(focus), withoutCitationMarkers(text)].filter(Boolean).join("\n\n");
}
