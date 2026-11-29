import { useEffect, useRef, useState } from "react";
import { BY_KEY } from "../lib/calc";
import { askLog, askRecalc, FoodApiError, shrinkImage } from "../lib/foodApi";
import { useAppState } from "../state";
import { GoogleButton } from "./common";
import type { Block, MealKey, Part } from "../types";

const ERR: Record<string, string> = {
  rate_limited: "요청이 많아요. 잠시 후 다시 보내 주세요.",
  daily_limit: "오늘 쓸 수 있는 분석 횟수를 다 썼어요. 내일 다시 보내 주세요.",
  invalid_json: "답을 정리하지 못했어요. 음식 이름과 양을 조금 더 구체적으로 적어 주세요.",
  not_signed_in: "Google로 로그인한 뒤에 쓸 수 있어요.",
  server_not_configured: "서버에 API 키가 설정되지 않았어요.",
  network: "서버에 연결하지 못했어요.",
};
const errText = (e: unknown) => (e instanceof FoodApiError ? ERR[e.code] ?? `지금은 분석하지 못했어요. 잠시 후 다시 보내 주세요. (${e.code})` : "지금은 분석하지 못했어요. 잠시 후 다시 보내 주세요.");
const MEAL_KEY: Record<string, MealKey> = { 아침: "b", 점심: "l", 저녁: "d", 추가: "e", Breakfast: "b", Lunch: "l", Dinner: "d", Extra: "e" };

