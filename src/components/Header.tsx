import { useEffect, useRef, useState } from "react";
import { useAppState } from "../state";
import { exportFile } from "../lib/export";
import type { Tab } from "../types";

const GLOBE = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>;
const SUN = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>;
const MOON = <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" /></svg>;
const DL = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 19h14" /></svg>;

const systemDark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

export function Header() {
  const { prefs, setPref, logs, t, tg } = useAppState();
  const [open, setOpen] = useState<"" | "lang" | "export">("");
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
        <div>
          <h1>Problox</h1>
          <p className="sub">{t(`끼니마다 블록 하나. ${tg.name} 목표 단백질 ${tg.p[0]}–${tg.p[1]}g, ${tg.k[0].toLocaleString("en-US")}–${tg.k[1].toLocaleString("en-US")}kcal.`)}</p>
        </div>
        <div className="hbtns" ref={ref}>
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
          <button className="themebtn" aria-label={t(themeLabel)} title={t(themeLabel)} onClick={() => setPref("theme", dark ? "light" : "dark")}>{dark ? MOON : SUN}</button>
          <div className="pop">
            <button className="themebtn" aria-label={t("내보내기")} title={t("내보내기")} aria-haspopup="true" aria-expanded={open === "export"} onClick={() => { setMsg(""); setOpen(open === "export" ? "" : "export"); }}>{DL}</button>
            {open === "export" && (
              <div className="xmenu" role="menu">
                <p>{days.length ? t(`기록된 ${days.length}일 (${days[0]} ~ ${days[days.length - 1]})의 슬롯별 단백질·칼로리를 내보내요.`) : t("아직 내보낼 기록이 없어요.")}</p>
                {(["csv", "json"] as const).map((k) => (
                  <button key={k} role="menuitem" disabled={!days.length} onClick={() => setMsg(exportFile(k, logs))}>
                    <b>{k.toUpperCase()}</b><small>{t(k === "csv" ? "엑셀·구글시트에서 열기" : "백업·분석용")}</small>
                  </button>
                ))}
                {msg && <p className="xmsg">{msg}</p>}
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="tabs" role="tablist" data-sec="Tabs">
        {([["plan", "식단"], ["log", "기록"], ["goal", "목표"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={prefs.tab === k} onClick={() => setPref("tab", k)}>{t(l)}</button>
        ))}
      </div>
    </>
  );
}
