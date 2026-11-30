// Vercel Edge Function: POST /api/food
// Keeps the Anthropic API key on the server. When Supabase is configured, only signed-in users may call it,
// at most FOOD_DAILY_LIMIT (default 50) times per 48-hour window that starts at their first call.
export const config = { runtime: "edge" };

// extensionless imports: Vercel's Edge bundler rejects ".ts" in import paths
import { de } from "./_prompts/de";
import { en } from "./_prompts/en";
import { fr } from "./_prompts/fr";
import { ja } from "./_prompts/ja";
import { ko } from "./_prompts/ko";
import { zh } from "./_prompts/zh";

const PROMPTS = { en, ko, ja, zh, de, fr };

interface CardCtx {
  id: string;
  meal: string;
  items: string[];
}
interface Body {
  mode: "log" | "recalc";
  lang?: string; // en | ko | ja | zh | de | fr; anything else falls back to English
  text?: string;
  image?: string; // data URL (jpeg/png/webp), already downscaled by the client
  hour?: number;
  cards?: CardCtx[];
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** checks the user's token and counts this call (see bump_food_calls in supabase/schema.sql) */
async function admit(req: Request): Promise<Response | null> {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return null; // local development without Supabase
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "not_signed_in" });
  // counts calls in a 48-hour window that starts at the user's first call (see supabase/schema.sql)
  const r = await fetch(`${url}/rest/v1/rpc/bump_food_calls`, {
    method: "POST",
    headers: { authorization: auth, apikey: anon, "content-type": "application/json" },
    body: "{}",
  });
  if (r.status === 401 || r.status === 403) return json(401, { error: "not_signed_in" });
  if (!r.ok) return json(502, { error: "rate_check_failed" });
  const n = Number(await r.json());
  return n > (Number(process.env.FOOD_DAILY_LIMIT) || 50) ? json(429, { error: "daily_limit" }) : null;
}

function parseJson(text: string): unknown {
  const s = text.replace(/```(json)?/g, "");
  const i = s.indexOf("{"), j = s.lastIndexOf("}");
  if (i < 0 || j < i) throw new Error("invalid_json");
  return JSON.parse(s.slice(i, j + 1));
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(500, { error: "server_not_configured" });
  const denied = await admit(req);
  if (denied) return denied;

  let b: Body;
  try {
    b = (await req.json()) as Body;
  } catch {
    return json(400, { error: "bad_request" });
  }
  if (b.mode !== "log" && b.mode !== "recalc") return json(400, { error: "bad_request" });

  const content: unknown[] = [];
  if (b.mode === "log" && b.image) {
    const m = b.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m || m[2].length > 5_000_000) return json(400, { error: "bad_image" });
    content.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
  }
  // one prompt file per language (api/_prompts); the JSON answer format is shared and never translated
  const P = PROMPTS[b.lang as keyof typeof PROMPTS] ?? PROMPTS.en;
  const cards = b.cards?.length ? JSON.stringify(b.cards.slice(0, 12)) : "";
  const sections = b.mode === "log"
    ? P.log({ text: (b.text ?? "").slice(0, 1000), hour: Number.isInteger(b.hour) ? Number(b.hour) : 12, cards })
    : P.recalc({ cards: cards || "[]" });
  content.push({ type: "text", text: sections.join("\n") });

  const ask = () => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      // Haiku 5.5 thinks by default and thinking tokens count toward max_tokens,
      // so leave plenty of room and keep effort low for this simple estimate.
      max_tokens: 16000,
      output_config: { effort: "low" },
      messages: [{ role: "user", content }],
    }),
  });
  let r = await ask();
  // a brief overload (529) or server error usually clears within a second: one retry before giving up
  if (r.status >= 500) {
    await new Promise((ok) => setTimeout(ok, 1200));
    r = await ask();
  }
  if (r.status === 429) return json(429, { error: "rate_limited" });
  if (!r.ok) return json(502, { error: "upstream_error" });
  const data = (await r.json()) as { stop_reason?: string; content?: { type: string; text?: string }[] };
  if (data.stop_reason === "max_tokens") console.error("food: answer cut off at max_tokens");
  const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  try {
    return json(200, parseJson(text));
  } catch {
    return json(502, { error: "invalid_json" });
  }
}
