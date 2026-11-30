import { GOALS } from "../data/meals";
import { bodyCalc, etaLine, fmt, num, RATE, recommend } from "../lib/calc";
import { useAppState } from "../state";
import type { GoalKey, Profile } from "../types";

type NumField = "h" | "w" | "m" | "age" | "tw" | "tm";

export function GoalTab() {
  const { profile, setProfile, prefs, setPref, t } = useAppState();
  const c = bodyCalc(profile);
  const R = recommend(profile, c);

  const field = (k: NumField, label: string, unit: string, opts: { min: number; max: number; step: number; ph?: string }) => (
    <label className="fld">
      <span>{t(label)}</span>
      <span className="in">
        <input type="number" inputMode="decimal" min={opts.min} max={opts.max} step={opts.step} placeholder={opts.ph}
          value={profile[k] === "" ? "" : String(profile[k])}
          onChange={(e) => setProfile({ [k]: e.target.value.trim() === "" ? "" : num(e.target.value) ?? "" } as Partial<Profile>)} />
        <i>{unit}</i>
      </span>
    </label>
  );
  const perKg = { lean: "1.8–2.0", bulk: "1.8–2.2", cut: "2.0–2.3", keep: "1.6–2.0" }[prefs.goal];

  return (
    <section>
      <div className="gg">
        <div className="card gcard" data-sec="Body Now">
          <h3>{t("goal.bodyNow")}</h3>
          <div className="fgrid">
            {field("h", "goal.height", "cm", { min: 130, max: 230, step: 0.5 })}
            {field("w", "goal.weight", "kg", { min: 35, max: 200, step: 0.1 })}
            {field("m", "goal.muscle", "kg", { min: 10, max: 80, step: 0.1 })}
            {field("age", "goal.age", t("goal.ageUnit"), { min: 14, max: 90, step: 1, ph: "25" })}
            <div className="fld"><span>{t("goal.sex")}</span>
              <div className="pseg">{([["m", "goal.male"], ["f", "goal.female"]] as const).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={profile.sex === v} onClick={() => setProfile({ sex: profile.sex === v ? "" : v })}>{t(l)}</button>))}</div>
            </div>
            <div className="fld"><span>{t("goal.activity")}</span>
              <div className="pseg">{([["low", "goal.act.low"], ["mid", "goal.act.mid"], ["high", "goal.act.high"]] as const).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={profile.act === v} onClick={() => setProfile({ act: v })}>{t(l)}</button>))}</div>
            </div>
          </div>
        </div>
        <div className="card gcard" data-sec="Target Body">
          <h3>{t("common.goal")}</h3>
          <div className="fgrid">
            {field("tw", "goal.targetWeight", "kg", { min: 35, max: 200, step: 0.1, ph: t("goal.eg", { n: 78 }) })}
            {field("tm", "goal.targetMuscle", "kg", { min: 10, max: 80, step: 0.1, ph: t("goal.eg", { n: 39 }) })}
          </div>
          <div className="bstats">
            <div><b>{c.bmi.toFixed(1)}</b><small>BMI</small></div>
            <div><b>{c.m != null ? `${Math.round((c.m / c.w) * 100)}%` : "–"}</b><small>{t("goal.muscleRatio")}</small></div>
            <div><b>{fmt(c.bmr)}</b><small>{t("goal.bmr")}</small></div>
            <div><b>{fmt(c.tdee)}</b><small>{t("goal.tdee")}</small></div>
          </div>
        </div>
      </div>

      <div className="card gcard" data-sec="Strategy" id="strat">
        <div className="rech"><h3>{t("goal.recommended", { goal: t(`goal.${R.rec}.name`) })}</h3><span className="pill">{t("goal.dataBased")}</span></div>
        <ul className="why2">{R.why.map((w) => <li key={w.k}>{t(w.k, w.v)}</li>)}</ul>
        <div className="opts">
          {(Object.keys(GOALS) as GoalKey[]).map((k) => {
            const w = etaLine(RATE[k].w, R.dw), m = etaLine(RATE[k].m, R.dm);
            return (
              <button key={k} className="opt" aria-pressed={prefs.goal === k} onClick={() => setPref("goal", k)}>
                {k === R.rec && <span className="badge">{t("goal.pick")}</span>}
                <span className="on">{t(`goal.${k}.name`)}</span>
                <span className="big">{fmt(c[k].k[0])}–{fmt(c[k].k[1])}<span>{t("goal.kcalPerDay")}</span></span>
                <span className="big">{c[k].p[0]}–{c[k].p[1]}<span>{t("goal.proteinPerDay")}</span></span>
                <span className="eta"><b>{t("goal.weight")}</b> {t(w.k, w.v)}</span>
                <span className="eta"><b>{t("goal.muscleShort")}</b> {t(m.k, m.v)}</span>
                <span className="eta">{t(`rate.${k}.fat`)}.</span>
                <span className="sel">{t(prefs.goal === k ? "goal.active" : "goal.tapToApply")}</span>
              </button>
            );
          })}
        </div>
        <p className="note">
          {t("goal.method", { perKg })}
          {profile.sex ? "" : ` ${t("goal.method.sex")}`}
          {num(profile.age) ? "" : ` ${t("goal.method.age")}`}
        </p>
      </div>
    </section>
  );
}
