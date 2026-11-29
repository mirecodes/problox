// UI text by key. English (en.json) is the skeleton; every other file has exactly the same keys.
// Rules and the comparison check: docs/i18n.md.
import de from "./de.json";
import en from "./en.json";
import fr from "./fr.json";
import ja from "./ja.json";
import ko from "./ko.json";
import zh from "./zh.json";

export const LANGS = [
  ["en", "English"], ["ko", "한국어"], ["ja", "日本語"], ["zh", "中文"], ["de", "Deutsch"], ["fr", "Français"],
] as const;
export type Lang = (typeof LANGS)[number][0];
export const isLang = (v: unknown): v is Lang => LANGS.some(([l]) => l === v);

const TABLES: Record<Lang, Record<string, string>> = { en, ko, ja, zh, de, fr };

/** a message that is translated later: a key plus its variables */
export interface Msg {
  k: string;
  v?: Vars;
}
export type Vars = Record<string, string | number | Msg | Msg[]>;

/** text for key in lang, falling back to English, with {name} placeholders filled. Msg values are translated too. */
export function tr(lang: Lang, key: string, vars?: Vars): string {
  const s = TABLES[lang][key] ?? TABLES.en[key] ?? key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, name: string) => {
    const v = vars[name];
    if (v == null) return m;
    if (Array.isArray(v)) return v.map((x) => tr(lang, x.k, x.v)).join(" · ");
    return typeof v === "object" ? tr(lang, v.k, v.v) : String(v);
  });
}

const LOCALE: Record<Lang, string> = { en: "en-GB", ko: "ko-KR", ja: "ja-JP", zh: "zh-CN", de: "de-DE", fr: "fr-FR" };
/** "November 2026", "2026년 11월", "2026年11月" … */
export const monthYear = (d: Date, lang: Lang) => new Intl.DateTimeFormat(LOCALE[lang], { year: "numeric", month: "long" }).format(d);
/** "Sunday", "일요일", "日曜日" … */
export const weekday = (d: Date, lang: Lang) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long" }).format(d);
