import { ADD, CAP, ENDS, MEALS, SNACK_MEALS } from "../data/meals";
import type { Msg } from "../i18n";
import type { Block, DayState, GoalKey, LogItem, Meal, MealKey, Profile } from "../types";

export const ALL_MEALS: Meal[] = [...MEALS, ...SNACK_MEALS];
export const BY_KEY = Object.fromEntries(ALL_MEALS.map((m) => [m.k, m])) as Record<MealKey, Meal>;
export const SHELF_ORDER: MealKey[] = ["b", "s1", "l", "s2", "d", "e"];
export const PROTEIN_MAX = 180;

export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/* ---------- region: the day (and meal times) follow the chosen time zone, not the device's ---------- */
export const DEVICE_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Zurich";
let TZ = DEVICE_TZ;
export const validTz = (tz: unknown): tz is string => {
  if (typeof tz !== "string" || !tz) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
export const setTimeZone = (tz: unknown) => { TZ = validTz(tz) ? tz : DEVICE_TZ; };
export const timeZone = () => TZ;
/** "Europe/Zurich" → "Zurich" */
export const tzCity = (tz: string) => (tz.split("/").pop() ?? tz).replace(/_/g, " ");

/** the region menu: one major city per common time zone — [IANA zone, Korean name, English name] */
export const REGIONS: [string, string, string][] = [
  ["Pacific/Honolulu", "호놀룰루", "Honolulu"], ["America/Anchorage", "앵커리지", "Anchorage"],
  ["America/Los_Angeles", "로스앤젤레스", "Los Angeles"], ["America/Denver", "덴버", "Denver"],
  ["America/Mexico_City", "멕시코시티", "Mexico City"], ["America/Chicago", "시카고", "Chicago"],
  ["America/New_York", "뉴욕", "New York"], ["America/Toronto", "토론토", "Toronto"],
  ["America/Sao_Paulo", "상파울루", "São Paulo"], ["Europe/London", "런던", "London"],
  ["Europe/Lisbon", "리스본", "Lisbon"], ["Europe/Paris", "파리", "Paris"], ["Europe/Berlin", "베를린", "Berlin"],
  ["Europe/Zurich", "취리히", "Zurich"], ["Europe/Rome", "로마", "Rome"], ["Europe/Madrid", "마드리드", "Madrid"],
  ["Africa/Cairo", "카이로", "Cairo"], ["Africa/Johannesburg", "요하네스버그", "Johannesburg"],
  ["Europe/Athens", "아테네", "Athens"], ["Europe/Istanbul", "이스탄불", "Istanbul"], ["Europe/Moscow", "모스크바", "Moscow"],
  ["Asia/Dubai", "두바이", "Dubai"], ["Asia/Kolkata", "뉴델리", "New Delhi"], ["Asia/Bangkok", "방콕", "Bangkok"],
  ["Asia/Ho_Chi_Minh", "호찌민", "Ho Chi Minh City"], ["Asia/Jakarta", "자카르타", "Jakarta"],
  ["Asia/Singapore", "싱가포르", "Singapore"], ["Asia/Shanghai", "베이징", "Beijing"], ["Asia/Hong_Kong", "홍콩", "Hong Kong"],
  ["Asia/Taipei", "타이베이", "Taipei"], ["Asia/Manila", "마닐라", "Manila"], ["Asia/Seoul", "서울", "Seoul"],
  ["Asia/Tokyo", "도쿄", "Tokyo"], ["Australia/Sydney", "시드니", "Sydney"], ["Pacific/Auckland", "오클랜드", "Auckland"],
];
/** "GMT+9", "GMT-5", "GMT+5:30" right now (follows summer time) */
export function gmtOffset(tz: string, at = new Date()) {
  try {
    const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
    return s === "GMT" ? "GMT+0" : s;
  } catch {
    return "GMT+0";
  }
}
const offsetMinutes = (g: string) => {
  const m = g.match(/GMT([+-])(\d+)(?::(\d+))?/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
};
export const regionName = (tz: string, lang: string) => {
  const r = REGIONS.find((x) => x[0] === tz);
  return r ? (lang === "ko" ? r[1] : r[2]) : tzCity(tz);
};
/** "서울 (GMT+9)" */
export const regionLabel = (tz: string, lang: string) => `${regionName(tz, lang)} (${gmtOffset(tz)})`;
/** the menu's zones, west to east; a zone chosen earlier that isn't a listed city stays selectable */
export const regionOptions = (current: string) =>
  [...new Set([...REGIONS.map((r) => r[0]), current])].sort((a, b) => offsetMinutes(gmtOffset(a)) - offsetMinutes(gmtOffset(b)));
/** now as a Date whose local fields (date, hours…) read as the region's wall clock */
export const wallNow = () => new Date(new Date().toLocaleString("en-US", { timeZone: TZ }));
export const today = () => ymd(wallNow());
export const addDays = (s: string, n: number) => {
  const [y, m, d] = s.split("-").map(Number);
  return ymd(new Date(y, m - 1, d + n));
};
export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
export const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};

/** a meal's window has closed once the clock passes its end */
export const isPast = (k: MealKey, now = wallNow()) => now.getHours() * 60 + now.getMinutes() >= (ENDS[k] ?? 1440);

export const order = (day: DayState): MealKey[] => [
  "b",
  ...(day.snacks.s1 ? (["s1"] as MealKey[]) : []),
  "l",
  ...(day.snacks.s2 ? (["s2"] as MealKey[]) : []),
  "d",
  "e",
];

export const allItems = (day: DayState, k: MealKey): Block[] => [...(day.custom[k] ?? []), ...BY_KEY[k].items];
export const findBlock = (day: DayState, k: MealKey, id?: string) => (id ? allItems(day, k).find((b) => b.id === id) : undefined);

/* ---------- body & targets ---------- */
const r5 = (x: number) => Math.round(x / 5) * 5;
const r50 = (x: number) => Math.round(x / 50) * 50;
export interface Targets {
  p: [number, number];
  k: [number, number];
}
export interface BodyCalc {
  h: number;
  w: number;
  m: number | null;
  age: number;
  bmr: number;
  tdee: number;
  bmi: number;
  lean: Targets;
  bulk: Targets;
  cut: Targets;
  keep: Targets;
}
export function bodyCalc(p: Profile): BodyCalc {
  const h = num(p.h) ?? 176;
  const w = num(p.w) ?? 75;
  const m = num(p.m);
  const age = num(p.age) ?? 25;
  const sexAdj = p.sex === "m" ? 5 : p.sex === "f" ? -161 : -78;
  const bmr = 10 * w + 6.25 * h - 5 * age + sexAdj;
  const tdee = bmr * ({ low: 1.375, mid: 1.55, high: 1.725 }[p.act] ?? 1.55);
  return {
    h, w, m, age, bmr, tdee,
    bmi: w / (h / 100) ** 2,
    // Calorie windows are 7-day-average targets, not daily limits.
    // Surplus: Iraki et al. 2019 (Sports 7:154) recommend ~10–20% above maintenance, trained lifters toward
    // the low end. Lean bulk = 5–15% (centred on 10%), bulk = 10–20% (the full range).
    // Deficit: Helms et al. 2014 (JISSN 11:20) recommend losing 0.5–1% of body weight per week to keep muscle;
    // at ~7,700 kcal per kg of fat that is a daily deficit of w × (0.5–1%) × 7700 / 7 = w × 5.5–11 kcal.
    lean: { p: [r5(w * 1.8), r5(w * 2.0)], k: [r50(tdee * 1.05), r50(tdee * 1.15)] },
    bulk: { p: [r5(w * 1.8), r5(w * 2.2)], k: [r50(tdee * 1.1), r50(tdee * 1.2)] },
    cut: { p: [r5(w * 2.0), r5(w * 2.3)], k: [r50(tdee - w * 11), r50(tdee - w * 5.5)] },
    // Maintain: maintenance ±5%; protein 1.4–1.8 g/kg, the lower half of the ISSN range for training adults
    // (Jäger et al. 2017, JISSN 14:20), since holding muscle needs less than building it
    keep: { p: [r5(w * 1.4), r5(w * 1.8)], k: [r50(tdee * 0.95), r50(tdee * 1.05)] },
  };
}
export const targets = (p: Profile, goal: GoalKey): Targets => bodyCalc(p)[goal];

/* ---------- plan with skip redistribution ---------- */
export interface SlotResult {
  it?: Block;
  base: number;
  add: number;
  addG: number;
  units: number;
  /** what one added unit is, e.g. "½ scoop protein" */
  unit?: Msg;
  skipped: boolean;
}
/** the unit added to a block when a skipped meal is spread over it */
export const addUnit = (id: string): Msg => (ADD[id] ? { k: `add.${id}` } : { k: "plan.addSame" });
export function plan(day: DayState, goalMin: number, now = clockFor(day.date)) {
  const ord = order(day);
  const res = {} as Record<MealKey, SlotResult>;
  ord.forEach((k) => {
    const it = findBlock(day, k, day.sel[k]);
    res[k] = { it, base: it ? it.p : 0, add: 0, addG: 0, units: 0, skipped: day.skips.includes(k) };
  });
  const lastSkip = Math.max(-1, ...ord.map((k, i) => (res[k].skipped ? i : -1)));
  let note: Msg | null = null;
  if (lastSkip >= 0) {
    const kept = ord.filter((k) => !res[k].skipped).reduce((s, k) => s + res[k].base, 0);
    let left = Math.max(0, goalMin - kept);
    // only main meals get a suggested boost; a snack is logged exactly as picked
    const R = ord.slice(lastSkip + 1).filter((k) => k !== "s1" && k !== "s2" && !res[k].skipped && res[k].it && !isPast(k, now));
    if (!left) note = { k: "note.skip.enough" };
    else if (!R.length) note = { k: "note.skip.noneLeft", v: { g: kept } };
    else {
      const room = (k: MealKey) => CAP[k] - res[k].base - res[k].add;
      if (R.length === 1) {
        const k = R[0];
        res[k].add = Math.max(0, Math.min(left, room(k)));
        left -= res[k].add;
      } else {
        let act = R.filter((k) => room(k) > 0.5);
        while (left > 0.5 && act.length) {
          const share = left / act.length;
          act.forEach((k) => {
            const a = Math.min(room(k), share);
            res[k].add += a;
            left -= a;
          });
          act = act.filter((k) => room(k) > 0.5);
        }
      }
      let got = 0;
      R.forEach((k) => {
        const r = res[k];
        if (r.add < 1 || !r.it) return;
        const g = ADD[r.it.id]?.[1] ?? Math.max(5, Math.round(r.base / 3));
        let n = Math.max(1, Math.round(r.add / g));
        while (n > 1 && r.base + n * g > CAP[k] + 2) n--;
        r.units = n;
        r.addG = Math.round(n * g);
        r.unit = addUnit(r.it.id);
        got += r.addG;
      });
      const after = kept + got;
      const meals = R.map((k): Msg => ({ k: `meal.${k}.name` }));
      note = after < goalMin - 3
        ? { k: "note.skip.spreadShort", v: { meals, total: after, short: goalMin - after } }
        : { k: "note.skip.spread", v: { meals, total: after } };
    }
  }
  return { res, note, ord };
}
export const slotKcal = (r: SlotResult) => (r.it ? r.it.kcal + Math.round(r.addG * 6) : 0);

/** the clock a day's plan is judged by: now for today, the last minute of that day for a past day */
export function clockFor(date: string) {
  if (date === today()) return wallNow();
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59);
}

