import { useEffect, useRef, useState } from "react";
import { useAppState } from "../state";
import { exportFile } from "../lib/export";
import type { Tab } from "../types";
import { GoogleLogo } from "./common";
import { DEVICE_TZ, tzCity } from "../lib/calc";

const GLOBE = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>;
const SUN = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>;
const MOON = <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" /></svg>;
const PIN = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
/** every IANA time zone the browser knows */
const TZS: string[] = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [DEVICE_TZ];
const UP =<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4M7 9l5-5 5 5M5 19h14" /></svg>;

const systemDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

export function Header() {
  const { prefs, setPref, logs, t, session, store, actions, cloudReady } = useAppState();
  const [open, setOpen] = useState<"" | "lang" | "tz" | "export" | "acct">("");
  const [authErr, setAuthErr] = useState("");
  const email = session?.user.email ?? "";
  const [msg, setMsg] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const dark = prefs.theme ? prefs.theme === "dark" : systemDark();
  const days = Object.keys(logs).filter((d) => logs[d].items.length).sort();

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen("");
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen("");
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);

  const themeLabel = dark ? "다크 모드 (눌러서 라이트로)" : "라이트 모드 (눌러서 다크로)";
  return (
    <>
      <header data-sec="Header">
        <h1 className="logo">Fuelblox</h1>
      </header>
      <div className="navrow">
        <div className="tabs" role="tablist" data-sec="Tabs">
          {([["plan", "식단"], ["log", "기록"], ["goal", "목표"]] as [Tab, string][]).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={prefs.tab === k} onClick={() => setPref("tab", k)}>{t(l)}</button>
          ))}
        </div>
        <div className="hbtns" ref={ref}>
          {cloudReady && (
            <div className="pop">
              {/* signed out: click signs in. signed in: glowing ring, click opens the account menu */}
              <button className={`themebtn acct${email ? " on" : ""}`} aria-label={t(email ? "계정" : "Google로 로그인")} title={email || t("Google로 로그인")}
                aria-haspopup={email ? "true" : undefined} aria-expanded={email ? open === "acct" : undefined}
                onClick={async () => {
                  if (email) return setOpen(open === "acct" ? "" : "acct");
                  const err = await actions.signIn();
                  setAuthErr(err);
                  if (err) setOpen("acct");
                }}><GoogleLogo /></button>
              {open === "acct" && (
                <div className="xmenu left" role="menu">
                  {email ? (
                    <>
                      <p><b>{email}</b><br />{t(store.kind === "cloud" ? "기록과 신체 정보가 계정에 저장돼요." : "동기화 준비 중…")}</p>
                      <button role="menuitem" onClick={() => { setOpen(""); actions.signOut(); }}><b>{t("로그아웃")}</b></button>
                    </>
                  ) : <p className="xmsg">{t("로그인하지 못했어요.")} ({authErr})</p>}
                </div>
              )}
            </div>
          )}
          <div className="pop">
            <button className="themebtn" aria-label={t("언어")} title={t("언어")} aria-haspopup="true" aria-expanded={open === "lang"} onClick={() => setOpen(open === "lang" ? "" : "lang")}>{GLOBE}</button>
            {open === "lang" && (
              <div className="xmenu" role="menu" style={{ width: 160 }}>
                {(["ko", "en"] as const).map((l) => (
                  <button key={l} role="menuitemradio" aria-checked={prefs.lang === l} onClick={() => { setPref("lang", l); setOpen(""); }}><b>{l === "ko" ? "한국어" : "English"}</b></button>
                ))}
              </div>
            )}
          </div>
          <div className="pop">
            <button className="themebtn" aria-label={t("지역")} title={`${t("지역")}: ${tzCity(prefs.tz)}`} aria-haspopup="true" aria-expanded={open === "tz"} onClick={() => setOpen(open === "tz" ? "" : "tz")}>{PIN}</button>
            {open === "tz" && (
              <div className="xmenu" role="dialog" aria-label={t("지역")}>
                <p>{t("식단·기록의 하루가 이 지역의 자정에 바뀌어요.")}</p>
                <select className="tzsel" value={prefs.tz} aria-label={t("지역")} onChange={(e) => setPref("tz", e.target.value)}>
                  {TZS.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
                </select>
              </div>
            )}
          </div>
          <button className="themebtn" aria-label={t(themeLabel)} title={t(themeLabel)} onClick={() => setPref("theme", dark ? "light" : "dark")}>{dark ? MOON : SUN}</button>
          <div className="pop">
            <button className="themebtn" aria-label={t("내보내기")} title={t("내보내기")} aria-haspopup="true" aria-expanded={open === "export"} onClick={() => { setMsg(""); setOpen(open === "export" ? "" : "export"); }}>{UP}</button>
            {open === "export" && (
              <div className="xmenu" role="menu">
                <p>{days.length ? t(`기록된 ${days.length}일 (${days[0]} ~ ${days[days.length - 1]})의 슬롯별 단백질·칼로리를 내보내요.`) : t("아직 내보낼 기록이 없어요.")}</p>
                {(["csv", "json", "foods"] as const).map((k) => (
                  <button key={k} role="menuitem" disabled={!days.length} onClick={() => setMsg(exportFile(k, logs))}>
                    <b>{k === "foods" ? t("먹은 음식 목록") : k.toUpperCase()}</b>
                    <small>{t(k === "csv" ? "엑셀·구글시트에서 열기" : k === "json" ? "백업·분석용" : "날짜·끼니별로 먹은 음식 CSV")}</small>
                  </button>
                ))}
                {msg && <p className="xmsg">{msg}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
