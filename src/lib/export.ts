import { EN_KEY } from "../data/meals";
import type { DayLog, MealKey } from "../types";
import { BY_KEY, today } from "./calc";

const KEYS: MealKey[] = ["b", "s1", "l", "s2", "d", "e"];
const slotName = (k: MealKey) => EN_KEY[k].toLowerCase().replace(" ", "");
const r1 = (x: number) => Math.round(x * 10) / 10;

function slots(log: DayLog) {
  const eaten = log.items.filter((i) => !i.skip);
  const out = {} as Record<MealKey, { p: number; k: number } | null>;
  KEYS.forEach((m) => {
    const x = eaten.filter((i) => i.m === m);
    out[m] = x.length ? { p: r1(x.reduce((s, i) => s + (i.g ?? 0), 0)), k: Math.round(x.reduce((s, i) => s + (i.k ?? 0), 0)) } : null;
  });
  return out;
}
const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** csv/json: per-date, per-slot protein and kcal. foods: one row per food eaten. Returns the file name. */
export function exportFile(kind: "csv" | "json" | "foods", logs: Record<string, DayLog>): string {
  const days = Object.keys(logs).filter((d) => logs[d].items.length).sort();
  let data: string, type: string, name: string;
  if (kind === "foods") {
    const head = ["date", "meal", "dish", "food", "protein_g", "kcal"];
    const rows = days.flatMap((d) => logs[d].items.filter((i) => !i.skip).flatMap((i) => {
      const parts = i.parts?.length ? i.parts : [[i.n ?? "", i.g ?? 0, i.k ?? 0] as [string, number, number]];
      return parts.map((p) => [d, BY_KEY[i.m]?.name ?? i.m, i.n ?? "", p[0], r1(p[1] || 0), Math.round(p[2] || 0)]);
    }));
    data = "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
    type = "text/csv;charset=utf-8";
    name = `problox_foods_${today()}.csv`;
  } else if (kind === "json") {
    const out = {
      exported_at: new Date().toISOString(),
      unit: { protein: "g", energy: "kcal" },
      days: days.map((d) => {
        const s = slots(logs[d]);
        const o: Record<string, { protein_g: number; kcal: number }> = {};
        KEYS.forEach((k) => { const v = s[k]; if (v) o[slotName(k)] = { protein_g: v.p, kcal: v.k }; });
        return { date: d, slots: o };
      }),
    };
    data = JSON.stringify(out, null, 2);
    type = "application/json";
    name = `problox_${today()}.json`;
  } else {
    const head = ["date", ...KEYS.flatMap((k) => [`${slotName(k)}_protein_g`, `${slotName(k)}_kcal`])];
    const rows = days.map((d) => {
      const s = slots(logs[d]);
      return [d, ...KEYS.flatMap((k): (string | number)[] => { const v = s[k]; return v ? [v.p, v.k] : ["", ""]; })];
    });
    data = "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
    type = "text/csv;charset=utf-8";
    name = `problox_${today()}.csv`;
  }
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}
