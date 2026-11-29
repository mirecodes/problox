import { ADD, CAP, ENDS, GOALS, MEALS, SNACK_MEALS } from "../data/meals";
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
  };
}
export const targets = (p: Profile, goal: GoalKey): Targets & { name: string } => ({ ...bodyCalc(p)[goal], name: GOALS[goal].name });

/* ---------- plan with skip redistribution ---------- */
export interface SlotResult {
  it?: Block;
  base: number;
  add: number;
  addG: number;
  units: number;
  unit?: string;
  skipped: boolean;
}
export function plan(day: DayState, goalMin: number, now = clockFor(day.date)) {
  const ord = order(day);
  const res = {} as Record<MealKey, SlotResult>;
  ord.forEach((k) => {
    const it = findBlock(day, k, day.sel[k]);
    res[k] = { it, base: it ? it.p : 0, add: 0, addG: 0, units: 0, skipped: day.skips.includes(k) };
  });
  const lastSkip = Math.max(-1, ...ord.map((k, i) => (res[k].skipped ? i : -1)));
  let note = "";
  if (lastSkip >= 0) {
    const kept = ord.filter((k) => !res[k].skipped).reduce((s, k) => s + res[k].base, 0);
    let left = Math.max(0, goalMin - kept);
    const R = ord.slice(lastSkip + 1).filter((k) => !res[k].skipped && res[k].it && !isPast(k, now));
    const names = R.map((k) => BY_KEY[k].name).join("·");
    if (!left) note = "건너뛴 끼니가 있어도 남은 블록만으로 목표를 넘어요. 그대로 드세요.";
    else if (!R.length) note = `남은 끼니가 없어요. 오늘은 ${kept}g으로 마무리해도 괜찮아요. 내일 평소대로 먹으면 돼요.`;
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
        const [u, g] = ADD[r.it.id] ?? ["같은 음식 ⅓만큼", Math.max(5, Math.round(r.base / 3))];
        let n = Math.max(1, Math.round(r.add / g));
        while (n > 1 && r.base + n * g > CAP[k] + 2) n--;
        r.units = n;
        r.addG = Math.round(n * g);
        r.unit = u;
        got += r.addG;
      });
      const after = kept + got;
      note = `건너뛴 만큼 ${names}에 나눠 늘렸어요. 예상 합계 ${after}g. 한 끼 상한은 50g(추가 블록 40g)이에요.` +
        (after < goalMin - 3 ? ` 상한 때문에 ${goalMin - after}g은 못 채웠지만, 하루쯤은 괜찮아요.` : "");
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
    const parts: [string, number, number][] = x.it.parts.map((p) => [p.n, p.g, p.k]);
    if (x.addG) parts.push([`+ ${x.unit} ×${x.units}`, x.addG, Math.round(x.addG * 6)]);
    return [{ m: k, n: x.it.name, d: x.it.desc, g: x.base + x.addG, k: slotKcal(x), parts, ...(x.it.custom ? { c: true } : {}) }];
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
  why: string[];
  dw: number | null;
  dm: number | null;
}
export function recommend(p: Profile, c: BodyCalc): Rec {
  const tw = num(p.tw), tm = num(p.tm);
  const dw = tw == null ? null : tw - c.w;
  const dm = tm == null || c.m == null ? null : tm - c.m;
  const why: string[] = [];
  const f1 = (x: number) => (x > 0 ? "+" : "") + Math.round(x * 10) / 10;
  let rec: GoalKey;
  if (dw == null && dm == null) {
    rec = c.bmi >= 27 ? "cut" : c.bmi < 20 ? "bulk" : "lean";
    why.push(`BMI ${c.bmi.toFixed(1)} 기준이에요. 목표 몸무게와 골격근량을 넣으면 더 정확해져요.`);
  } else if (dw != null && dw <= -2) {
    rec = "cut";
    why.push(`몸무게를 ${f1(dw)}kg 바꾸는 게 목표라 칼로리를 줄여야 해요.`);
    if (dm != null && dm > 0) why.push("근육을 늘리는 목표도 있지만, 감량 중에는 유지가 현실적이에요. 감량 뒤 린매스업으로 넘어가세요.");
  } else if (c.bmi >= 27 && dm != null && dm > 0) {
    rec = "cut";
    why.push(`BMI가 ${c.bmi.toFixed(1)}로 높은 편이라 먼저 체지방을 줄이면서 고단백으로 근육을 지키는 게 효율적이에요.`);
  } else {
    const gw = dw ?? 0, gm = dm ?? 0;
    if (gw >= 6 && c.bmi < 23 && gm > 0 && gw > gm * 2.5) {
      rec = "bulk";
      why.push(`몸무게를 ${f1(gw)}kg 늘려야 하는데 근육 증가분(${f1(gm)}kg)보다 훨씬 커서, 빠르게 늘리는 벌크업이 맞아요.`);
    } else {
      rec = "lean";
      why.push(gm > 0
        ? `골격근 ${f1(gm)}kg을 늘리는 데 몸무게는 ${f1(gw)}kg만 늘리면 돼서, 체지방을 적게 붙이는 린매스업이 효율적이에요.`
        : "몸무게 변화가 크지 않아서 유지 칼로리보다 조금만 더 먹는 린매스업이 무난해요.");
    }
  }
  if (c.m != null) why.push(`지금 골격근 비율은 ${Math.round((c.m / c.w) * 100)}%예요.`);
  return { rec, why, dw, dm };
}

export const RATE: Record<GoalKey, { w: [number, number]; m: [number, number]; fat: string }> = {
  lean: { w: [0.5, 1], m: [0.3, 0.5], fat: "체지방은 조금만 늘어요" },
  bulk: { w: [1.5, 2], m: [0.5, 0.7], fat: "늘어난 무게의 절반 이상은 체지방이에요" },
  cut: { w: [-2, -1.5], m: [-0.2, 0], fat: "줄어드는 무게는 대부분 체지방이에요" },
};
/** "한 달에 +0.5~+1kg → 목표(+3kg)까지 약 4개월" */
export function etaLine(rng: [number, number], delta: number | null): string {
  const f = (v: number) => (v > 0 ? "+" : "") + v;
  const per = (rng[0] + rng[1]) / 2;
  let tail = "";
  if (delta != null && Math.abs(delta) >= 0.1) {
    const d = f(Math.round(delta * 10) / 10);
    tail = per !== 0 && Math.sign(per) === Math.sign(delta)
      ? ` → 목표(${d}kg)까지 약 ${Math.max(1, Math.ceil(Math.abs(delta / per)))}개월`
      : ` → 이 전략으로는 목표(${d}kg) 방향과 달라요`;
  }
  const r = rng[0] < 0 && rng[1] <= 0 ? `${rng[0]}~${rng[1]}` : `${f(rng[0])}~${f(rng[1])}`;
  return `한 달에 ${r}kg${tail}`;
}
