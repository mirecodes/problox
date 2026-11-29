// The answer contract shared by every language (docs/i18n.md §4). Never translated.
// The leading underscore keeps Vercel from deploying this folder as API routes.

/** meal codes Claude must use, whatever the language */
export const MEAL_CODES = ["breakfast", "snack", "lunch", "dinner", "extra"] as const;

export const LOG_FORMAT =
  '{"action":"new|append","target":"<card id when action is append>","meal":"breakfast|snack|lunch|dinner|extra","title":"<short dish name>","items":[{"name":"<food and estimated amount>","g":<protein grams>,"kcal":<integer>}],"reply":"<one or two sentences>"}';

export const RECALC_FORMAT =
  '{"cards":[{"id":"<card id>","items":[{"name":"<unchanged>","g":<protein grams>,"kcal":<integer>}]}]}';

/** where portions and products are assumed to come from */
export const MARKET = "Switzerland";

export interface LogInput {
  text: string; // already capped at 1,000 characters; "" when only a photo was sent
  hour: number; // 0–23, the user's region
  cards: string; // JSON of today's cards (at most 12), or "" when there are none
}
export interface RecalcInput {
  cards: string; // JSON of the cards to recalculate (at most 12)
}

/** every language module exports this; a prompt is its sections joined by newlines */
export interface PromptSet {
  log: (i: LogInput) => string[];
  recalc: (i: RecalcInput) => string[];
}
