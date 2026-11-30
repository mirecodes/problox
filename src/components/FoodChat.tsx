import { useEffect, useRef, useState } from "react";
import { regionName, wallNow } from "../lib/calc";
import { askLog, askRecalc, FoodApiError, shrinkImage } from "../lib/foodApi";
import { useAppState } from "../state";
import type { Block, MealKey, Part } from "../types";

const ERRORS = ["rate_limited", "daily_limit", "invalid_json", "not_signed_in", "server_not_configured", "network"];
/** meal codes in Claude's answer (api/prompts/schema.ts) ↔ the app's meal keys */
const FROM_CODE: Record<string, MealKey> = { breakfast: "b", lunch: "l", dinner: "d", extra: "e" };
const TO_CODE: Record<MealKey, string> = { b: "breakfast", s1: "snack", l: "lunch", s2: "snack", d: "dinner", e: "extra" };

export function FoodChat() {
  const { todayDay: day, chat, actions, t, prefs, session, cloudReady } = useAppState();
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
  const errText = (e: unknown) =>
    e instanceof FoodApiError && ERRORS.includes(e.code) ? t(`chat.error.${e.code}`) : t("chat.error.other", { code: e instanceof FoodApiError ? e.code : "?" });
  const mealName = (k: MealKey) => t(`meal.${k}.name`);

  async function send() {
    const msg = text.trim();
    if (busy || (!msg && !img)) return;
    const image = img;
    setText("");
    setImg(null);
    actions.pushChat({ r: "u", t: msg || t("chat.photo"), img: image?.thumb });
    setBusy(true);
    try {
      const out = await askLog({
        text: msg, image: image?.full, lang: prefs.lang, hour: wallNow().getHours(),
        cards: cards.map(({ k, c }) => ({ id: c.id, meal: TO_CODE[k], items: c.parts.map((p) => p.n) })),
      });
      // limits are the same for every language (docs/i18n.md §4)
      const items: Part[] = (out.items ?? []).slice(0, 10)
        .map((i) => ({ n: String(i.name ?? "").slice(0, 60), g: Math.max(0, Math.round((Number(i.g) || 0) * 10) / 10), k: Math.max(0, Math.min(3000, Math.round(Number(i.kcal) || 0))) }))
        // protein or calories: cola, juice or an apple have ~0 g protein but still count toward kcal
        .filter((i) => i.n && (i.g > 0 || i.k > 0) && i.g <= 200);
      const hr = wallNow().getHours();
      const code = String(out.meal ?? "").trim().toLowerCase();
      const meal: MealKey = code === "snack" ? (hr < 12 ? "s1" : "s2") : FROM_CODE[code] ?? (hr < 10 ? "b" : hr < 15 ? "l" : hr < 21 ? "d" : "e");
      let note = "";
      if (items.length) {
        const target = out.action === "append" ? cards.find(({ c }) => c.id === out.target) ?? cards.find(({ k }) => k === meal) : undefined;
        const p = Math.round(items.reduce((s, i) => s + i.g, 0) * 10) / 10;
        if (target) {
          const parts = [...target.c.parts, ...items].slice(0, 20);
          const card: Block = { ...target.c, name: String(out.title ?? "").slice(0, 24) || target.c.name, parts, desc: parts.map((x) => x.n).join(" · ").slice(0, 160), p: Math.round(parts.reduce((s, x) => s + x.g, 0)), kcal: parts.reduce((s, x) => s + x.k, 0) };
          actions.putCard(target.k, card);
          note = "\n" + t("chat.addedTo", { g: p, meal: mealName(target.k) });
        } else {
          const card: Block = { id: "C" + Date.now().toString(36), name: String(out.title ?? "").slice(0, 24) || t("chat.loggedMeal"), desc: items.map((x) => x.n).join(" · ").slice(0, 160), p: Math.round(p), icon: "tray", kcal: items.reduce((s, x) => s + x.k, 0), parts: items, custom: true };
          actions.putCard(meal, card);
          note = "\n" + t("chat.addedNew", { g: p, meal: mealName(meal) });
        }
      }
      actions.pushChat({ r: "a", t: (String(out.reply ?? "").slice(0, 400) || t(items.length ? "chat.added" : "chat.notRecognised")) + note, items: items.map((i) => ({ n: i.n, g: i.g, k: i.k })) });
    } catch (e) {
      actions.pushChat({ r: "a", t: errText(e) });
    }
    setBusy(false);
  }

  async function recalc() {
    if (busy || !missing.length) return;
    setBusy(true);
    try {
      const out = await askRecalc(missing.map(({ k, c }) => ({ id: c.id, meal: TO_CODE[k], items: c.parts.map((p) => p.n) })), prefs.lang);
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
      actions.pushChat({ r: "a", t: n ? t("chat.recalcDone", { n, kcal: sum.toLocaleString("en-US") }) : t("chat.recalcNone") });
    } catch (e) {
      actions.pushChat({ r: "a", t: errText(e) });
    }
    setBusy(false);
  }

  return (
    <div className="chatwrap">
      <div className="card chat" data-sec="Food Chat">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div>
            <h3>{t("chat.title")}</h3>
            <p className="sub2">{t("chat.intro")}</p>
            <p className="sub2" style={{ fontSize: 13 }}>{t("chat.clears", { city: regionName(prefs.tz, prefs.lang) })}</p>
          </div>
          {missing.length > 0 && !locked && <button className="reset" type="button" disabled={busy} onClick={recalc}>{t("chat.recalc")}</button>}
        </div>
        <div className="msgs" ref={boxRef} aria-live="polite">
          <div className="msg hint">{t("chat.hint")}</div>
          {chat.msgs.map((m, i) => m.r === "u" ? (
            <div key={i} className="msg u">{m.img && <img src={m.img} alt={t("chat.sentPhoto")} />}{m.t}</div>
          ) : (
            <div key={i} className="msg a">{m.t}{(m.items ?? []).map((x, j) => <span key={j}>{"\n· "}{x.n} <b>{x.g}g</b>{x.k != null && <small> ({x.k.toLocaleString("en-US")} kcal)</small>}</span>)}</div>
          ))}
          {busy && <div className="msg a">{t("chat.estimating")}</div>}
        </div>
        {locked ? (
          <div className="signin-gate">
            <p className="note" style={{ margin: 0 }}>{t("chat.signInFirst")}</p>
          </div>
        ) : (<>
        {img && <div className="attach"><img src={img.thumb} alt="" />{t("chat.photoAttached")}<button type="button" onClick={() => setImg(null)}>{t("chat.removePhoto")}</button></div>}
        <form className="cin" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <button type="button" className="ibtn" aria-label={t("chat.attachPhoto")} onClick={() => fileRef.current?.click()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f?.type.startsWith("image/")) return;
            try { setImg({ full: await shrinkImage(f), thumb: await shrinkImage(f, 160) }); } catch { setImg(null); }
          }} />
          <textarea rows={1} value={text} placeholder={t("chat.placeholder")} aria-label={t("chat.inputLabel")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
          <button type="submit" className="ibtn send" aria-label={t("chat.send")} disabled={busy}>
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l2.2 7.1L14 12l-8.8 1.4z" /></svg>
          </button>
        </form>
        </>)}
      </div>
    </div>
  );
}