/** what a day's plan looks like as a log entry */
export function planToLog(day: DayState, goalMin: number): LogItem[] {
  const P = plan(day, goalMin);
  return P.ord.flatMap((k): LogItem[] => {
    const x = P.res[k];
    if (x.skipped) return [{ m: k, skip: true }];
    if (!x.it) return [];
    // stored text stays Korean (readable in the database); id and u let every language show its own names
    // the skip boost is only a suggestion, so the log keeps the block exactly as picked
    const parts: [string, number, number][] = x.it.parts.map((p) => [p.n, p.g, p.k]);
    return [{ m: k, n: x.it.name, d: x.it.desc, g: x.base, k: x.it.kcal, parts,
      ...(x.it.custom ? { c: true } : { id: x.it.id }) }];
  });
}

export const dayProtein = (items: LogItem[]) => Math.round(items.filter((i) => !i.skip).reduce((s, i) => s + (i.g ?? 0), 0) * 10) / 10;
/** one readable line of what was eaten, e.g. "아침: 셰이크 세트 (프로틴 1스쿱, 바나나 1개) / 점심: …" */
export const foodsText = (items: LogItem[]) =>
  items.filter((i) => !i.skip && i.n).map((i) => {
    const parts = (i.parts ?? []).map((p) => p[0]).filter((n) => n !== i.n);
    return `${BY_KEY[i.m]?.name ?? i.m}: ${i.n}${parts.length ? ` (${parts.join(", ")})` : ""}`;
  }).join(" / ");
