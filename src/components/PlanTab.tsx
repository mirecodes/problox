import { useMemo } from "react";
import { GOALS, MODES, PACKS, QUOTES, TIMES } from "../data/meals";
import { monthYear, weekday } from "../i18n";
import { addDays, allItems, BY_KEY, clockFor, fmt, isPast, plan, PROTEIN_MAX, SHELF_ORDER, slotKcal, today, wallNow } from "../lib/calc";
import { EDIT_DAYS, useAppState } from "../state";
import type { GoalKey, MealKey, ModeKey } from "../types";
import { Chevron, colorKey, EatToggle, foodText, Icon, Ring } from "./common";
import { FoodChat } from "./FoodChat";

const MOVES = ["mv0", "mv1", "mv2", "mv3", "mv4", "mv5", "mv6", "mv7", "mv8", "mv9"];
const EN: Record<MealKey, string> = { b: "Breakfast", s1: "Snack 1", l: "Lunch", s2: "Snack 2", d: "Dinner", e: "Extra" };
const MODE_KEYS: ModeKey[] = ["am", "pre", "post", "rest"];

export function PlanTab() {
  const { prefs, setPref, day, actions, t, tg, viewDate, setViewDate, isToday, editable } = useAppState();
  const P = useMemo(() => plan(day, tg.p[0]), [day, tg.p]);
  const M = MODES[prefs.mode];
  const goal = GOALS[prefs.goal];
  const past = (k: MealKey) => isPast(k, clockFor(day.date));
  const mealName = (k: MealKey) => t(`meal.${k}.name`);
  const timeOf = (k: MealKey) => (k === "e" ? t("time.e") : TIMES[k]);

  const now = wallNow();
  const [vy, vm, vd] = viewDate.split("-").map(Number);
  const shown = new Date(vy, vm - 1, vd);
  const oldest = addDays(today(), -EDIT_DAYS);
  const doy = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 864e5);
  const qi = doy % QUOTES.length;

  const segs = P.ord.flatMap((k) => {
    const r = P.res[k];
    return r.it && !r.skipped ? [{ c: colorKey(k), v: r.base + r.addG, kc: slotKcal(r) }] : [];
  });
  const tot = segs.reduce((s, x) => s + x.v, 0);
  const ktot = segs.reduce((s, x) => s + x.kc, 0);
  const KMAX = Math.round((tg.k[1] * 1.18) / 100) * 100;
  const pStatus = tot < tg.p[0] ? t("common.shortG", { n: tg.p[0] - tot }) : tot <= tg.p[1] ? t("plan.goalMet") : t("plan.plenty");
  const kStatus = ktot < tg.k[0] ? t("common.short", { n: fmt(tg.k[0] - ktot) }) : ktot <= tg.k[1] ? t("plan.inRange") : t("common.over", { n: fmt(ktot - tg.k[1]) });

  return (
    <section>
      <div className="card dash" data-sec="Dashboard">
        <div>
          <div className="date">
            <span className="num">{shown.getDate()}</span>
            <div><b>{monthYear(shown, prefs.lang)}</b><span>{weekday(shown, prefs.lang)}</span></div>
            {/* the last EDIT_DAYS days can be reopened and edited */}
            <div className="daynav">
              <button aria-label={t("plan.prevDay")} disabled={viewDate <= oldest} onClick={() => setViewDate(addDays(viewDate, -1))}>‹</button>
              <button aria-label={t("plan.nextDay")} disabled={isToday} onClick={() => setViewDate(addDays(viewDate, 1))}>›</button>
              {!isToday && <button className="totoday" onClick={() => setViewDate(today())}>{t("common.today")}</button>}
            </div>
            <Icon name={MOVES[doy % 10]} className="lift" />
          </div>
          {!isToday && <p className="pastnote">{t(editable ? "plan.pastEditing" : "plan.pastReadOnly")}</p>}
          <blockquote className="quote" data-sec="Quote">
            <p>“{t(`quote.${qi}.text`)}”</p>
            {prefs.lang !== "en" && <p className="en">{QUOTES[qi][1]}</p>}
            <cite>— {t(`quote.${qi}.author`)}</cite>
          </blockquote>
          <div className="goalbox" data-sec="Goal">
            <div className="gseg" role="group" aria-label={t("common.goal")}>
              {(Object.keys(GOALS) as GoalKey[]).map((g) => (
                <button key={g} aria-pressed={prefs.goal === g} onClick={() => setPref("goal", g)}>{t(`goal.${g}.name`)}</button>
              ))}
            </div>
            <p className="gnote">{t(`goal.${prefs.goal}.note`)}</p>
          </div>
        </div>
        <div className="rings" data-sec="Rings">
          <div className="rg">
            <div className="ring"><Ring vals={segs.map((s) => [s.c, s.v])} max={PROTEIN_MAX} ticks={tg.p} /><div className="mid"><span className="num">{tot}</span><small>{t("common.gProtein")}</small></div></div>
            <span className="rl">{t("common.targetG", { lo: tg.p[0], hi: tg.p[1] })}</span>
            <span className="status" style={{ color: tot < tg.p[0] ? "var(--e)" : "var(--l)" }}>{pStatus}</span>
          </div>
          <div className="rg">
            <div className="ring"><Ring vals={segs.map((s) => [s.c, s.kc])} max={KMAX} ticks={tg.k} /><div className="mid"><span className="num">{fmt(ktot)}</span><small>kcal</small></div></div>
            <span className="rl">{t("common.targetRange", { lo: fmt(tg.k[0]), hi: fmt(tg.k[1]) })}</span>
            <span className="status" style={{ color: ktot < tg.k[0] || ktot > tg.k[1] ? "var(--e)" : "var(--l)" }}>{kStatus}</span>
          </div>
        </div>
      </div>

      {/* a past day without stored picks is shown read-only: disabling the fieldset disables every button inside */}
      <fieldset disabled={!editable} style={{ all: "unset", display: "contents" }}>
      <div className="slots" data-sec="Meal Slots" style={{ gridTemplateColumns: `repeat(${P.ord.length},minmax(0,1fr))` }}>
        {P.ord.map((k) => {
          const m = BY_KEY[k], r = P.res[k], it = r.it, isS = k[0] === "s";
          return (
            <div key={k} className={`card slot c-${k}${r.skipped ? " skipped" : it ? "" : " empty"}`}>
              <div className="hd">
                <span className="nm">{mealName(k)}</span><span className="tm">{timeOf(k)}</span>
                {isS && <button className="snx" aria-label={t("plan.removeMeal", { meal: mealName(k) })} onClick={() => actions.setSnack(k as "s1" | "s2", false)}>×</button>}
              </div>
              <span className="gl">{t("common.target", { g: m.goal })}</span>
              <div className="body">
                {r.skipped ? t("common.skipped") : it ? (
                  <>
                    <Icon name={it.icon} />
                    <span className="food">{foodText(t, it, "name")}</span>
                    {r.addG > 0 && r.unit && <span className="boost">+ {t(r.unit.k)} ×{r.units}</span>}
                    <span className="num">{r.addG > 0 && <span className="was">{it.p}</span>}{it.p + r.addG}<span>g</span><span className="kc">({fmt(slotKcal(r))} kcal)</span></span>
                  </>
                ) : t("plan.pickBlock")}
              </div>
              <EatToggle k={k} skipped={r.skipped} label={mealName(k)} />
            </div>
          );
        })}
      </div>
      {P.note && <p className="adjnote" data-sec="Skip Note">{t(P.note.k, P.note.v)}</p>}

      <div className="card guide" data-sec="Workout Tips">
        <div className="gtop">
          <h3>{t("plan.tips.title")}</h3>
          <div className="seg" role="group" aria-label={t("plan.tips.time")}>
            {MODE_KEYS.map((k) => (
              <button key={k} aria-pressed={prefs.mode === k} onClick={() => setPref("mode", k)}>{t(`mode.${k}.label`)}</button>
            ))}
          </div>
        </div>
        <ol className="tline">
          {M.steps.map(([k, w], i) => {
            const base = `mode.${prefs.mode}.step${i}`;
            return (
              <li key={w} className={`step ${k === "gym" ? "gym" : "c-" + k}`}>
                <div className="hd"><i className="dot" /><span className="w">{t(`${base}.when`)}</span></div>
                <b>{t(w.includes(" · ") ? `${base}.title` : `${base}.when`)}</b>
                <p>{t(`${base}.text`)}</p>
              </li>
            );
          })}
        </ol>
        <p className="why">{t(`mode.${prefs.mode}.why`)}</p>
      </div>

      {isToday && <FoodChat />}

      {SHELF_ORDER.map((k) => renderShelf(k, M.rec))}
      </fieldset>

      <div className="card packs" data-sec="Pack Splits">
        <h3>{t("plan.packs.title")}</h3>
        <p className="sub2">{t("plan.packs.sub")}</p>
        <div className="pk">
          {PACKS.map((p, i) => (
            <div key={p[0]}><b>{t(`pack.${i}.name`)} <span>{t(`pack.${i}.size`)}</span></b><span className="n num">{p[2]}<span> {t(`pack.${i}.unit`)}</span></span><small>{t(`pack.${i}.how`)}</small></div>
          ))}
        </div>
      </div>
    </section>
  );

  function renderShelf(k: MealKey, recs: string[]) {
    const isS = k[0] === "s";
    const where = BY_KEY[k].where ? t(`meal.${k}.where`) : "";
    if (isS && !day.snacks[k as "s1" | "s2"]) {
      return (
        <button key={k} className="snbar" data-sec={`Menu · ${EN[k]} (off)`} aria-expanded="false" onClick={() => actions.setSnack(k as "s1" | "s2", true)}>
          <Chevron />{t("plan.addMeal", { meal: mealName(k) })} <small>{where}{isToday && past(k) ? ` · ${t("plan.snackLate")}` : ""}</small>
        </button>
      );
    }
    const off = day.skips.includes(k);
    const gone = past(k);
    return (
      <section key={k} className={`card shelf c-${k}${off ? " off" : ""}`} data-sec={`Menu · ${EN[k]}`}>
        <div className="sh">
          {isS ? (
            <button className="sntog" aria-expanded="true" onClick={() => actions.setSnack(k as "s1" | "s2", false)}><Chevron />{mealName(k)}</button>
          ) : (<><span className="dot" /><h2>{mealName(k)}</h2></>)}
          <span className="gl">{t("common.target", { g: BY_KEY[k].goal })}</span>
          {isS && <span className="where">{where}</span>}
          <EatToggle k={k} skipped={off} label={mealName(k)} />
        </div>
        <p className="offnote">{t("plan.skippedNote", { meal: mealName(k) })}</p>
        <div className="blocks">
          {allItems(day, k).map((it) => {
            const badge = it.custom ? <span className="tday">{t("plan.loggedToday")}</span>
              : !gone && goal.sel[k] === it.id ? <span className="rec">{t("plan.goalPick", { goal: t(`goal.${prefs.goal}.name`) })}</span>
              : !gone && recs.includes(it.id) ? <span className="rec" style={{ background: "var(--sf)", color: "var(--c)", border: "1.5px solid var(--c)" }}>{t("plan.tipBadge")}</span>
              : <span className="id">{it.id[0] === "C" ? "" : it.id}</span>;
            return (
              <button key={it.id} className={`blk${it.custom ? " custom" : ""}`} aria-pressed={!off && day.sel[k] === it.id} disabled={off} onClick={() => actions.pick(k, it.id)}>
                {badge}
                <Icon name={it.icon} />
                <span className="t">{foodText(t, it, "name")}</span>
                <span className="ds">{foodText(t, it, "desc")}</span>
                <span className="g num">{it.p}<span>g</span>{it.kcal > 0 && <span className="kc">({fmt(it.kcal)} kcal)</span>}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }
}
