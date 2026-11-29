import { supabase } from "./store";

export interface FoodItem {
  name: string;
  g: number;
  kcal: number;
}
export interface LogAnswer {
  action?: "new" | "append";
  target?: string;
  meal?: string;
  title?: string;
  items?: FoodItem[];
  reply?: string;
}
export interface RecalcAnswer {
  cards?: { id: string; items: FoodItem[] }[];
}

export class FoodApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function call<T>(body: object): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (session) headers.authorization = `Bearer ${session.access_token}`;
  let r: Response;
  try {
    r = await fetch("/api/food", { method: "POST", headers, body: JSON.stringify(body) });
  } catch {
    throw new FoodApiError("network");
  }
  const data = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new FoodApiError(data.error ?? `http_${r.status}`);
  return data as T;
}

export const askLog = (b: { text: string; image?: string; lang: string; hour: number; cards: unknown[] }) =>
  call<LogAnswer>({ mode: "log", ...b });
export const askRecalc = (cards: unknown[], lang: string) => call<RecalcAnswer>({ mode: "recalc", lang, cards });

/** shrink a photo to ≤1024px JPEG before upload */
export function shrinkImage(file: File, max = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad_image"));
    };
    img.src = url;
  });
}
