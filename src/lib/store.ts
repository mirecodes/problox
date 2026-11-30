import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import type { DayLog, DayState, PlanSync, Profile } from "../types";
import { dayKcal, dayProtein, foodsText } from "./calc";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** null when Supabase isn't configured: the app then runs on localStorage only */
export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon) : null;

/* ---------- small localStorage helpers ---------- */
export function readLocal<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function writeLocal(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

export const KEYS = {
  prefs: "problox:prefs",
  day: "problox:day",
  chat: "problox:chat",
  profile: "problox:profile",
  logs: "problox:logs",
  pending: "problox:pending",
};

/* ---------- logs & profile: Supabase when signed in, localStorage otherwise ---------- */
export interface Store {
  kind: "cloud" | "local";
  loadLogs(): Promise<Record<string, DayLog>>;
  saveDay(log: DayLog): Promise<void>;
  loadProfile(): Promise<Profile | null>;
  saveProfile(p: Profile): Promise<void>;
  /** today's plan (picks, snacks, skips, chat cards, chat); null when the account has none */
  loadPlan(date: string): Promise<PlanSync | null>;
  savePlan(date: string, plan: PlanSync): Promise<void>;
}

export const localStore: Store = {
  kind: "local",
  async loadLogs() {
    return readLocal<Record<string, DayLog>>(KEYS.logs, {});
  },
  async saveDay(log) {
    const all = readLocal<Record<string, DayLog>>(KEYS.logs, {});
    all[log.date] = log;
    writeLocal(KEYS.logs, all);
  },
  async loadProfile() {
    return readLocal<Profile | null>(KEYS.profile, null);
  },
  async saveProfile(p) {
    writeLocal(KEYS.profile, p);
  },
  async loadPlan() {
    return null; // this browser's own copy is already in state
  },
  async savePlan() {},
};

export function cloudStore(sb: SupabaseClient, session: Session): Store {
  const uid = session.user.id;
  return {
    kind: "cloud",
    async loadLogs() {
      // only the picks from plan (not the chat, which can hold photos), so past days can be reopened
      const { data, error } = await sb.from("day_logs").select("date, items, day:plan->day, updated:plan->updated").eq("user_id", uid).order("date", { ascending: true }).limit(1000);
      if (error) throw error;
      const out: Record<string, DayLog> = {};
      for (const row of data ?? []) {
        const date = row.date as string;
        const day = row.day as DayState | null;
        out[date] = { date, items: Array.isArray(row.items) ? row.items : [], ...(day ? { plan: { day, chat: [], updated: Number(row.updated) || 0 } } : {}) };
      }
      return out;
    },
    async saveDay(log) {
      const { error } = await sb.from("day_logs").upsert({
        user_id: uid,
        date: log.date,
        items: log.items,
        protein: dayProtein(log.items),
        kcal: dayKcal(log.items),
        foods: foodsText(log.items),
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    async loadProfile() {
      const { data, error } = await sb.from("profiles").select("data").eq("user_id", uid).maybeSingle();
      if (error) throw error;
      return (data?.data as Profile | undefined) ?? null;
    },
    async saveProfile(p) {
      const { error } = await sb.from("profiles").upsert({ user_id: uid, data: p, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async loadPlan(date) {
      const { data, error } = await sb.from("day_logs").select("plan").eq("user_id", uid).eq("date", date).maybeSingle();
      if (error) throw error;
      const p = data?.plan as PlanSync | null | undefined;
      return p && p.day && typeof p.updated === "number" ? p : null;
    },
    async savePlan(date, plan) {
      // upsert only touches the columns given, so the log columns written by saveDay stay as they are
      const { error } = await sb.from("day_logs").upsert({ user_id: uid, date, plan, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
  };
}

/** copy browser-only logs (with their picks) and body info into the account; a day the account has newer stays */
export async function migrateLocal(to: Store) {
  const local = await localStore.loadLogs();
  const remote = await to.loadLogs();
  for (const [d, log] of Object.entries(local)) {
    const newer = !!log.plan && (remote[d]?.plan?.updated ?? 0) < log.plan.updated;
    if ((!remote[d] && log.items.length) || newer) {
      await to.saveDay(log);
      if (log.plan) await to.savePlan(d, log.plan);
    }
  }
  const p = await localStore.loadProfile();
  if (p && !(await to.loadProfile())) await to.saveProfile(p);
}