export const dayKcal = (items: LogItem[]) => Math.round(items.filter((i) => !i.skip).reduce((s, i) => s + (i.k ?? 0), 0));

/* ---------- strategy recommendation ---------- */
export interface Rec {
  rec: GoalKey;
  why: Msg[];
  dw: number | null;
  dm: number | null;
}
export function recommend(p: Profile, c: BodyCalc): Rec {
  const tw = num(p.tw), tm = num(p.tm);
  const dw = tw == null ? null : tw - c.w;
  const dm = tm == null || c.m == null ? null : tm - c.m;
  const why: Msg[] = [];
  const f1 = (x: number) => (x > 0 ? "+" : "") + Math.round(x * 10) / 10;
  const bmi = c.bmi.toFixed(1);
  let rec: GoalKey;
  if (dw == null && dm == null) {
    rec = c.bmi >= 27 ? "cut" : c.bmi < 20 ? "bulk" : "lean";
    why.push({ k: "why.bmiOnly", v: { bmi } });
  } else if (dw != null && dw <= -2) {
    rec = "cut";
    why.push({ k: "why.loseWeight", v: { dw: f1(dw) } });
    if (dm != null && dm > 0) why.push({ k: "why.cutBeforeMuscle" });
  } else if (c.bmi >= 27 && dm != null && dm > 0) {
    rec = "cut";
    why.push({ k: "why.highBmi", v: { bmi } });
  } else {
    const gw = dw ?? 0, gm = dm ?? 0;
    if (Math.abs(gw) < 1 && gm <= 0.3) {
      rec = "keep";
      why.push({ k: "why.keep" });
    } else if (gw >= 6 && c.bmi < 23 && gm > 0 && gw > gm * 2.5) {
      rec = "bulk";
      why.push({ k: "why.bulk", v: { gw: f1(gw), gm: f1(gm) } });
    } else {
      rec = "lean";
      why.push(gm > 0 ? { k: "why.leanMuscle", v: { gm: f1(gm), gw: f1(gw) } } : { k: "why.leanSmall" });
    }
  }
  if (c.m != null) why.push({ k: "why.muscleRatio", v: { pct: Math.round((c.m / c.w) * 100) } });
  return { rec, why, dw, dm };
}

