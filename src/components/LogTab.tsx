import { useLayoutEffect, useRef, useState } from "react";
import { TIMES } from "../data/meals";
import { addDays, BY_KEY, dayKcal, dayProtein, fmt, num, PROTEIN_MAX, SHELF_ORDER, today, wallNow } from "../lib/calc";
import { useAppState } from "../state";
import type { LogItem } from "../types";
import { colorKey, mealClass, Ring } from "./common";

const WEEK = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

export function LogTab() {
  const { logs, profile, store, syncError, t, tg } = useAppState();
  const d = today();
  const items = logs[d]?.items ?? [];
  const eaten = items.filter((i) => !i.skip);
  const pt = dayProtein(items), kt = dayKcal(items);
  const KM = Math.round((tg.k[1] * 1.18) / 100) * 100;
  const n = wallNow();
  // calories are judged on the 7-day average of logged days (docs/nutrition-evidence.md §3); protein per day
  const last7 = Array.from({ length: 7 }, (_, i) => dayKcal(logs[addDays(d, -i)]?.items ?? [])).filter((v) => v > 0);
  const k7 = last7.length ? Math.round(last7.reduce((s, v) => s + v, 0) / last7.length) : 0;
  const pOk = pt >= tg.p[0], kOk = k7 >= tg.k[0] && k7 <= tg.k[1];
  const rows = [...items].sort((a, b) => SHELF_ORDER.indexOf(a.m) - SHELF_ORDER.indexOf(b.m));

  const W = num(profile.w) ?? 75;
  const PMAXd = Math.round(W * 3);
  const KMAXd = Math.round((tg.k[1] * ((W * 3) / tg.p[1])) / 100) * 100;

  const days = Array.from({ length: 14 }, (_, i) => addDays(d, i - 13));
  const pv = days.map((x) => dayProtein(logs[x]?.items ?? []));
  const kv = days.map((x) => dayKcal(logs[x]?.items ?? []));
  const avg = (a: number[]) => { const x = a.slice(-7).filter((v) => v > 0); return x.length ? Math.round(x.reduce((s, v) => s + v, 0) / x.length) : 0; };

  return (
    <section id="tab-log">
      <div className="card lcard ltop" data-sec="Today Summary">
        <div>
          <div className="date"><span className="num">{n.getDate()}</span><div><b>{t(`${n.getFullYear()}년 ${n.getMonth() + 1}월`)}</b><span>{t(WEEK[n.getDay()])}</span></div></div>
          <div className="done">
            <span className={pOk ? "ok" : "no"}>{t(pOk ? "단백질 달성 ✓" : `단백질 ${Math.round(tg.p[0] - pt)}g 부족`)}</span>
            <span className={kOk ? "ok" : "no"}>{t(kOk ? `칼로리 7일 평균 ${fmt(k7)} · 범위 안 ✓` : k7 < tg.k[0] ? `칼로리 7일 평균 ${fmt(k7)} · ${fmt(tg.k[0] - k7)} 부족` : `칼로리 7일 평균 ${fmt(k7)} · ${fmt(k7 - tg.k[1])} 초과`)}</span>
            <span>{t(`${tg.name} 기준`)}</span>
          </div>
        </div>
        <div className="rings">
          <div className="rg"><div className="ring"><Ring vals={eaten.map((i) => [colorKey(i.m), i.g ?? 0])} max={PROTEIN_MAX} ticks={tg.p} /><div className="mid"><span className="num">{Math.round(pt)}</span><small>{t("g 단백질")}</small></div></div><span className="rl">{t(`목표 ${tg.p[0]}–${tg.p[1]}g`)}</span></div>
          <div className="rg"><div className="ring"><Ring vals={eaten.map((i) => [colorKey(i.m), i.k ?? 0])} max={KM} ticks={tg.k} /><div className="mid"><span className="num">{fmt(kt)}</span><small>kcal</small></div></div><span className="rl">{t(`목표 ${fmt(tg.k[0])}–${fmt(tg.k[1])}`)}</span></div>
        </div>
      </div>

      <div className="card lcard" data-sec="Today Meals">
        <h3>{t("오늘 먹은 음식")}</h3>
        {rows.length ? (
          <>
            <Alloc lab="단백질" unit="g" band={tg.p} max={PMAXd} items={eaten} pick={(i) => i.g ?? 0} />
            <Alloc lab="칼로리" unit="kcal" band={tg.k} max={KMAXd} items={eaten} pick={(i) => i.k ?? 0} />
            <div className="legend2">
              {rows.map((i) => (
                <span key={i.m} className={`lg ${mealClass(i.m)}${i.skip ? " skip" : ""}`}><i />{t(BY_KEY[i.m]?.name ?? "기타")} <small>{t(TIMES[i.m])}{i.skip ? t(" · 건너뜀") : ` · ${fmt(i.g ?? 0)}g · ${fmt(i.k ?? 0)}kcal`}</small></span>
              ))}
            </div>
            <Chips rows={rows} />
          </>
        ) : <p className="note" style={{ marginTop: 4 }}>{t("아직 없어요. 식단 탭에서 오늘 먹은 블록을 고르면 여기에 자동으로 기록돼요.")}</p>}
      </div>

      <History title="최근 14일 단백질" days={days} vals={pv} max={PROTEIN_MAX} band={tg.p} ok={(v) => v >= tg.p[0]} label={`${tg.p[0]}–${tg.p[1]}g`}
        stats={[[`${avg(pv)}g`, "7일 평균"], [`${pv.filter((v) => v >= tg.p[0]).length}/14`, "목표 달성일"], [String(pv.filter((v) => v > 0).length), "기록한 날"]]} />
      <History title="최근 14일 칼로리" days={days} vals={kv} max={KM} band={tg.k} ok={(v) => v >= tg.k[0] && v <= tg.k[1]} label={`${fmt(tg.k[0])}–${fmt(tg.k[1])}`} kcal
        stats={[[fmt(avg(kv)), "7일 평균 kcal"], [`${kv.filter((v) => v >= tg.k[0] && v <= tg.k[1]).length}/14`, "범위 안인 날"], [String(kv.filter((v) => v > 0).length), "칼로리 기록"]]} />
      <p className="note">
        {t("이 탭은 식단 탭에서 고른 블록으로만 계산돼요.")}{" "}
        {t(store.kind === "cloud" ? "기록은 계정에 저장돼 다른 기기에서도 보여요." : "기록은 이 브라우저에만 저장돼요.")}
        {syncError && <span style={{ color: "var(--e)" }}> {t(syncError === "schema" ? "기기 간 동기화용 열이 데이터베이스에 없어요. Supabase에서 supabase/schema.sql을 다시 실행해 주세요." : "저장에 실패했어요. 잠시 후 다시 시도해 주세요.")}</span>}
      </p>
    </section>
  );
}

