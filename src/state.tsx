import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { isLang, tr, type Lang, type Vars } from "./i18n";
import { DEVICE_TZ, planToLog, setTimeZone, targets, today, validTz, wallNow } from "./lib/calc";
import { cloudStore, KEYS, localStore, migrateLocal, readLocal, supabase, writeLocal, type Store } from "./lib/store";
import type { Block, ChatMsg, DayLog, DayState, GoalKey, MealKey, ModeKey, PlanSync, Profile, Tab, Theme } from "./types";

interface Prefs {
  theme: Theme | null;
  lang: Lang;
  tab: Tab;
  mode: ModeKey;
  goal: GoalKey;
  /** region (IANA time zone): when the day resets, independent of language */
  tz: string;
}
// a first visit starts in the browser's language when the app has it, otherwise English
const browserLang = typeof navigator !== "undefined" ? navigator.language.slice(0, 2) : "";
const DEFAULT_PREFS: Prefs = { theme: null, lang: isLang(browserLang) ? browserLang : "en", tab: "plan", mode: "pre", goal: "lean", tz: DEVICE_TZ };
// before anything reads today(): the stored region decides which day it is
setTimeZone(readLocal<Partial<Prefs>>(KEYS.prefs, {}).tz);

/* Days edited on this device that the account may not have yet. A day leaves this list only after the account
   saved it, so a failed sync followed by a new date (which replaces the stored day) can't lose it. */
function addPending(d: DayState) {
  if (!(d.updated ?? 0)) return;
  const rest = readLocal<DayState[]>(KEYS.pending, []).filter((x) => x.date !== d.date || (x.updated ?? 0) > (d.updated ?? 0));
  if (!rest.some((x) => x.date === d.date)) rest.push(d);
  writeLocal(KEYS.pending, rest.slice(-14));
}
{
  const d = readLocal<DayState | null>(KEYS.day, null);
  if (d && d.date !== today()) addPending(d); // read before the app replaces it with today's day
}
/** how many days back (besides today) the Plan tab can reopen and edit */
export const EDIT_DAYS = 7;
export const DEFAULT_PROFILE: Profile = { h: 176, w: 75, m: 37, age: "", sex: "", act: "mid", tw: "", tm: "", updated: 0 };
/** a missing column or missing table grant: fixed by running supabase/schema.sql, not by retrying */
const schemaError = (e: unknown) => {
  const x = e as { message?: string; code?: string } | null;
  return x?.code === "42501" || x?.code === "42703" || /plan|foods|permission denied|does not exist/i.test(String(x?.message ?? e));
};
const emptyDay = (): DayState => ({ date: today(), sel: {}, snacks: { s1: false, s2: false }, skips: [], custom: { b: [], s1: [], l: [], s2: [], d: [], e: [] }, updated: 0 });

function loadDay(): DayState {
  const d = readLocal<DayState | null>(KEYS.day, null);
  return d && d.date === today() ? { ...emptyDay(), ...d, custom: { ...emptyDay().custom, ...d.custom } } : emptyDay();
}
function loadChat(): { date: string; msgs: ChatMsg[] } {
  const c = readLocal<{ date: string; msgs: ChatMsg[] } | null>(KEYS.chat, null);
  return c && c.date === today() ? c : { date: today(), msgs: [] };
}

