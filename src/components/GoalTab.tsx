import { useState } from "react";
import { GOALS } from "../data/meals";
import { bodyCalc, etaLine, fmt, num, RATE, recommend } from "../lib/calc";
import { useAppState } from "../state";
import type { GoalKey, Profile } from "../types";

type NumField = "h" | "w" | "m" | "age" | "tw" | "tm";

export function GoalTab() {
  const { profile, setProfile, prefs, setPref, store, session, cloudReady, actions, t } = useAppState();
  const c = bodyCalc(profile);
  const R = recommend(profile, c);

  const field = (k: NumField, label: string, unit: string, opts: { min: number; max: number; step: number; ph?: string }) => (
    <label className="fld">
      <span>{t(label)}</span>
      <span className="in">
        <input type="number" inputMode="decimal" min={opts.min} max={opts.max} step={opts.step} placeholder={opts.ph ? t(opts.ph) : undefined}
          value={profile[k] === "" ? "" : String(profile[k])}
          onChange={(e) => setProfile({ [k]: e.target.value.trim() === "" ? "" : num(e.target.value) ?? "" } as Partial<Profile>)} />
        <i>{t(unit)}</i>
      </span>
    </label>
  );

  return (
    <section>
      <div className="gg">
        <div className="card gcard" data-sec="Body Now">
          <h3>{t("지금 내 몸")}</h3>
          <div className="fgrid">
            {field("h", "키", "cm", { min: 130, max: 230, step: 0.5 })}
            {field("w", "몸무게", "kg", { min: 35, max: 200, step: 0.1 })}
            {field("m", "골격근량", "kg", { min: 10, max: 80, step: 0.1 })}
            {field("age", "나이", "세", { min: 14, max: 90, step: 1, ph: "25" })}
            <div className="fld"><span>{t("성별")}</span>
              <div className="pseg">{([["m", "남성"], ["f", "여성"]] as const).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={profile.sex === v} onClick={() => setProfile({ sex: profile.sex === v ? "" : v })}>{t(l)}</button>))}</div>
            </div>
            <div className="fld"><span>{t("운동 빈도")}</span>
              <div className="pseg">{([["low", "주 1–2회"], ["mid", "주 3–4회"], ["high", "주 5회+"]] as const).map(([v, l]) => (
                <button key={v} type="button" aria-pressed={profile.act === v} onClick={() => setProfile({ act: v })}>{t(l)}</button>))}</div>
            </div>
          </div>
        </div>
        <div className="card gcard" data-sec="Target Body">
          <h3>{t("목표")}</h3>
          <div className="fgrid">
            {field("tw", "목표 몸무게", "kg", { min: 35, max: 200, step: 0.1, ph: "예: 78" })}
            {field("tm", "목표 골격근량", "kg", { min: 10, max: 80, step: 0.1, ph: "예: 39" })}
          </div>
          <div className="bstats">
            <div><b>{c.bmi.toFixed(1)}</b><small>BMI</small></div>
            <div><b>{c.m != null ? `${Math.round((c.m / c.w) * 100)}%` : "–"}</b><small>{t("골격근 비율")}</small></div>
            <div><b>{fmt(c.bmr)}</b><small>{t("기초대사량 kcal")}</small></div>
            <div><b>{fmt(c.tdee)}</b><small>{t("유지 칼로리 kcal")}</small></div>
          </div>
        </div>
      </div>

      <div className="card gcard" data-sec="Strategy" id="strat">
        <div className="rech"><h3>{t(`추천 전략: ${GOALS[R.rec].name}`)}</h3><span className="pill">{t("데이터 기반 추천")}</span></div>
        <ul className="why2">{R.why.map((w) => <li key={w}>{t(w)}</li>)}</ul>
        <div className="opts">
          {(["lean", "bulk", "cut"] as GoalKey[]).map((k) => (
            <button key={k} className="opt" aria-pressed={prefs.goal === k} onClick={() => setPref("goal", k)}>
              {k === R.rec && <span className="badge">{t("추천")}</span>}
              <span className="on">{t(GOALS[k].name)}</span>
              <span className="big">{fmt(c[k].k[0])}–{fmt(c[k].k[1])}<span>{t("kcal/일")}</span></span>
              <span className="big">{c[k].p[0]}–{c[k].p[1]}<span>{t("g 단백질/일")}</span></span>
              <span className="eta"><b>{t("몸무게")}</b> {t(etaLine(RATE[k].w, R.dw))}</span>
              <span className="eta"><b>{t("골격근")}</b> {t(etaLine(RATE[k].m, R.dm))}</span>
              <span className="eta">{t(RATE[k].fat)}.</span>
              <span className="sel">{t(prefs.goal === k ? "✓ 지금 적용 중" : "눌러서 적용")}</span>
            </button>
          ))}
        </div>
        <p className="note">{t(`단백질은 체중 1kg당 ${prefs.goal === "cut" ? "2.0–2.3" : prefs.goal === "bulk" ? "1.8–2.2" : "1.8–2.0"}g, 칼로리는 Mifflin-St Jeor 기초대사량 × 운동 빈도로 계산했어요.${profile.sex ? "" : " 성별을 고르면 더 정확해져요."}${num(profile.age) ? "" : " 나이를 넣지 않아 25세로 계산했어요."}`)}</p>
      </div>

      <Account cloudReady={cloudReady} email={session?.user.email ?? ""} synced={store.kind === "cloud"} signIn={actions.signIn} signOut={actions.signOut} />
    </section>
  );
}

function Account({ cloudReady, email, synced, signIn, signOut }: { cloudReady: boolean; email: string; synced: boolean; signIn: (e: string) => Promise<string>; signOut: () => Promise<void> }) {
  const { t } = useAppState();
  const [val, setVal] = useState("");
  const [msg, setMsg] = useState("");
  return (
    <div className="card gcard" data-sec="Account" style={{ marginTop: "var(--sg)" }}>
      <h3>{t("계정과 동기화")}</h3>
      {!cloudReady ? (
        <p className="note">{t("Supabase가 설정되지 않아 이 브라우저에만 저장돼요. README의 설정 단계를 따라 주세요.")}</p>
      ) : email ? (
        <div className="row" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span>{email}</span>
          <span className="note" style={{ margin: 0 }}>{t(synced ? "기록과 신체 정보가 계정에 저장돼요." : "동기화 준비 중…")}</span>
          <button className="reset" onClick={() => signOut()}>{t("로그아웃")}</button>
        </div>
      ) : (
        <form className="addf" style={{ gridTemplateColumns: "minmax(0,1fr) auto" }} onSubmit={async (e) => {
          e.preventDefault();
          if (!val.includes("@")) return;
          const err = await signIn(val.trim());
          setMsg(err ? `${t("로그인 링크를 보내지 못했어요.")} (${err})` : t("메일함에서 로그인 링크를 눌러 주세요."));
        }}>
          <input type="email" required value={val} onChange={(e) => setVal(e.target.value)} placeholder="you@example.com" aria-label={t("이메일")} />
          <button type="submit">{t("로그인 링크 받기")}</button>
        </form>
      )}
      {msg && <p className="note">{msg}</p>}
    </div>
  );
}