function Alloc({ lab, unit, band, max, items, pick }: { lab: string; unit: string; band: [number, number]; max: number; items: LogItem[]; pick: (i: LogItem) => number }){
  const { t } = useAppState();
  const tot = items.reduce((s, i) => s + pick(i), 0);
  const st = tot < band[0] ? "no" : tot <= band[1] ? "ok" : "over";
  const stText = st === "no" ? `${fmt(band[0] - tot)}${unit} 부족` : st === "ok" ? "범위 안 ✓" : `${fmt(tot - band[1])}${unit} 초과`;
  return (
    <div className="alloc">
      <div className="ah"><b>{t(`${lab} ${fmt(tot)}${unit}`)}</b><span className={st}>{t(`목표 ${fmt(band[0])}–${fmt(band[1])}${unit} · ${stText}`)}</span></div>
      <div className="abar">
        <span className="band" style={{ left: `${(band[0] / max) * 100}%`, width: `${((band[1] - band[0]) / max) * 100}%` }} />
        {items.map((i) => {
          const v = pick(i);
          return v ? <i key={i.m} className={mealClass(i.m)} style={{ width: `${(Math.min(v, max) / max) * 100}%` }} title={`${t(BY_KEY[i.m]?.name ?? "")} ${fmt(v)}${unit}`}><span>{v / max > 0.08 ? t(BY_KEY[i.m]?.name ?? "") : ""}</span></i> : null;
        })}
      </div>
      <div className="ascale"><span>0</span><span style={{ left: `${(band[0] / max) * 100}%` }}>{fmt(band[0])}</span><span style={{ left: `${(band[1] / max) * 100}%` }}>{fmt(band[1])}</span><span style={{ left: "100%" }}>{fmt(max)}</span></div>
    </div>
  );
}

