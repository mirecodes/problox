import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { tr, type Lang } from "./i18n";
import { planToLog, targets, today } from "./lib/calc";
import { cloudStore, KEYS, localStore, migrateLocal, readLocal, supabase, writeLocal, type Store } from "./lib/store";
import type { Block, ChatMsg, DayLog, DayState, GoalKey, MealKey, ModeKey, Profile, Tab, Theme } from "./types";

interface Prefs {
  theme: Theme | null;
  lang: Lang;
  tab: Tab;
  mode: ModeKey;
  goal: GoalKey;
}
const DEFAULT_PREFS: Prefs = { theme: null, lang: "ko", tab: "plan", mode: "pre", goal: "lean" };
export const DEFAULT_PROFILE: Profile = { h: 176, w: 75, m: 37, age: "", sex: "", act: "mid", tw: "", tm: "", updated: 0 };
const emptyDay = (): DayState => ({ date: today(), sel: {}, snacks: { s1: false, s2: false }, skips: [], custom: { b: [], s1: [], l: [], s2: [], d: [], e: [] } });

function loadDay(): DayState {
  const d = readLocal<DayState | null>(KEYS.day, null);
  return d && d.date === today() ? { ...emptyDay(), ...d, custom: { ...emptyDay().custom, ...d.custom } } : emptyDay();
}
function loadChat(): { date: string; msgs: ChatMsg[] } {
  const c = readLocal<{ date: string; msgs: ChatMsg[] } | null>(KEYS.chat, null);
  return c && c.date === today() ? c : { date: today(), msgs: [] };
}

function useApp() {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULT_PREFS, ...readLocal<Partial<Prefs>>(KEYS.prefs, {}) }));
  const [day, setDay] = useState<DayState>(loadDay);
  const [chat, setChat] = useState(loadChat);
  const [profile, setProfileState] = useState<Profile>(() => ({ ...DEFAULT_PROFILE, ...readLocal<Partial<Profile>>(KEYS.profile, {}) }));
  const [logs, setLogs] = useState<Record<string, DayLog>>({});
  const [session, setSession] = useState<Session | null>(null);
  const [store, setStore] = useState<Store>(localStore);
  const [syncError, setSyncError] = useState("");

  const t = useCallback((s: string) => tr(s, prefs.lang), [prefs.lang]);
  const tg = useMemo(() => targets(profile, prefs.goal), [profile, prefs.goal]);

  /* persistence of browser-only state */
  useEffect(() => writeLocal(KEYS.prefs, prefs), [prefs]);
  useEffect(() => writeLocal(KEYS.day, day), [day]);
  useEffect(() => writeLocal(KEYS.chat, chat), [chat]);

  /* theme + language on the document */
  useEffect(() => {
    const b = document.body;
    b.classList.toggle("t-dark", prefs.theme === "dark");
    b.classList.toggle("t-light", prefs.theme === "light");
    document.documentElement.lang = prefs.lang;
  }, [prefs.theme, prefs.lang]);

  /* auth */
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!supabase || !session) {
      setStore(localStore);
      return;
    }
    const cs = cloudStore(supabase, session);
    migrateLocal(cs).catch(() => {}).finally(() => setStore(cs));
  }, [session]);

  /* load logs + profile whenever the store changes */
  useEffect(() => {
    let live = true;
    store.loadLogs().then((l) => live && setLogs(l)).catch(() => live && setSyncError("load"));
    store.loadProfile().then((p) => {
      if (live && p && (p.updated ?? 0) >= (profile.updated ?? 0)) setProfileState({ ...DEFAULT_PROFILE, ...p });
    }).catch(() => {});
    return () => {
      live = false;
    };
    // profile.updated is read once per store switch on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  /* today's plan is the log: write it whenever it changes */
  const lastSaved = useRef("");
  useEffect(() => {
    const items = planToLog(day, tg.p[0]);
    const key = store.kind + JSON.stringify(items);
    if (key === lastSaved.current) return;
    lastSaved.current = key;
    const log: DayLog = { date: day.date, items };
    setLogs((l) => ({ ...l, [day.date]: log }));
    store.saveDay(log).then(() => setSyncError("")).catch(() => setSyncError("save"));
  }, [day, tg.p, store]);

  /* midnight: a new day starts blank */
  useEffect(() => {
    const n = new Date();
    const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
    const id = window.setTimeout(() => {
      setDay(emptyDay());
      setChat({ date: today(), msgs: [] });
    }, next.getTime() - n.getTime());
    return () => window.clearTimeout(id);
  }, [day.date]);

  const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v }));
  const profileTimer = useRef<number | undefined>(undefined);
  const setProfile = (patch: Partial<Profile>) => {
    setProfileState((p) => {
      const next = { ...p, ...patch, updated: Date.now() };
      writeLocal(KEYS.profile, next);
      window.clearTimeout(profileTimer.current);
      profileTimer.current = window.setTimeout(() => store.saveProfile(next).catch(() => setSyncError("save")), 600);
      return next;
    });
  };

  const actions = {
    pick(k: MealKey, id: string) {
      setDay((d) => (d.skips.includes(k) ? d : { ...d, sel: { ...d.sel, [k]: d.sel[k] === id ? undefined : id } }));
    },
    setSkip(k: MealKey, on: boolean) {
      setDay((d) => ({ ...d, skips: on ? [...d.skips.filter((x) => x !== k), k] : d.skips.filter((x) => x !== k) }));
    },
    setSnack(k: "s1" | "s2", on: boolean) {
      setDay((d) => ({ ...d, snacks: { ...d.snacks, [k]: on } }));
    },
    /** add or replace a Food Chat card and select it */
    putCard(k: MealKey, card: Block) {
      setDay((d) => {
        const list = d.custom[k] ?? [];
        const exists = list.some((c) => c.id === card.id);
        const custom = { ...d.custom, [k]: exists ? list.map((c) => (c.id === card.id ? card : c)) : [card, ...list].slice(0, 6) };
        const snacks = k === "s1" || k === "s2" ? { ...d.snacks, [k]: true } : d.snacks;
        return { ...d, custom, snacks, sel: { ...d.sel, [k]: card.id }, skips: d.skips.filter((x) => x !== k) };
      });
    },
    replaceCards(fn: (c: DayState["custom"]) => DayState["custom"]) {
      setDay((d) => ({ ...d, custom: fn(d.custom) }));
    },
    pushChat(m: ChatMsg) {
      setChat((c) => ({ date: c.date, msgs: [...c.msgs, m].slice(-30) }));
    },
    /** Google OAuth: redirects to Google and back to this page */
    async signIn() {
      if (!supabase) return "not_configured";
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
      return error ? error.message : "";
    },
    async signOut() {
      await supabase?.auth.signOut();
    },
  };

  return { prefs, setPref, day, chat, profile, setProfile, logs, session, store, syncError, t, tg, actions, cloudReady: !!supabase };
}

export type App = ReturnType<typeof useApp>;
const Ctx = createContext<App | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const app = useApp();
  return <Ctx.Provider value={app}>{children}</Ctx.Provider>;
}
export function useAppState(): App {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState outside AppProvider");
  return v;
}
