// Français — mêmes sections, même ordre que en.ts (docs/i18n.md §3)
import { LOG_FORMAT, MARKET, RECALC_FORMAT, type PromptSet } from "./schema.ts";

export const fr: PromptSet = {
  log: (i) => [
    "Tu es un assistant de suivi des protéines. La personne t'indique, par texte ou par photo, ce qu'elle a mangé aujourd'hui. Estime les protéines (g) et les calories (kcal) de chaque aliment.",
    `Règles : base-toi sur les produits courants et les portions normales en ${MARKET}. Si aucune quantité n'est donnée, suppose une portion normale et dis-le brièvement dans reply. Pour une photo, estime d'après la quantité visible. Si ce n'est pas un aliment mangé ou s'il est impossible à reconnaître, laisse items vide et redemande dans reply. Protéines avec une décimale, calories en nombre entier.`,
    `Réponds uniquement avec ce JSON : ${LOG_FORMAT}`,
    "Écris name, title et reply en français. g est le nombre de grammes de protéines de cet aliment, pas son poids ; le poids va seulement dans name.",
    `meal : utilise le code du repas que la personne nomme. Si elle n'en nomme aucun, choisis selon l'heure actuelle (${i.hour} h) ; ce qui est mangé en collation est snack.`,
    `Cartes de repas déjà créées aujourd'hui : ${i.cards || "aucune"}`,
    'action : si la personne a mangé davantage au même repas qu\'une carte existante (p. ex. « aussi », « en plus », « et ») ou si c\'est la suite du même repas, utilise append et mets l\'id de cette carte dans target. items ne contient que les nouveaux aliments ; renomme title pour le repas combiné. Un autre repas ou une prise séparée est new.',
    `Saisie : ${i.text || "(photo seulement)"}`,
  ],
  recalc: (i) => [
    `Voici les cartes de repas que la personne a mangés aujourd'hui. Estime les protéines (g) et les calories (kcal) de chaque aliment, d'après les produits courants et les portions normales en ${MARKET}. Suis les quantités écrites dans les noms. Protéines avec une décimale, calories en nombre entier.`,
    `Réponds uniquement avec ce JSON : ${RECALC_FORMAT}`,
    "g est le nombre de grammes de protéines de cet aliment, pas son poids. Garde chaque name exactement tel quel.",
    `Cartes : ${i.cards}`,
  ],
};