function useApp() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = { ...DEFAULT_PREFS, ...readLocal<Partial<Prefs>>(KEYS.prefs, {}) };
    return isLang(p.lang) ? p : { ...p, lang: DEFAULT_PREFS.lang };
  });
  const [day, setDay] = useState<DayState>(loadDay);
  const [chat, setChat] = useState(loadChat);
  const [profile, setProfileState] = useState<Profile>(() => ({ ...DEFAULT_PROFILE, ...readLocal<Partial<Profile>>(KEYS.profile, {}) }));
  const [logs, setLogs] = useState<Record<string, DayLog>>({});
  const [session, setSession] = useState<Session | null>(null);
  const [store, setStore] = useState<Store>(localStore);
  const [syncError, setSyncError] = useState("");
  const [viewDate, setViewDate] = useState(today);
  setTimeZone(prefs.tz);
  /** false until the account's copy of today has been read: nothing is written before that, so a
   *  device that was just opened can't overwrite what another device saved */
  const [hydrated, setHydrated] = useState(false);
  const dayRef = useRef(day);
  dayRef.current = day;
  const chatRef = useRef(chat);
  chatRef.current = chat;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const logsRef = useRef(logs);
  logsRef.current = logs;
  /** a failed write is tried again after 30 s (one timer at a time); both write effects depend on `retry` */
  const [retry, setRetry] = useState(0);
  const retryTimer = useRef(0);
  const retryLater = () => {
    if (retryTimer.current) return;
    retryTimer.current = window.setTimeout(() => {
      retryTimer.current = 0;
      setRetry((n) => n + 1);
    }, 30_000);
  };
  /** chat per date for this session, so switching regions back and forth keeps each day's conversation */
  const chatsRef = useRef<Record<string, ChatMsg[]>>({});

  /** UI text by key (src/i18n/*.json), e.g. t("plan.pickBlock") or t("common.shortG", { n: 12 }) */
  const t = useCallback((key: string, vars?: Vars) => tr(prefs.lang, key, vars), [prefs.lang]);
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
  }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps -- token refreshes keep the same user

  /* pull the account's copy: logs, profile (with goal and mode) and today's plan; the newer side wins */
  const pull = useCallback(async (s: Store) => {
    const [l, p, plan] = await Promise.all([s.loadLogs(), s.loadProfile(), s.loadPlan(today())]);
    // per day, the copy changed last wins: a pull must not hide a newer local day whose save hasn't landed yet
    setLogs((cur) => {
      const next = { ...cur };
      for (const [date, log] of Object.entries(l)) if ((cur[date]?.plan?.updated ?? 0) <= (log.plan?.updated ?? 0)) next[date] = log;
      return next;
    });
    if (p && (p.updated ?? 0) > (profileRef.current.updated ?? 0)) {
      setProfileState({ ...DEFAULT_PROFILE, ...p });
      writeLocal(KEYS.profile, p);
      setPrefs((cur) => ({ ...cur, ...(p.goal ? { goal: p.goal } : {}), ...(p.mode ? { mode: p.mode } : {}), ...(validTz(p.tz) ? { tz: p.tz } : {}) }));
    } else if (s.kind === "cloud" && (profileRef.current.updated ?? 0) > (p?.updated ?? 0)) {
      s.saveProfile(profileRef.current).catch(() => {}); // edited here while saving failed: the account catches up
    }
    if (plan && plan.day.date === today() && plan.updated > (dayRef.current.updated ?? 0)) {
      setDay({ ...emptyDay(), ...plan.day, custom: { ...emptyDay().custom, ...plan.day.custom }, updated: plan.updated });
      setChat({ date: today(), msgs: Array.isArray(plan.chat) ? plan.chat : [] });
    }
  }, []);

  useEffect(() => {
    let live = true;
    setHydrated(false);
    pull(store)
      .catch((e) => live && setSyncError(schemaError(e) ? "schema" : "load"))
      .finally(() => live && setHydrated(true));
    return () => {
      live = false;
    };
  }, [store, pull]);

  /* upload days left over from earlier dates (see addPending); the account's newer copy wins */
  useEffect(() => {
    if (!hydrated) return;
    const pending = readLocal<DayState[]>(KEYS.pending, []);
    if (!pending.length) return;
    let live = true;
    (async () => {
      for (const d of pending) {
        // ask the store itself: `logs` can hold this browser's copy of the day, which proves nothing to the account.
        // Signed out, the store's own copy counts, so a later edit of that day isn't overwritten by the queued one.
        const remote = store.kind === "cloud"
          ? ((await store.loadPlan(d.date))?.updated ?? 0)
          : ((await store.loadLogs())[d.date]?.plan?.updated ?? 0);
        if (remote < (d.updated ?? 0)) {
          const plan: PlanSync = { day: d, chat: [], updated: d.updated ?? 0 };
          const log: DayLog = { date: d.date, items: planToLog(d, tg.p[0]), plan };
          await Promise.all([store.saveDay(log), store.savePlan(d.date, plan)]);
          if (live) setLogs((l) => ({ ...l, [d.date]: log }));
        }
        // the local store is only a stand-in while signed out or signing in: keep the day until the account has it
        if (store.kind === "cloud") writeLocal(KEYS.pending, readLocal<DayState[]>(KEYS.pending, []).filter((x) => x.date !== d.date || (x.updated ?? 0) > (d.updated ?? 0)));
      }
    })().catch((e) => {
      if (live) setSyncError(schemaError(e) ? "schema" : "save");
      retryLater();
    });
    return () => {
      live = false;
    };
  }, [hydrated, store, day.date, retry]); // eslint-disable-line react-hooks/exhaustive-deps

  /* pick up changes made on another device: when the app comes back to the front, and every minute while open */
  useEffect(() => {
    if (store.kind !== "cloud") return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      rolloverRef.current(); // a phone resumed the next morning moves to the new day before reading the account
      pull(store).catch(() => {});
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    const id = window.setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(id);
    };
  }, [store, pull]);

  /* today's plan is the log: write it when THIS device changed something, never just because it opened */
  const lastSaved = useRef("");
  useEffect(() => {
    const items = planToLog(day, tg.p[0]);
    // the picks ride along (without the chat) so this day stays editable after midnight
    const log: DayLog = { date: day.date, items, plan: { day, chat: [], updated: day.updated ?? 0 } };
    setLogs((l) => (JSON.stringify([l[day.date]?.items, l[day.date]?.plan?.day]) === JSON.stringify([items, day]) ? l : { ...l, [day.date]: log }));
    if (!hydrated || !(day.updated ?? 0)) return;
    const key = store.kind + day.updated + JSON.stringify(items) + chat.msgs.length;
    if (key === lastSaved.current) return;
    const plan: PlanSync = { day, chat: chat.msgs, updated: day.updated ?? Date.now() };
    // the key is recorded only after the write landed, so a rerun that cancels this timer can't skip the save
    const id = window.setTimeout(() => {
      Promise.all([store.saveDay(log), store.savePlan(day.date, plan)])
        .then(() => {
          lastSaved.current = key;
          setSyncError("");
        })
        .catch((e) => {
          setSyncError(schemaError(e) ? "schema" : "save");
          retryLater();
        });
    }, 400);
    return () => window.clearTimeout(id);
  }, [day, chat, tg.p, store, hydrated, retry]); // eslint-disable-line react-hooks/exhaustive-deps

  /* midnight in the chosen region, or a region change that lands on another date: "today" moves, data stays.
     The new date's own saved picks (and this session's chat for it) come back; only an unused date starts blank. */
  const rolloverRef = useRef(() => {});
  rolloverRef.current = () => {
    const d = today();
    if (d === dayRef.current.date) return;
    addPending(dayRef.current);
    chatsRef.current[chatRef.current.date] = chatRef.current.msgs;
    const saved = logsRef.current[d]?.plan?.day;
    dayRef.current = saved ? { ...emptyDay(), ...saved, custom: { ...emptyDay().custom, ...saved.custom }, date: d } : emptyDay();
    setDay(dayRef.current);
    setViewDate(d);
    setChat({ date: d, msgs: chatsRef.current[d] ?? [] });
  };
  useEffect(() => {
    if (day.date !== today()) {
      rolloverRef.current();
      return;
    }
    const roll = () => rolloverRef.current();
    const n = wallNow();
    const next = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
    const id = window.setTimeout(roll, next.getTime() - n.getTime());
    // phones pause timers in the background, so also check whenever the app comes back
    document.addEventListener("visibilitychange", roll);
    window.addEventListener("focus", roll);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", roll);
      window.removeEventListener("focus", roll);
    };
  }, [day.date, prefs.tz]);

  /* the day shown in the Plan tab: today, or one of the last EDIT_DAYS days */
  const isToday = viewDate === day.date;
  const viewLog = logs[viewDate];
  const viewPlan = viewLog?.plan?.day;
  const shownDay: DayState = isToday ? day : { ...emptyDay(), ...viewPlan, custom: { ...emptyDay().custom, ...viewPlan?.custom }, date: viewDate };
  // days logged before picks were stored have nothing to reopen, so they stay read-only instead of being wiped
  const editable = isToday || !!viewPlan || !viewLog?.items.length;
  const updateDay = (fn: (d: DayState) => DayState) => {
    if (isToday) return setDay((d) => ({ ...fn(d), updated: Date.now() }));
    if (!editable || !hydrated) return;
    const next = { ...fn(shownDay), updated: Date.now() };
    const plan: PlanSync = { day: next, chat: viewLog?.plan?.chat ?? [], updated: next.updated };
    const log: DayLog = { date: viewDate, items: planToLog(next, tg.p[0]), plan };
    setLogs((l) => ({ ...l, [viewDate]: log }));
    Promise.all([store.saveDay(log), store.savePlan(viewDate, plan)])
      .then(() => setSyncError(""))
      .catch((e) => {
        addPending(next);
        setSyncError(schemaError(e) ? "schema" : "save");
        retryLater();
      });
  };

  const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setPrefs((p) => ({ ...p, [k]: v }));
    if (k === "goal" || k === "mode" || k === "tz") setProfile({ [k]: v } as Partial<Profile>); // these follow the account
  };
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
    /* picks, skips and snacks act on the day shown in the Plan tab (today or a past day) */
    pick(k: MealKey, id: string) {
      updateDay((d) => (d.skips.includes(k) ? d : { ...d, sel: { ...d.sel, [k]: d.sel[k] === id ? undefined : id } }));
    },
    setSkip(k: MealKey, on: boolean) {
      updateDay((d) => ({ ...d, skips: on ? [...d.skips.filter((x) => x !== k), k] : d.skips.filter((x) => x !== k) }));
    },
    setSnack(k: "s1" | "s2", on: boolean) {
      updateDay((d) => ({ ...d, snacks: { ...d.snacks, [k]: on } }));
    },
    /* Food Chat cards always go to today */
    /** add or replace a Food Chat card and select it */
    putCard(k: MealKey, card: Block) {
      setDay((d) => {
        const list = d.custom[k] ?? [];
        const exists = list.some((c) => c.id === card.id);
        const custom = { ...d.custom, [k]: exists ? list.map((c) => (c.id === card.id ? card : c)) : [card, ...list].slice(0, 6) };
        const snacks = k === "s1" || k === "s2" ? { ...d.snacks, [k]: true } : d.snacks;
        return { ...d, custom, snacks, sel: { ...d.sel, [k]: card.id }, skips: d.skips.filter((x) => x !== k), updated: Date.now() };
      });
    },
    replaceCards(fn: (c: DayState["custom"]) => DayState["custom"]) {
      setDay((d) => ({ ...d, custom: fn(d.custom), updated: Date.now() }));
    },
    pushChat(m: ChatMsg) {
      setChat((c) => ({ date: c.date, msgs: [...c.msgs, m].slice(-30) }));
      setDay((d) => ({ ...d, updated: Date.now() }));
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

  /** today's state, whatever day the Plan tab shows (Food Chat works on today only) */
  return { prefs, setPref, day: shownDay, todayDay: day, viewDate, setViewDate, isToday, editable, chat, profile, setProfile, logs, session, store, syncError, hydrated, t, tg, actions, cloudReady: !!supabase };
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
