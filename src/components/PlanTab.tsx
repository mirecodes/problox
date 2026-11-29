import { useMemo } from "react";
import { GOALS, MODES, PACKS, QUOTES, TIMES } from "../data/meals";
import { addDays, allItems, BY_KEY, clockFor, fmt, isPast, plan, PROTEIN_MAX, SHELF_ORDER, slotKcal, today, wallNow } from "../lib/calc";
import { EDIT_DAYS, useAppState } from "../state";
import type { GoalKey, MealKey, ModeKey } from "../types";
import { Chevron, colorKey, EatToggle, Icon, Ring } from "./common";
import { FoodChat } from "./FoodChat";

const WEEK = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
const MOVES = ["mv0", "mv1", "mv2", "mv3", "mv4", "mv5", "mv6", "mv7", "mv8", "mv9"];
const EN: Record<MealKey, string> = { b: "Breakfast", s1: "Snack 1", l: "Lunch", s2: "Snack 2", d: "Dinner", e: "Extra" };

export function PlanTab() {
  const { prefs, setPref, day, actions, t, tg, viewDate, setViewDate, isToday, editable } = useAppState();
  const P = useMemo(() => plan(day, tg.p[0]), [day, tg.p]);
  const M = MODES[prefs.mode];
  const goal = GOALS[prefs.goal];
  const past = (k: MealKey) => isPast(k, clockFor(day.date));

  const now = wallNow();
  const [vy, vm, vd] = viewDate.split("-").map(Number);
  const shown = new Date(vy, vm - 1, vd);
  const oldest = addDays(today(), -EDIT_DAYS);
  const doy = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 864e5);
  const q = QUOTES[doy % QUOTES.length];

  const segs = P.ord.flatMap((k) => {
    const r = P.res[k];
    return r.it && !r.skipped ? [{ c: colorKey(k), v: r.base + r.addG, kc: slotKcal(r) }] : [];
  });
  const tot = segs.reduce((s, x) => s + x.v, 0);
  const ktot = segs.reduce((s, x) => s + x.kc, 0);
  const KMAX = Math.round((tg.k[1] * 1.18) / 100) * 100;
  const pStatus = tot < tg.p[0] ? `${tg.p[0] - tot}g 부족` : tot <= tg.p[1] ? "목표 달성 ✓" : "넉넉해요";
  const kStatus = ktot < tg.k[0] ? `${fmt(tg.k[0] - ktot)} 부족` : ktot <= tg.k[1] ? "목표 범위 ✓" : `${fmt(ktot - tg.k[1])} 초과`;

  return (
    <section>
      <div className="card dash" data-sec="Dashboard">
        <div>
          <div className="date">
            <span className="num">{shown.getDate()}</span>
            <div><b>{t(`${shown.getFullYear()}년 ${shown.getMonth() + 1}월`)}</b><span>{t(WEEK[shown.getDay()])}</span></div>
            {/* the last EDIT_DAYS days can be reopened and edited */}
            <div className="daynav">
              <button aria-label={t("이전 날")} disabled={viewDate <= oldest} onClick={() => setViewDate(addDays(viewDate, -1))}>‹</button>
              <button aria-label={t("다음 날")} disabled={isToday} onClick={() => setViewDate(addDays(viewDate, 1))}>›</button>
              {!isToday && <button className="totoday" onClick={() => setViewDate(today())}>{t("오늘")}</button>}
            </div>
            <Icon name={MOVES[doy % 10]} className="lift" />
          </div>
          {!isToday && <p className="pastnote">{t(editable ? "지난 날을 고치고 있어요. 바꾸면 그날 기록에 바로 저장돼요." : "이 날은 예전 방식으로 기록돼서 고칠 수 없어요. 기록 탭에서 볼 수 있어요.")}</p>}
          <blockquote className="quote" data-sec="Quote">
            <p>{prefs.lang === "en" ? `“${q[1]}”` : `“${q[0]}”`}</p>
            {prefs.lang !== "en" && <p className="en">{q[1]}</p>}
            <cite>— {t(q[2])}</cite>
          </blockquote>
          <div className="goalbox" data-sec="Goal">
            <div className="gseg" role="group" aria-label={t("목표")}>
              {(Object.keys(GOALS) as GoalKey[]).map((g) => (
                <button key={g} aria-pressed={prefs.goal === g} onClick={() => setPref("goal", g)}>{t(GOALS[g].name)}</button>
              ))}
            </div>
            <p className="gnote">{t(goal.note)}</p>
          </div>
        </div>
        <div className="rings" data-sec="Rings">
          <div className="rg">
            <div className="ring"><Ring vals={segs.map((s) => [s.c, s.v])} max={PROTEIN_MAX} ticks={tg.p} /><div className="mid"><span className="num">{tot}</span><small>{t("g 단백질")}</small></div></div>
            <span className="rl">{t(`목표 ${tg.p[0]}–${tg.p[1]}g`)}</span>
            <span className="status" style={{ color: tot < tg.p[0] ? "var(--e)" : "var(--l)" }}>{t(pStatus)}</span>
          </div>
          <div className="rg">
            <div className="ring"><Ring vals={segs.map((s) => [s.c, s.kc])} max={KMAX} ticks={tg.k} /><div className="mid"><span className="num">{fmt(ktot)}</span><small>kcal</small></div></div>
            <span className="rl">{t(`목표 ${fmt(tg.k[0])}–${fmt(tg.k[1])}`)}</span>
            <span className="status" style={{ color: ktot < tg.k[0] || ktot > tg.k[1] ? "var(--e)" : "var(--l)" }}>{t(kStatus)}</span>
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
                <span className="nm">{t(m.name)}</span><span className="tm">{t(TIMES[k])}</span>
                {isS && <button className="snx" aria-label={t(`${m.name} 지우기`)} onClick={() => actions.setSnack(k as "s1" | "s2", false)}>×</button>}
              </div>
              <span className="gl">{t(`목표 ${m.goal}`)}</span>
              <div className="body">
                {r.skipped ? t("건너뜀") : it ? (
                  <>
                    <Icon name={it.icon} />
                    <span className="food">{it.custom ? it.name : t(it.name)}</span>
                    {r.addG > 0 && <span className="boost">{t(`+ ${r.unit} ×${r.units}`)}</span>}
                    <span className="num">{r.addG > 0 && <span className="was">{it.p}</span>}{it.p + r.addG}<span>g</span><span className="kc">({fmt(slotKcal(r))} kcal)</span></span>
                  </>
                ) : t("블록을 고르세요")}
              </div>
              <EatToggle k={k} skipped={r.skipped} label={t(m.name)} />
            </div>
          );
        })}
      </div>
      {P.note && <p className="adjnote" data-sec="Skip Note">{t(P.note)}</p>}

      <div className="card guide" data-sec="Workout Tips">
        <div className="gtop">
          <h3>{t("운동 시간별 식단 팁")}</h3>
          <div className="seg" role="group" aria-label={t("운동 시간")}>
            {([["am", "아침 운동"], ["pre", "저녁 전 운동"], ["post", "저녁 후 운동"], ["rest", "운동 쉬는 날"]] as [ModeKey, string][]).map(([k, l]) => (
              <button key={k} aria-pressed={prefs.mode === k} onClick={() => setPref("mode", k)}>{t(l)}</button>
            ))}
          </div>
        </div>
        {M.steps.map(([k, w, txt]) => {
          const [tm, ti] = w.split(" · ");
          return (
            <div key={w} className={`step ${k === "gym" ? "" : "c-" + k}`}>
              <span className="w">{t(tm)}</span><b>{t(ti ?? tm)}</b><p>{t(txt)}</p>
            </div>
          );
        })}
        <p className="why">{t(M.why)}</p>
      </div>

      {isToday && <FoodChat />}

      {SHELF_ORDER.map((k) => renderShelf(k, M.rec))}
      </fieldset>

      <div className="card packs" data-sec="Pack Splits">
        <h3>{t("장보기 한 팩 = 몇 끼")}</h3>
        <p className="sub2">{t("사 오면 바로 끼니 단위로 나눠 두면 블록 그대로 꺼내 쓸 수 있어요.")}</p>
        <div className="pk">
          {PACKS.map((p) => (
            <div key={p[0]}><b>{t(p[0])} <span>{t(p[1])}</span></b><span className="n num">{p[2]}<span> {t(p[3])}</span></span><small>{t(p[4])}</small></div>
          ))}
        </div>
      </div>
    </section>
  );

  function renderShelf(k: MealKey, recs: string[]) {
    const m = BY_KEY[k], isS = k[0] === "s";
    if (isS && !day.snacks[k as "s1" | "s2"]) {
      return (
        <button key={k} className="snbar" data-sec={`Menu · ${EN[k]} (off)`} aria-expanded="false" onClick={() => actions.setSnack(k as "s1" | "s2", true)}>
          <Chevron />{t(`${m.name} 추가`)} <small>{t(m.where ?? "")}{isToday && past(k) ? t(" · 시간이 지났어요. 이미 먹었다면 기록용으로만 켜세요") : ""}</small>
        </button>
      );
    }
    const off = day.skips.includes(k);
    const gone = past(k);
    return (
      <section key={k} className={`card shelf c-${k}${off ? " off" : ""}`} data-sec={`Menu · ${EN[k]}`}>
        <div className="sh">
          {isS ? (
            <button className="sntog" aria-expanded="true" onClick={() => actions.setSnack(k as "s1" | "s2", false)}><Chevron />{t(m.name)}</button>
          ) : (<><span className="dot" /><h2>{t(m.name)}</h2></>)}
          <span className="gl">{t(`목표 ${m.goal}`)}</span>
          {isS && <span className="where">{t(m.where ?? "")}</span>}
          <EatToggle k={k} skipped={off} label={t(m.name)} />
        </div>
        <p className="offnote">{t(`오늘 ${m.name}은 건너뛰었어요. 다른 끼니 양을 늘려 두었어요. 버튼을 다시 누르면 원래 선택으로 돌아와요.`)}</p>
        <div className="blocks">
          {allItems(day, k).map((it) => {
            const badge = it.custom ? <span className="tday">{t("오늘 기록")}</span>
              : !gone && goal.sel[k] === it.id ? <span className="rec">{t(`${goal.name} 추천`)}</span>
              : !gone && recs.includes(it.id) ? <span className="rec" style={{ background: "var(--sf)", color: "var(--c)", border: "1.5px solid var(--c)" }}>{t("운동 팁")}</span>
              : <span className="id">{it.id[0] === "C" ? "" : it.id}</span>;
            return (
              <button key={it.id} className={`blk${it.custom ? " custom" : ""}`} aria-pressed={!off && day.sel[k] === it.id} disabled={off} onClick={() => actions.pick(k, it.id)}>
                {badge}
                <Icon name={it.icon} />
                <span className="t">{it.custom ? it.name : t(it.name)}</span>
                <span className="ds">{it.custom ? it.desc : t(it.desc)}</span>
                <span className="g num">{it.p}<span>g</span>{it.kcal > 0 && <span className="kc">({fmt(it.kcal)} kcal)</span>}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }
}