export function FoodChat() {
  const { day, chat, actions, t, prefs, session, cloudReady } = useAppState();
  const [authMsg, setAuthMsg] = useState("");
  const locked = cloudReady && !session;
  const [text, setText] = useState("");
  const [img, setImg] = useState<{ full: string; thumb: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.msgs.length, busy]);

  const cards = (Object.keys(day.custom) as MealKey[]).flatMap((k) => day.custom[k].map((c) => ({ k, c })));
  const missing = cards.filter(({ c }) => !c.kcal || c.parts.some((p) => !p.k));

  async function send() {
    const msg = text.trim();
    if (busy || (!msg && !img)) return;
    const image = img;
    setText("");
    setImg(null);
    actions.pushChat({ r: "u", t: msg || "(사진)", img: image?.thumb });
    setBusy(true);
    try {
      const out = await askLog({
        text: msg, image: image?.full, lang: prefs.lang, hour: new Date().getHours(),
        cards: cards.map(({ k, c }) => ({ id: c.id, meal: BY_KEY[k].name, items: c.parts.map((p) => p.n) })),
      });
      const items: Part[] = (out.items ?? []).slice(0, 10)
        .map((i) => ({ n: String(i.name ?? "").slice(0, 60), g: Math.round(Number(i.g) * 10) / 10, k: Math.max(0, Math.min(3000, Math.round(Number(i.kcal) || 0))) }))
        .filter((i) => i.n && i.g > 0 && i.g <= 200);
      const hr = new Date().getHours();
      const om = String(out.meal ?? "").trim();
      const meal: MealKey = om.startsWith("간식") || /snack/i.test(om) ? (hr < 12 ? "s1" : "s2") : MEAL_KEY[om] ?? (hr < 10 ? "b" : hr < 15 ? "l" : hr < 21 ? "d" : "e");
      let note = "";
      if (items.length) {
        const target = out.action === "append" ? cards.find(({ c }) => c.id === out.target) ?? cards.find(({ k }) => k === meal) : undefined;
        const p = Math.round(items.reduce((s, i) => s + i.g, 0) * 10) / 10;
        if (target) {
          const parts = [...target.c.parts, ...items].slice(0, 20);
          const card: Block = { ...target.c, name: String(out.title ?? "").slice(0, 24) || target.c.name, parts, desc: parts.map((x) => x.n).join(" · ").slice(0, 160), p: Math.round(parts.reduce((s, x) => s + x.g, 0)), kcal: parts.reduce((s, x) => s + x.k, 0) };
          actions.putCard(target.k, card);
          note = "\n" + t(`합계 ${p}g을 기록하고 ${BY_KEY[target.k].name} 카드에 더했어요.`);
        } else {
          const card: Block = { id: "C" + Date.now().toString(36), name: String(out.title ?? "").slice(0, 24) || "직접 기록한 식사", desc: items.map((x) => x.n).join(" · ").slice(0, 160), p: Math.round(p), icon: "tray", kcal: items.reduce((s, x) => s + x.k, 0), parts: items, custom: true };
          actions.putCard(meal, card);
          note = "\n" + t(`합계 ${p}g을 기록하고 ${BY_KEY[meal].name} 카드로 추가했어요.`);
        }
      }
      actions.pushChat({ r: "a", t: (String(out.reply ?? "").slice(0, 400) || t(items.length ? "오늘 기록에 넣었어요." : "음식을 알아보지 못했어요.")) + note, items: items.map((i) => ({ n: i.n, g: i.g })) });
    } catch (e) {
      actions.pushChat({ r: "a", t: t(errText(e)) });
    }
    setBusy(false);
  }

  async function recalc() {
    if (busy || !missing.length) return;
    setBusy(true);
    try {
      const out = await askRecalc(missing.map(({ k, c }) => ({ id: c.id, meal: BY_KEY[k].name, items: c.parts.map((p) => p.n) })));
      let n = 0, sum = 0;
      actions.replaceCards((all) => {
        const next = { ...all };
        for (const oc of out.cards ?? []) {
          for (const k of Object.keys(next) as MealKey[]) {
            next[k] = next[k].map((c) => {
              if (c.id !== oc.id) return c;
              const parts = (oc.items ?? []).slice(0, 20).map((p, i) => ({ n: c.parts[i]?.n ?? String(p.name), g: c.parts[i]?.g || Math.round((Number(p.g) || 0) * 10) / 10, k: Math.max(0, Math.round(Number(p.kcal) || 0)) }));
              if (!parts.length) return c;
              n++;
              const kcal = parts.reduce((s, x) => s + x.k, 0);
              sum += kcal;
              return { ...c, parts, kcal, p: Math.round(parts.reduce((s, x) => s + x.g, 0)) };
            });
          }
        }
        return next;
      });
      actions.pushChat({ r: "a", t: t(n ? `식사 카드 ${n}개의 칼로리를 다시 계산했어요. 합계 약 ${sum.toLocaleString("en-US")}kcal이 오늘 기록에 반영됐어요.` : "다시 계산할 카드를 찾지 못했어요.") });
    } catch (e) {
      actions.pushChat({ r: "a", t: t(errText(e)) });
    }
    setBusy(false);
  }

  return (
    <div className="chatwrap">
      <div className="card chat" data-sec="Food Chat">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div>
            <h3>{t("먹은 음식 알려주기")}</h3>
            <p className="sub2">{t("목록에 없는 음식도 글이나 사진으로 보내면 Claude가 단백질을 추정해 오늘 기록에 넣어요.")}</p>
            <p className="sub2" style={{ fontSize: 13 }}>{t("대화는 매일")} <b style={{ color: "var(--ink)" }}>{t("자정(00:00, 취리히 시간)")}</b>{t("에 비워져요. 기록한 음식은 기록 탭에 그대로 남아요.")}</p>
          </div>
          {missing.length > 0 && !locked && <button className="reset" type="button" disabled={busy} onClick={recalc}>{t("칼로리 빠진 기록 다시 계산")}</button>}
        </div>
        <div className="msgs" ref={boxRef} aria-live="polite">
          <div className="msg hint">{t('먹은 음식을 적거나 사진을 보내 주세요. 양을 같이 적으면 더 정확해요. 예: "닭갈비 덮밥 한 그릇, 우유 200ml"')}</div>
          {chat.msgs.map((m, i) => m.r === "u" ? (
            <div key={i} className="msg u">{m.img && <img src={m.img} alt={t("보낸 사진")} />}{m.t}</div>
          ) : (
            <div key={i} className="msg a">{m.t}{(m.items ?? []).map((x, j) => <span key={j}>{"\n· "}{x.n} <b>{x.g}g</b></span>)}</div>
          ))}
          {busy && <div className="msg a">{t("단백질 계산 중…")}</div>}
        </div>
        {locked ? (
          <div className="signin-gate">
            <p className="note" style={{ margin: 0 }}>{t("Food Chat은 로그인한 사용자만 쓸 수 있어요. 기록도 계정에 저장돼서 다른 기기에서 이어서 볼 수 있어요.")}</p>
            <GoogleButton label={t("Google로 로그인")} onClick={async () => { const err = await actions.signIn(); setAuthMsg(err ? `${t("로그인하지 못했어요.")} (${err})` : ""); }} />
            {authMsg && <p className="note" style={{ color: "var(--e)", margin: 0 }}>{authMsg}</p>}
          </div>
        ) : (<>
        {img && <div className="attach"><img src={img.thumb} alt="" />{t("사진 1장 첨부됨")}<button type="button" onClick={() => setImg(null)}>{t("빼기")}</button></div>}
        <form className="cin" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <button type="button" className="ibtn" aria-label={t("사진 첨부")} onClick={() => fileRef.current?.click()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f?.type.startsWith("image/")) return;
            try { setImg({ full: await shrinkImage(f), thumb: await shrinkImage(f, 160) }); } catch { setImg(null); }
          }} />
          <textarea rows={1} value={text} placeholder={t("예: 학식 돈가스 정식, 그릭요거트 한 컵")} aria-label={t("먹은 음식")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
          <button type="submit" className="ibtn send" aria-label={t("보내기")} disabled={busy}>
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l2.2 7.1L14 12l-8.8 1.4z" /></svg>
          </button>
        </form>
        </>)}
      </div>
    </div>
  );
}
