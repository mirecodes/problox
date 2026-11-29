import ICONS from "../data/icons.json";
import type { Vars } from "../i18n";
import { addUnit } from "../lib/calc";
import { useAppState } from "../state";
import type { Block, LogItem, MealKey } from "../types";

const IC = ICONS as Record<string, string>;

/** Microsoft Fluent Emoji (MIT) — static, bundled SVG bodies */
export function Icon({ name, className = "ico" }: { name: string; className?: string }) {
  return <svg className={className} viewBox="0 0 32 32" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC[name] ?? "" }} />;
}

export const colorKey = (k: MealKey) => (k[0] === "s" ? "s" : k);
export const mealClass = (k: MealKey) => (k[0] === "s" ? "c-s1" : `c-${k}`);

const R = 82;
const C = 2 * Math.PI * R;
/** segmented ring: each [colorKey, value] is an arc; ticks mark the goal range */
export function Ring({ vals, max, ticks }: { vals: [string, number][]; max: number; ticks: number[] }) {
  let x = 0;
  const arcs = vals.flatMap(([c, v], i) => {
    const len = (Math.min(v, max - x) / max) * C;
    if (len <= 0) return [];
    const el = (
      <circle key={i} className="arc" cx="100" cy="100" r={R} fill="none" stroke={`var(--${c})`} strokeWidth="18"
        strokeDasharray={`${Math.max(len - 3, 0)} ${C}`} strokeDashoffset={(-x / max) * C} />
    );
    x += v;
    return [el];
  });
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r={R} fill="none" stroke="var(--sf2)" strokeWidth="18" />
      {arcs}
      {ticks.map((v, i) => {
        const a = Math.min(v / max, 1) * 2 * Math.PI;
        return <line key={`t${i}`} x1={100 + 68 * Math.cos(a)} y1={100 + 68 * Math.sin(a)} x2={100 + 96 * Math.cos(a)} y2={100 + 96 * Math.sin(a)} stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />;
      })}
    </svg>
  );
}

export function EatToggle({ k, skipped, label }: { k: MealKey; skipped: boolean; label: string }) {
  const { actions, t } = useAppState();
  return (
    <div className="eat" role="group" aria-label={label}>
      <button aria-pressed={!skipped} onClick={() => actions.setSkip(k, false)}>{t("common.eat")}</button>
      <button aria-pressed={skipped} onClick={() => actions.setSkip(k, true)}>{t("common.skip")}</button>
    </div>
  );
}

/** a block's name or description in the UI language; Food Chat cards show what the user wrote */
export const foodText = (t: (k: string) => string, it: Block, f: "name" | "desc") => (it.custom ? it[f] : t(`food.${it.id}.${f}`));

/** one logged meal's name and ingredient lines in the UI language; older logs and Food Chat cards show the stored text */
export function logText(t: (k: string, v?: Vars) => string, i: LogItem) {
  const parts = i.parts ?? [];
  if (!i.id || i.c) return { name: i.n ?? "", parts: parts.map((p) => p[0]) };
  const count = parts.length - (i.u ? 1 : 0);
  return {
    name: t(`food.${i.id}.name`),
    parts: parts.map((_, j) => (j < count ? t(`food.${i.id}.part${j}`) : `+ ${t(addUnit(i.id!).k)} ×${i.u}`)),
  };
}

export const Chevron = () => (
  <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
);

/** the standard multicolour Google "G" mark */
export const GoogleLogo = () => (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z" />
      </svg>
);