/** expected monthly change per strategy; the fat note is the key rate.<goal>.fat */
export const RATE: Record<GoalKey, { w: [number, number]; m: [number, number] }> = {
  lean: { w: [0.5, 1], m: [0.3, 0.5] },
  bulk: { w: [1.5, 2], m: [0.5, 0.7] },
  cut: { w: [-2, -1.5], m: [-0.2, 0] },
  keep: { w: [-0.3, 0.3], m: [0, 0.2] },
};
/** "+0.5~+1kg/mo · ~4 mo" */
export function etaLine(rng: [number, number], delta: number | null): Msg {
  const f = (v: number) => (v > 0 ? "+" : "") + v;
  const per = (rng[0] + rng[1]) / 2;
  const range = rng[0] === -rng[1] ? `±${rng[1]}` : rng[0] < 0 && rng[1] <= 0 ? `${rng[0]}~${rng[1]}` : `${f(rng[0])}~${f(rng[1])}`;
  // per 0 = a hold strategy: it neither reaches nor works against a target, so only the range is shown
  if (delta == null || Math.abs(delta) < 0.1 || per === 0) return { k: "eta.base", v: { range } };
  return per !== 0 && Math.sign(per) === Math.sign(delta)
    ? { k: "eta.months", v: { range, months: Math.max(1, Math.ceil(Math.abs(delta / per))) } }
    : { k: "eta.opposite", v: { range } };
}