function Chips({ rows }: { rows: LogItem[] }) {
  const { t } = useAppState();
  const ref = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => { const el = ref.current; if (el) setOver(el.scrollHeight > el.clientHeight + 2); }, [rows]);
  const parts = rows.filter((i) => !i.skip).flatMap((i) => i.parts ?? []);
  const TP = parts.reduce((s, p) => s + (p[1] || 0), 0), TK = parts.reduce((s, p) => s + (p[2] || 0), 0);
  return (
    <>
      <div className={`chips2${open ? " open" : ""}`} ref={ref}>
        {rows.flatMap((i) => {
          if (i.skip) return [<span key={i.m} className={`chip2 ${mealClass(i.m)} skip`}>{t(`${BY_KEY[i.m]?.name ?? ""} 건너뜀`)}</span>];
          const ps = i.parts?.length ? i.parts : [[i.n ?? "", i.g ?? 0, i.k ?? 0] as [string, number, number]];
          return ps.map((p, j) => {
            const mp = p[1] >= Math.max(10, TP * 0.15), mk = p[2] >= Math.max(200, TK * 0.15);
            return (
              <span key={`${i.m}${j}`} className={`chip2 ${mealClass(i.m)}${mp ? " mp" : ""}${mk ? " mk" : ""}`} title={t(BY_KEY[i.m]?.name ?? "")}>
                <b>{i.c ? p[0] : t(p[0])}</b><em><span className="pg">{Math.round(p[1] * 10) / 10}g</span> · <span className="kk">{fmt(p[2])} kcal</span></em>
              </span>
            );
          });
        })}
      </div>
      {over && <button className="more2" onClick={() => setOpen(!open)}>{t(open ? "접기" : "모두 보기")}</button>}
    </>
  );
}

function History({ title, days, vals, max, band, ok, label, stats, kcal }: { title: string; days: string[]; vals: number[]; max: number; band: [number, number]; ok: (v: number) => boolean; label: string; stats: [string, string][]; kcal?: boolean }) {
  const { t } = useAppState();
  return (
    <div className="card lcard" data-sec={kcal ? "Calorie History" : "Protein History"}>
      <div className="hh"><h3>{t(title)}</h3><div className="stats">{stats.map(([v, l]) => <div key={l}><span className="num">{v}</span><small>{t(l)}</small></div>)}</div></div>
      <div className={`chart${kcal ? " k" : ""}`}>
        <div className="gb" style={{ bottom: `calc(22px + ${Math.min(band[0] / max, 1)}*(100% - 22px))`, height: `calc(${Math.max(0, Math.min(band[1], max) - band[0]) / max}*(100% - 22px))` }}><span className="gbl">{label}</span></div>
        {days.map((s, i) => {
          const v = vals[i];
          return (
            <div key={s} className={`col${ok(v) ? " ok" : ""}`} title={`${s} ${fmt(v)}${kcal ? "kcal" : "g"}`}>
              {v > 0 && <b>{v >= 1000 ? (v / 1000).toFixed(1) + "k" : Math.round(v)}</b>}
              <i style={{ height: `${Math.min(v / max, 1) * 100}%` }} />
              <em>{Number(s.slice(8))}</em>
            </div>
          );
        })}
      </div>
    </div>
  );
}
