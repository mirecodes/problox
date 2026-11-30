import { describe, expect, it } from "vitest";
import type { DayState, Profile } from "../types";
import { BY_KEY, bodyCalc, plan, planToLog, recommend, targets } from "./calc";

const body: Profile = { h: 176, w: 75, m: "", age: 25, sex: "m", act: "mid", tw: "", tm: "", updated: 0 };
const day = (skips: DayState["skips"]): DayState => ({
  date: "2026-01-01",
  sel: { b: "A1", l: "L1", d: "D1", e: "E1" }, // 32 + 37 + 44 + 28 g
  snacks: { s1: false, s2: false },
  skips,
  custom: { b: [], s1: [], l: [], s2: [], d: [], e: [] },
});
const morning = new Date(2026, 0, 1, 5, 0);

describe("targets", () => {
  it("uses Mifflin-St Jeor × activity, rounded", () => {
    expect(Math.round(bodyCalc(body).tdee)).toBe(2682);
    // 7-day-average windows: lean +5–15%, bulk +10–20% (Iraki 2019); cut = 0.5–1% BW/week (Helms 2014)
    expect(targets(body, "lean")).toMatchObject({ p: [135, 150], k: [2800, 3100] });
    expect(targets(body, "bulk")).toMatchObject({ k: [2950, 3200] });
    expect(targets(body, "cut")).toMatchObject({ k: [1850, 2250] });
    expect(targets(body, "keep")).toMatchObject({ p: [105, 135], k: [2550, 2800] });
  });
});

describe("skip redistribution", () => {
  it("leaves the plan alone with no skips", () => {
    const P = plan(day([]), 150, morning);
    expect(P.note).toBeNull();
    expect(P.ord.every((k) => P.res[k].addG === 0)).toBe(true);
  });

  it("spreads a skipped breakfast over later meals up to each cap", () => {
    const P = plan(day(["b"]), 150, morning);
    expect(P.res.b.skipped).toBe(true);
    expect([P.res.l.addG, P.res.d.addG, P.res.e.addG]).toEqual([11, 13, 11]);
    // 144g expected; the 50g cap leaves 6g of the 150g goal uncovered
    expect(P.note).toMatchObject({ k: "note.skip.spreadShort", v: { total: 144, short: 6 } });
  });

  it("adds nothing when the rest already meets the goal", () => {
    const P = plan(day(["b"]), 100, morning);
    expect(P.ord.every((k) => P.res[k].addG === 0)).toBe(true);
    expect(P.note).toEqual({ k: "note.skip.enough" });
  });

  it("never boosts a snack, and logs every block exactly as picked", () => {
    const s2 = BY_KEY.s2.items[0];
    const d: DayState = { ...day(["b"]), sel: { ...day([]).sel, s2: s2.id }, snacks: { s1: false, s2: true } };
    const P = plan(d, 150, morning);
    expect(P.res.s2.addG).toBe(0);
    expect(P.res.l.addG).toBeGreaterThan(0);
    const log = planToLog(d, 150);
    expect(log.find((i) => i.m === "s2")).toMatchObject({ g: s2.p, k: s2.kcal });
    expect(log.find((i) => i.m === "l")?.g).toBe(P.res.l.base);
  });
});

describe("strategy", () => {
  it("picks lean from BMI alone", () => {
    expect(recommend(body, bodyCalc(body)).rec).toBe("lean");
  });
  it("picks cut when the target weight is 2kg+ lower", () => {
    const p = { ...body, tw: 70 };
    expect(recommend(p, bodyCalc(p)).rec).toBe("cut");
  });
  it("picks keep when the targets match the body now", () => {
    const p = { ...body, m: 35, tw: 75.5, tm: 35 };
    expect(recommend(p, bodyCalc(p)).rec).toBe("keep");
  });
  it("picks bulk for a big weight gain at low BMI", () => {
    const p = { ...body, w: 60, m: 25, tw: 70, tm: 27 };
    expect(recommend(p, bodyCalc(p)).rec).toBe("bulk");
  });
});
