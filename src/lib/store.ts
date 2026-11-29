import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import type { DayLog, Profile } from "../types";
import { dayKcal, dayProtein } from "./calc";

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
};

/* ---------- logs & profile: Supabase when signed in, localStorage otherwise ---------- */
export interface Store {
  kind: "cloud" | "local";
  loadLogs(): Promise<Record<string, DayLog>>;
  saveDay(log: DayLog): Promise<void>;
  loadProfile(): Promise<Profile | null>;
  saveProfile(p: Profile): Promise<void>;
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
};

export function cloudStore(sb: SupabaseClient, session: Session): Store {
  const uid = session.user.id;
  return {
    kind: "cloud",
    async loadLogs() {
      const { data, error } = await sb.from("day_logs").select("date, items").eq("user_id", uid).order("date", { ascending: true }).limit(1000);
      if (error) throw error;
      const out: Record<string, DayLog> = {};
      for (const row of data ?? []) out[row.date as string] = { date: row.date as string, items: Array.isArray(row.items) ? row.items : [] };
      return out;
    },
    async saveDay(log) {
      const { error } = await sb.from("day_logs").upsert({
        user_id: uid,
        date: log.date,
        items: log.items,
        protein: dayProtein(log.items),
        kcal: dayKcal(log.items),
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
  };
}

/** copy browser-only logs into the account the first time someone signs in */
export async function migrateLocal(to: Store) {
  const local = await localStore.loadLogs();
  const remote = await to.loadLogs();
  for (const d of Object.keys(local)) if (!remote[d] && local[d].items.length) await to.saveDay(local[d]);
}
