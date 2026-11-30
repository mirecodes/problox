export type MealKey = "b" | "s1" | "l" | "s2" | "d" | "e";
export type GoalKey = "lean" | "bulk" | "cut" | "keep";
export type ModeKey = "am" | "pre" | "post" | "rest";
export type Theme = "light" | "dark";
export type Tab = "plan" | "log" | "goal";

/** one ingredient: name, protein g, kcal */
export interface Part {
  n: string;
  g: number;
  k: number;
}

/** a food block that fills one meal slot */
export interface Block {
  id: string;
  name: string;
  desc: string;
  p: number;
  icon: string;
  kcal: number;
  parts: Part[];
  /** true for today-only cards created from Food Chat */
  custom?: boolean;
}

export interface Meal {
  k: MealKey;
  name: string;
  goal: string;
  where?: string;
  items: Block[];
}

export interface GoalDef {
  name: string;
  /** recommended picks for this goal, shown as badges only */
  sel: Partial<Record<MealKey, string | null>>;
  snacks: { s1: boolean; s2: boolean };
  note: string;
}
export type Goals = Record<GoalKey, GoalDef>;

/** [meal key or "gym", "time · title", text] */
export type Step = [string, string, string];
export interface ModeDef {
  rec: string[];
  tag: string;
  steps: Step[];
  why: string;
}
export type Modes = Record<ModeKey, ModeDef>;

/** [name, pack, count, unit, how] */
export type Pack = [string, string, string, string, string];
/** [korean, english original, author] */
export type Quote = [string, string, string];

export interface Profile {
  h: number | "";
  w: number | "";
  m: number | "";
  age: number | "";
  sex: "" | "m" | "f";
  act: "low" | "mid" | "high";
  tw: number | "";
  tm: number | "";
  /** IANA time zone the day resets in, e.g. "Europe/Zurich" */
  tz?: string;
  /** synced across devices with the rest of the profile */
  goal?: GoalKey;
  mode?: ModeKey;
  updated: number;
}

/** what the Log tab stores for one meal on one day */
export interface LogItem {
  m: MealKey;
  skip?: boolean;
  n?: string;
  d?: string;
  g?: number;
  k?: number;
  parts?: [string, number, number][];
  /** user-entered (Food Chat) content: shown as written, never machine-translated */
  c?: boolean;
  /** block id for menu blocks: names are shown from food.<id>.* in the chosen language */
  id?: string;
  /** units added when a skipped meal was spread over this block (last entry of parts) */
  u?: number;
}
export interface DayLog {
  date: string;
  items: LogItem[];
  /** the picks behind items (day_logs.plan), so a past day can be reopened and edited */
  plan?: PlanSync;
}

/** today-only picks, reset at midnight */
export interface DayState {
  date: string;
  sel: Partial<Record<MealKey, string>>;
  snacks: { s1: boolean; s2: boolean };
  skips: MealKey[];
  custom: Record<MealKey, Block[]>;
  /** ms timestamp of the last change made on any device; 0 = untouched today */
  updated?: number;
}

/** today's plan as stored in the account, so every device sees the same picks and chat */
export interface PlanSync {
  day: DayState;
  chat: ChatMsg[];
  updated: number;
}

export interface ChatMsg {
  r: "u" | "a";
  t: string;
  img?: string;
  items?: { n: string; g: number; k?: number }[];
}
