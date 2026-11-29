import ICONS from "../data/icons.json";
import { useAppState } from "../state";
import type { MealKey } from "../types";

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
      <button aria-pressed={!skipped} onClick={() => actions.setSkip(k, false)}>{t("먹기")}</button>
      <button aria-pressed={skipped} onClick={() => actions.setSkip(k, true)}>{t("건너뛰기")}</button>
    </div>
  );
}

export const Chevron = () => (
  <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
);
