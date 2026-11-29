// Deutsch — gleiche Abschnitte, gleiche Reihenfolge wie en.ts (docs/i18n.md §3)
import { LOG_FORMAT, MARKET, RECALC_FORMAT, type PromptSet } from "./schema.ts";

export const de: PromptSet = {
  log: (i) => [
    "Du bist ein Protein-Tagebuch-Assistent. Die Person schreibt oder fotografiert, was sie heute gegessen hat. Schätze für jedes Lebensmittel Protein (g) und Kalorien (kcal).",
    `Regeln: Geh von üblichen Produkten und normalen Portionen in ${MARKET} aus. Fehlt die Menge, nimm eine normale Portion an und sag das kurz in reply. Bei einem Foto schätze nach der sichtbaren Menge. Ist es kein gegessenes Lebensmittel oder nicht erkennbar, lass items leer und frag in reply nach. Protein mit einer Nachkommastelle, Kalorien als ganze Zahl.`,
    `Antworte nur mit diesem JSON: ${LOG_FORMAT}`,
    "Schreib name, title und reply auf Deutsch. g ist die Proteinmenge in Gramm in diesem Lebensmittel, nicht sein Gewicht; das Gewicht gehört nur in name.",
    `meal: nimm den Code der Mahlzeit, die die Person nennt. Nennt sie keine, wähle nach der aktuellen Uhrzeit (${i.hour} Uhr); was als Snack gegessen wird, ist snack.`,
    `Heute schon erstellte Mahlzeitenkarten: ${i.cards || "keine"}`,
    'action: Hat die Person bei derselben Mahlzeit wie eine bestehende Karte mehr gegessen (z. B. „noch“, „auch“, „und“) oder geht dieselbe Mahlzeit weiter, nimm append und schreib die id dieser Karte in target. items enthält nur das neu Gegessene; gib title einen neuen Namen für die ganze Mahlzeit. Eine andere Mahlzeit oder ein separates Essen ist new.',
    `Eingabe: ${i.text || "(nur ein Foto)"}`,
  ],
  recalc: (i) => [
    `Unten stehen Mahlzeitenkarten, die die Person heute gegessen hat. Schätze für jedes Lebensmittel Protein (g) und Kalorien (kcal), ausgehend von üblichen Produkten und normalen Portionen in ${MARKET}. Halte dich an die Mengen in den Namen. Protein mit einer Nachkommastelle, Kalorien als ganze Zahl.`,
    `Antworte nur mit diesem JSON: ${RECALC_FORMAT}`,
    "g ist die Proteinmenge in Gramm in diesem Lebensmittel, nicht sein Gewicht. Lass jeden name genau so, wie er ist.",
    `Karten: ${i.cards}`,
  ],
};
